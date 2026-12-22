import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AIRLINE_COMPANIES,
  AIRLINE_UNLOCK_ORDER,
  canUnlockAirline,
  formatCurrency,
  getAirlineById,
} from './airlineRegistry';
import { createDefaultFleetState, sanitizeFleetState } from './fleetAndCrew';
import { getRankForXp, RANK_TIERS } from './groundOpsMissions';

test('airline unlock order, prices, levels, and rewards escalate monotonically with Addie Airlines highest', () => {
  assert.deepEqual(AIRLINE_UNLOCK_ORDER, [
    'farhan',
    'aahan',
    'mddie',
    'mursal',
    'samir',
    'addie',
  ]);
  assert.equal(AIRLINE_COMPANIES[0].name, 'Farhan Express');
  assert.equal(AIRLINE_COMPANIES[0].unlockPrice, 0);
  assert.equal(AIRLINE_COMPANIES[5].name, 'Addie Airlines');

  for (let i = 1; i < AIRLINE_COMPANIES.length; i++) {
    const prev = AIRLINE_COMPANIES[i - 1];
    const curr = AIRLINE_COMPANIES[i];
    assert.ok(curr.unlockPrice > prev.unlockPrice, `${curr.name} price must exceed ${prev.name}`);
    assert.ok(curr.requiredLevel > prev.requiredLevel, `${curr.name} level must exceed ${prev.name}`);
    assert.ok(curr.rewardMultiplier > prev.rewardMultiplier, `${curr.name} reward multiplier must exceed ${prev.name}`);
    assert.ok(curr.turnaroundTimeSec < prev.turnaroundTimeSec, `${curr.name} turnaround window must tighten`);
  }

  // First unlock (Aahan Airways) requires many turnarounds (not 2-3!)
  const aahan = getAirlineById('aahan');
  assert.ok(aahan.unlockPrice >= 28000, 'first unlock must require substantial turnaround earnings');
  assert.equal(getAirlineById('addie').unlockPrice, 450000);
});

test('canUnlockAirline enforces sequential order, required level, and funds', () => {
  const onlyStarter = ['farhan'] as const;
  assert.equal(canUnlockAirline('mddie', [...onlyStarter], 999999, 12).ok, false);
  assert.equal(canUnlockAirline('aahan', [...onlyStarter], 50000, 1).ok, false);
  assert.equal(canUnlockAirline('aahan', [...onlyStarter], 10000, 5).ok, false);
  assert.equal(canUnlockAirline('aahan', [...onlyStarter], 32000, 3).ok, true);
  assert.equal(canUnlockAirline('farhan', [...onlyStarter], 999999, 12).ok, false);
});

test('rank tiers reach Level 12 for Addie Airlines prestige unlock', () => {
  assert.equal(RANK_TIERS[RANK_TIERS.length - 1].level, 12);
  assert.equal(getRankForXp(13000).level, 12);
});

test('fleet progression always includes starter Farhan Express', () => {
  const def = createDefaultFleetState();
  assert.deepEqual(def.unlockedAirlineIds, ['farhan']);
  const sanitized = sanitizeFleetState({ unlockedAirlineIds: ['addie', 'bogus'] });
  assert.ok(sanitized.unlockedAirlineIds.includes('farhan'));
  assert.ok(sanitized.unlockedAirlineIds.includes('addie'));
  assert.equal(sanitized.unlockedAirlineIds.length, 2);
});

test('formatCurrency uses unified dollar symbol', () => {
  assert.equal(formatCurrency(0), '$0');
  assert.equal(formatCurrency(450000), '$450,000');
  assert.equal(formatCurrency(-1200), '-$1,200');
});
