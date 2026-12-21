import { SavedState } from './types';

const SAVE_KEY = 'sheru_bhai_delhi_v2';
const API_TIMEOUT_MS = 4500;

export const DEFAULT_SAVE: SavedState = {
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
  ownedBikes: ['suzuki_hayabusa', 'hero_honda_splendor', 'bajaj_pulsar_ns200', 'royal_enfield_classic'],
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
    sensitivity: 1.0,
    muted: false,
  },
  score: 0,
  lastPos: { x: 0, y: 0, z: 12, yaw: Math.PI },
};

async function fetchWithTimeout(url: string, options: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function loadSavedGame(): SavedState {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    const ownedGuns = Array.isArray(parsed.ownedGuns) && parsed.ownedGuns.length ? parsed.ownedGuns : DEFAULT_SAVE.ownedGuns;
    const activeGunSlots = Array.isArray(parsed.activeGunSlots) && parsed.activeGunSlots.length
      ? parsed.activeGunSlots.filter((g) => ownedGuns.includes(g)).slice(0, 3)
      : DEFAULT_SAVE.activeGunSlots;
    const safeActiveSlots = activeGunSlots.length ? activeGunSlots : ownedGuns.slice(0, 3);
    const backpackGuns = ownedGuns.filter((g) => !safeActiveSlots.includes(g));

    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      settings: {
        ...DEFAULT_SAVE.settings,
        ...(parsed.settings || {}),
      },
      lastPos: {
        ...DEFAULT_SAVE.lastPos,
        ...(parsed.lastPos || {}),
      },
      vehicleCustom: parsed.vehicleCustom && typeof parsed.vehicleCustom === 'object' ? parsed.vehicleCustom : {},
      ownedCars: Array.isArray(parsed.ownedCars) && parsed.ownedCars.length ? parsed.ownedCars : DEFAULT_SAVE.ownedCars,
      ownedBikes: Array.isArray(parsed.ownedBikes) && parsed.ownedBikes.length ? parsed.ownedBikes : DEFAULT_SAVE.ownedBikes,
      ownedHelis: Array.isArray(parsed.ownedHelis) && parsed.ownedHelis.length ? parsed.ownedHelis : DEFAULT_SAVE.ownedHelis,
      ownedGuns,
      activeGunSlots: safeActiveSlots,
      backpackGuns,
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function saveGame(state: SavedState): void {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // storage quota ignored safely
  }
}

export async function syncStateFromBackend(): Promise<{
  state?: Partial<SavedState>;
  bankLedger?: Array<{ id: string; label: string; amount: number; category?: string; at: string }>;
} | null> {
  try {
    const res = await fetchWithTimeout('/api/state', { method: 'GET' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function saveStateToBackend(state: SavedState): Promise<boolean> {
  try {
    const res = await fetchWithTimeout('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function recordBankTransaction(
  label: string,
  amount: number,
  category?: 'opening' | 'payout' | 'purchase' | 'bail' | 'deposit',
): Promise<boolean> {
  try {
    const res = await fetchWithTimeout('/api/bank/tx', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label, amount, category }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function resetSavedGame(): SavedState {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
  fetchWithTimeout('/api/reset', { method: 'POST' }).catch(() => {});
  return structuredClone(DEFAULT_SAVE);
}
