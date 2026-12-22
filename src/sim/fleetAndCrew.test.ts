import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canHireCrewSlot,
  createDefaultFleetState,
  CREW_ROSTER,
  FLEET_CATALOG,
  getActiveStandIdsForPlaneCount,
  getCrewServiceSpeedMultiplier,
  PLANE_EXPANSION_SLOTS,
  sanitizeFleetState,
} from './fleetAndCrew';

test('starter fleet provides core vehicles, 1 bus, 1 plane, and 0 hired crew', () => {
  const fleet = createDefaultFleetState();
  assert.deepEqual(fleet.ownedVehicles, ['baggage_tug', 'fuel_bowser', 'pushback_tractor']);
  assert.equal(fleet.ownedBusCount, 1);
  assert.equal(fleet.unlockedPlaneCount, 1);
  assert.equal(fleet.hiredCrewIds.length, 0);
  assert.deepEqual(getActiveStandIdsForPlaneCount(1), ['301']);
  assert.deepEqual(getActiveStandIdsForPlaneCount(4), ['301', '302', '303', '304']);
  assert.ok(FLEET_CATALOG.some((i) => i.id === 'catering_truck' && !i.starterOwned && i.price > 0));
  assert.equal(PLANE_EXPANSION_SLOTS.length, 5);
  assert.equal(CREW_ROSTER.length, 5);
});

test('crew hiring allows choosing any crew lead up to unlocked plane cap and boosts service speed', () => {
  const fleet = createDefaultFleetState();
  // Flexible hiring: player can hire ANY crew lead (e.g., crew_1 or crew_2) as long as hired count < unlockedPlaneCount
  assert.equal(canHireCrewSlot(fleet, 'crew_1').ok, true);
  assert.equal(canHireCrewSlot(fleet, 'crew_2').ok, true);

  const oneCrew = { ...fleet, hiredCrewIds: ['crew_1'] };
  assert.ok(getCrewServiceSpeedMultiplier(oneCrew) > getCrewServiceSpeedMultiplier(fleet));
  assert.equal(canHireCrewSlot(oneCrew, 'crew_1').ok, false);
  // Cap reached (1/1)
  assert.equal(canHireCrewSlot(oneCrew, 'crew_2').ok, false);

  const twoPlanes = { ...oneCrew, unlockedPlaneCount: 2 };
  assert.equal(canHireCrewSlot(twoPlanes, 'crew_2').ok, true);
  assert.equal(canHireCrewSlot(twoPlanes, 'crew_4').ok, true);
});

test('sanitizeFleetState clamps out-of-range values, keeps starter vehicles, and preserves valid aircraft types', () => {
  const clean = sanitizeFleetState({
    ownedVehicles: ['snow_plow', 'bogus_car'],
    ownedBusCount: 99,
    unlockedPlaneCount: 0,
    hiredCrewIds: ['crew_1', 'crew_2', 'crew_3'],
    unlockedAircraftTypes: ['B787', 'INVALID_JET', 'A350'],
  });
  assert.ok(clean.ownedVehicles.includes('baggage_tug'));
  assert.ok(clean.ownedVehicles.includes('snow_plow'));
  assert.equal(clean.ownedBusCount, 4);
  assert.equal(clean.unlockedPlaneCount, 1);
  assert.equal(clean.hiredCrewIds.length, 1);
  assert.deepEqual(clean.unlockedAircraftTypes, ['A320', 'B787', 'A350']);
});
