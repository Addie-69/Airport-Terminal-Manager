import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AIRPORT_BUILDING_COLLIDERS,
  AIRCRAFT_DIMENSIONS,
  AUTONOMOUS_GATE_SLOTS,
  checkAircraftOverlap,
  checkAircraftVsBuildings,
  checkAircraftVsVehicle,
  checkVehicleVsBuildings,
  CollisionLayer,
  computeAircraftHeading,
  getAircraftCollisionBodies,
  isPathBlockedAhead,
  isRunwayOccupied,
  layersCanCollide,
  pickAvailableRemoteGate,
  TAXIWAY_IN_Z,
  TAXIWAY_OUT_Z,
  RUNWAY_Z,
} from './aircraftTrafficController';
import {
  AutonomousFlightActor,
  createInitialAutonomousTraffic,
  stepAutonomousTraffic,
} from './flightSchedule';
import { getAirportById } from './worldAirports';

test('collision layer bitmasks filter aircraft, vehicles, buildings, and ground correctly', () => {
  assert.equal(layersCanCollide(CollisionLayer.AIRCRAFT, CollisionLayer.AIRCRAFT), true);
  assert.equal(layersCanCollide(CollisionLayer.AIRCRAFT, CollisionLayer.VEHICLE), true);
  assert.equal(layersCanCollide(CollisionLayer.AIRCRAFT, CollisionLayer.BUILDING), true);
  assert.equal(layersCanCollide(CollisionLayer.VEHICLE, CollisionLayer.BUILDING), true);
  assert.equal(layersCanCollide(CollisionLayer.AIRCRAFT, CollisionLayer.GROUND), false);
});

test('aircraft heading matches aircraftBuilder (-Z nose) convention', () => {
  assert.ok(Math.abs(computeAircraftHeading(0, -1) - 0) < 0.001); // North (-Z)
  assert.ok(Math.abs(computeAircraftHeading(1, 0) + Math.PI / 2) < 0.001); // East (+X)
  assert.ok(Math.abs(computeAircraftHeading(-1, 0) - Math.PI / 2) < 0.001); // West (-X)
});

test('aircraft collision bodies cover nose, fuselage, tail, wings, and gear along -Z nose', () => {
  const bodies = getAircraftCollisionBodies(0, 0, 0, 'B777');
  const nose = bodies.find((b) => b.part === 'nose')!;
  const tail = bodies.find((b) => b.part === 'tail')!;
  assert.ok(nose.z < 0, 'nose must be ahead on -Z at yaw=0');
  assert.ok(tail.z > 0, 'tail must be behind on +Z at yaw=0');
  assert.ok(AIRCRAFT_DIMENSIONS.B777.wingspan > AIRCRAFT_DIMENSIONS.ARJ21.wingspan);
});

test('taxiway and runway lanes maintain widebody-safe separation', () => {
  assert.ok(TAXIWAY_OUT_Z - TAXIWAY_IN_Z >= 52, 'A1-IN and A2-OUT must clear widebody wingspans');
  assert.ok(RUNWAY_Z - TAXIWAY_OUT_Z >= 56, 'Runway must clear taxiway A2-OUT');
});

test('building colliders block perimeter walls while keeping terminal grand entrance walkable', () => {
  assert.ok(AIRPORT_BUILDING_COLLIDERS.length >= 6);
  const clippedAcWest = { x: -30, y: 0, z: -38, yaw: 0, type: 'A320' as const };
  assert.equal(checkAircraftVsBuildings(clippedAcWest)?.id, 'terminal_airside_w');
  // Grand entrance portal x in -12..+12, z in -40.5..-37.2 is walkable inside the terminal
  assert.equal(checkVehicleVsBuildings(0, -38.5, 0.8), null);
  assert.equal(checkVehicleVsBuildings(0, -52, 0.8), null);
  // Side walls still solid
  assert.equal(checkVehicleVsBuildings(-30, -38.5, 1.0)?.id, 'terminal_airside_w');
  assert.equal(checkVehicleVsBuildings(30, -38.5, 1.0)?.id, 'terminal_airside_e');
  assert.equal(checkVehicleVsBuildings(0, -82, 1.0)?.id, 'terminal_wall_back');
  assert.equal(checkVehicleVsBuildings(-195, -30, 2.5)?.id, 'west_hangar_1');
  assert.equal(checkVehicleVsBuildings(0, 20, 2.5), null);
});

test('checkAircraftOverlap detects overlapping fuselages/wings and allows altitude separation', () => {
  const a = { x: 0, y: 0, z: 0, yaw: 0, type: 'A320' as const };
  const close = { x: 18, y: 0, z: 0, yaw: 0, type: 'A320' as const };
  const far = { x: 90, y: 0, z: 0, yaw: 0, type: 'A320' as const };
  const above = { x: 0, y: 24, z: 0, yaw: 0, type: 'A320' as const };

  assert.equal(checkAircraftOverlap(a, close), true);
  assert.equal(checkAircraftOverlap(a, far), false);
  assert.equal(checkAircraftOverlap(a, above), false);
});

test('checkAircraftVsVehicle detects ground vehicle intersecting nose (-Z) or wing', () => {
  const ac = { x: 0, y: 0, z: 0, yaw: 0, type: 'C919' as const };
  assert.equal(checkAircraftVsVehicle(ac, 0, -12, 2), true);
  assert.equal(checkAircraftVsVehicle(ac, 45, 45, 2), false);
});

test('two aircraft moving head-on stop safely before overlapping', () => {
  const airport = getAirportById('beijing');
  const [a0, a1] = createInitialAutonomousTraffic(airport);
  const westBound = {
    ...a0,
    id: 'headon_west',
    state: 'TAXIING_OUT' as const,
    stateProgress: 0.4,
    x: 40,
    y: 0,
    z: TAXIWAY_OUT_Z,
    yaw: Math.PI / 2, // facing West (-X)
    speed: 8,
    reservedGate: 'R1' as const,
    reservedSegment: 'TAXIWAY_A2_OUT' as const,
  };
  const eastBound = {
    ...a1,
    id: 'headon_east',
    state: 'TAXIING_IN' as const,
    stateProgress: 0.4,
    x: -20,
    y: 0,
    z: TAXIWAY_OUT_Z,
    yaw: -Math.PI / 2, // facing East (+X)
    speed: 8,
    reservedGate: 'R2' as const,
    reservedSegment: 'TAXIWAY_A1_IN' as const,
  };

  let sim: AutonomousFlightActor[] = [westBound, eastBound];
  for (let i = 0; i < 60; i++) {
    sim = stepAutonomousTraffic(sim, 0.1);
    assert.equal(
      checkAircraftOverlap(
        { x: sim[0].x, y: sim[0].y, z: sim[0].z, yaw: sim[0].yaw, type: sim[0].aircraftType },
        { x: sim[1].x, y: sim[1].y, z: sim[1].z, yaw: sim[1].yaw, type: sim[1].aircraftType },
        1.0,
      ),
      false,
      `Head-on aircraft overlapped at tick ${i}`,
    );
  }
});

test('two aircraft approaching the same gate cannot both reserve or occupy it', () => {
  const reserved = new Set(['R1']);
  assert.equal(pickAvailableRemoteGate(reserved, 'R1'), 'R2');
  reserved.add('R2');
  assert.equal(pickAvailableRemoteGate(reserved, 'R1'), null);

  const airport = getAirportById('beijing');
  const [a0, a1] = createInitialAutonomousTraffic(airport);
  const occupied = {
    ...a0,
    id: 'gate_owner',
    state: 'SERVICING' as const,
    stateProgress: 0.2,
    x: AUTONOMOUS_GATE_SLOTS.R1.x,
    y: 0,
    z: AUTONOMOUS_GATE_SLOTS.R1.z,
    yaw: 0,
    reservedGate: 'R1' as const,
    reservedSegment: 'GATE_R1' as const,
  };
  const inbound = {
    ...a1,
    id: 'gate_waiter',
    state: 'SCHEDULED' as const,
    stateProgress: 0.99,
    reservedGate: 'R1' as const,
    reservedSegment: null,
  };
  const next = stepAutonomousTraffic([occupied, inbound], 0.5);
  assert.notEqual(next[1].reservedGate, 'R1', 'Inbound aircraft must reassign away from occupied R1');
});

test('runway occupancy lock and path blocking prevent conflicting movements', () => {
  const actors = [
    { id: 'a1', state: 'LANDING', y: 0, z: RUNWAY_Z },
    { id: 'a2', state: 'TAXIING_OUT', y: 0, z: TAXIWAY_OUT_Z },
  ];
  assert.equal(isRunwayOccupied('a2', actors), true);
  assert.equal(isRunwayOccupied('a1', actors), false);

  // Heading East (-PI/2): leader at x=60 blocks follower at x=25
  const lead = { x: 60, y: 0, z: TAXIWAY_OUT_Z, yaw: -Math.PI / 2, type: 'A320' as const };
  const follower = { x: 25, y: 0, z: TAXIWAY_OUT_Z, yaw: -Math.PI / 2, type: 'A320' as const };
  assert.equal(isPathBlockedAhead(follower, [lead], 55), true);
  assert.equal(isPathBlockedAhead(lead, [follower], 55), false);
});

test('1000 ticks of autonomous traffic never overlap on the ground or share a runway', () => {
  const airport = getAirportById('beijing');
  let actors = createInitialAutonomousTraffic(airport);

  for (let i = 0; i < 1000; i++) {
    actors = stepAutonomousTraffic(actors, 0.1, { runwayBlocked: false, deiceRequired: false });
    const [a0, a1] = actors;
    const bothVisible =
      a0.state !== 'SCHEDULED' &&
      a0.state !== 'DEPARTED' &&
      a1.state !== 'SCHEDULED' &&
      a1.state !== 'DEPARTED';
    if (bothVisible) {
      assert.equal(
        checkAircraftOverlap(
          { x: a0.x, y: a0.y, z: a0.z, yaw: a0.yaw, type: a0.aircraftType },
          { x: a1.x, y: a1.y, z: a1.z, yaw: a1.yaw, type: a1.aircraftType },
          2.0,
        ),
        false,
        `Aircraft overlapped at tick ${i}: (${a0.state} @ ${a0.x.toFixed(1)},${a0.z.toFixed(1)}) vs (${a1.state} @ ${a1.x.toFixed(1)},${a1.z.toFixed(1)})`,
      );
      const bothOnRunway =
        (a0.state === 'LANDING' || (a0.state === 'TAKEOFF' && a0.y < 32)) &&
        (a1.state === 'LANDING' || (a1.state === 'TAKEOFF' && a1.y < 32));
      assert.equal(bothOnRunway, false, `Simultaneous runway occupancy at tick ${i}`);
    }
  }
});
