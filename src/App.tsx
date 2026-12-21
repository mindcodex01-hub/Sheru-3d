import { Component, ErrorInfo, ReactNode, useEffect, useRef, useState } from 'react';
import { BackpackModal } from './components/BackpackModal';
import { DefeatModal } from './components/DefeatModal';
import { GunShopModal } from './components/GunShopModal';
import { HudOverlay } from './components/HudOverlay';
import { PauseModal } from './components/PauseModal';
import { SmartphoneModal } from './components/SmartphoneModal';
import { TitleScreen } from './components/TitleScreen';
import { WardrobeModal } from './components/WardrobeModal';
import { WeaponWheel } from './components/WeaponWheel';
import { SheruGameEngine } from './game/engine';
import { HudSnapshot } from './game/types';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class GameErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error handled cleanly via fallback UI without noisy console output
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-[#0b1118] flex items-center justify-center p-6 text-center">
          <div className="max-w-[380px] rounded-3xl hud-panel p-6 flex flex-col gap-3">
            <div className="text-lg font-black text-amber-300">Unable to Start 3D Engine</div>
            <p className="text-xs text-white/75">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black uppercase cursor-pointer"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<SheruGameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    try {
      const engine = new SheruGameEngine(el, (nextSnap) => {
        setSnap(nextSnap);
      });
      engineRef.current = engine;
      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'WebGL initialization failed.');
    }
  }, []);

  if (bootError) {
    return (
      <div className="w-screen h-screen bg-[#0b1118] flex items-center justify-center p-6 text-center">
        <div className="max-w-[380px] rounded-3xl hud-panel p-6 flex flex-col gap-3">
          <div className="text-lg font-black text-amber-300">WebGL Unavailable</div>
          <p className="text-xs text-white/75">{bootError}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black uppercase cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <GameErrorBoundary>
      <div className="relative w-screen h-screen overflow-hidden bg-[#0b1118]">
        {/* Isolated stable WebGL canvas container (never re-rendered by HUD state) */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {/* Subtle red perimeter damage flash overlay */}
        {snap && snap.damageFlash > 0.02 && (
          <div
            className="fixed inset-0 z-10 pointer-events-none"
            style={{
              boxShadow: 'inset 0 0 90px 28px rgba(220, 38, 38, 0.72)',
              opacity: snap.damageFlash,
            }}
          />
        )}

        {/* Title Screen */}
        {snap?.phase === 'title' && (
          <TitleScreen onPlay={() => engineRef.current?.startGame()} />
        )}

        {/* Active Gameplay HUD */}
        {snap && (snap.phase === 'playing' || snap.phase === 'wardrobe') && (
          <HudOverlay snap={snap} engine={engineRef.current} />
        )}

        {/* 3-Active-Slot Circular Quick-Slot Weapon Wheel */}
        {snap?.phase === 'playing' && snap.weaponWheelOpen && (
          <WeaponWheel
            activeSlots={snap.activeGunSlots}
            backpackCount={snap.backpackGuns.length}
            equippedIndex={snap.equippedWeaponIndex}
            onSelect={(idx) => engineRef.current?.equipWeapon(idx)}
            onOpenBackpack={() => engineRef.current?.setPhase('backpack')}
            onClose={() => engineRef.current?.toggleWeaponWheel(false)}
          />
        )}

        {/* Royal Arms Luxury Gun Shop */}
        {snap?.phase === 'gunshop' && (
          <GunShopModal
            snap={snap}
            engine={engineRef.current}
            onClose={() => engineRef.current?.setPhase('playing')}
          />
        )}

        {/* Weapon Backpack Stash */}
        {snap?.phase === 'backpack' && (
          <BackpackModal
            snap={snap}
            engine={engineRef.current}
            onClose={() => engineRef.current?.setPhase('playing')}
          />
        )}

        {/* Smartphone Customization OS & Sheru Bank */}
        {snap?.phase === 'phone' && (
          <SmartphoneModal
            snap={snap}
            engine={engineRef.current}
            onClose={() => engineRef.current?.setPhase('playing')}
          />
        )}

        {/* Mansion Dressing Room */}
        {snap?.phase === 'wardrobe' && (
          <WardrobeModal
            snap={snap}
            engine={engineRef.current}
            onClose={() => engineRef.current?.setPhase('playing')}
          />
        )}

        {/* Pause Modal */}
        {snap?.phase === 'paused' && (
          <PauseModal
            snap={snap}
            engine={engineRef.current}
            onResume={() => engineRef.current?.setPhase('playing')}
          />
        )}

        {/* Defeat / Respawn Overlay (0 HP / 200 cumulative damage) */}
        {snap?.phase === 'defeated' && (
          <DefeatModal
            snap={snap}
            onRespawn={() => engineRef.current?.respawnAtMansion()}
          />
        )}

        {/* Soft Rotate-to-Landscape Hint for narrow portrait phones */}
        <div className="portrait-warning fixed inset-0 z-50 flex-col items-center justify-center p-6 text-center bg-[#0b1118]/95">
          <div className="text-xl font-black text-amber-300 mb-2">Rotate to Landscape</div>
          <p className="text-xs text-white/75 max-w-[260px]">
            Sheru Bhai: Delhi Open World 3D plays best in 16:9 horizontal orientation.
          </p>
        </div>
      </div>
    </GameErrorBoundary>
  );
}
