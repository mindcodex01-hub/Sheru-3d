import { useRef } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Backpack,
  Banknote,
  Building2,
  Car,
  CloudRain,
  Crosshair,
  DoorOpen,
  Hand,
  Infinity as InfinityIcon,
  Music,
  RotateCw,
  Shirt,
  Smartphone,
  Sparkles,
  Star,
  Video,
  VolumeX,
  Zap,
} from 'lucide-react';
import { WEAPONS_CATALOG } from '../game/catalog';
import { SheruGameEngine } from '../game/engine';
import { HudSnapshot } from '../game/types';
import { MinimapRadar } from './MinimapRadar';

interface Props {
  snap: HudSnapshot;
  engine: SheruGameEngine | null;
}

const HP_SEGMENTS = 10; // 10 crisp glass segments * 20 HP = 200 HP max

function formatRainTimer(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function HudOverlay({ snap, engine }: Props) {
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);

  const handleJoyMove = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    const knob = joyKnobRef.current;
    if (!base || !knob || !engine) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 18;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    engine.setJoystick(dx / maxR, dy / maxR);
  };

  const resetJoy = () => {
    if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(0px, 0px)';
    engine?.setJoystick(0, 0);
  };

  const equippedWeapon = snap.equippedWeaponIndex >= 0 ? WEAPONS_CATALOG[snap.equippedWeaponIndex] : null;
  const isFoot = snap.mode === 'foot';
  const isBike = snap.mode === 'bike';
  const isHeli = snap.mode === 'heli';
  const hpRatio = Math.max(0, Math.min(1, snap.health / Math.max(1, snap.maxHealth)));
  const lowHp = hpRatio <= 0.3;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Subtle crosshairs only when weapon is equipped on foot */}
      {isFoot && equippedWeapon && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <Crosshair className="w-6 h-6 text-amber-300/80" strokeWidth={1.6} />
        </div>
      )}

      {/* ================================================== */}
      {/* UPPER-LEFT: Pause/Audio + Money + 200 HP + Wanted  */}
      {/* ================================================== */}
      <div className="absolute top-3 left-3 flex flex-col gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            onClick={() => engine?.setPhase('paused')}
            aria-label="Pause Menu"
            className="hud-btn w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => engine?.toggleMute()}
            aria-label="Toggle Audio"
            className="hud-btn w-9 h-9 rounded-full flex items-center justify-center cursor-pointer"
          >
            {snap.muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Music className="w-4 h-4 text-amber-300" />}
          </button>

          {/* Money Counter + Unlimited Sandbox Toggle */}
          <div
            className="flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full"
            style={{ backgroundColor: 'rgba(10,14,20,0.78)', border: '1px solid rgba(212,175,55,0.5)' }}
          >
            <span className="text-sm font-black tracking-wide tabular-nums text-amber-300">
              {snap.unlimitedMoney ? '∞ $' : `$${snap.cash.toLocaleString()}`}
            </span>
            <button
              onClick={() => engine?.toggleUnlimitedMoney()}
              title="Toggle Unlimited Money (Sandbox Mode)"
              className={`w-6 h-6 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                snap.unlimitedMoney ? 'bg-amber-400 text-black' : 'bg-white/10 text-white/75 hover:bg-white/20'
              }`}
            >
              <InfinityIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Glass-Like Segmented 200 HP Health Bar + Sequential Damage Tick */}
        <div
          className="relative w-[224px] px-2.5 py-2 rounded-xl flex flex-col gap-1.5 pointer-events-none"
          style={{
            backgroundColor: snap.damageFlash > 0.15 ? 'rgba(120,16,24,0.78)' : 'rgba(10,14,20,0.74)',
            border: snap.damageFlash > 0.15 ? '1px solid rgba(251,113,133,0.9)' : '1px solid rgba(255,255,255,0.2)',
          }}
        >
          <div className="flex items-center justify-between text-[10px] font-extrabold tracking-wider">
            <span className={lowHp ? 'text-rose-300' : 'text-emerald-300'}>
              {snap.activeCharacter === 'sheru' ? 'SHERU BHAI' : 'TIGEREN'} HP
            </span>
            <span className="tabular-nums text-white">
              {snap.health} / {snap.maxHealth}
            </span>
          </div>

          {/* 10 Crisp Glass Segments (20 HP each) */}
          <div className="grid grid-cols-10 gap-1">
            {Array.from({ length: HP_SEGMENTS }).map((_, i) => {
              const segMin = i * 20;
              const segFill = Math.max(0, Math.min(1, (snap.health - segMin) / 20));
              const fillColor = lowHp ? '#f43f5e' : hpRatio < 0.6 ? '#f59e0b' : '#22c55e';
              return (
                <div
                  key={i}
                  className="h-2.5 rounded-[3px] overflow-hidden relative"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.12)',
                    border: '1px solid rgba(255,255,255,0.22)',
                  }}
                >
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${segFill * 100}%`,
                      background: `linear-gradient(180deg, rgba(255,255,255,0.45) 0%, ${fillColor} 45%, ${fillColor} 100%)`,
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Stamina Bar */}
          <div className="h-1 rounded-full bg-white/12 overflow-hidden">
            <div className="h-full bg-amber-300 transition-all duration-100" style={{ width: `${snap.stamina}%` }} />
          </div>

          {/* Floating Damage Tick Feedback (e.g. -30 / -40) */}
          {snap.lastDamageTick && (
            <div
              key={snap.lastDamageTick.id}
              className="absolute -right-14 top-1 px-2 py-0.5 rounded-lg text-xs font-black tabular-nums text-rose-200"
              style={{
                backgroundColor: 'rgba(159,18,57,0.88)',
                border: '1px solid rgba(253,164,175,0.7)',
                opacity: Math.max(0, 1 - snap.lastDamageTick.age / 1.4),
                transform: `translateY(${-snap.lastDamageTick.age * 16}px)`,
              }}
            >
              -{snap.lastDamageTick.amount}
            </div>
          )}
        </div>

        {/* Wanted Stars when Police Engaged */}
        {snap.wantedLevel > 0 && (
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full w-fit"
            style={{ backgroundColor: 'rgba(69,10,10,0.82)', border: '1px solid rgba(248,113,113,0.7)' }}
          >
            <span className="text-[9px] font-black uppercase tracking-wider text-rose-200 mr-0.5">Wanted</span>
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-3.5 h-3.5 ${s <= snap.wantedLevel ? 'text-amber-300 fill-amber-300' : 'text-white/25'}`}
              />
            ))}
            {snap.policeActive > 0 && (
              <span className="text-[10px] font-bold text-sky-200 ml-1 tabular-nums">{snap.policeActive} Patrol</span>
            )}
          </div>
        )}
      </div>

      {/* ================================================== */}
      {/* UPPER-CENTER: Day Counter + Cycle + Rain + Toast   */}
      {/* ================================================== */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 pointer-events-none">
        <div
          className="flex items-center gap-2 px-3.5 py-1 rounded-full text-[11px] font-bold tabular-nums text-white"
          style={{ backgroundColor: 'rgba(10,14,20,0.76)', border: '1px solid rgba(212,175,55,0.38)' }}
        >
          <span className="text-amber-300 font-black">DAY {snap.dayCount}</span>
          <span className="text-white/35">·</span>
          <span>{snap.timeOfDayLabel}</span>
          <span className="text-white/35">·</span>
          <span className="uppercase tracking-wider text-[10px] text-white/85">{snap.cyclePhase}</span>
          {snap.isRaining && (
            <>
              <span className="text-white/35">·</span>
              <span className="flex items-center gap-1 text-sky-300 font-extrabold">
                <CloudRain className="w-3.5 h-3.5" /> {formatRainTimer(snap.rainRemainingSec)}
              </span>
            </>
          )}
        </div>

        {snap.toast && (
          <div
            className="px-4 py-1.5 rounded-full text-xs font-bold tracking-wide text-amber-100"
            style={{ backgroundColor: 'rgba(12,16,22,0.86)', border: '1px solid rgba(212,175,55,0.55)' }}
          >
            {snap.toast}
          </div>
        )}
        {snap.stuntText && (
          <div
            className="px-4 py-1 rounded-full text-xs font-black tracking-wider text-amber-300"
            style={{ backgroundColor: 'rgba(12,16,22,0.88)', border: '1px solid #facc15' }}
          >
            {snap.stuntText} {snap.stuntBonus > 0 ? `(+$${snap.stuntBonus})` : ''}
          </div>
        )}
      </div>

      {/* ================================================== */}
      {/* TOP-RIGHT: Interactive Clickable Minimap + Tools   */}
      {/* ================================================== */}
      <div className="absolute top-3 right-3 flex items-start gap-2.5 pointer-events-auto">
        <div className="flex flex-col gap-2 pt-0.5">
          {isFoot ? (
            <>
              <button
                onClick={() => engine?.triggerBoost()}
                title="Lightning Boost (Q)"
                className={`hud-btn w-10 h-10 rounded-full flex items-center justify-center relative cursor-pointer ${snap.boostActive ? 'hud-btn-active' : ''}`}
              >
                <Zap className={`w-4 h-4 ${snap.boostActive ? 'text-yellow-300' : snap.boostCooldown > 0 ? 'text-white/40' : 'text-amber-300'}`} />
                {snap.boostCooldown > 0 && !snap.boostActive && (
                  <span className="absolute -bottom-1 text-[8px] font-bold bg-black/85 px-1 rounded tabular-nums">
                    {Math.ceil(snap.boostCooldown)}s
                  </span>
                )}
              </button>
              <button
                onClick={() => engine?.toggleWeaponWheel()}
                title="3-Slot Quick Weapon Wheel (Tab)"
                className={`hud-btn w-10 h-10 rounded-full flex items-center justify-center cursor-pointer ${equippedWeapon ? 'border-amber-400' : ''}`}
              >
                <Crosshair className={`w-4 h-4 ${equippedWeapon ? 'text-amber-300' : 'text-white'}`} />
              </button>
              <button
                onClick={() => engine?.setPhase('backpack')}
                title="Weapon Backpack Stash (B)"
                className="hud-btn w-10 h-10 rounded-full flex items-center justify-center relative cursor-pointer"
              >
                <Backpack className="w-4 h-4 text-amber-200" />
                {snap.backpackGuns.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-black text-[9px] font-black flex items-center justify-center">
                    {snap.backpackGuns.length}
                  </span>
                )}
              </button>
            </>
          ) : (
            <button
              onClick={() => engine?.cycleCamera()}
              title="Switch Camera (C)"
              className="hud-btn w-10 h-10 rounded-full flex items-center justify-center cursor-pointer"
            >
              <Video className="w-4 h-4 text-white" />
            </button>
          )}
        </div>

        <MinimapRadar
          snap={snap}
          onSelectDestination={(x, z, label) => engine?.setRouteTarget(x, z, label)}
          onClearRoute={() => engine?.setWaypoint(null)}
        />
      </div>

      {/* CONTEXTUAL INTERACT PROMPT (Vehicle / Wardrobe / Gun Shop / Ghop Ghop / Club / School) */}
      {isFoot && snap.nearby && (
        <button
          onClick={() => engine?.interactNearest()}
          className="absolute right-4 top-[176px] pointer-events-auto flex items-center gap-2 px-4 py-2 rounded-full hud-btn cursor-pointer"
          style={{ borderColor: '#facc15', backgroundColor: 'rgba(14,18,24,0.88)' }}
        >
          {snap.nearby.actionType === 'wardrobe' ? (
            <Shirt className="w-4 h-4 text-amber-300" />
          ) : snap.nearby.actionType === 'gunshop' ? (
            <Crosshair className="w-4 h-4 text-rose-300" />
          ) : snap.nearby.actionType === 'company' ? (
            <Building2 className="w-4 h-4 text-emerald-300" />
          ) : snap.nearby.actionType === 'club' ? (
            <Sparkles className="w-4 h-4 text-fuchsia-300" />
          ) : snap.nearby.actionType === 'car' || snap.nearby.actionType === 'bike' || snap.nearby.actionType === 'heli' ? (
            <Car className="w-4 h-4 text-amber-300" />
          ) : (
            <Hand className="w-4 h-4 text-amber-300" />
          )}
          <div className="flex flex-col items-start leading-tight">
            <span className="text-xs font-extrabold text-amber-200">{snap.nearby.label} [E]</span>
            {snap.nearby.sublabel && <span className="text-[10px] text-white/75">{snap.nearby.sublabel}</span>}
          </div>
        </button>
      )}

      {/* SMARTPHONE + TOSS CASH BUTTONS (Bottom-Left-Center) */}
      <div className="absolute bottom-5 left-[152px] sm:left-[168px] flex items-center gap-2 pointer-events-auto">
        <button
          onClick={() => engine?.setPhase('phone')}
          aria-label="Open Smartphone"
          title="Sheru OS Smartphone & Sheru Bank (P)"
          className="w-12 h-12 rounded-full hud-btn flex items-center justify-center cursor-pointer"
          style={{ borderColor: 'rgba(212,175,55,0.55)' }}
        >
          <Smartphone className="w-5 h-5 text-amber-200" />
        </button>
        <button
          onClick={() => engine?.tossCash()}
          aria-label="Toss Cash"
          title="Toss Cash into Air (G)"
          className="h-11 px-3 rounded-full hud-btn flex items-center gap-1.5 cursor-pointer"
          style={{ borderColor: 'rgba(74,222,128,0.55)' }}
        >
          <Banknote className="w-4 h-4 text-emerald-300" />
          <span className="text-[10px] font-black uppercase text-emerald-200">Toss</span>
        </button>
      </div>

      {/* ================================================== */}
      {/* ON-FOOT CONTROLS                                   */}
      {/* ================================================== */}
      {isFoot && (
        <>
          {/* Virtual Joystick */}
          <div className="absolute bottom-4 left-4 pointer-events-auto">
            <div
              ref={joyBaseRef}
              onPointerDown={(e) => {
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignore synthetic/cancelled pointer capture errors
                }
                handleJoyMove(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.buttons > 0) handleJoyMove(e.clientX, e.clientY);
              }}
              onPointerUp={resetJoy}
              onPointerCancel={resetJoy}
              className="w-[116px] h-[116px] rounded-full flex items-center justify-center relative"
              style={{
                backgroundColor: 'rgba(12,16,22,0.52)',
                border: '1.5px solid rgba(255,255,255,0.28)',
              }}
            >
              <div
                ref={joyKnobRef}
                className="w-12 h-12 rounded-full pointer-events-none"
                style={{
                  backgroundColor: 'rgba(240,235,220,0.82)',
                  border: '2px solid #d4af37',
                }}
              />
            </div>
          </div>

          {/* Equipped Weapon Ammo + Reload Pill (ONLY visible when gun is equipped) */}
          {equippedWeapon && (
            <div className="absolute right-24 bottom-24 flex items-center gap-2 pointer-events-auto">
              <div
                className="px-3 py-1.5 rounded-full flex items-center gap-2"
                style={{ backgroundColor: 'rgba(10,14,20,0.85)', border: '1px solid rgba(212,175,55,0.55)' }}
              >
                <span className="text-[11px] font-bold text-amber-200">{equippedWeapon.shortName}</span>
                <span className="text-xs font-extrabold tabular-nums text-white">
                  {snap.reloading ? 'RELOAD' : `${snap.ammoInMag}/${snap.ammoReserve}`}
                </span>
              </div>
              <button
                onClick={() => engine?.startReload()}
                title="Reload (R)"
                className="hud-btn w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              >
                <RotateCw className={`w-4 h-4 text-amber-300 ${snap.reloading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          )}

          {/* Right Action Cluster: Fire/Punch, Jump, Run */}
          <div className="absolute bottom-5 right-5 pointer-events-auto">
            <button
              onPointerDown={() => {
                if (equippedWeapon) engine?.setTouchButton('fire', true);
                else engine?.triggerPrimaryAction();
              }}
              onPointerUp={() => engine?.setTouchButton('fire', false)}
              onPointerCancel={() => engine?.setTouchButton('fire', false)}
              className="hud-btn w-[68px] h-[68px] rounded-full flex flex-col items-center justify-center mb-16 mr-1 cursor-pointer"
              style={{ borderColor: equippedWeapon ? '#facc15' : 'rgba(255,255,255,0.38)' }}
            >
              {equippedWeapon ? <Crosshair className="w-7 h-7 text-amber-300" /> : <Hand className="w-7 h-7 text-white" />}
              <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">{equippedWeapon ? 'Fire' : 'Punch'}</span>
            </button>
            <button
              onClick={() => engine?.jump()}
              className="hud-btn rounded-full flex items-center justify-center absolute bottom-[62px] right-[74px] cursor-pointer"
              style={{ width: 52, height: 52 }}
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <button
              onPointerDown={() => engine?.setTouchButton('sprint', true)}
              onPointerUp={() => engine?.setTouchButton('sprint', false)}
              onPointerCancel={() => engine?.setTouchButton('sprint', false)}
              className="hud-btn w-14 h-14 rounded-full flex flex-col items-center justify-center absolute bottom-0 right-0 cursor-pointer"
            >
              <span className="text-[10px] font-extrabold uppercase tracking-wider">Run</span>
            </button>
          </div>
        </>
      )}

      {/* ================================================== */}
      {/* VEHICLE / BIKE / HELICOPTER CONTROLS               */}
      {/* ================================================== */}
      {!isFoot && (
        <>
          {/* Left Steer Arrows + Speedometer */}
          <div className="absolute bottom-4 left-4 flex flex-col gap-2.5 pointer-events-auto">
            <div className="flex items-center gap-2.5">
              <button
                onPointerDown={() => engine?.setTouchButton('steerLeft', true)}
                onPointerUp={() => engine?.setTouchButton('steerLeft', false)}
                onPointerCancel={() => engine?.setTouchButton('steerLeft', false)}
                className="hud-btn w-14 h-14 rounded-full flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <button
                onPointerDown={() => engine?.setTouchButton('steerRight', true)}
                onPointerUp={() => engine?.setTouchButton('steerRight', false)}
                onPointerCancel={() => engine?.setTouchButton('steerRight', false)}
                className="hud-btn w-14 h-14 rounded-full flex items-center justify-center cursor-pointer"
              >
                <ArrowRight className="w-6 h-6" />
              </button>
            </div>
            <div
              className="flex items-center gap-2 px-3 py-1 rounded-full pointer-events-none"
              style={{ backgroundColor: 'rgba(10,14,20,0.8)', border: '1px solid rgba(255,255,255,0.22)' }}
            >
              <span className="text-sm font-black tabular-nums text-amber-300">{snap.speedKmh}</span>
              <span className="text-[10px] font-semibold text-white/75">KM/H</span>
              {isHeli && <span className="text-[10px] font-bold text-cyan-300 ml-1 tabular-nums">ALT {snap.altitudeM}m</span>}
              <div className="w-16 h-1.5 rounded-full bg-white/15 overflow-hidden ml-1">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.round(snap.rpmRatio * 100)}%`,
                    backgroundColor: snap.rpmRatio > 0.85 ? '#ef4444' : '#22c55e',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right Exit + Bike Stunts / Heli Lift + Pedals */}
          <div className="absolute bottom-4 right-4 flex flex-col items-end gap-2.5 pointer-events-auto">
            <div className="flex items-center gap-2">
              {isBike && (
                <>
                  <button
                    onPointerDown={() => engine?.setTouchButton('wheelie', true)}
                    onPointerUp={() => engine?.setTouchButton('wheelie', false)}
                    onPointerCancel={() => engine?.setTouchButton('wheelie', false)}
                    className="hud-btn px-3 h-11 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-amber-200 cursor-pointer"
                  >
                    Wheelie
                  </button>
                  <button
                    onPointerDown={() => engine?.setTouchButton('endo', true)}
                    onPointerUp={() => engine?.setTouchButton('endo', false)}
                    onPointerCancel={() => engine?.setTouchButton('endo', false)}
                    className="hud-btn px-3 h-11 rounded-full text-[10px] font-extrabold uppercase tracking-wider text-cyan-200 cursor-pointer"
                  >
                    Endo
                  </button>
                </>
              )}
              {isHeli && (
                <>
                  <button
                    onPointerDown={() => engine?.setTouchButton('heliUp', true)}
                    onPointerUp={() => engine?.setTouchButton('heliUp', false)}
                    onPointerCancel={() => engine?.setTouchButton('heliUp', false)}
                    className="hud-btn w-12 h-12 rounded-full flex items-center justify-center border-emerald-400 cursor-pointer"
                    title="Takeoff / Climb"
                  >
                    <ArrowUp className="w-5 h-5 text-emerald-300" />
                  </button>
                  <button
                    onPointerDown={() => engine?.setTouchButton('heliDown', true)}
                    onPointerUp={() => engine?.setTouchButton('heliDown', false)}
                    onPointerCancel={() => engine?.setTouchButton('heliDown', false)}
                    className="hud-btn w-12 h-12 rounded-full flex items-center justify-center border-amber-400 cursor-pointer"
                    title="Land / Descend"
                  >
                    <ArrowDown className="w-5 h-5 text-amber-300" />
                  </button>
                </>
              )}
              <button
                onClick={() => engine?.exitVehicle()}
                className="hud-btn rounded-full flex flex-col items-center justify-center border-rose-400/70 cursor-pointer"
                style={{ width: 54, height: 54 }}
              >
                <DoorOpen className="w-5 h-5 text-rose-300" />
                <span className="text-[8px] font-bold uppercase">Exit</span>
              </button>
            </div>

            <div className="flex items-end gap-2.5">
              <button
                onPointerDown={() => engine?.setTouchButton('brake', true)}
                onPointerUp={() => engine?.setTouchButton('brake', false)}
                onPointerCancel={() => engine?.setTouchButton('brake', false)}
                className="hud-btn rounded-full flex items-center justify-center text-[10px] font-extrabold uppercase text-rose-300 cursor-pointer"
                style={{ width: 54, height: 54 }}
              >
                Brake
              </button>
              <button
                onPointerDown={() => engine?.setTouchButton('reverse', true)}
                onPointerUp={() => engine?.setTouchButton('reverse', false)}
                onPointerCancel={() => engine?.setTouchButton('reverse', false)}
                className="hud-btn rounded-full flex items-center justify-center text-[10px] font-extrabold uppercase cursor-pointer"
                style={{ width: 54, height: 54 }}
              >
                {isHeli ? 'Back' : 'Rev'}
              </button>
              <button
                onPointerDown={() => engine?.setTouchButton('gas', true)}
                onPointerUp={() => engine?.setTouchButton('gas', false)}
                onPointerCancel={() => engine?.setTouchButton('gas', false)}
                className="hud-btn w-16 h-20 rounded-2xl flex flex-col items-center justify-center text-xs font-extrabold uppercase text-emerald-300 border-emerald-400/60 cursor-pointer"
              >
                <ArrowUp className="w-5 h-5 mb-0.5" />
                {isHeli ? 'Fwd' : 'Gas'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
