import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HUD_LAYOUT,
  sanitizeHudLayout,
} from './hudLayout';

test('default HUD layout contains valid joystick, run, jump, and act placements', () => {
  for (const key of ['joystick', 'run', 'jump', 'act'] as const) {
    const item = DEFAULT_HUD_LAYOUT[key];
    assert.ok(item.xPct >= 6 && item.xPct <= 94);
    assert.ok(item.yPct >= 12 && item.yPct <= 92);
    assert.ok(item.scale >= 0.65 && item.scale <= 1.5);
    assert.ok(item.opacity >= 0.2 && item.opacity <= 1.0);
  }
});

test('sanitizeHudLayout clamps out-of-range positions, scale, and opacity safely', () => {
  const clean = sanitizeHudLayout({
    joystick: { xPct: -50, yPct: 200, scale: 5, opacity: 0.01 },
    act: { xPct: Number.NaN, yPct: 75, scale: 0.2, opacity: 2 },
  });
  assert.equal(clean.joystick.xPct, 6);
  assert.equal(clean.joystick.yPct, 92);
  assert.equal(clean.joystick.scale, 1.5);
  assert.equal(clean.joystick.opacity, 0.2);
  assert.equal(clean.act.xPct, DEFAULT_HUD_LAYOUT.act.xPct);
  assert.equal(clean.act.scale, 0.65);
  assert.equal(clean.act.opacity, 1.0);
});
