export type HudControlId = 'joystick' | 'run' | 'jump' | 'act';

export interface HudControlPlacement {
  xPct: number; // horizontal center % of viewport width (6..94)
  yPct: number; // vertical center % of viewport height (12..92)
  scale: number; // 0.65..1.5
  opacity: number; // 0.2..1.0
}

export type HudLayoutConfig = Record<HudControlId, HudControlPlacement>;

export const HUD_LAYOUT_STORAGE_KEY = 'addiethedev_hud_layout_v1';

export const HUD_CONTROL_LABELS: Record<HudControlId, string> = {
  joystick: 'Joystick',
  run: 'RUN',
  jump: 'JUMP',
  act: 'ACT',
};

export const DEFAULT_HUD_LAYOUT: HudLayoutConfig = {
  joystick: { xPct: 11, yPct: 80, scale: 1.0, opacity: 0.82 },
  run: { xPct: 79, yPct: 83, scale: 1.0, opacity: 0.85 },
  jump: { xPct: 86, yPct: 73, scale: 1.0, opacity: 0.85 },
  act: { xPct: 92, yPct: 83, scale: 1.08, opacity: 0.92 },
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function sanitizeHudPlacement(
  input: Partial<HudControlPlacement> | undefined,
  fallback: HudControlPlacement,
): HudControlPlacement {
  const num = (v: unknown, fb: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fb);
  return {
    xPct: clamp(num(input?.xPct, fallback.xPct), 6, 94),
    yPct: clamp(num(input?.yPct, fallback.yPct), 12, 92),
    scale: clamp(num(input?.scale, fallback.scale), 0.65, 1.5),
    opacity: clamp(num(input?.opacity, fallback.opacity), 0.2, 1.0),
  };
}

export function sanitizeHudLayout(raw: unknown): HudLayoutConfig {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, Partial<HudControlPlacement>>) : {};
  return {
    joystick: sanitizeHudPlacement(obj.joystick, DEFAULT_HUD_LAYOUT.joystick),
    run: sanitizeHudPlacement(obj.run, DEFAULT_HUD_LAYOUT.run),
    jump: sanitizeHudPlacement(obj.jump, DEFAULT_HUD_LAYOUT.jump),
    act: sanitizeHudPlacement(obj.act, DEFAULT_HUD_LAYOUT.act),
  };
}

export function cloneHudLayout(layout: HudLayoutConfig): HudLayoutConfig {
  return {
    joystick: { ...layout.joystick },
    run: { ...layout.run },
    jump: { ...layout.jump },
    act: { ...layout.act },
  };
}

export function loadHudLayout(): HudLayoutConfig {
  try {
    const raw = window.localStorage.getItem(HUD_LAYOUT_STORAGE_KEY);
    if (!raw) return cloneHudLayout(DEFAULT_HUD_LAYOUT);
    return sanitizeHudLayout(JSON.parse(raw));
  } catch {
    return cloneHudLayout(DEFAULT_HUD_LAYOUT);
  }
}

export function saveHudLayout(layout: HudLayoutConfig): void {
  try {
    window.localStorage.setItem(HUD_LAYOUT_STORAGE_KEY, JSON.stringify(sanitizeHudLayout(layout)));
  } catch {
    // ignore quota errors
  }
}
