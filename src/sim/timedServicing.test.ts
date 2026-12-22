import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ApronSimulationState,
  createInitialSimulationState,
  resetStandDepartureTimer,
  stepApronSimulation,
} from './apronSimulation';
import {
  createInitialCareerState,
  ON_TIME_BONUS,
  STEP_REWARDS,
  syncCareerWithSim,
  TURNAROUND_BONUS,
} from './groundOpsMissions';

test('docked flights count down departure timer and freeze while paused', () => {
  const initial = createInitialSimulationState();
  const s301 = initial.stands.find((s) => s.standId === '301')!;
  const startRemaining = s301.departureTimeRemainingSec!;
  assert.ok(startRemaining >= 200, 'starter turnaround timer must give fair time');

  const paused = stepApronSimulation({ ...initial, paused: true }, 10);
  assert.equal(
    paused.stands.find((s) => s.standId === '301')!.departureTimeRemainingSec,
    startRemaining,
    'timer must freeze when simulation is paused',
  );

  // Step 10 seconds in real 0.1s ticks
  let cur = initial;
  for (let i = 0; i < 100; i++) {
    cur = stepApronSimulation(cur, 0.1);
  }
  const afterRemaining = cur.stands.find((s) => s.standId === '301')!.departureTimeRemainingSec!;
  assert.ok(Math.abs((startRemaining - afterRemaining) - 10) < 0.25, 'timer should tick ~10s');
});

test('locked stands never count down or become late, and resetStandDepartureTimer restores fresh timer', () => {
  let cur: ApronSimulationState = { ...createInitialSimulationState(), speedMultiplier: 2 };
  // Simulate 320s passing with only Stand 301 unlocked (unlockedStandCount = 1)
  for (let i = 0; i < 1600; i++) {
    cur = stepApronSimulation(cur, 0.1, undefined, 1);
  }
  const s301 = cur.stands.find((s) => s.standId === '301')!;
  const s302 = cur.stands.find((s) => s.standId === '302')!;
  const s303 = cur.stands.find((s) => s.standId === '303')!;
  const s304 = cur.stands.find((s) => s.standId === '304')!;

  assert.equal(s301.departureLate, true, 'unlocked stand 301 should expire after 320s');
  for (const locked of [s302, s303, s304]) {
    assert.equal(locked.departureLate, false, `locked stand ${locked.standId} must NOT be late`);
    assert.equal(
      locked.departureTimeRemainingSec,
      locked.departureTimeTotalSec,
      `locked stand ${locked.standId} must keep its exact full turnaround timer`,
    );
    assert.ok((locked.departureTimeRemainingSec ?? 0) >= 120);
  }

  // Unlocking an expired stand via resetStandDepartureTimer restores fresh non-late window
  const reset = resetStandDepartureTimer(s301, cur.weather, cur.deiceRequired);
  assert.equal(reset.departureLate, false);
  assert.equal(reset.departureTimeRemainingSec, reset.departureTimeTotalSec);
  assert.ok((reset.departureTimeRemainingSec ?? 0) >= 120);
});

test('departing late sets departureLate flag and skips on-time bonus', () => {
  const sim = createInitialSimulationState();
  const baseCareer = createInitialCareerState();

  const lateStand = {
    ...sim.stands[0],
    airlineId: 'farhan' as const,
    phase: 'PUSHBACK' as const,
    phaseProgress: 0.85,
    departureLate: true,
    departureTimeRemainingSec: -12,
    serviceOps: {
      ...sim.stands[0].serviceOps,
      gpuConnected: true,
      baggageProgress: 1,
      fuelProgress: 1,
      cateringProgress: 1,
    },
  };
  const lateSim = { ...sim, stands: [lateStand, ...sim.stands.slice(1)] };
  const lateSynced = syncCareerWithSim(baseCareer, lateSim);

  const onTimeStand = {
    ...lateStand,
    departureLate: false,
    departureTimeRemainingSec: 90,
  };
  const onTimeSim = { ...sim, stands: [onTimeStand, ...sim.stands.slice(1)] };
  const onTimeSynced = syncCareerWithSim(baseCareer, onTimeSim);

  const stepSum =
    STEP_REWARDS.gpu.money +
    STEP_REWARDS.baggage.money +
    STEP_REWARDS.fuel.money +
    STEP_REWARDS.catering.money +
    STEP_REWARDS.pushback.money;
  assert.equal(lateSynced.career.money - baseCareer.money, stepSum + TURNAROUND_BONUS.money);
  assert.equal(
    onTimeSynced.career.money - baseCareer.money,
    stepSum + TURNAROUND_BONUS.money + ON_TIME_BONUS.money,
  );
  assert.ok(onTimeSynced.career.xp > lateSynced.career.xp);
});

test('higher-tier airlines pay higher step and turnaround rewards', () => {
  const sim = createInitialSimulationState();
  const baseCareer = createInitialCareerState();

  const farhanStand = {
    ...sim.stands[0],
    airlineId: 'farhan' as const,
    serviceOps: { ...sim.stands[0].serviceOps, gpuConnected: true },
  };
  const addieStand = {
    ...farhanStand,
    airlineId: 'addie' as const,
  };

  const farhanRes = syncCareerWithSim(baseCareer, { ...sim, stands: [farhanStand, ...sim.stands.slice(1)] });
  const addieRes = syncCareerWithSim(baseCareer, { ...sim, stands: [addieStand, ...sim.stands.slice(1)] });
  const farhanEarned = farhanRes.career.money - baseCareer.money;
  const addieEarned = addieRes.career.money - baseCareer.money;
  assert.ok(addieEarned > farhanEarned * 2);
});
