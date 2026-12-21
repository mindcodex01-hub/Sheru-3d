import { Backpack, X } from 'lucide-react';
import { WEAPONS_CATALOG } from '../game/catalog';
import { SheruGameEngine } from '../game/engine';
import { HudSnapshot } from '../game/types';

interface Props {
  snap: HudSnapshot;
  engine: SheruGameEngine | null;
  onClose: () => void;
}

export function BackpackModal({ snap, engine, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(6, 10, 16, 0.7)' }}
      onClick={onClose}
    >
      <div className="w-full max-w-[460px] rounded-3xl hud-panel p-5 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Backpack className="w-5 h-5 text-amber-300" />
            <span className="text-base font-black text-amber-200">Weapon Backpack Stash</span>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="text-[11px] font-bold uppercase text-white/60">Active Quick-Slots (Radial Wheel — Max 3)</div>
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((slotIdx) => {
            const wIdx = snap.activeGunSlots[slotIdx];
            const w = wIdx !== undefined ? WEAPONS_CATALOG[wIdx] : null;
            return (
              <div key={slotIdx} className="p-2.5 rounded-xl bg-amber-400/12 border border-amber-400/40 text-center">
                <div className="text-[9px] text-amber-300 font-bold uppercase">Slot {slotIdx + 1}</div>
                <div className="text-xs font-extrabold text-white mt-0.5">{w ? w.shortName : 'Empty'}</div>
              </div>
            );
          })}
        </div>

        <div className="text-[11px] font-bold uppercase text-white/60">Stashed Guns ({snap.backpackGuns.length})</div>
        {snap.backpackGuns.length === 0 ? (
          <div className="p-4 rounded-xl bg-white/5 text-center text-xs text-white/60">
            Extra guns you purchase beyond 3 active slots are stored here.
          </div>
        ) : (
          <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto">
            {snap.backpackGuns.map((wIdx) => {
              const w = WEAPONS_CATALOG[wIdx];
              return (
                <div key={wIdx} className="p-2.5 rounded-xl bg-white/6 border border-white/12 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">{w.name}</div>
                    <div className="text-[10px] text-white/60">DMG {w.damage} · {w.ammoType}</div>
                  </div>
                  <div className="flex gap-1">
                    {[0, 1, 2].map((s) => (
                      <button
                        key={s}
                        onClick={() => engine?.swapBackpackGunToSlot(s, wIdx)}
                        className="px-2 py-1 rounded-lg bg-amber-400 text-black text-[10px] font-black cursor-pointer hover:bg-amber-300"
                      >
                        S{s + 1}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
