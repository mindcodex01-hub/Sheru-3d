import { Play, Save, Shirt, Users } from 'lucide-react';
import { SheruGameEngine } from '../game/engine';
import { HudSnapshot } from '../game/types';

interface Props {
  snap: HudSnapshot;
  engine: SheruGameEngine | null;
  onResume: () => void;
}

export function PauseModal({ snap, engine, onResume }: Props) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(6, 10, 16, 0.68)' }}
    >
      <div className="w-full max-w-[360px] rounded-3xl hud-panel p-6 flex flex-col gap-4">
        <div className="text-center">
          <div className="text-2xl font-black tracking-wide text-amber-300">PAUSED</div>
          <div className="text-xs text-white/65 mt-0.5 tabular-nums">
            Cash ${snap.cash.toLocaleString()} · Score {snap.score.toLocaleString()} · Targets {snap.targetsHit}
          </div>
        </div>

        <button
          onClick={onResume}
          className="w-full py-3 rounded-2xl bg-amber-400 text-black font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer hover:bg-amber-300"
        >
          <Play className="w-4 h-4 fill-current" /> Resume Delhi
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              engine?.switchCharacter(snap.activeCharacter === 'sheru' ? 'tigeren' : 'sheru');
              onResume();
            }}
            className="py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-white/15"
          >
            <Users className="w-4 h-4 text-sky-300" />
            {snap.activeCharacter === 'sheru' ? 'Play Tigeren' : 'Play Sheru'}
          </button>
          <button
            onClick={() => engine?.setPhase('wardrobe')}
            className="py-2.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-white/15"
          >
            <Shirt className="w-4 h-4 text-amber-300" /> Wardrobe
          </button>
        </div>

        <button
          onClick={() => {
            engine?.persist();
            onResume();
          }}
          className="w-full py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4" /> Save Progress
        </button>

        <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-white/75 leading-relaxed">
          <span className="font-bold text-amber-200">Backend &amp; Offline Sync Ready:</span> Progress and Sheru Bank ledger sync to <code className="text-amber-300">/api/*</code> with automatic <code className="text-amber-300">localStorage</code> fallback. Android APK &amp; HopWeb guide in <code className="text-amber-300">/SheruBhai3D/</code>.
        </div>

        <div className="text-[10px] text-center text-white/50">
          WASD Move · Shift Sprint · Space Jump · E Interact · G Toss Cash · B Backpack · Tab Weapons · R Reload · P Phone · C Camera
        </div>
      </div>
    </div>
  );
}
