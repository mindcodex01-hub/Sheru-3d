import { Check, Shirt, X } from 'lucide-react';
import { OUTFITS_CATALOG, PAINT_SWATCHES, SHADES_CATALOG } from '../game/catalog';
import { SheruGameEngine } from '../game/engine';
import { HudSnapshot } from '../game/types';

interface Props {
  snap: HudSnapshot;
  engine: SheruGameEngine | null;
  onClose: () => void;
}

export function WardrobeModal({ snap, engine, onClose }: Props) {
  return (
    <div className="fixed inset-y-4 right-4 z-40 w-[300px] sm:w-[320px] rounded-2xl hud-panel flex flex-col overflow-hidden pointer-events-auto">
      <div className="px-4 py-3 border-b border-white/12 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shirt className="w-4 h-4 text-amber-300" />
          <span className="text-sm font-extrabold tracking-wide text-amber-200">Dressing Room</span>
        </div>
        <button onClick={onClose} className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3">
        <p className="text-[11px] text-white/65">
          Preview outfits live in 3D. Drag the scene to spin {snap.activeCharacter === 'sheru' ? 'Sheru Bhai' : 'Tigeren'}.
        </p>

        <div className="flex flex-col gap-1.5">
          {OUTFITS_CATALOG.map((o) => {
            const active = snap.outfitId === o.id;
            return (
              <button
                key={o.id}
                onClick={() => engine?.applyOutfit(o.id)}
                className="p-2.5 rounded-xl border flex items-center justify-between cursor-pointer text-left"
                style={{
                  backgroundColor: active ? 'rgba(212,175,55,0.24)' : 'rgba(255,255,255,0.04)',
                  borderColor: active ? '#facc15' : 'rgba(255,255,255,0.12)',
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full shrink-0" style={{ backgroundColor: o.primary, border: `2px solid ${o.accent}` }} />
                  <div>
                    <div className="text-xs font-bold text-white">{o.name}</div>
                    <div className="text-[10px] text-white/55">{o.category}</div>
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-amber-300" />}
              </button>
            );
          })}
        </div>

        {snap.activeCharacter === 'sheru' && (
          <>
            <div className="text-[11px] font-bold text-white/65 uppercase tracking-wider mt-1">Sunglasses</div>
            <div className="grid grid-cols-2 gap-1.5">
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

        <div className="text-[11px] font-bold text-white/65 uppercase tracking-wider mt-1">Shoes Accent</div>
        <div className="flex flex-wrap gap-1.5">
          {PAINT_SWATCHES.slice(0, 8).map((col) => (
            <button
              key={col}
              onClick={() => engine?.applyOutfit(snap.outfitId, undefined, col)}
              className="w-6 h-6 rounded-full cursor-pointer"
              style={{
                backgroundColor: col,
                border: snap.shoeColor === col ? '2px solid #fff' : '1px solid rgba(255,255,255,0.25)',
              }}
            />
          ))}
        </div>
      </div>

      <div className="p-3 border-t border-white/12">
        <button
          onClick={() => {
            engine?.persist();
            onClose();
          }}
          className="w-full py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black uppercase tracking-wider cursor-pointer hover:bg-amber-300"
        >
          Apply & Save Outfit
        </button>
      </div>
    </div>
  );
}
