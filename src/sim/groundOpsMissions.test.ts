import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialSimulationState,
  startStandBaggageOps,
  startStandCateringOps,
  startStandFuelOps,
  stepApronSimulation,
  toggleStandGpu,
  triggerStandPushback,
} from './apronSimulation';
import {
  createInitialCareerState,
  getActiveMissionChecklist,
  getContextualGameplayHint,
  getRankForXp,
  isStandReadyForPushback,
  syncCareerWithSim,
} from './groundOpsMissions';

test('ground service operations advance GPU, baggage, fuel, and catering smoothly', () => {
  let sim = createInitialSimulationState();
  sim = toggleStandGpu(sim, '301');
  sim = startStandBaggageOps(sim, '301');
  sim = startStandFuelOps(sim, '301');
  sim = startStandCateringOps(sim, '301');

  for (let i = 0; i < 120; i++) {
    sim = stepApronSimulation(sim, 0.1);
  }

  const stand301 = sim.stands.find((s) => s.standId === '301')!;
  assert.equal(stand301.serviceOps.gpuConnected, true);
  assert.equal(stand301.serviceOps.baggageProgress, 1);
  assert.equal(
    stand301.serviceOps.baggageBagsTransferred,
    stand301.serviceOps.baggageBagsTotal,
  );
  assert.equal(stand301.serviceOps.fuelProgress, 1);
  assert.equal(stand301.serviceOps.cateringProgress, 1);
  assert.equal(isStandReadyForPushback(stand301), true);
});

test('career mission rewards money, XP, rank-ups, and rotates to next stand after pushback', () => {
  let sim = createInitialSimulationState();
  let career = createInitialCareerState();

  sim = toggleStandGpu(sim, '301');
  sim = startStandBaggageOps(sim, '301', 1);
  sim = startStandFuelOps(sim, '301', 1);
  sim = startStandCateringOps(sim, '301', 1);

  let synced = syncCareerWithSim(career, sim);
  career = synced.career;
  assert.ok(career.money > 1200);
  assert.ok(career.xp >= 250);
  assert.equal(career.level, 1);
  assert.equal(career.rankTitle, 'Apron Trainee');

  const checklist = getActiveMissionChecklist(
    sim.stands.find((s) => s.standId === '301')!,
    career,
  );
  assert.equal(checklist.filter((c) => c.completed).length, 4);

  // Trigger pushback and advance into pushback progression (>0.7; 5.5s retract + 16s pushback)
  sim = triggerStandPushback(sim, '301');
  for (let i = 0; i < 200; i++) {
    sim = stepApronSimulation(sim, 0.1);
  }
  synced = syncCareerWithSim(career, sim);
  career = synced.career;
  assert.equal(career.completedTurnarounds, 1);
  assert.notEqual(career.activeStandId, '301');
  assert.ok(career.money > 5000);
});

test('rank progression tiers advance monotonically with XP', () => {
  assert.equal(getRankForXp(0).level, 1);
  assert.equal(getRankForXp(350).level, 2);
  assert.equal(getRankForXp(800).level, 3);
  assert.equal(getRankForXp(1400).level, 4);
  assert.equal(getRankForXp(2150).level, 5);
  assert.equal(getRankForXp(12800).level, 12);
});

test('contextual gameplay hints update cleanly as turnaround tasks complete', () => {
  let sim = createInitialSimulationState();
  const s = () => sim.stands.find((st) => st.standId === '301')!;

  assert.match(
    getContextualGameplayHint({ stand: s(), deiceRequired: false }),
    /ground power/i,
  );

  assert.match(
    getContextualGameplayHint({
      stand: s(),
      deiceRequired: false,
      cameraMode: 'firstPerson',
      targetLabel: 'Connect GPU Cable',
    }),
    /Press E — Connect GPU Cable/,
  );

  sim = toggleStandGpu(sim, '301');
  assert.match(
    getContextualGameplayHint({ stand: s(), deiceRequired: false }),
    /baggage/i,
  );

  sim = startStandBaggageOps(sim, '301', 1);
  assert.match(
    getContextualGameplayHint({ stand: s(), deiceRequired: false }),
    /fuel/i,
  );

  sim = startStandFuelOps(sim, '301', 1);
  assert.match(
    getContextualGameplayHint({ stand: s(), deiceRequired: false }),
    /catering/i,
  );

  sim = startStandCateringOps(sim, '301', 1);
  assert.match(
    getContextualGameplayHint({ stand: s(), deiceRequired: true }),
    /de-icing/i,
  );
  assert.match(
    getContextualGameplayHint({ stand: s(), deiceRequired: false }),
    /pushback/i,
  );
});

test('each stand maintains its own independent mission checklist and rewards', () => {
  let sim = createInitialSimulationState();
  let career = createInitialCareerState();

  // Complete GPU on Stand 301 only
  sim = toggleStandGpu(sim, '301');
  career = syncCareerWithSim(career, sim).career;

  const list301 = getActiveMissionChecklist(sim.stands.find((s) => s.standId === '301')!, career);
  const list303 = getActiveMissionChecklist(sim.stands.find((s) => s.standId === '303')!, career);
  assert.equal(list301.find((c) => c.key === 'gpu')?.completed, true);
  assert.equal(list303.find((c) => c.key === 'gpu')?.completed, false);

  // Now complete GPU on Stand 303 independently and verify money increased again
  const moneyAfter301 = career.money;
  sim = toggleStandGpu(sim, '303');
  career = syncCareerWithSim(career, sim).career;
  // Stand 303 hosts Mddie Aviation (1.45x reward multiplier): 400 * 1.45 = 580
  assert.equal(career.money, moneyAfter301 + 580);
  const list303After = getActiveMissionChecklist(sim.stands.find((s) => s.standId === '303')!, career);
  assert.equal(list303After.find((c) => c.key === 'gpu')?.completed, true);
});
