import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSimulationState } from './apronSimulation';
import {
  ALL_STATIC_WORLD_COLLIDERS,
  APRON_PROP_COLLIDERS,
  fillDynamicVehicleColliders,
  getHighwayCarPose,
  HIGHWAY_CAR_COUNT,
  IRAQ_KARBALA_DESK_COLLIDER,
  LOW_POLY_CITY_BUILDINGS,
  PARKED_LOT_CAR_COLLIDERS,
  resolveCircleAgainstWorld,
  STAGED_CART_COLLIDERS,
  TERMINAL_INTERIOR_COLLIDERS,
  WORLD_DRIVE_BOUNDS,
} from './worldColliders';

test('static world colliders cover parked cars, staged carts, fuel depot, hangars, and city buildings', () => {
  assert.equal(PARKED_LOT_CAR_COLLIDERS.length, 36);
  assert.equal(STAGED_CART_COLLIDERS.length, 16);
  assert.ok(LOW_POLY_CITY_BUILDINGS.length > 40);
  assert.ok(ALL_STATIC_WORLD_COLLIDERS.some((b) => b.id === 'airport_hotel'));
  assert.ok(ALL_STATIC_WORLD_COLLIDERS.some((b) => b.id === 'parking_garage'));
  assert.ok(ALL_STATIC_WORLD_COLLIDERS.some((b) => b.id === 'east_fuel_farm'));
  assert.ok(ALL_STATIC_WORLD_COLLIDERS.some((b) => b.id === 'west_hangar_2'));
  assert.ok(ALL_STATIC_WORLD_COLLIDERS.some((b) => b.id === 'west_fire'));
});

test('terminal interior and exterior apron prop colliders block movement solidly', () => {
  assert.ok(TERMINAL_INTERIOR_COLLIDERS.length >= 25);
  assert.ok(APRON_PROP_COLLIDERS.length >= 10);
  assert.ok(IRAQ_KARBALA_DESK_COLLIDER.minX < IRAQ_KARBALA_DESK_COLLIDER.maxX);

  const checkSpots: Array<[number, number, string]> = [
    [-42, -58, 'Check-In Desk'],
    [20 + 3.2, -52, 'Security'],
    [52, -62, 'Cafe'],
    [-22, -68, 'FIDS'],
    [0, -35.8, 'Floodlight'],
    [-25, -33.6, 'Flagpole'],
  ];
  for (const [x, z, expectedSub] of checkSpots) {
    const res = resolveCircleAgainstWorld(x, z, 0.5, WORLD_DRIVE_BOUNDS, ALL_STATIC_WORLD_COLLIDERS);
    assert.equal(res.collided, true, `Expected collider at (${x}, ${z}) for ${expectedSub}`);
  }
});

test('south approach city buildings stay low-rise for aircraft clearance', () => {
  const southBuildings = LOW_POLY_CITY_BUILDINGS.filter((b) => b.z > 240);
  assert.ok(southBuildings.length >= 6);
  for (const b of southBuildings) {
    assert.ok(b.height <= 10, `South building ${b.id} too tall: ${b.height}m`);
    assert.ok(Math.abs(b.x) >= 110, `South building ${b.id} encroaches final approach path`);
  }
});

test('player/vehicle circle collides solidly with parked cars, buses, and city buildings', () => {
  const car = PARKED_LOT_CAR_COLLIDERS[0];
  const carCenterX = (car.minX + car.maxX) * 0.5;
  const carCenterZ = (car.minZ + car.maxZ) * 0.5;
  const resCar = resolveCircleAgainstWorld(
    carCenterX,
    carCenterZ,
    1.2,
    { minX: -320, maxX: 320, minZ: -260, maxZ: 220 },
    ALL_STATIC_WORLD_COLLIDERS,
  );
  assert.equal(resCar.collided, true);
  assert.equal(resCar.hitLabel, 'Parked Car');

  const hotel = LOW_POLY_CITY_BUILDINGS.find((b) => b.id === 'airport_hotel')!;
  const resHotel = resolveCircleAgainstWorld(
    hotel.x,
    hotel.z,
    1.2,
    { minX: -320, maxX: 320, minZ: -260, maxZ: 220 },
    ALL_STATIC_WORLD_COLLIDERS,
  );
  assert.equal(resHotel.collided, true);
  assert.equal(resHotel.hitLabel, 'Skyline Airport Hotel');

  // Dynamic shuttle buses & patrolling GSE vehicles
  const sim = createInitialSimulationState();
  const dyn = fillDynamicVehicleColliders([], sim, { includeHighwayCars: true });
  assert.ok(dyn.length >= sim.shuttleBuses.length * 2 + sim.vehicles.length + HIGHWAY_CAR_COUNT);

  const bus = sim.shuttleBuses[0];
  const resBus = resolveCircleAgainstWorld(bus.x, bus.z, 1.5, WORLD_DRIVE_BOUNDS, [], dyn);
  assert.equal(resBus.collided, true);
  assert.equal(resBus.hitLabel, 'Airport Shuttle Bus');

  const hCar = getHighwayCarPose(0, sim.simTime);
  assert.ok(Number.isFinite(hCar.x) && Number.isFinite(hCar.z));
});
