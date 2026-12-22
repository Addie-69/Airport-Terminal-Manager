import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSimulationState } from './apronSimulation';
import {
  AutoDriveVehicleKind,
  computeAutoDriveInput,
  createAutoDriveRecoveryState,
  getAutoTargetForVehicle,
  stepAutoDriveWithRecovery,
} from './autoVehicleDriver';
import {
  createInitialBaggageTugState,
  createInitialCateringTruckState,
  createInitialDeiceTruckState,
  createInitialFuelBowserState,
  createInitialPushbackTractorState,
  createInitialSnowPlowState,
  stepBaggageTug,
  stepGroundVehicle,
} from './baggageTugPhysics';

test('computeAutoDriveInput holds handbrake and reports arrived inside stop radius', () => {
  const res = computeAutoDriveInput({ x: 10, z: 20, yaw: 0, speed: 0 }, 11, 21, 3);
  assert.equal(res.arrived, true);
  assert.equal(res.input.handbrake, true);
  assert.equal(res.input.throttle, 0);
});

test('computeAutoDriveInput steers toward target straight ahead and accelerates', () => {
  const res = computeAutoDriveInput({ x: 0, z: 0, yaw: 0, speed: 0 }, 0, 30, 3);
  assert.equal(res.arrived, false);
  assert.ok(res.input.throttle > 0.7);
  assert.ok(Math.abs(res.input.steer) < 0.05);
  assert.equal(res.input.handbrake, false);
});

test('baggage tug auto-drives cleanly into Stand 301 cargo zone', () => {
  const sim = createInitialSimulationState();
  const stand = sim.stands[0];
  const target = getAutoTargetForVehicle('baggage_tug', stand);
  let tug = {
    ...createInitialBaggageTugState(),
    x: -60,
    z: 26,
    yaw: Math.PI,
  };
  const startDist = Math.hypot(tug.x - target.x, tug.z - target.z);

  let arrived = false;
  for (let i = 0; i < 900; i++) {
    const decision = computeAutoDriveInput(tug, target.x, target.z, target.stopRadius);
    if (decision.arrived) {
      arrived = true;
      break;
    }
    tug = stepBaggageTug(tug, decision.input, sim, 0.04, 0.72);
  }

  const endDist = Math.hypot(tug.x - target.x, tug.z - target.z);
  assert.ok(Number.isFinite(tug.x) && Number.isFinite(tug.z));
  assert.ok(endDist < startDist, `expected tug to move closer (${endDist} vs ${startDist})`);
  assert.ok(arrived || endDist < target.stopRadius + 3.5, `endDist=${endDist}`);
});

test('every drivable vehicle kind gets a valid finite target and drives closer on autopilot', () => {
  const sim = createInitialSimulationState();
  const stand = sim.stands[0];
  const cases: Array<[AutoDriveVehicleKind, ReturnType<typeof createInitialFuelBowserState>]> = [
    ['fuel_bowser', createInitialFuelBowserState()],
    ['catering_truck', createInitialCateringTruckState()],
    ['pushback_tractor', createInitialPushbackTractorState()],
    ['deice_truck', createInitialDeiceTruckState()],
    ['snow_plow', createInitialSnowPlowState()],
  ];

  for (const [kind, initial] of cases) {
    const target = getAutoTargetForVehicle(kind, stand);
    assert.ok(Number.isFinite(target.x) && Number.isFinite(target.z));
    let v = initial;
    const startDist = Math.hypot(v.x - target.x, v.z - target.z);

    for (let i = 0; i < 500; i++) {
      const decision = computeAutoDriveInput(v, target.x, target.z, target.stopRadius);
      if (decision.arrived) break;
      v = stepGroundVehicle(v, decision.input, sim, 0.04, 0.7);
    }

    const endDist = Math.hypot(v.x - target.x, v.z - target.z);
    assert.ok(Number.isFinite(v.x) && Number.isFinite(v.z));
    assert.ok(endDist < startDist, `${kind} should drive closer (${endDist} vs ${startDist})`);
  }
});

test('auto-drive detects obstacles straight ahead and triggers stuck reverse recovery', () => {
  const decision = computeAutoDriveInput(
    { x: 0, z: 0, yaw: 0, speed: 3 },
    0,
    35,
    3,
    {
      dynamicColliders: [{ id: 'bus_test', layer: 4, x: 0, z: 7, radius: 3.5, label: 'Parked Bus' }],
    },
  );
  assert.equal(decision.obstacleDetected, true);
  assert.ok(decision.input.throttle <= 0.4 || Math.abs(decision.input.steer) > 0.2);

  const recovery = createAutoDriveRecoveryState();
  let last = decision;
  for (let i = 0; i < 20; i++) {
    last = stepAutoDriveWithRecovery(
      recovery,
      { x: 0, z: 0, yaw: 0, speed: 0 },
      0,
      35,
      3,
      0.1,
      { dynamicColliders: [{ id: 'obs_test', layer: 4, x: 0, z: 5, radius: 3.5, label: 'Obstacle' }] },
    );
  }
  assert.ok(recovery.recoverSec > 0 || last.input.throttle < 0, 'should engage reverse unstick after stuck > 1.25s');
});
