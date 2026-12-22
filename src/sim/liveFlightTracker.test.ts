import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialSimulationState, stepApronSimulation } from './apronSimulation';
import {
  computeAirlineStatistics,
  createInitialLiveFlightTracks,
  stepLiveFlightTracks,
} from './liveFlightTracker';
import { computeStandAircraftPose } from './runwayAtcLogic';

test('live tracker seeds all 30 unique aircraft and binds Stands 301-304', () => {
  const sim = createInitialSimulationState();
  const tracks = createInitialLiveFlightTracks(sim.currentAirportId, sim.dayHour);
  assert.equal(tracks.length, 30);

  const standIds = tracks
    .filter((t) => t.isOnActiveAirport)
    .map((t) => t.gateId)
    .sort();
  assert.deepEqual(standIds, ['301', '302', '303', '304']);

  for (const stand of sim.stands) {
    const matched = tracks.find((t) => t.gateId === stand.standId);
    assert.ok(matched, `Missing live track for stand ${stand.standId}`);
    assert.equal(matched.aircraftId, stand.aircraftId);
    assert.equal(matched.profile.registration, stand.registration);
  }
});

test('takeoff pose accelerates smoothly from rest, rotates at Vr, lifts off, and retracts gear', () => {
  const sim = createInitialSimulationState();
  const stand = { ...sim.stands[0], phase: 'TAXI_OUT' as const };

  const lineup = computeStandAircraftPose({ ...stand, phaseProgress: 0.46 });
  const accel = computeStandAircraftPose({ ...stand, phaseProgress: 0.62 });
  const rotating = computeStandAircraftPose({ ...stand, phaseProgress: 0.74 });
  const climb = computeStandAircraftPose({ ...stand, phaseProgress: 0.90 });

  assert.ok(lineup.speedKmh <= 35, `Expected low lineup speed, got ${lineup.speedKmh}`);
  assert.ok(accel.speedKmh > lineup.speedKmh, `Aircraft must accelerate during takeoff roll (${lineup.speedKmh} -> ${accel.speedKmh})`);
  assert.ok(rotating.speedKmh >= 245, `Expected Vr speed near rotation, got ${rotating.speedKmh}`);
  assert.ok(rotating.pitch > 0 || climb.pitch > 0, 'Aircraft should pitch nose-up (+X rotation) for rotation/climb');
  assert.ok(climb.y > 0.5 && climb.altitudeFt > 100, 'Aircraft must lift off and climb');
  assert.ok(climb.gearDeploy < 0.25, 'Landing gear must retract smoothly after liftoff');
});

test('landing pose decelerates smoothly down to taxi speed before parking at gate', () => {
  const sim = createInitialSimulationState();
  const stand = { ...sim.stands[0], phase: 'RETURNING' as const };

  const approach = computeStandAircraftPose({ ...stand, phaseProgress: 0.32 });
  const rollout = computeStandAircraftPose({ ...stand, phaseProgress: 0.52 });
  const taxiIn = computeStandAircraftPose({ ...stand, phaseProgress: 0.74 });
  const parked = computeStandAircraftPose({ ...stand, phaseProgress: 0.92 });

  assert.ok(approach.speedKmh >= 220 && approach.altitudeFt > 50);
  assert.ok(rollout.speedKmh < approach.speedKmh, 'Aircraft must decelerate during rollout');
  assert.ok(taxiIn.speedKmh >= 15 && taxiIn.speedKmh <= 30, `Taxi speed must be 15-30 km/h, got ${taxiIn.speedKmh}`);
  assert.equal(parked.speedKmh, 0);
  assert.equal(parked.gearDeploy, 1);
});

test('live tracker advances airborne positions, logs completed legs, and computes airline stats', () => {
  let sim = createInitialSimulationState();
  const initialAirborne = sim.liveTracks.find((t) => t.status === 'Airborne' && !t.isOnActiveAirport)!;
  const startX = initialAirborne.mapX;
  const startY = initialAirborne.mapY;

  let tracks = sim.liveTracks;
  for (let i = 0; i < 60; i++) {
    sim = stepApronSimulation(sim, 0.08);
    tracks = stepLiveFlightTracks(tracks, 0.8, sim);
  }
  const moved = tracks.find((t) => t.aircraftId === initialAirborne.aircraftId)!;
  assert.ok(
    Math.hypot(moved.mapX - startX, moved.mapY - startY) > 0.01,
    'Airborne aircraft must advance along its route arc',
  );

  // Fast-forward long enough for at least one leg to finish and record history
  const startHistTotal = tracks.reduce((sum, t) => sum + t.history.length, 0);
  for (let i = 0; i < 200; i++) {
    tracks = stepLiveFlightTracks(tracks, 2.0, sim);
  }
  const endHistTotal = tracks.reduce((sum, t) => sum + t.history.length, 0);
  assert.ok(endHistTotal > startHistTotal, 'Completed flights should append to aircraft flight history');

  const stats = computeAirlineStatistics(tracks);
  assert.equal(stats.length, 6);
  for (const s of stats) {
    assert.equal(s.totalAircraft, 5);
    assert.equal(s.passengerCount + s.privateCount + s.businessCount, 5);
    assert.ok(s.onTimePct >= 0 && s.onTimePct <= 100);
  }
});
