import test from 'node:test';
import assert from 'node:assert/strict';
import { getBlockingZoneId, isSafeVegetationSpot } from './sceneryClearance';
import { RUNWAY_EXIT_EAST_X, RUNWAY_HOLD_SHORT_X, RUNWAY_Z, TAXIWAY_IN_Z, TAXIWAY_OUT_Z } from './aircraftTrafficController';

test('scenery clearance strictly blocks trees on runway and approach/climbout paths', () => {
  for (let x = -500; x <= 500; x += 25) {
    assert.equal(isSafeVegetationSpot(x, RUNWAY_Z), false, `Runway point (${x}, ${RUNWAY_Z}) must be clear`);
    assert.equal(isSafeVegetationSpot(x, RUNWAY_Z - 28), false);
    assert.equal(isSafeVegetationSpot(x, RUNWAY_Z + 28), false);
  }
});

test('scenery clearance strictly blocks taxiways, connectors, stands, and entrance road', () => {
  for (let x = -220; x <= 220; x += 20) {
    assert.equal(isSafeVegetationSpot(x, TAXIWAY_IN_Z), false);
    assert.equal(isSafeVegetationSpot(x, TAXIWAY_OUT_Z), false);
    assert.equal(isSafeVegetationSpot(x, (TAXIWAY_IN_Z + TAXIWAY_OUT_Z) * 0.5), false);
  }
  assert.equal(isSafeVegetationSpot(RUNWAY_HOLD_SHORT_X, 130), false);
  assert.equal(isSafeVegetationSpot(RUNWAY_EXIT_EAST_X, 130), false);
  assert.equal(isSafeVegetationSpot(0, 0), false);
  assert.equal(isSafeVegetationSpot(-78, -22), false);
  assert.equal(isSafeVegetationSpot(0, -145), false);
  assert.equal(getBlockingZoneId(0, 190), 'runway_and_approach');
});

test('scenery clearance permits landscaped perimeter zones outside operational corridors', () => {
  assert.equal(isSafeVegetationSpot(-360, -180), true);
  assert.equal(isSafeVegetationSpot(360, -180), true);
  assert.equal(isSafeVegetationSpot(0, 290), true);
  assert.equal(isSafeVegetationSpot(-320, 285), true);
  assert.equal(isSafeVegetationSpot(340, 275), true);
  assert.equal(isSafeVegetationSpot(-180, -210), true);
});
