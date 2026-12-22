import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTrafficYieldFactor,
  createVehicleSuspensionState,
  getGroundGripFactor,
  GRAVITY_MS2,
  stepVehicleSuspension,
  VEHICLE_PHYSICS_SPECS,
} from './vehiclePhysicsLogic';

test('gravity suspension creates dive on braking and squat on acceleration', () => {
  assert.equal(GRAVITY_MS2, 9.81);
  let s = createVehicleSuspensionState();
  // Hard acceleration from 0 -> 8 m/s
  for (let i = 0; i < 8; i++) {
    s = stepVehicleSuspension(s, 'baggage_tug', i + 1, 0, 0.05, i * 0.4);
  }
  assert.ok(s.pitchRad < -0.01, `expected nose-up squat on accel, got ${s.pitchRad}`);

  // Hard braking down to 0
  for (let i = 8; i >= 0; i--) {
    s = stepVehicleSuspension(s, 'baggage_tug', Math.max(0, i - 2), 0, 0.05, 4 + (8 - i) * 0.2);
  }
  assert.ok(s.pitchRad > 0.005, `expected nose-down dive on brake, got ${s.pitchRad}`);
});

test('heavy fuel bowser has softer mass/roll dynamics than stiff pushback tractor', () => {
  assert.ok(VEHICLE_PHYSICS_SPECS.pushback_tractor.massKg > VEHICLE_PHYSICS_SPECS.fuel_bowser.massKg);
  assert.ok(VEHICLE_PHYSICS_SPECS.fuel_bowser.maxRollRad > VEHICLE_PHYSICS_SPECS.pushback_tractor.maxRollRad);
  assert.ok(VEHICLE_PHYSICS_SPECS.baggage_tug.accelMs2 > VEHICLE_PHYSICS_SPECS.fuel_bowser.accelMs2);
});

test('traffic yield stops vehicles before collision ahead and clears side-by-side lanes', () => {
  const obstacles = [{ id: 'other', x: 0, z: 6.5, radius: 1.8 }];
  const stop = computeTrafficYieldFactor('self', 0, 0, 0, 'baggage_tug', obstacles);
  assert.equal(stop, 0);

  const sideLane = computeTrafficYieldFactor('self', 8, 0, 0, 'baggage_tug', obstacles);
  assert.equal(sideLane, 1);

  const clearAhead = computeTrafficYieldFactor('self', 0, 20, 0, 'baggage_tug', obstacles);
  assert.equal(clearAhead, 1);
});

test('weather grip drops realistically in snow and rain', () => {
  assert.equal(getGroundGripFactor('clear', 0), 1);
  assert.ok(getGroundGripFactor('rain', 0) < 0.85);
  assert.ok(getGroundGripFactor('heavy_snow', 0.7) < getGroundGripFactor('rain', 0));
});
