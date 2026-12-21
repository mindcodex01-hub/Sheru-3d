import { Backpack, X } from 'lucide-react';
import { WEAPONS_CATALOG } from '../game/catalog';

interface Props {
  activeSlots: number[]; // max 3 active guns
  backpackCount: number;
  equippedIndex: number;
  onSelect: (index: number) => void;
  onOpenBackpack: () => void;
  onClose: () => void;
}

function GunSilhouette({ category, color }: { category: string; color: string }) {
  return (
    <svg width="46" height="24" viewBox="0 0 64 32" fill="none">
      {category === 'pistol' && (
        <path d="M10 10H48V18H26L22 28H14L17 18H10V10Z" fill={color} stroke="#fff" strokeWidth="1.5" />
      )}
      {category === 'smg' && (
        <path d="M6 12H46L50 15V19H30L28 29H22L24 19H16L13 26H8L11 19H6V12Z" fill={color} stroke="#fff" strokeWidth="1.5" />
      )}
      {category === 'rifle' && (
        <path d="M4 12H18V10H44V12H60V16H34L30 27H24L27 16H16L11 23H5L8 16H4V12Z" fill={color} stroke="#fff" strokeWidth="1.4" />
      )}
      {category === 'shotgun' && (
        <path d="M4 14L18 11H58V16H26L14 23H5L10 16H4V14Z" fill={color} stroke="#fff" strokeWidth="1.5" />
      )}
      {category === 'sniper' && (
        <path d="M2 14H20V9H38V14H62V17H28L12 24H4L10 17H2V14Z" fill={color} stroke="#fff" strokeWidth="1.4" />
      )}
      {category === 'heavy' && (
        <path d="M6 10H36V8H60V20H36V18H28V26H16V18H6V10Z" fill={color} stroke="#fff" strokeWidth="1.4" />
      )}
    </svg>
  );
}

export function WeaponWheel({ activeSlots, backpackCount, equippedIndex, onSelect, onOpenBackpack, onClose }: Props) {
  const radius = 104;
  // Exact 3 radial quick-slots positioned cleanly at 120° intervals
  const slotAngles = [-90, 30, 150];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center pointer-events-auto"
      style={{ backgroundColor: 'rgba(6, 10, 16, 0.56)' }}
      onClick={onClose}
    >
      <div
        className="relative w-[290px] h-[290px] rounded-full flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            border: '2px solid rgba(212, 175, 55, 0.5)',
            background: 'radial-gradient(circle, rgba(15,20,28,0.86) 30%, rgba(8,12,18,0.5) 100%)',
          }}
        />

        {[0, 1, 2].map((slotIdx) => {
          const weaponIdx = activeSlots[slotIdx];
          const w = weaponIdx !== undefined ? WEAPONS_CATALOG[weaponIdx] : null;
          const angle = (slotAngles[slotIdx] * Math.PI) / 180;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          const active = weaponIdx !== undefined && weaponIdx === equippedIndex;

          return (
            <button
              key={slotIdx}
              onClick={() => (w ? onSelect(weaponIdx) : onClose())}
              className="absolute w-[92px] h-[92px] rounded-full flex flex-col items-center justify-center gap-0.5 transition-transform hover:scale-108 active:scale-95 cursor-pointer"
              style={{
                left: `calc(50% + ${x}px - 46px)`,
                top: `calc(50% + ${y}px - 46px)`,
                backgroundColor: active ? 'rgba(212, 175, 55, 0.4)' : 'rgba(14, 18, 26, 0.92)',
                border: active ? '2px solid #facc15' : '1.5px solid rgba(255,255,255,0.26)',
              }}
            >
              {w ? (
                <>
                  <GunSilhouette category={w.category} color={w.color} />
                  <span className="text-[11px] font-bold text-white leading-tight">{w.shortName}</span>
                  <span className="text-[9px] text-amber-200/85">{w.ammoType}</span>
                </>
              ) : (
                <span className="text-[10px] font-semibold text-white/45">Slot {slotIdx + 1}</span>
              )}
            </button>
          );
        })}

        {/* Center Disarm / Close */}
        <button
          onClick={() => (equippedIndex >= 0 ? onSelect(-1) : onClose())}
          className="relative z-10 w-[76px] h-[76px] rounded-full flex flex-col items-center justify-center gap-0.5 hud-btn cursor-pointer"
          style={{ borderColor: 'rgba(212,175,55,0.65)' }}
        >
          <X className="w-5 h-5 text-amber-300" />
          <span className="text-[9px] font-bold uppercase tracking-wider text-amber-200">
            {equippedIndex >= 0 ? 'Disarm' : 'Close'}
          </span>
        </button>

        {/* Backpack Stash Quick Button below wheel */}
        <button
          onClick={onOpenBackpack}
          className="absolute -bottom-14 flex items-center gap-2 px-4 py-2 rounded-full hud-btn border-amber-400/60 cursor-pointer"
        >
          <Backpack className="w-4 h-4 text-amber-300" />
          <span className="text-xs font-extrabold text-amber-100">
            Backpack ({backpackCount})
          </span>
        </button>
      </div>
    </div>
  );
}
