import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSimulationState, triggerStandPushback } from './apronSimulation';
import { RUNWAY_Z, TAXIWAY_IN_Z } from './aircraftTrafficController';
import {
  computeStandAircraftPose,
  getAircraftExclusionZones,
  getSingleRunwayOwner,
  isRunwaySafetyHoldActive,
} from './runwayAtcLogic';

test('single-runway ATC lock reports active owner and safety hold strictly', () => {
  const sim = createInitialSimulationState();
  assert.equal(getSingleRunwayOwner(sim.stands), null);
  assert.equal(isRunwaySafetyHoldActive(sim.stands), false);

  sim.stands[0].phase = 'TAXI_OUT';
  sim.stands[0].phaseProgress = 0.5;
  assert.equal(getSingleRunwayOwner(sim.stands), '301');
  assert.equal(isRunwaySafetyHoldActive(sim.stands), true);

  // Attempting to dispatch Stand 302 while Stand 301 is retracting jetway or on runway must be blocked
  const retracting = { ...sim, stands: sim.stands.map((s) => (s.standId === '301' ? { ...s, phase: 'JETWAY_RETRACTING' as const } : s)) };
  assert.equal(getSingleRunwayOwner(retracting.stands), '301');
  assert.equal(triggerStandPushback(retracting, '302').stands.find((s) => s.standId === '302')?.phase, sim.stands[1].phase);

  const blocked = triggerStandPushback(sim, '302');
  assert.equal(blocked.stands.find((s) => s.standId === '302')?.phase, sim.stands[1].phase);
});

test('arriving aircraft lands on real asphalt runway (z=190) FIRST before taxiing via Taxiway IN into Stand 301', () => {
  const sim = createInitialSimulationState();
  const st = { ...sim.stands[0], phase: 'RETURNING' as const, phaseProgress: 0.1 };

  // Stage A: empty gate
  assert.equal(computeStandAircraftPose(st).visible, false);

  // Stage B: touchdown on REAL runway (z = RUNWAY_Z = 190)
  const touchdown = computeStandAircraftPose({ ...st, phaseProgress: 0.55 });
  assert.equal(touchdown.visible, true);
  assert.equal(touchdown.z, RUNWAY_Z);
  assert.ok(touchdown.y < 1.0, `touchdown should be on runway surface, got y=${touchdown.y}`);

  // Stage C: taxiway IN connector (z = TAXIWAY_IN_Z = 72)
  const taxiIn = computeStandAircraftPose({ ...st, phaseProgress: 0.72 });
  assert.equal(taxiIn.z, TAXIWAY_IN_Z);

  // Stage D: parked at gate for deplaning
  const docked = computeStandAircraftPose({ ...st, phaseProgress: 0.90 });
  assert.equal(docked.x, st.x);
  assert.equal(docked.y, 0);
  assert.ok(docked.z < 10);
});

test('departing aircraft rolls along real asphalt runway before climbing and fading out', () => {
  const sim = createInitialSimulationState();
  const st = { ...sim.stands[0], phase: 'TAXI_OUT' as const, phaseProgress: 0.45 };
  const roll = computeStandAircraftPose(st);
  assert.equal(roll.z, RUNWAY_Z);
  assert.ok(roll.opacity > 0.9);

  const climb = computeStandAircraftPose({ ...st, phaseProgress: 0.97 });
  assert.ok(climb.y > 40);
  assert.ok(climb.opacity < 0.5);
});

test('arriving aircraft curves smoothly onto stand centerline with bounded step heading changes', () => {
  const sim = createInitialSimulationState();
  const st = { ...sim.stands[0], phase: 'RETURNING' as const, phaseProgress: 0.60 };
  let prev = computeStandAircraftPose(st);
  let maxDeltaYaw = 0;
  for (let i = 1; i <= 112; i++) {
    const p = 0.60 + (i / 112) * 0.28;
    const curr = computeStandAircraftPose({ ...st, phaseProgress: p });
    let dy = curr.yaw - prev.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    maxDeltaYaw = Math.max(maxDeltaYaw, Math.abs(dy));
    prev = curr;
  }
  // Smooth Bezier fillet corners avoid instant 90-degree snaps
  assert.ok(maxDeltaYaw < 0.35, `heading snapped too sharply: maxDeltaYaw=${maxDeltaYaw}`);
});

test('aircraft exclusion zones protect fuselage and both left/right jet engine danger cones', () => {
  const sim = createInitialSimulationState();
  const zones = getAircraftExclusionZones([sim.stands[0]]);
  const kinds = zones.map((z) => z.kind);
  assert.ok(kinds.includes('fuselage'));
  assert.equal(kinds.filter((k) => k === 'engine').length, 2);
});

test('departures slow smoothly through turns, follow painted taxiways, and clear parked stands', () => {
  const sim = createInitialSimulationState();
  for (const stand of sim.stands) {
    let minTurnSpeed = Infinity;
    let maxStraightSpeed = 0;
    let hitTaxiwayOut = false;

    for (let i = 0; i <= 44; i++) {
      const p = (i / 44) * 0.43;
      const st = { ...stand, phase: 'TAXI_OUT' as const, phaseProgress: p };
      const pose = computeStandAircraftPose(st);
      assert.equal(pose.visible, true);
      if (Math.abs(pose.z - 128) < 1.5) hitTaxiwayOut = true;
      if (pose.sequenceStep.startsWith('Turning')) {
        minTurnSpeed = Math.min(minTurnSpeed, pose.speedKmh);
      } else {
        maxStraightSpeed = Math.max(maxStraightSpeed, pose.speedKmh);
      }
    }

    assert.equal(hitTaxiwayOut, true, `Stand ${stand.standId} must taxi along painted TAXIWAY_OUT_Z (128)`);
    assert.ok(
      minTurnSpeed < maxStraightSpeed,
      `Stand ${stand.standId} must slow down on turns (turn=${minTurnSpeed} < straight=${maxStraightSpeed})`,
    );
  }
});

test('multi-cycle departure and arrival sequence reserves zones and has zero aircraft overlaps', async () => {
  const { stepApronSimulation } = await import('./apronSimulation');
  const { findAircraftOverlapPairs, getOccupiedTrafficZones } = await import('./runwayAtcLogic');
  let sim = createInitialSimulationState();

  // Dispatch Stand 301 and simulate across full departure + empty gate + arrival + deplaning cycle
  sim = triggerStandPushback(sim, '301');
  let sawEmptyGate = false;
  let sawRunwayReservation = false;
  let emptyTicks = 0;

  for (let tick = 0; tick < 3000; tick++) {
    sim = stepApronSimulation(sim, 0.1);
    const s301 = sim.stands.find((s) => s.standId === '301')!;
    const zones = getOccupiedTrafficZones(sim.stands);
    if (zones.RUNWAY_01 === '301') sawRunwayReservation = true;
    if (s301.phase === 'RETURNING' && s301.phaseProgress < 0.28) {
      sawEmptyGate = true;
      emptyTicks++;
    }

    const overlaps = findAircraftOverlapPairs(sim.stands);
    assert.equal(
      overlaps.length,
      0,
      `Detected aircraft overlap at tick ${tick}: ${JSON.stringify(overlaps)}`,
    );
  }

  assert.equal(sawRunwayReservation, true, 'Stand 301 must reserve RUNWAY_01 during departure/arrival');
  assert.equal(sawEmptyGate, true, 'Stand 301 must remain visibly empty after takeoff');
  assert.ok(emptyTicks >= 300, `Empty gate interval should be >= 30s (got ${emptyTicks * 0.1}s)`);
});

