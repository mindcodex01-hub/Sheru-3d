import { useState } from 'react';
import { Backpack, Check, Crosshair, X } from 'lucide-react';
import { WEAPONS_CATALOG } from '../game/catalog';
import { SheruGameEngine } from '../game/engine';
import { HudSnapshot } from '../game/types';

interface Props {
  snap: HudSnapshot;
  engine: SheruGameEngine | null;
  onClose: () => void;
}

export function GunShopModal({ snap, engine, onClose }: Props) {
  const [selectedIdx, setSelectedIdx] = useState(4);
  const spec = WEAPONS_CATALOG[selectedIdx];
  const isOwned = snap.ownedGuns.includes(selectedIdx);
  const inQuickSlot = snap.activeGunSlots.includes(selectedIdx);
  const inBackpack = snap.backpackGuns.includes(selectedIdx);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(6, 10, 16, 0.72)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-[660px] max-h-[88vh] rounded-3xl hud-panel flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Shopkeeper Arjun Greeting */}
        <div className="px-5 py-4 border-b border-white/12 flex items-center justify-between bg-[#19120b]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center">
              <Crosshair className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="text-sm font-black tracking-wide text-amber-300">ROYAL ARMS · LUXURY GUN SHOP</div>
              <div className="text-xs text-white/80">
                Arjun (Shopkeeper): &ldquo;Namaste Sheru Bhai! Which weapon are you buying today?&rdquo;
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-extrabold text-amber-300 tabular-nums">
              {snap.unlimitedMoney ? '∞ Unlimited' : `$${snap.cash.toLocaleString()}`}
            </span>
            <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Wall-Mounted Weapon Display Grid */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {WEAPONS_CATALOG.map((w, idx) => {
            const owned = snap.ownedGuns.includes(idx);
            const active = idx === selectedIdx;
            const slotNum = snap.activeGunSlots.indexOf(idx);
            return (
              <button
                key={w.id}
                onClick={() => setSelectedIdx(idx)}
                className="p-3 rounded-2xl border text-left flex flex-col gap-1.5 cursor-pointer transition-transform hover:scale-[1.02]"
                style={{
                  backgroundColor: active ? 'rgba(212,175,55,0.22)' : 'rgba(255,255,255,0.04)',
                  borderColor: active ? '#facc15' : 'rgba(255,255,255,0.12)',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white">{w.name}</span>
                  {owned && <Check className="w-3.5 h-3.5 text-emerald-300" />}
                </div>
                <div className="text-[10px] text-white/60">
                  DMG {w.damage} · {w.ammoType} · Mag {w.magSize}
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[11px] font-black text-amber-300 tabular-nums">
                    {w.price === 0 ? 'Starter' : `$${w.price.toLocaleString()}`}
                  </span>
                  <span className="text-[9px] font-bold uppercase text-white/65">
                    {slotNum >= 0 ? `Slot ${slotNum + 1}` : snap.backpackGuns.includes(idx) ? 'Backpack' : w.category}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Weapon Confirm Footer */}
        <div className="px-5 py-3.5 border-t border-white/12 bg-black/40 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm font-extrabold text-amber-200">{spec.name}</div>
            <div className="text-[11px] text-white/70">
              {spec.ammoType} · Damage {spec.damage} · Mag {spec.magSize} · {inQuickSlot ? 'Active in Quick-Slot' : inBackpack ? 'Stored in Backpack' : snap.activeGunSlots.length >= 3 ? '3 Quick-Slots full → routes to Backpack' : 'Routes to Radial Quick-Slot'}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => engine?.setPhase('backpack')}
              className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/18 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Backpack className="w-4 h-4 text-amber-300" /> Stash ({snap.backpackGuns.length})
            </button>
            <button
              onClick={() => engine?.buyWeapon(selectedIdx)}
              className="px-5 py-2 rounded-xl bg-amber-400 text-black text-xs font-black uppercase tracking-wider cursor-pointer hover:bg-amber-300"
            >
              {isOwned ? 'Equip Gun' : `Confirm Buy · $${spec.price.toLocaleString()}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
