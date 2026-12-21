import { useEffect, useRef, useState } from 'react';
import { Navigation } from 'lucide-react';
import { DELHI_POIS } from '../game/catalog';
import { HudSnapshot } from '../game/types';

interface Props {
  snap: HudSnapshot;
  onSelectDestination: (x: number, z: number, label: string) => void;
  onClearRoute: () => void;
}

export function MinimapRadar({ snap, onSelectDestination, onClearRoute }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [square, setSquare] = useState(false);

  const scale = snap.speedKmh > 40 ? 0.36 : 0.44;
  const size = 132;

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const r = size / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    if (square) {
      ctx.roundRect(2, 2, size - 4, size - 4, 14);
    } else {
      ctx.arc(r, r, r - 2, 0, Math.PI * 2);
    }
    ctx.clip();

    ctx.fillStyle = snap.cyclePhase === 'Night' ? '#0d1929' : '#1b3b4e';
    ctx.fillRect(0, 0, size, size);

    ctx.translate(r, r);
    const toMap = (wx: number, wz: number): [number, number] => [
      (wx - snap.playerX) * scale,
      (wz - snap.playerZ) * scale,
    ];

    // Boulevards
    ctx.strokeStyle = 'rgba(205, 218, 232, 0.56)';
    ctx.lineWidth = 6 * scale * 1.4;
    const drawRoad = (x1: number, z1: number, x2: number, z2: number) => {
      const [ax, az] = toMap(x1, z1);
      const [bx, bz] = toMap(x2, z2);
      ctx.beginPath();
      ctx.moveTo(ax, az);
      ctx.lineTo(bx, bz);
      ctx.stroke();
    };
    drawRoad(-240, 34, 240, 34);
    drawRoad(0, -10, 0, 200);
    drawRoad(-210, -108, 210, -108);
    drawRoad(-210, 152, 210, 152);
    drawRoad(-148, -110, -148, 160);
    drawRoad(172, -110, 172, 160);

    // Highlighted route guidance polyline
    if (snap.routePoints.length >= 2) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      snap.routePoints.forEach((pt, idx) => {
        const [px, pz] = toMap(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(px, pz);
        else ctx.lineTo(px, pz);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // POIs
    for (const poi of DELHI_POIS) {
      const [px, pz] = toMap(poi.x, poi.z);
      ctx.fillStyle = poi.color;
      ctx.beginPath();
      ctx.arc(px, pz, poi.id === snap.waypointId ? 5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (poi.id === snap.waypointId) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // Vehicles + Flashing Police Units
    for (const v of snap.vehiclesPositions) {
      const [px, pz] = toMap(v.x, v.z);
      ctx.fillStyle =
        v.kind === 'police'
          ? Math.floor(Date.now() / 220) % 2 === 0 ? '#ef4444' : '#3b82f6'
          : v.kind === 'heli'
          ? '#22d3ee'
          : v.kind === 'bike'
          ? '#f97316'
          : '#fde047';
      ctx.beginPath();
      ctx.arc(px, pz, v.kind === 'police' ? 3.5 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cash drops
    ctx.fillStyle = '#4ade80';
    for (const cp of snap.cashPositions) {
      const [px, pz] = toMap(cp.x, cp.z);
      ctx.fillRect(px - 1.3, pz - 1.3, 2.6, 2.6);
    }

    // Clicked target pin
    if (snap.routeTarget) {
      const [tx, tz] = toMap(snap.routeTarget.x, snap.routeTarget.z);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tx, tz, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player heading arrow
    ctx.rotate(-snap.playerYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4.5, 4.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Border & N label
    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (square) ctx.roundRect(1, 1, size - 2, size - 2, 14);
    else ctx.arc(r, r, r - 1.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', r, 11);
  }, [snap, square, scale]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width) * size - size / 2;
    const dy = ((e.clientY - rect.top) / rect.height) * size - size / 2;
    const wx = snap.playerX + dx / scale;
    const wz = snap.playerZ + dy / scale;

    // Snap to nearby POI if clicked close
    const nearPoi = DELHI_POIS.find((p) => Math.hypot(p.x - wx, p.z - wz) < 22);
    if (nearPoi) {
      onSelectDestination(nearPoi.x, nearPoi.z, nearPoi.name);
    } else {
      onSelectDestination(wx, wz, 'Map Pin');
    }
  };

  return (
    <div className="flex flex-col items-end gap-1 pointer-events-auto">
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={size}
          height={size}
          onClick={handleClick}
          title="Click anywhere on minimap to set GPS route"
          className={`cursor-crosshair shadow-xl ${square ? 'rounded-2xl' : 'rounded-full'}`}
        />
        <button
          onClick={() => setSquare((v) => !v)}
          title="Toggle Circle/Square Minimap"
          className="absolute -bottom-1 -left-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-black/80 border border-white/25 text-white/85 cursor-pointer"
        >
          {square ? '◯' : '▢'}
        </button>
      </div>
      {snap.routeLabel && (
        <button
          onClick={onClearRoute}
          className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-amber-200 cursor-pointer"
          style={{ backgroundColor: 'rgba(10,14,20,0.82)', border: '1px solid rgba(250,204,21,0.45)' }}
        >
          <Navigation className="w-2.5 h-2.5" /> {snap.routeLabel} ×
        </button>
      )}
    </div>
  );
}
