interface Props {
  onPlay: () => void;
}

export function TitleScreen({ onPlay }: Props) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-8 pointer-events-none">
      {/* Subtle dark edge vignette without blur over WebGL */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(10,14,20,0.08) 38%, rgba(10,14,20,0.68) 100%)',
        }}
      />

      {/* Top Left Emblem */}
      <div className="relative z-10 flex items-start justify-between">
        <div className="flex flex-col gap-1">
          <svg
            width="360"
            height="92"
            viewBox="0 0 360 92"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="Sheru Bhai"
            className="max-w-[78vw] drop-shadow-[0_6px_18px_rgba(0,0,0,0.75)]"
          >
            <defs>
              <linearGradient id="sbGold" x1="0" y1="0" x2="360" y2="92" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#fff3c4" />
                <stop offset="48%" stopColor="#d4af37" />
                <stop offset="100%" stopColor="#9c7216" />
              </linearGradient>
            </defs>
            {/* Lion Crown Icon */}
            <path
              d="M12 52L18 22L31 35L40 16L49 35L62 22L68 52H12Z"
              fill="url(#sbGold)"
              stroke="#1a1408"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect x="14" y="56" width="52" height="7" rx="3.5" fill="url(#sbGold)" stroke="#1a1408" strokeWidth="2" />
            <text
              x="80"
              y="50"
              fontFamily="Georgia, serif"
              fontWeight="900"
              fontSize="44"
              letterSpacing="2"
              fill="url(#sbGold)"
              stroke="#1a1408"
              strokeWidth="2"
            >
              SHERU BHAI
            </text>
            <text
              x="83"
              y="76"
              fontFamily="-apple-system, BlinkMacSystemFont, sans-serif"
              fontWeight="700"
              fontSize="14"
              letterSpacing="5.5"
              fill="#f8f4e8"
            >
              DELHI OPEN WORLD 3D
            </text>
          </svg>
        </div>
      </div>

      {/* Bottom Center Start CTA & Flat Control Hint */}
      <div className="relative z-10 flex flex-col items-center gap-4 pb-2 pointer-events-auto">
        <button
          onClick={onPlay}
          className="px-14 py-4 rounded-full text-lg font-extrabold tracking-[0.22em] uppercase transition-transform active:scale-95 hover:scale-105 cursor-pointer"
          style={{
            background: 'linear-gradient(135deg, #f5d878 0%, #c99a20 100%)',
            color: '#141008',
            border: '2px solid rgba(255,248,220,0.85)',
            boxShadow: '0 10px 28px rgba(0,0,0,0.55)',
          }}
        >
          Play
        </button>
        <p className="text-xs sm:text-sm font-medium tracking-wider text-white/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] text-center">
          WASD Move · Shift Run · Space Jump · E Drive/Interact · Tab Guns · P Phone · Esc Pause
        </p>
      </div>
    </div>
  );
}
