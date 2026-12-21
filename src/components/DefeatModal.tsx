import { RotateCcw } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface Props {
  snap: HudSnapshot;
  onRespawn: () => void;
}

export function DefeatModal({ snap, onRespawn }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 pointer-events-auto"
      style={{ backgroundColor: 'rgba(38, 6, 10, 0.78)' }}
    >
      <div className="max-w-[380px] w-full rounded-3xl hud-panel p-7 text-center flex flex-col items-center gap-4 border-rose-500/60">
        <div className="text-4xl font-black tracking-[0.18em] text-rose-400 uppercase">Defeated</div>
        <p className="text-xs text-white/80 leading-relaxed">
          Cumulative damage reached <span className="font-bold text-rose-300 tabular-nums">{snap.totalDamageTaken} / {snap.maxHealth} HP</span>.
        </p>
        <div className="w-full grid grid-cols-2 gap-2 text-xs">
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
            <div className="text-white/55 text-[10px]">Day Reached</div>
            <div className="font-extrabold text-amber-300 tabular-nums">Day {snap.dayCount}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
            <div className="text-white/55 text-[10px]">Bank Balance</div>
            <div className="font-extrabold text-emerald-300 tabular-nums">
              {snap.unlimitedMoney ? '∞' : `$${snap.cash.toLocaleString()}`}
            </div>
          </div>
        </div>
        <button
          onClick={onRespawn}
          className="w-full py-3 rounded-2xl bg-amber-400 text-black font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:bg-amber-300"
        >
          <RotateCcw className="w-4 h-4" /> Respawn at Mansion
        </button>
      </div>
    </div>
  );
}
