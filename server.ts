import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'sheru_db.json');
const SCHEMA_VERSION = 2;

type CharacterId = 'sheru' | 'tigeren';
type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
type TimePreset = 'day' | 'dusk' | 'night';
type BankTxCategory = 'opening' | 'payout' | 'purchase' | 'bail' | 'deposit';

interface VehicleCustomization {
  color: string;
  rimColor: string;
  neonColor: string;
  spoiler: boolean;
  engineLevel: number;
  handlingLevel: number;
}

interface GameSettings {
  graphics: GraphicsQuality;
  timePreset: TimePreset;
  autoCycleTime: boolean;
  sfxVolume: number;
  musicVolume: number;
  sensitivity: number;
  muted: boolean;
}

interface SavedState {
  cash: number;
  unlimitedMoney: boolean;
  companyBalance: number;
  dayCount: number;
  cycleSeconds: number;
  activeCharacter: CharacterId;
  outfitId: string;
  shadesId: string;
  shoeColor: string;
  tigerenOutfitId: string;
  ownedCars: string[];
  ownedBikes: string[];
  ownedHelis: string[];
  ownedGuns: number[];
  activeGunSlots: number[];
  backpackGuns: number[];
  vehicleCustom: Record<string, VehicleCustomization>;
  settings: GameSettings;
  score: number;
  lastPos: { x: number; y: number; z: number; yaw: number };
}

interface CompanyState {
  name: string;
  floors: number;
  npcCount: number;
  revenuePerTick: number;
  tickSeconds: number;
  pendingBalance: number;
}

interface BankTx {
  id: string;
  label: string;
  amount: number;
  category: BankTxCategory;
  at: string;
}

interface ServerDatabase {
  schemaVersion: number;
  state: SavedState;
  company: CompanyState;
  bankLedger: BankTx[];
  updatedAt: string;
}

const VALID_GRAPHICS: GraphicsQuality[] = ['low', 'medium', 'high', 'ultra'];
const VALID_TIME_PRESETS: TimePreset[] = ['day', 'dusk', 'night'];
const VALID_CATEGORIES: BankTxCategory[] = ['opening', 'payout', 'purchase', 'bail', 'deposit'];

function createDefaultState(): SavedState {
  return {
    cash: 15000,
    unlimitedMoney: false,
    companyBalance: 2400,
    dayCount: 1,
    cycleSeconds: 120,
    activeCharacter: 'sheru',
    outfitId: 'royal_white_gold',
    shadesId: 'gold_aviator',
    shoeColor: '#d4af37',
    tigerenOutfitId: 'cyber_street',
    ownedCars: [
      'mclaren_720s_gold',
      'rolls_royce_dawn_gold',
      'mercedes_gwagon_gold',
      'porsche_911_gt3rs',
      'maruti_swift',
      'mahindra_thar',
    ],
    ownedBikes: [
      'suzuki_hayabusa',
      'hero_honda_splendor',
      'bajaj_pulsar_ns200',
      'royal_enfield_classic',
    ],
    ownedHelis: ['heli_royal_gold'],
    ownedGuns: [0, 2],
    activeGunSlots: [0, 2],
    backpackGuns: [],
    vehicleCustom: {},
    settings: {
      graphics: 'high',
      timePreset: 'day',
      autoCycleTime: true,
      sfxVolume: 0.72,
      musicVolume: 0.4,
      sensitivity: 1,
      muted: false,
    },
    score: 0,
    lastPos: { x: 0, y: 0, z: 12, yaw: Math.PI },
  };
}

function createDefaultDb(): ServerDatabase {
  const state = createDefaultState();
  const now = new Date().toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    state,
    company: {
      name: 'Ghop Ghop International',
      floors: 3,
      npcCount: 30,
      revenuePerTick: 150,
      tickSeconds: 6,
      pendingBalance: state.companyBalance,
    },
    bankLedger: [
      {
        id: 'tx_init_2',
        label: 'Ghop Ghop Intl Pending Dividend',
        amount: 2400,
        category: 'payout',
        at: now,
      },
      {
        id: 'tx_init_1',
        label: 'Sheru Estate Opening Balance',
        amount: 15000,
        category: 'opening',
        at: now,
      },
    ],
    updatedAt: now,
  };
}

function clampFinite(val: unknown, fallback: number, min: number, max: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function cleanStringArray(val: unknown, fallback: string[]): string[] {
  if (!Array.isArray(val)) return [...fallback];
  const unique = Array.from(
    new Set(val.filter((item): item is string => typeof item === 'string' && item.trim().length > 0 && item.length <= 64)),
  );
  return unique.length > 0 ? unique : [...fallback];
}

function cleanGunIndexArray(val: unknown, fallback: number[]): number[] {
  if (!Array.isArray(val)) return [...fallback];
  return Array.from(
    new Set(
      val
        .filter((item): item is number => typeof item === 'number' && Number.isInteger(item) && item >= 0 && item <= 8),
    ),
  );
}

function normalizeVehicleCustom(raw: unknown): Record<string, VehicleCustomization> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, VehicleCustomization> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!key || key.length > 64 || !val || typeof val !== 'object' || Array.isArray(val)) continue;
    const v = val as Record<string, unknown>;
    result[key] = {
      color: typeof v.color === 'string' && v.color.length <= 32 ? v.color : '#d4af37',
      rimColor: typeof v.rimColor === 'string' && v.rimColor.length <= 32 ? v.rimColor : '#e2e8f0',
      neonColor: typeof v.neonColor === 'string' && v.neonColor.length <= 32 ? v.neonColor : 'none',
      spoiler: typeof v.spoiler === 'boolean' ? v.spoiler : true,
      engineLevel: Math.round(clampFinite(v.engineLevel, 1, 1, 3)),
      handlingLevel: Math.round(clampFinite(v.handlingLevel, 1, 1, 3)),
    };
  }
  return result;
}

function normalizeState(raw: unknown, base?: SavedState): SavedState {
  const def = base ? structuredClone(base) : createDefaultState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;
  const src = raw as Record<string, unknown>;
  const rawSettings = (src.settings && typeof src.settings === 'object' && !Array.isArray(src.settings)
    ? src.settings
    : {}) as Record<string, unknown>;
  const rawPos = (src.lastPos && typeof src.lastPos === 'object' && !Array.isArray(src.lastPos)
    ? src.lastPos
    : {}) as Record<string, unknown>;

  const ownedGuns = cleanGunIndexArray(src.ownedGuns, def.ownedGuns);
  const ensuredOwnedGuns = ownedGuns.length > 0 ? ownedGuns : [0, 2];

  const rawActiveSlots = cleanGunIndexArray(src.activeGunSlots, def.activeGunSlots)
    .filter((id) => ensuredOwnedGuns.includes(id))
    .slice(0, 3);
  const activeGunSlots = rawActiveSlots.length > 0 ? rawActiveSlots : ensuredOwnedGuns.slice(0, 3);

  const backpackGuns = ensuredOwnedGuns.filter((id) => !activeGunSlots.includes(id));

  const graphics = VALID_GRAPHICS.includes(rawSettings.graphics as GraphicsQuality)
    ? (rawSettings.graphics as GraphicsQuality)
    : def.settings.graphics;
  const timePreset = VALID_TIME_PRESETS.includes(rawSettings.timePreset as TimePreset)
    ? (rawSettings.timePreset as TimePreset)
    : def.settings.timePreset;

  return {
    cash: Math.round(clampFinite(src.cash, def.cash, 0, 999_999_999)),
    unlimitedMoney: typeof src.unlimitedMoney === 'boolean' ? src.unlimitedMoney : def.unlimitedMoney,
    companyBalance: Math.round(clampFinite(src.companyBalance, def.companyBalance, 0, 999_999_999)),
    dayCount: Math.round(clampFinite(src.dayCount, def.dayCount, 1, 999_999)),
    cycleSeconds: clampFinite(src.cycleSeconds, def.cycleSeconds, 0, 1200),
    activeCharacter: src.activeCharacter === 'tigeren' ? 'tigeren' : 'sheru',
    outfitId: typeof src.outfitId === 'string' && src.outfitId.trim() ? src.outfitId.slice(0, 64) : def.outfitId,
    shadesId: typeof src.shadesId === 'string' && src.shadesId.trim() ? src.shadesId.slice(0, 64) : def.shadesId,
    shoeColor: typeof src.shoeColor === 'string' && src.shoeColor.trim() ? src.shoeColor.slice(0, 32) : def.shoeColor,
    tigerenOutfitId:
      typeof src.tigerenOutfitId === 'string' && src.tigerenOutfitId.trim()
        ? src.tigerenOutfitId.slice(0, 64)
        : def.tigerenOutfitId,
    ownedCars: cleanStringArray(src.ownedCars, def.ownedCars),
    ownedBikes: cleanStringArray(src.ownedBikes, def.ownedBikes),
    ownedHelis: cleanStringArray(src.ownedHelis, def.ownedHelis),
    ownedGuns: ensuredOwnedGuns,
    activeGunSlots,
    backpackGuns,
    vehicleCustom: src.vehicleCustom ? normalizeVehicleCustom(src.vehicleCustom) : def.vehicleCustom,
    settings: {
      graphics,
      timePreset,
      autoCycleTime: typeof rawSettings.autoCycleTime === 'boolean' ? rawSettings.autoCycleTime : def.settings.autoCycleTime,
      sfxVolume: clampFinite(rawSettings.sfxVolume, def.settings.sfxVolume, 0, 1),
      musicVolume: clampFinite(rawSettings.musicVolume, def.settings.musicVolume, 0, 1),
      sensitivity: clampFinite(rawSettings.sensitivity, def.settings.sensitivity, 0.25, 3),
      muted: typeof rawSettings.muted === 'boolean' ? rawSettings.muted : def.settings.muted,
    },
    score: Math.round(clampFinite(src.score, def.score, 0, 999_999_999)),
    lastPos: {
      x: clampFinite(rawPos.x, def.lastPos.x, -220, 220),
      y: clampFinite(rawPos.y, def.lastPos.y, 0, 120),
      z: clampFinite(rawPos.z, def.lastPos.z, -180, 220),
      yaw: clampFinite(rawPos.yaw, def.lastPos.yaw, -Math.PI * 4, Math.PI * 4),
    },
  };
}

function inferCategory(label: string, amount: number): BankTxCategory {
  const low = label.toLowerCase();
  if (low.includes('opening') || low.includes('reset')) return 'opening';
  if (low.includes('bail')) return 'bail';
  if (low.includes('ghop ghop') || low.includes('payout') || low.includes('dividend')) return 'payout';
  if (amount < 0) return 'purchase';
  return 'deposit';
}

function normalizeLedger(raw: unknown, fallback: BankTx[]): BankTx[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned: BankTx[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const t = item as Record<string, unknown>;
    if (typeof t.label !== 'string' || !t.label.trim() || typeof t.amount !== 'number' || !Number.isFinite(t.amount)) {
      continue;
    }
    const label = t.label.trim().slice(0, 80);
    const amount = Math.round(t.amount);
    const category = VALID_CATEGORIES.includes(t.category as BankTxCategory)
      ? (t.category as BankTxCategory)
      : inferCategory(label, amount);
    const at =
      typeof t.at === 'string' && !Number.isNaN(Date.parse(t.at)) ? new Date(t.at).toISOString() : new Date().toISOString();
    cleaned.push({
      id: typeof t.id === 'string' && t.id.trim() ? t.id.slice(0, 64) : `tx_${Date.now()}_${cleaned.length}`,
      label,
      amount,
      category,
      at,
    });
    if (cleaned.length >= 40) break;
  }
  return cleaned.length > 0 ? cleaned : fallback;
}

function normalizeDb(raw: unknown): { db: ServerDatabase; repaired: boolean } {
  const def = createDefaultDb();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { db: def, repaired: true };
  }
  const src = raw as Record<string, unknown>;
  const hadInvalidState = !src.state || typeof src.state !== 'object' || Array.isArray(src.state);
  const state = normalizeState(src.state);
  const company: CompanyState = {
    name: 'Ghop Ghop International',
    floors: 3,
    npcCount: 30,
    revenuePerTick: 150,
    tickSeconds: 6,
    pendingBalance: state.companyBalance,
  };
  const bankLedger = normalizeLedger(src.bankLedger, def.bankLedger);
  const updatedAt =
    typeof src.updatedAt === 'string' && !Number.isNaN(Date.parse(src.updatedAt))
      ? new Date(src.updatedAt).toISOString()
      : new Date().toISOString();
  const repaired =
    src.schemaVersion !== SCHEMA_VERSION ||
    hadInvalidState ||
    !src.company ||
    typeof src.company !== 'object' ||
    !Array.isArray(src.bankLedger) ||
    src.bankLedger.length !== bankLedger.length;

  return {
    db: { schemaVersion: SCHEMA_VERSION, state, company, bankLedger, updatedAt },
    repaired,
  };
}

function writeDb(db: ServerDatabase): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    db.schemaVersion = SCHEMA_VERSION;
    db.company.pendingBalance = db.state.companyBalance;
    db.updatedAt = new Date().toISOString();
    const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.error('Failed to persist sheru_db.json:', err);
  }
}

function readDb(): ServerDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_PATH)) {
      const initial = createDefaultDb();
      writeDb(initial);
      return initial;
    }
    const rawText = fs.readFileSync(DB_PATH, 'utf-8').trim();
    if (!rawText) {
      const initial = createDefaultDb();
      writeDb(initial);
      return initial;
    }
    const parsed = JSON.parse(rawText) as unknown;
    const { db, repaired } = normalizeDb(parsed);
    if (repaired) {
      writeDb(db);
    }
    return db;
  } catch {
    const recovered = createDefaultDb();
    writeDb(recovered);
    return recovered;
  }
}

async function startServer() {
  // Ensure sheru_db.json is valid and healed immediately on server startup
  readDb();

  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  // Malformed JSON payload guard
  app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Malformed JSON body' });
      return;
    }
    next(err);
  });

  // Health Check
  app.get('/api/health', (_req, res) => {
    const db = readDb();
    res.json({
      ok: true,
      service: 'sheru-bhai-delhi-api',
      schemaVersion: db.schemaVersion,
      dbPath: 'data/sheru_db.json',
      timestamp: new Date().toISOString(),
    });
  });

  // Get full validated game state + company info + Sheru Bank ledger
  app.get('/api/state', (_req, res) => {
    const db = readDb();
    res.json({
      schemaVersion: db.schemaVersion,
      state: db.state,
      company: db.company,
      bankLedger: db.bankLedger,
      updatedAt: db.updatedAt,
    });
  });

  // Save full game state safely (validated & merged against existing schema)
  app.post('/api/save', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid state payload' });
      return;
    }
    const db = readDb();
    db.state = normalizeState(body, db.state);
    db.company.pendingBalance = db.state.companyBalance;
    writeDb(db);
    res.json({ ok: true, state: db.state, company: db.company, updatedAt: db.updatedAt });
  });

  // Record a Sheru Bank transaction (Ghop Ghop payout, gun purchase, bail, etc.)
  app.post('/api/bank/tx', (req, res) => {
    const { label, amount, category } = req.body || {};
    if (
      typeof label !== 'string' ||
      !label.trim() ||
      typeof amount !== 'number' ||
      !Number.isFinite(amount) ||
      Math.abs(amount) > 999_999_999
    ) {
      res.status(400).json({ error: 'Invalid transaction payload' });
      return;
    }
    const cleanLabel = label.trim().slice(0, 80);
    const cleanAmount = Math.round(amount);
    const cleanCategory = VALID_CATEGORIES.includes(category as BankTxCategory)
      ? (category as BankTxCategory)
      : inferCategory(cleanLabel, cleanAmount);

    const db = readDb();
    const tx: BankTx = {
      id: `tx_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      label: cleanLabel,
      amount: cleanAmount,
      category: cleanCategory,
      at: new Date().toISOString(),
    };
    db.bankLedger.unshift(tx);
    db.bankLedger = db.bankLedger.slice(0, 40);
    writeDb(db);
    res.json({ ok: true, tx, bankLedger: db.bankLedger });
  });

  // Get Sheru Bank ledger only
  app.get('/api/bank/ledger', (_req, res) => {
    const db = readDb();
    res.json({ bankLedger: db.bankLedger, company: db.company });
  });

  // Reset saved server state back to complete valid defaults (never null)
  app.post('/api/reset', (_req, res) => {
    const resetDb = createDefaultDb();
    resetDb.bankLedger = [
      {
        id: `tx_reset_${Date.now()}`,
        label: 'Account Reset — Opening Balance',
        amount: 15000,
        category: 'opening',
        at: new Date().toISOString(),
      },
    ];
    writeDb(resetDb);
    res.json({ ok: true, state: resetDb.state, company: resetDb.company, bankLedger: resetDb.bankLedger });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Sheru Bhai API + App listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
