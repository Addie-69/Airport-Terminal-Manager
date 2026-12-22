import React, { useRef, useState } from 'react';
import { Move, RotateCcw, Save, X } from 'lucide-react';
import {
  cloneHudLayout,
  DEFAULT_HUD_LAYOUT,
  HUD_CONTROL_LABELS,
  HudControlId,
  HudLayoutConfig,
  sanitizeHudPlacement,
} from '../sim/hudLayout';

interface HudCustomizerModalProps {
  layout: HudLayoutConfig;
  onSave: (next: HudLayoutConfig) => void;
  onClose: () => void;
}

const CONTROL_IDS: HudControlId[] = ['joystick', 'run', 'jump', 'act'];

export const HudCustomizerModal: React.FC<HudCustomizerModalProps> = ({
  layout,
  onSave,
  onClose,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState<HudLayoutConfig>(() => cloneHudLayout(layout));
  const [selected, setSelected] = useState<HudControlId>('joystick');
  const draggingRef = useRef<{ id: HudControlId; pointerId: number } | null>(null);

  const updateSelected = (patch: Partial<HudLayoutConfig[HudControlId]>) => {
    setDraft((prev) => ({
      ...prev,
      [selected]: sanitizeHudPlacement({ ...prev[selected], ...patch }, prev[selected]),
    }));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    const stage = stageRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !stage) return;
    const rect = stage.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;
    setDraft((prev) => ({
      ...prev,
      [drag.id]: sanitizeHudPlacement({ ...prev[drag.id], xPct, yPct }, prev[drag.id]),
    }));
  };

  const current = draft[selected];

  return (
    <div
      ref={stageRef}
      role="dialog"
      aria-label="Customize HUD Layout"
      data-testid="hud-customizer-modal"
      onPointerMove={handlePointerMove}
      onPointerUp={() => {
        draggingRef.current = null;
      }}
      onPointerCancel={() => {
        draggingRef.current = null;
      }}
      className="apple-glass-backdrop pointer-events-auto fixed inset-0 z-[60] touch-none select-none overflow-hidden"
    >
      {/* Subtle alignment grid */}
      <div
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
          backgroundSize: '10% 10%',
        }}
      />

      {/* Top instruction strip */}
      <div className="pointer-events-none fixed inset-x-0 top-3 flex justify-center px-3">
        <div className="apple-glass inline-flex items-center gap-2 rounded-xl border border-amber-300/45 px-3.5 py-1.5 text-xs font-semibold text-amber-100">
          <Move className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Drag Joystick, RUN, JUMP or ACT anywhere · Resize &amp; adjust transparency below</span>
        </div>
      </div>

      {/* Live draggable HUD buttons */}
      {CONTROL_IDS.map((id) => {
        const cfg = draft[id];
        const isSel = selected === id;
        const isJoy = id === 'joystick';
        return (
          <button
            key={id}
            type="button"
            data-testid={`hud-edit-${id}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              setSelected(id);
              draggingRef.current = { id, pointerId: e.pointerId };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }}
            style={{
              left: `${cfg.xPct}%`,
              top: `${cfg.yPct}%`,
              opacity: cfg.opacity,
              transform: `translate(-50%, -50%) scale(${cfg.scale})`,
              backgroundColor:
                id === 'act' ? 'rgba(245, 158, 11, 0.42)' : 'rgba(10, 15, 25, 0.56)',
            }}
            className={`fixed flex cursor-grab active:cursor-grabbing items-center justify-center rounded-full border-2 font-bold text-white shadow-xl transition-shadow ${
              isJoy ? 'h-24 w-24 text-xs' : id === 'act' ? 'h-14 w-14 text-xs' : 'h-12 w-12 text-[11px]'
            } ${isSel ? 'border-amber-400 ring-2 ring-amber-400/60' : 'border-white/50'}`}
          >
            {isJoy ? (
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/40 text-[10px]">
                MOVE
              </div>
            ) : (
              HUD_CONTROL_LABELS[id]
            )}
          </button>
        );
      })}

      {/* Compact editor control bar at top-left/bottom-center */}
      <div className="apple-glass-modal pointer-events-auto fixed left-1/2 top-14 -translate-x-1/2 w-[min(94vw,540px)] rounded-2xl border border-white/25 p-3 text-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1">
            {CONTROL_IDS.map((id) => (
              <button
                key={id}
                type="button"
                data-testid={`hud-select-${id}`}
                onClick={() => setSelected(id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  selected === id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {HUD_CONTROL_LABELS[id]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="hud-reset-btn"
              onClick={() => setDraft(cloneHudLayout(DEFAULT_HUD_LAYOUT))}
              className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              data-testid="hud-cancel-btn"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              data-testid="hud-save-btn"
              onClick={() => onSave(draft)}
              className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-3 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
            >
              <Save className="h-3 w-3" aria-hidden="true" />
              <span>Save</span>
            </button>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-3 text-[11px]">
          <label className="flex flex-col gap-1">
            <span className="flex justify-between">
              <span className="text-slate-300">Size</span>
              <span className="font-mono-tabular font-bold text-amber-300">
                {Math.round(current.scale * 100)}%
              </span>
            </span>
            <input
              type="range"
              data-testid="hud-size-slider"
              min={0.65}
              max={1.5}
              step={0.05}
              value={current.scale}
              onChange={(e) => updateSelected({ scale: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-amber-400"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="flex justify-between">
              <span className="text-slate-300">Transparency</span>
              <span className="font-mono-tabular font-bold text-amber-300">
                {Math.round(current.opacity * 100)}%
              </span>
            </span>
            <input
              type="range"
              data-testid="hud-opacity-slider"
              min={0.2}
              max={1.0}
              step={0.05}
              value={current.opacity}
              onChange={(e) => updateSelected({ opacity: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-amber-400"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
