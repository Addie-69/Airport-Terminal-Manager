import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_PRESETS,
  createInitialSimulationState,
  formatPhaseLabel,
  sampleClosedLoop,
  stepApronSimulation,
  triggerStandPushback,
} from './apronSimulation';

test('initial state creates 4 distinct airline stands and 5 active service vehicles', () => {
  const state = createInitialSimulationState();
  assert.equal(state.stands.length, 4);
  assert.equal(state.stands[0].standId, '301');
  assert.equal(state.stands[0].aircraftType, 'A320');
  assert.equal(state.stands[0].airlineId, 'farhan');
  assert.equal(state.stands[1].airlineId, 'aahan');
  assert.equal(state.stands[2].airlineId, 'mddie');
  assert.equal(state.stands[3].airlineId, 'addie');
  assert.equal(state.vehicles.length, 5);
  assert.ok(CAMERA_PRESETS.overview.position.length === 3);
});

test('triggerStandPushback initiates jetway retraction for docked stand', () => {
  const initial = createInitialSimulationState();
  const next = triggerStandPushback(initial, '301');
  const stand301 = next.stands.find((s) => s.standId === '301');
  assert.ok(stand301);
  assert.equal(stand301.phase, 'JETWAY_RETRACTING');
  assert.equal(stand301.phaseProgress, 0);
  assert.equal(next.selectedStandId, '301');
});

test('stepApronSimulation advances jetway retraction into pushback and moves GSE vehicles', () => {
  let state = createInitialSimulationState();
  state = triggerStandPushback(state, '301');
  const startVehicleX = state.vehicles[0].x;
  const startVehicleZ = state.vehicles[0].z;

  // Step 6.0 seconds in 0.1s increments (retraction takes 5.5s)
  for (let i = 0; i < 60; i++) {
    state = stepApronSimulation(state, 0.1);
  }

  const stand301 = state.stands.find((s) => s.standId === '301')!;
  assert.equal(stand301.phase, 'PUSHBACK');
  assert.equal(stand301.jetwayExtension, 0);
  assert.ok(
    state.vehicles[0].x !== startVehicleX || state.vehicles[0].z !== startVehicleZ,
    'baggage train should move along the service loop',
  );
});

test('paused simulation does not advance time or vehicle progress', () => {
  const initial = createInitialSimulationState();
  const paused = { ...initial, paused: true };
  const after = stepApronSimulation(paused, 0.1);
  assert.equal(after.simTime, initial.simTime);
  assert.equal(after.vehicles[0].progress, initial.vehicles[0].progress);
});

test('sampleClosedLoop wraps cleanly around 0..1 and returns finite coordinates', () => {
  const p0 = sampleClosedLoop(
    [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 10 },
    ],
    0,
  );
  const p1 = sampleClosedLoop(
    [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 10 },
    ],
    1,
  );
  assert.ok(Math.abs(p0.x - p1.x) < 1e-6);
  assert.ok(Math.abs(p0.z - p1.z) < 1e-6);
  assert.equal(formatPhaseLabel('PUSHBACK'), 'Pushback Active');
});
