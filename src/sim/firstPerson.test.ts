import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSimulationState } from './apronSimulation';
import {
  applyLookDelta,
  createInitialPlayerPose,
  EYE_HEIGHT,
  PlayerInputState,
  stepFirstPersonPlayer,
} from './firstPerson';

const NO_INPUT: PlayerInputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  sprint: false,
  jump: false,
};

test('initial player spawns on open apron with clear view', () => {
  const pose = createInitialPlayerPose();
  assert.equal(pose.y, EYE_HEIGHT);
  assert.equal(pose.grounded, true);
  assert.ok(pose.z > -30 && pose.z < 50);
});

test('forward movement advances player position along look heading', () => {
  const sim = createInitialSimulationState();
  let pose = { ...createInitialPlayerPose(), yaw: 0 }; // faces -Z
  const startZ = pose.z;
  for (let i = 0; i < 20; i++) {
    pose = stepFirstPersonPlayer(pose, { ...NO_INPUT, forward: true }, sim, 0.05);
  }
  assert.ok(pose.z < startZ - 3, 'player should walk forward along -Z');
  assert.ok(pose.walkDistance > 3);
});

test('sprint moves faster than normal walk', () => {
  const sim = createInitialSimulationState();
  let walkPose = { ...createInitialPlayerPose(), yaw: 0 };
  let sprintPose = { ...createInitialPlayerPose(), yaw: 0 };
  for (let i = 0; i < 20; i++) {
    walkPose = stepFirstPersonPlayer(walkPose, { ...NO_INPUT, forward: true }, sim, 0.05);
    sprintPose = stepFirstPersonPlayer(
      sprintPose,
      { ...NO_INPUT, forward: true, sprint: true },
      sim,
      0.05,
    );
  }
  assert.ok(sprintPose.walkDistance > walkPose.walkDistance * 1.6);
});

test('player can walk inside terminal grand entrance while side and back walls stay solid', () => {
  const sim = createInitialSimulationState();
  // Walk straight through grand entrance doorway (x: -12..+12)
  let doorwayPose = { ...createInitialPlayerPose(), x: 0, z: -36.5, yaw: 0 };
  for (let i = 0; i < 30; i++) {
    doorwayPose = stepFirstPersonPlayer(doorwayPose, { ...NO_INPUT, forward: true }, sim, 0.05);
  }
  assert.ok(doorwayPose.z < -42, `player should walk inside terminal lobby, got z=${doorwayPose.z}`);

  // Side airside facade wall blocks player cleanly
  let wallPose = { ...createInitialPlayerPose(), x: -30, z: -34.5, yaw: 0 };
  for (let i = 0; i < 30; i++) {
    wallPose = stepFirstPersonPlayer(wallPose, { ...NO_INPUT, forward: true }, sim, 0.05);
  }
  assert.ok(wallPose.z >= -37.2, `player should stop outside west airside wall, got z=${wallPose.z}`);
});

test('jump lifts player off ground and gravity lands back at EYE_HEIGHT', () => {
  const sim = createInitialSimulationState();
  let pose = createInitialPlayerPose();
  pose = stepFirstPersonPlayer(pose, { ...NO_INPUT, jump: true }, sim, 0.03);
  assert.equal(pose.grounded, false);
  assert.ok(pose.y > EYE_HEIGHT);

  for (let i = 0; i < 40; i++) {
    pose = stepFirstPersonPlayer(pose, NO_INPUT, sim, 0.04);
  }
  assert.equal(pose.grounded, true);
  assert.equal(pose.y, EYE_HEIGHT);
});

test('applyLookDelta updates yaw and clamps pitch safely', () => {
  const base = createInitialPlayerPose();
  const looked = applyLookDelta(base, 100, -5000);
  assert.ok(looked.yaw < base.yaw);
  assert.ok(looked.pitch <= 1.42);
});
