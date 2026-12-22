import React, { useEffect, useRef, useState } from 'react';
import { CameraMode } from '../sim/firstPerson';
import { DEFAULT_HUD_LAYOUT, HudLayoutConfig } from '../sim/hudLayout';

export interface VirtualControlState {
  moveX: number; // -1 left .. +1 right
  moveY: number; // -1 backward .. +1 forward
  brakeOrJump: boolean;
  sprintOrReverse: boolean;
}

interface MobileTouchControlsProps {
  cameraMode: CameraMode;
  canInteract: boolean;
  interactLabel: string;
  hudLayout?: HudLayoutConfig;
  parkingBrakeActive?: boolean;
  onToggleParkingBrake?: () => void;
  onVirtualInput: (next: VirtualControlState) => void;
  onInteract: () => void;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  cameraMode,
  canInteract,
  interactLabel,
  hudLayout = DEFAULT_HUD_LAYOUT,
  parkingBrakeActive = false,
  onToggleParkingBrake,
  onVirtualInput,
  onInteract,
}) => {
  void cameraMode;
  void parkingBrakeActive;
  void onToggleParkingBrake;

  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const inputRef = useRef<VirtualControlState>({
    moveX: 0,
    moveY: 0,
    brakeOrJump: false,
    sprintOrReverse: false,
  });
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const emit = (patch: Partial<VirtualControlState>) => {
    inputRef.current = { ...inputRef.current, ...patch };
    onVirtualInput(inputRef.current);
  };

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clampedDist;
    const ky = Math.sin(angle) * clampedDist;

    setKnob({ x: kx, y: ky, active: true });
    const normX = Math.abs(kx / maxR) < 0.14 ? 0 : kx / maxR;
    const normY = Math.abs(-ky / maxR) < 0.14 ? 0 : -ky / maxR;
    emit({ moveX: normX, moveY: normY });
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    emit({ moveX: 0, moveY: 0, brakeOrJump: false, sprintOrReverse: false });
  };

  useEffect(() => {
    const onOrientationOrResize = () => resetStick();
    window.addEventListener('orientationchange', onOrientationOrResize);
    window.addEventListener('resize', onOrientationOrResize);
    return () => {
      window.removeEventListener('orientationchange', onOrientationOrResize);
      window.removeEventListener('resize', onOrientationOrResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const joy = hudLayout.joystick;
  const run = hudLayout.run;
  const jump = hudLayout.jump;
  const act = hudLayout.act;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20"
      data-testid="mobile-touch-controls"
    >
      {/* Customizable Virtual Movement Joystick */}
      <div
        ref={padRef}
        role="group"
        aria-label="Virtual movement joystick"
        data-testid="touch-joystick"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          activePointerId.current = e.pointerId;
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          e.stopPropagation();
          updateStickFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (activePointerId.current !== e.pointerId) return;
          e.stopPropagation();
          resetStick();
        }}
        onPointerCancel={resetStick}
        className="pointer-events-auto fixed flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/35 backdrop-blur-xl shadow-lg"
        style={{
          left: `${joy.xPct}%`,
          top: `${joy.yPct}%`,
          opacity: joy.opacity,
          transform: `translate(-50%, -50%) scale(${joy.scale})`,
          backgroundColor: 'rgba(12, 18, 30, 0.42)',
        }}
      >
        <div className="pointer-events-none h-12 w-12 rounded-full border border-white/20" />
        <div
          className="pointer-events-none absolute h-9 w-9 rounded-full border border-white/55 shadow-sm transition-transform duration-75"
          style={{
            backgroundColor: knob.active
              ? 'rgba(250, 204, 21, 0.62)'
              : 'rgba(255, 255, 255, 0.25)',
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
        <span className="pointer-events-none absolute -top-4 text-[10px] font-semibold tracking-wide text-slate-100/90">
          MOVE
        </span>
      </div>

      {/* Customizable RUN Button */}
      <button
        type="button"
        aria-label="Run"
        data-testid="touch-sprint-reverse"
        onPointerDown={(e) => {
          e.stopPropagation();
          emit({ sprintOrReverse: true });
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          emit({ sprintOrReverse: false });
        }}
        onPointerCancel={() => emit({ sprintOrReverse: false })}
        className="pointer-events-auto fixed flex h-12 w-12 touch-none items-center justify-center rounded-full border border-white/35 backdrop-blur-xl text-[10px] font-bold text-slate-100 shadow-lg active:scale-95"
        style={{
          left: `${run.xPct}%`,
          top: `${run.yPct}%`,
          opacity: run.opacity,
          transform: `translate(-50%, -50%) scale(${run.scale})`,
          backgroundColor: 'rgba(12, 18, 30, 0.48)',
        }}
      >
        RUN
      </button>

      {/* Customizable JUMP Button */}
      <button
        type="button"
        aria-label="Jump"
        data-testid="touch-brake-jump"
        onPointerDown={(e) => {
          e.stopPropagation();
          emit({ brakeOrJump: true });
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          emit({ brakeOrJump: false });
        }}
        onPointerCancel={() => emit({ brakeOrJump: false })}
        className="pointer-events-auto fixed flex h-12 w-12 touch-none items-center justify-center rounded-full border border-white/35 backdrop-blur-xl text-[10px] font-bold text-slate-100 shadow-lg active:scale-95"
        style={{
          left: `${jump.xPct}%`,
          top: `${jump.yPct}%`,
          opacity: jump.opacity,
          transform: `translate(-50%, -50%) scale(${jump.scale})`,
          backgroundColor: 'rgba(12, 18, 30, 0.48)',
        }}
      >
        JUMP
      </button>

      {/* Customizable ACT Button */}
      <button
        type="button"
        aria-label={interactLabel}
        data-testid="touch-interact-btn"
        onClick={(e) => {
          e.stopPropagation();
          onInteract();
        }}
        className={`pointer-events-auto fixed flex h-14 w-14 touch-none items-center justify-center rounded-full border-2 text-xs font-extrabold tracking-wide active:scale-95 ${
          canInteract
            ? 'border-amber-300 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.55)]'
            : 'border-white/35 text-slate-100'
        }`}
        style={{
          left: `${act.xPct}%`,
          top: `${act.yPct}%`,
          opacity: act.opacity,
          transform: `translate(-50%, -50%) scale(${act.scale})`,
          backgroundColor: canInteract
            ? 'rgba(245, 158, 11, 0.5)'
            : 'rgba(10, 15, 25, 0.46)',
        }}
      >
        ACT
      </button>
    </div>
  );
};
