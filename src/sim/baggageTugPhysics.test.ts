import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSimulationState } from './apronSimulation';
import {
  CART_FRONT_HITCH,
  CATERING_TRUCK_SPEC,
  createInitialBaggageTugState,
  createInitialCateringTruckState,
  createInitialFuelBowserState,
  createInitialPushbackTractorState,
  FUEL_BOWSER_SPEC,
  PUSHBACK_TRACTOR_SPEC,
  repairAndRefuelVehicle,
  SimpleGroundVehicleState,
  stepBaggageTug,
  stepGroundVehicle,
  toggleTugTrailerCoupling,
  TRACTOR_REAR_HITCH,
  TUG_RADIUS,
} from './baggageTugPhysics';

test('initial baggage tug spawns clear on Stand 301 lane with 3 aligned trailer carts', () => {
  const tug = createInitialBaggageTugState();
  assert.equal(tug.trailers.length, 3);
  assert.equal(tug.speed, 0);
  assert.equal(tug.gear, 'N');

  const expectedSpacing = TRACTOR_REAR_HITCH + CART_FRONT_HITCH;
  const distToFirst = Math.hypot(tug.x - tug.trailers[0].x, tug.z - tug.trailers[0].z);
  assert.ok(Math.abs(distToFirst - expectedSpacing) < 1e-4);
});

test('forward throttle accelerates tug along heading and advances wheel spin', () => {
  const sim = createInitialSimulationState();
  let tug = createInitialBaggageTugState();
  const startZ = tug.z;

  for (let i = 0; i < 40; i++) {
    tug = stepBaggageTug(tug, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
  }

  assert.equal(tug.gear, 'D');
  assert.ok(tug.speed > 5.0);
  // yaw = 0 faces +Z out of West Depot toward service corridor
  assert.ok(tug.z > startZ + 4.0);
  assert.ok(tug.wheelSpin > 5.0);
});

test('steering while accelerating curves path and articulates all 3 trailers smoothly', () => {
  const sim = createInitialSimulationState();
  let tug = createInitialBaggageTugState();
  const startYaw = tug.yaw;

  for (let i = 0; i < 50; i++) {
    tug = stepBaggageTug(tug, { throttle: 1, steer: 1, handbrake: false }, sim, 0.03);
  }

  assert.ok(tug.steerAngle > 0.25);
  assert.notEqual(tug.yaw, startYaw);

  // Trailers remain chained at hitch spacing without drifting apart
  const hitchX = tug.x - Math.sin(tug.yaw) * TRACTOR_REAR_HITCH;
  const hitchZ = tug.z - Math.cos(tug.yaw) * TRACTOR_REAR_HITCH;
  const cart0FrontDist = Math.hypot(hitchX - tug.trailers[0].x, hitchZ - tug.trailers[0].z);
  assert.ok(Math.abs(cart0FrontDist - CART_FRONT_HITCH) < 1e-3);
  assert.ok(Math.abs(tug.trailers[0].yaw - tug.yaw) > 0.02);
});

test('reverse input brakes moving tug to a stop before engaging reverse gear', () => {
  const sim = createInitialSimulationState();
  let tug = createInitialBaggageTugState();

  for (let i = 0; i < 25; i++) {
    tug = stepBaggageTug(tug, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
  }
  assert.ok(tug.speed > 2.0);

  // Apply brake/reverse for a few steps: speed drops and braking flag is true
  tug = stepBaggageTug(tug, { throttle: -1, steer: 0, handbrake: false }, sim, 0.03);
  assert.equal(tug.braking, true);

  // Continue holding S to stop and enter reverse
  for (let i = 0; i < 45; i++) {
    tug = stepBaggageTug(tug, { throttle: -1, steer: 0, handbrake: false }, sim, 0.03);
  }
  assert.equal(tug.gear, 'R');
  assert.ok(tug.speed < -1.0);
});

test('collision prevents baggage tug from driving through Terminal 3 concourse wall', () => {
  const sim = createInitialSimulationState();
  let tug = {
    ...createInitialBaggageTugState(),
    x: -57,
    z: -34,
    yaw: Math.PI,
    speed: 10,
  };

  for (let i = 0; i < 40; i++) {
    tug = stepBaggageTug(tug, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
  }

  assert.ok(tug.z >= -37.2 + TUG_RADIUS - 1e-4);
});

test('fuel bowser, catering truck, and pushback tractor exhibit distinct handling characteristics', () => {
  const sim = createInitialSimulationState();
  let fuel = createInitialFuelBowserState();
  let catering = createInitialCateringTruckState();
  let pushback = createInitialPushbackTractorState();

  assert.notEqual(FUEL_BOWSER_SPEC.massKg, PUSHBACK_TRACTOR_SPEC.massKg);
  assert.notEqual(CATERING_TRUCK_SPEC.maxSpeed, PUSHBACK_TRACTOR_SPEC.maxSpeed);

  for (let i = 0; i < 60; i++) {
    fuel = stepGroundVehicle(fuel, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
    catering = stepGroundVehicle(catering, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
    pushback = stepGroundVehicle(pushback, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
  }

  assert.ok(catering.speed > pushback.speed);
  assert.ok(fuel.speed > pushback.speed);
});

test('engine off prevents acceleration and parking brake holds vehicle stationary', () => {
  const sim = createInitialSimulationState();
  let tugOff = { ...createInitialBaggageTugState(), engineOn: false };
  for (let i = 0; i < 20; i++) {
    tugOff = stepBaggageTug(tugOff, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
  }
  assert.equal(tugOff.speed, 0);

  let tugParked = { ...createInitialBaggageTugState(), parkingBrake: true };
  for (let i = 0; i < 20; i++) {
    tugParked = stepBaggageTug(tugParked, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
  }
  assert.equal(tugParked.speed, 0);
});

test('manual transmission caps forward speed by selected gear', () => {
  const sim = createInitialSimulationState();
  let gear1: SimpleGroundVehicleState = {
    ...createInitialFuelBowserState(),
    transmissionMode: 'MANUAL',
    manualGear: '1',
  };
  let gear3: SimpleGroundVehicleState = {
    ...createInitialFuelBowserState(),
    transmissionMode: 'MANUAL',
    manualGear: '3',
  };

  for (let i = 0; i < 120; i++) {
    gear1 = stepGroundVehicle(gear1, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
    gear3 = stepGroundVehicle(gear3, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
  }

  assert.ok(gear3.speed > gear1.speed * 1.8);
});

test('baggage tug can uncouple trailers, leave them behind, and repair restores health & fuel', () => {
  const sim = createInitialSimulationState();
  let tug = createInitialBaggageTugState();
  const initialTrailerZ = tug.trailers[0].z;

  tug = toggleTugTrailerCoupling(tug);
  assert.equal(tug.trailersCoupled, false);

  for (let i = 0; i < 30; i++) {
    tug = stepBaggageTug(tug, { throttle: 1, steer: 0, handbrake: false }, sim, 0.03);
  }
  assert.equal(tug.trailers[0].z, initialTrailerZ);
  assert.ok(tug.fuelPct < 100);

  // Too far away won't magically recouple; collide to damage then repair
  const damaged = { ...tug, healthPct: 55, fuelPct: 32 };
  const repaired = repairAndRefuelVehicle(damaged);
  assert.equal(repaired.healthPct, 100);
  assert.equal(repaired.fuelPct, 100);
});
