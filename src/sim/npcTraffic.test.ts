import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialSimulationState } from './apronSimulation';
import {
  createInitialGroundCrew,
  createInitialShuttleBuses,
  getShiftForHour,
  stepGroundCrewAndBuses,
} from './npcTraffic';

test('shift schedule changes by game hour', () => {
  assert.equal(getShiftForHour(8), 'morning_peak');
  assert.equal(getShiftForHour(14), 'day_ops');
  assert.equal(getShiftForHour(19), 'evening_peak');
  assert.equal(getShiftForHour(2), 'night_skeleton');
});

test('night skeleton shift reduces active ground crew while day shifts activate full crew', () => {
  const sim = createInitialSimulationState();
  const crew = createInitialGroundCrew();
  const buses = createInitialShuttleBuses();

  const day = stepGroundCrewAndBuses(crew, buses, sim.stands, 12.0, 0.1);
  assert.equal(day.shift, 'day_ops');
  assert.equal(day.workers.filter((w) => w.active).length, 8);

  const night = stepGroundCrewAndBuses(crew, buses, sim.stands, 2.0, 0.1);
  assert.equal(night.shift, 'night_skeleton');
  assert.equal(night.workers.filter((w) => w.active).length, 4);
});

test('shuttle buses advance smoothly along closed loops without NaN', () => {
  const sim = createInitialSimulationState();
  const crew = createInitialGroundCrew();
  let buses = createInitialShuttleBuses();
  const startX = buses[0].x;
  const startZ = buses[0].z;

  for (let i = 0; i < 40; i++) {
    const res = stepGroundCrewAndBuses(crew, buses, sim.stands, 10, 0.1);
    buses = res.buses;
  }

  assert.ok(Math.hypot(buses[0].x - startX, buses[0].z - startZ) > 1.0);
  assert.ok(Number.isFinite(buses[0].x) && Number.isFinite(buses[0].z));
});
