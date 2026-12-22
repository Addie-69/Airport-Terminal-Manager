import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AircraftTrafficState,
  buildAirportFlightSchedule,
  createInitialAutonomousTraffic,
  stepAutonomousTraffic,
} from './flightSchedule';
import { getAirportById } from './worldAirports';

test('flight schedule includes fictional airlines, delays, cancellations in cold weather, and required services', () => {
  const tehran = getAirportById('tehran');
  const winterSched = buildAirportFlightSchedule(tehran, 9.0, true);
  const summerSched = buildAirportFlightSchedule(tehran, 9.0, false);

  assert.equal(winterSched.length, 8);
  assert.ok(winterSched.some((e) => e.status === 'DELAYED'));
  assert.ok(winterSched.some((e) => e.status === 'CANCELLED'));
  assert.ok(winterSched[0].requiredServices.includes('DEICE'));
  assert.ok(!summerSched[0].requiredServices.includes('DEICE'));
});

test('autonomous traffic progresses smoothly across all 11 states without NaN positions', () => {
  const airport = getAirportById('beijing');
  let actors = createInitialAutonomousTraffic(airport);
  const seenStates = new Set<AircraftTrafficState>(actors.map((a) => a.state));

  for (let i = 0; i < 800; i++) {
    actors = stepAutonomousTraffic(actors, 0.1, { runwayBlocked: false, deiceRequired: false });
    for (const a of actors) {
      seenStates.add(a.state);
      assert.ok(Number.isFinite(a.x));
      assert.ok(Number.isFinite(a.y));
      assert.ok(Number.isFinite(a.z));
    }
  }

  const expected: AircraftTrafficState[] = [
    'SCHEDULED',
    'APPROACHING',
    'LANDING',
    'TAXIING_IN',
    'PARKED',
    'SERVICING',
    'READY_FOR_DEPARTURE',
    'PUSHBACK',
    'TAXIING_OUT',
    'TAKEOFF',
    'DEPARTED',
  ];
  for (const st of expected) {
    assert.ok(seenStates.has(st), `Expected state ${st} to be visited`);
  }
});

test('runway snow blockage holds landing and takeoff aircraft cleanly', () => {
  const airport = getAirportById('tehran');
  let actors = createInitialAutonomousTraffic(airport);
  actors = actors.map((a, idx) =>
    idx === 0 ? { ...a, state: 'LANDING', stateProgress: 0.5 } : a,
  );
  const stepped = stepAutonomousTraffic(actors, 0.1, { runwayBlocked: true });
  assert.equal(stepped[0].holdingForClearance, true);
  assert.equal(stepped[0].speed, 0);
});
