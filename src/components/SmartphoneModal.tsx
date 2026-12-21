import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bike,
  Building2,
  Car,
  Check,
  CloudRain,
  Infinity as InfinityIcon,
  Landmark,
  MapPin,
  Navigation,
  Plane,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  Shirt,
  Upload,
  Warehouse,
  X,
} from 'lucide-react';
import {
  BIKES_CATALOG,
  CARS_CATALOG,
  DELHI_POIS,
  HELIS_CATALOG,
  NEON_SWATCHES,
  OUTFITS_CATALOG,
  PAINT_SWATCHES,
  SHADES_CATALOG,
} from '../game/catalog';
import { SheruGameEngine } from '../game/engine';
import { GraphicsQuality, HudSnapshot, TimePreset } from '../game/types';

interface Props {
  snap: HudSnapshot;
  engine: SheruGameEngine | null;
  onClose: () => void;
}

interface BankTx {
  id: string;
  label: string;
  amount: number;
  at: string;
}

type PhoneApp = 'home' | 'bank' | 'vehicles' | 'character' | 'map' | 'garage' | 'heli' | 'settings';

export function SmartphoneModal({ snap, engine, onClose }: Props) {
  const [app, setApp] = useState<PhoneApp>('home');
  const [vehTab, setVehTab] = useState<'car' | 'bike'>('car');
  const [query, setQuery] = useState('');
  const [selectedVehId, setSelectedVehId] = useState<string>('mclaren_720s_gold');
  const [ledger, setLedger] = useState<BankTx[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const mountedRef = useRef(true);
  const refreshTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (refreshTimerRef.current !== null) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  const fetchLedger = useCallback(async () => {
    if (!mountedRef.current) return;
    setLedgerLoading(true);
    try {
      const res = await fetch('/api/bank/ledger');
      if (res.ok && mountedRef.current) {
        const data = (await res.json()) as { bankLedger?: BankTx[] };
        setLedger(Array.isArray(data.bankLedger) ? data.bankLedger : []);
      }
    } catch {
      // Offline / HopWeb fallback gracefully keeps empty or prior ledger
    } finally {
      if (mountedRef.current) setLedgerLoading(false);
    }
  }, []);

  const scheduleLedgerRefresh = useCallback(() => {
    if (refreshTimerRef.current !== null) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = window.setTimeout(() => {
      fetchLedger();
    }, 250);
  }, [fetchLedger]);

  useEffect(() => {
    if (app === 'bank') {
      fetchLedger();
    }
  }, [app, fetchLedger]);

  const filteredCars = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CARS_CATALOG.filter((c) => !q || `${c.brand} ${c.name}`.toLowerCase().includes(q));
  }, [query]);

  const filteredBikes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BIKES_CATALOG.filter((b) => !q || `${b.brand} ${b.name}`.toLowerCase().includes(q));
  }, [query]);

  const activeVehSpec =
    vehTab === 'car'
      ? CARS_CATALOG.find((c) => c.id === selectedVehId) || CARS_CATALOG[0]
      : BIKES_CATALOG.find((b) => b.id === selectedVehId) || BIKES_CATALOG[0];

  const activeCustom = snap.vehicleCustom[activeVehSpec.id] || {
    color: activeVehSpec.defaultColor,
    rimColor: '#e2e8f0',
    neonColor: 'none',
    spoiler: true,
    engineLevel: 1,
    handlingLevel: 1,
  };

  const ownedList = vehTab === 'car' ? snap.ownedCars : snap.ownedBikes;
  const isOwned = ownedList.includes(activeVehSpec.id);
  const bailCost = snap.wantedLevel * 1000;

  const handleGlbUpload = (target: 'map' | 'sheru' | 'tigeren', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && engine) {
      engine.loadCustomGLB(file, target);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 pointer-events-auto"
      style={{ backgroundColor: 'rgba(6, 10, 16, 0.58)' }}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[440px] max-h-[88vh] rounded-[28px] overflow-hidden flex flex-col hud-panel"
        style={{ border: '3px solid #d4af37', backgroundColor: 'rgba(11, 15, 22, 0.96)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Phone Status Bar */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            {app !== 'home' && (
              <button
                onClick={() => setApp('home')}
                className="text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                ← Apps
              </button>
            )}
            <span className="text-xs font-bold tracking-wider uppercase text-white/80">
              {app === 'home' ? 'Sheru OS' : app === 'bank' ? 'Sheru Bank' : app}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-extrabold text-amber-300 tabular-nums">
              {snap.unlimitedMoney ? '∞ $' : `$${snap.cash.toLocaleString()}`}
            </span>
            <span className="text-xs text-white/60 tabular-nums">
              D{snap.dayCount} · {snap.timeOfDayLabel}
            </span>
            <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* HOME SCREEN */}
          {app === 'home' && (
            <div className="grid grid-cols-3 gap-3 py-2">
              {[
                { id: 'bank' as PhoneApp, label: 'Sheru Bank', icon: Landmark, bg: 'rgba(16,185,129,0.24)' },
                { id: 'vehicles' as PhoneApp, label: 'Vehicles (70)', icon: Car, bg: 'rgba(212,175,55,0.22)' },
                { id: 'character' as PhoneApp, label: 'Character', icon: Shirt, bg: 'rgba(59,130,246,0.22)' },
                { id: 'map' as PhoneApp, label: 'Delhi Map', icon: MapPin, bg: 'rgba(20,184,166,0.22)' },
                { id: 'garage' as PhoneApp, label: 'Garage', icon: Warehouse, bg: 'rgba(249,115,22,0.22)' },
                { id: 'heli' as PhoneApp, label: 'Helicopters', icon: Plane, bg: 'rgba(6,182,212,0.22)' },
                { id: 'settings' as PhoneApp, label: 'Settings', icon: Settings, bg: 'rgba(148,163,184,0.22)' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setApp(item.id)}
                    className="flex flex-col items-center gap-2 p-3.5 rounded-2xl border border-white/12 hover:border-amber-400/70 transition-colors cursor-pointer"
                    style={{ backgroundColor: item.bg }}
                  >
                    <Icon className="w-6 h-6 text-white" />
                    <span className="text-[11px] font-bold text-white/95">{item.label}</span>
                  </button>
                );
              })}

              {/* Quick Switch Character Strip */}
              <div className="col-span-3 mt-1 p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
                <div className="text-xs font-bold text-white/85">Active Character</div>
                <div className="flex gap-2">
                  <button
                    onClick={() => engine?.switchCharacter('sheru')}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${snap.activeCharacter === 'sheru' ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}
                  >
                    Sheru Bhai
                  </button>
                  <button
                    onClick={() => engine?.switchCharacter('tigeren')}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${snap.activeCharacter === 'tigeren' ? 'bg-sky-400 text-black' : 'bg-white/10 text-white'}`}
                  >
                    Tigeren
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SHERU BANK APP */}
          {app === 'bank' && (
            <div className="flex flex-col gap-3">
              {/* Account Card */}
              <div
                className="p-4 rounded-2xl border border-amber-400/45 flex flex-col gap-2"
                style={{ background: 'linear-gradient(135deg, rgba(16,44,36,0.92), rgba(10,16,24,0.96))' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">Sheru Private Banking</span>
                  <Landmark className="w-4 h-4 text-amber-300" />
                </div>
                <div className="text-3xl font-black tabular-nums text-white">
                  {snap.unlimitedMoney ? '∞ UNLIMITED' : `$${snap.cash.toLocaleString()}`}
                </div>
                <button
                  onClick={() => engine?.toggleUnlimitedMoney()}
                  className={`mt-1 w-full py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer border ${
                    snap.unlimitedMoney
                      ? 'bg-amber-400 text-black border-amber-300'
                      : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                  }`}
                >
                  <InfinityIcon className="w-4 h-4" />
                  {snap.unlimitedMoney ? 'Sandbox Unlimited Balance: ON' : 'Enable Unlimited Balance (Sandbox)'}
                </button>
              </div>

              {/* Ghop Ghop International HQ Payout Card */}
              <div className="p-3.5 rounded-2xl bg-white/6 border border-white/12 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-amber-300" />
                    <div>
                      <div className="text-xs font-extrabold text-white">Ghop Ghop International</div>
                      <div className="text-[10px] text-white/60">{snap.companyNpcCount} active NPC employees earning dividends</div>
                    </div>
                  </div>
                  <div className="text-sm font-black text-emerald-300 tabular-nums">
                    ${snap.companyBalance.toLocaleString()}
                  </div>
                </div>
                <button
                  onClick={() => {
                    engine?.claimCompanyRevenue();
                    scheduleLedgerRefresh();
                  }}
                  className="w-full py-2 rounded-xl bg-emerald-400 text-black text-xs font-black uppercase tracking-wider hover:bg-emerald-300 cursor-pointer"
                >
                  Claim Direct Payout
                </button>
              </div>

              {/* Police Bail Card (if Wanted) */}
              {snap.wantedLevel > 0 && (
                <div className="p-3 rounded-2xl bg-rose-950/50 border border-rose-400/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-300" />
                    <div>
                      <div className="text-xs font-extrabold text-rose-200">Police Bail Settlement</div>
                      <div className="text-[10px] text-white/70">Clear {snap.wantedLevel} Wanted Star(s)</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      engine?.payBail();
                      scheduleLedgerRefresh();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-400 text-black text-[11px] font-black cursor-pointer"
                  >
                    Pay ${bailCost.toLocaleString()}
                  </button>
                </div>
              )}

              {/* Live Backend Bank Ledger */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-white/65">Recent Ledger</span>
                  <button
                    onClick={fetchLedger}
                    className="text-[10px] font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${ledgerLoading ? 'animate-spin' : ''}`} /> Refresh
                  </button>
                </div>
                <div className="flex flex-col gap-1.5 max-h-[160px] overflow-y-auto pr-1">
                  {ledger.length === 0 ? (
                    <div className="p-3 rounded-xl bg-white/5 text-[11px] text-white/55 text-center">
                      No server transactions yet (works offline via local save).
                    </div>
                  ) : (
                    ledger.map((tx) => (
                      <div
                        key={tx.id}
                        className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-white truncate">{tx.label}</div>
                          <div className="text-[9px] text-white/45">{new Date(tx.at).toLocaleTimeString()}</div>
                        </div>
                        <span
                          className={`text-xs font-black tabular-nums shrink-0 ${
                            tx.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {tx.amount >= 0 ? `+$${tx.amount.toLocaleString()}` : `-$${Math.abs(tx.amount).toLocaleString()}`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* VEHICLES APP (50 Cars + 20 Bikes) */}
          {app === 'vehicles' && (
            <div className="flex flex-col gap-3">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setVehTab('car');
                    setSelectedVehId(CARS_CATALOG[0].id);
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${vehTab === 'car' ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}
                >
                  <Car className="w-4 h-4" /> Cars ({CARS_CATALOG.length})
                </button>
                <button
                  onClick={() => {
                    setVehTab('bike');
                    setSelectedVehId(BIKES_CATALOG[0].id);
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${vehTab === 'bike' ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}
                >
                  <Bike className="w-4 h-4" /> Bikes ({BIKES_CATALOG.length})
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-white/45" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search BMW, Bugatti, Maruti, Pulsar..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-white/8 border border-white/15 text-white outline-none focus:border-amber-400"
                />
              </div>

              <div className="p-3 rounded-2xl bg-white/6 border border-amber-400/35 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-extrabold text-amber-200">{activeVehSpec.brand} {activeVehSpec.name}</div>
                    <div className="text-[11px] text-white/70">
                      Top {Math.round(activeVehSpec.maxSpeed * 3.6)} km/h · {isOwned ? 'Owned' : `$${activeVehSpec.price.toLocaleString()}`}
                    </div>
                  </div>
                  <button
                    onClick={() => engine?.buyAndSpawnVehicle(vehTab, activeVehSpec.id)}
                    className="px-4 py-2 rounded-xl text-xs font-black uppercase bg-amber-400 text-black hover:bg-amber-300 cursor-pointer"
                  >
                    {isOwned ? 'Spawn' : 'Buy & Spawn'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-white/60 mr-1">Paint</span>
                  {PAINT_SWATCHES.map((col) => (
                    <button
                      key={col}
                      onClick={() => engine?.customizeVehicle(activeVehSpec.id, { color: col })}
                      className="w-5 h-5 rounded-full cursor-pointer"
                      style={{
                        backgroundColor: col,
                        border: activeCustom.color === col ? '2px solid #fff' : '1px solid rgba(255,255,255,0.25)',
                      }}
                    />
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold text-white/60">Neon</span>
                    {NEON_SWATCHES.map((nc) => (
                      <button
                        key={nc}
                        onClick={() => engine?.customizeVehicle(activeVehSpec.id, { neonColor: nc })}
                        className="w-4 h-4 rounded-full cursor-pointer"
                        style={{
                          backgroundColor: nc === 'none' ? '#27272a' : nc,
                          border: activeCustom.neonColor === nc ? '2px solid #fff' : '1px solid rgba(255,255,255,0.2)',
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => engine?.customizeVehicle(activeVehSpec.id, { engineLevel: (activeCustom.engineLevel % 3) + 1 })}
                      className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-bold text-amber-200 cursor-pointer"
                    >
                      ENG Lv.{activeCustom.engineLevel}
                    </button>
                    {vehTab === 'car' && (
                      <button
                        onClick={() => engine?.customizeVehicle(activeVehSpec.id, { spoiler: !activeCustom.spoiler })}
                        className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-bold text-white cursor-pointer"
                      >
                        Wing {activeCustom.spoiler ? 'ON' : 'OFF'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 max-h-[240px] overflow-y-auto pr-1">
                {(vehTab === 'car' ? filteredCars : filteredBikes).map((v) => {
                  const owned = ownedList.includes(v.id);
                  const sel = v.id === activeVehSpec.id;
                  return (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVehId(v.id)}
                      className="w-full px-3 py-2 rounded-xl flex items-center justify-between text-left border cursor-pointer"
                      style={{
                        backgroundColor: sel ? 'rgba(212,175,55,0.22)' : 'rgba(255,255,255,0.04)',
                        borderColor: sel ? '#facc15' : 'rgba(255,255,255,0.1)',
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: v.defaultColor, border: '1px solid rgba(255,255,255,0.35)' }} />
                        <div>
                          <div className="text-xs font-bold text-white">{v.brand} {v.name}</div>
                          <div className="text-[10px] text-white/55 capitalize">{v.archetype} · {Math.round(v.maxSpeed * 3.6)} km/h</div>
                        </div>
                      </div>
                      <span className={`text-[10px] font-extrabold ${owned ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {owned ? 'OWNED' : `$${v.price.toLocaleString()}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* CHARACTER APP */}
          {app === 'character' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => engine?.switchCharacter('sheru')}
                  className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${snap.activeCharacter === 'sheru' ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}
                >
                  Sheru Bhai
                </button>
                <button
                  onClick={() => engine?.switchCharacter('tigeren')}
                  className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${snap.activeCharacter === 'tigeren' ? 'bg-sky-400 text-black' : 'bg-white/10 text-white'}`}
                >
                  Tigeren (Son)
                </button>
              </div>
              <div className="text-[11px] font-bold text-white/65 uppercase tracking-wider">Outfits</div>
              <div className="grid grid-cols-2 gap-2">
                {OUTFITS_CATALOG.map((o) => {
                  const active = snap.outfitId === o.id;
                  return (
                    <button
                      key={o.id}
                      onClick={() => engine?.applyOutfit(o.id)}
                      className="p-2.5 rounded-xl border text-left flex items-center gap-2 cursor-pointer"
                      style={{
                        backgroundColor: active ? 'rgba(212,175,55,0.22)' : 'rgba(255,255,255,0.05)',
                        borderColor: active ? '#facc15' : 'rgba(255,255,255,0.12)',
                      }}
                    >
                      <span className="w-6 h-6 rounded-full shrink-0" style={{ backgroundColor: o.primary, border: `2px solid ${o.accent}` }} />
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-white truncate">{o.name}</div>
                        <div className="text-[9px] text-white/55">{o.category}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {snap.activeCharacter === 'sheru' && (
                <>
                  <div className="text-[11px] font-bold text-white/65 uppercase tracking-wider">Sunglasses</div>
                  <div className="grid grid-cols-2 gap-2">
                    {SHADES_CATALOG.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => engine?.applyOutfit(snap.outfitId, s.id)}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold border cursor-pointer ${snap.shadesId === s.id ? 'border-amber-400 bg-amber-400/20 text-amber-200' : 'border-white/12 bg-white/5 text-white/80'}`}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button
                onClick={() => engine?.setPhase('wardrobe')}
                className="w-full py-2.5 rounded-xl bg-amber-400 text-black text-xs font-extrabold uppercase cursor-pointer"
              >
                Open 3D Dressing Room Preview
              </button>
            </div>
          )}

          {/* MAP APP */}
          {app === 'map' && (
            <div className="flex flex-col gap-2">
              {DELHI_POIS.map((poi) => {
                const isWp = snap.waypointId === poi.id;
                return (
                  <div key={poi.id} className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: poi.color }} />
                      <div>
                        <div className="text-xs font-bold text-white">{poi.name}</div>
                        <div className="text-[10px] text-white/50 capitalize">{poi.kind}</div>
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => {
                          engine?.setWaypoint(isWp ? null : poi.id);
                          onClose();
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${isWp ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}
                      >
                        <Navigation className="w-3 h-3" /> {isWp ? 'Clear' : 'GPS'}
                      </button>
                      <button
                        onClick={() => engine?.fastTravel(poi.id)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 text-[10px] font-bold cursor-pointer"
                      >
                        Go
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* GARAGE APP */}
          {app === 'garage' && (
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-bold text-white/65 uppercase">Owned Cars ({snap.ownedCars.length})</div>
              {snap.ownedCars.map((id) => {
                const c = CARS_CATALOG.find((x) => x.id === id);
                if (!c) return null;
                return (
                  <div key={id} className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <div className="text-xs font-bold text-white">{c.brand} {c.name}</div>
                    <button onClick={() => engine?.buyAndSpawnVehicle('car', id)} className="px-3 py-1 rounded-lg bg-amber-400 text-black text-[10px] font-extrabold cursor-pointer">
                      Retrieve
                    </button>
                  </div>
                );
              })}
              <div className="text-[11px] font-bold text-white/65 uppercase mt-2">Owned Bikes ({snap.ownedBikes.length})</div>
              {snap.ownedBikes.map((id) => {
                const b = BIKES_CATALOG.find((x) => x.id === id);
                if (!b) return null;
                return (
                  <div key={id} className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <div className="text-xs font-bold text-white">{b.brand} {b.name}</div>
                    <button onClick={() => engine?.buyAndSpawnVehicle('bike', id)} className="px-3 py-1 rounded-lg bg-amber-400 text-black text-[10px] font-extrabold cursor-pointer">
                      Retrieve
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* HELICOPTER APP */}
          {app === 'heli' && (
            <div className="flex flex-col gap-2.5">
              {HELIS_CATALOG.map((h) => {
                const owned = snap.ownedHelis.includes(h.id);
                return (
                  <div key={h.id} className="p-3 rounded-2xl bg-white/6 border border-cyan-400/35 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-extrabold text-cyan-200">{h.name}</div>
                        <div className="text-[11px] text-white/65">{h.brand} · Max {Math.round(h.maxSpeed * 3.6)} km/h</div>
                      </div>
                      <button
                        onClick={() => engine?.buyAndSpawnVehicle('heli', h.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-cyan-400 text-black text-xs font-extrabold cursor-pointer"
                      >
                        {owned ? 'Spawn' : `$${h.price.toLocaleString()}`}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-white/55 mr-1">Paint</span>
                      {PAINT_SWATCHES.slice(0, 7).map((col) => (
                        <button
                          key={col}
                          onClick={() => engine?.customizeVehicle(h.id, { color: col })}
                          className="w-5 h-5 rounded-full cursor-pointer border border-white/25"
                          style={{ backgroundColor: col }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SETTINGS + WEATHER + GLB LOADER */}
          {app === 'settings' && (
            <div className="flex flex-col gap-3">
              <div>
                <div className="text-[11px] font-bold text-white/65 uppercase mb-1.5">Graphics Quality</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => engine?.updateSettings({ graphics: g })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${snap.settings.graphics === g ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-white/65 uppercase mb-1.5">
                  Day / Dusk / Night (7m / 3m / 10m Cycle)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['day', 'dusk', 'night'] as TimePreset[]).map((tp) => (
                    <button
                      key={tp}
                      onClick={() => engine?.updateSettings({ timePreset: tp })}
                      className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${snap.settings.timePreset === tp ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}
                    >
                      {tp}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => engine?.toggleRain()}
                className={`w-full py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 border cursor-pointer ${
                  snap.isRaining
                    ? 'bg-sky-400/25 border-sky-400 text-sky-200'
                    : 'bg-white/8 border-white/15 text-white/85'
                }`}
              >
                <CloudRain className="w-4 h-4" />
                {snap.isRaining ? 'Stop Delhi Rain' : 'Trigger Delhi Rain (Max 5m)'}
              </button>

              <label className="flex items-center justify-between text-xs font-semibold text-white/85">
                <span>Auto Day/Night Cycle</span>
                <input
                  type="checkbox"
                  checked={snap.settings.autoCycleTime}
                  onChange={(e) => engine?.updateSettings({ autoCycleTime: e.target.checked })}
                  className="accent-amber-400 w-4 h-4"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-white/75">SFX Volume ({Math.round(snap.settings.sfxVolume * 100)}%)</span>
                <input type="range" min="0" max="1" step="0.05" value={snap.settings.sfxVolume} onChange={(e) => engine?.updateSettings({ sfxVolume: Number(e.target.value) })} className="accent-amber-400" />
              </label>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-white/75">Music Volume ({Math.round(snap.settings.musicVolume * 100)}%)</span>
                <input type="range" min="0" max="1" step="0.05" value={snap.settings.musicVolume} onChange={(e) => engine?.updateSettings({ musicVolume: Number(e.target.value) })} className="accent-amber-400" />
              </label>

              <div className="p-3 rounded-2xl bg-white/5 border border-white/12 flex flex-col gap-2">
                <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Import Custom 3D .GLB Assets
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                  <label className="py-1.5 px-2 rounded-lg bg-white/10 text-center font-bold cursor-pointer hover:bg-white/20">
                    Delhi GLB
                    <input type="file" accept=".glb,.gltf" className="hidden" onChange={(e) => handleGlbUpload('map', e)} />
                  </label>
                  <label className="py-1.5 px-2 rounded-lg bg-white/10 text-center font-bold cursor-pointer hover:bg-white/20">
                    Sheru GLB
                    <input type="file" accept=".glb,.gltf" className="hidden" onChange={(e) => handleGlbUpload('sheru', e)} />
                  </label>
                  <label className="py-1.5 px-2 rounded-lg bg-white/10 text-center font-bold cursor-pointer hover:bg-white/20">
                    Tigeren GLB
                    <input type="file" accept=".glb,.gltf" className="hidden" onChange={(e) => handleGlbUpload('tigeren', e)} />
                  </label>
                </div>
              </div>

              <div className="flex gap-2">
                <button onClick={() => engine?.persist()} className="flex-1 py-2 rounded-xl bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
                  <Check className="w-3.5 h-3.5" /> Save Game
                </button>
                <button onClick={() => engine?.resetProgress()} className="flex-1 py-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer">
                  Reset Data
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
