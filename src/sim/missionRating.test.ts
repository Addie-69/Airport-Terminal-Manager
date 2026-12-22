import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateTurnaroundRating,
  evaluateAchievements,
  evaluateDailyChallenges,
  getReputationTitle,
} from './missionRating';

test('calculateTurnaroundRating awards S grade for fast zero-incident turnaround', () => {
  const card = calculateTurnaroundRating({
    elapsedSec: 120,
    targetSec: 180,
    safetyIncidents: 0,
    vehicleHealthPct: 98,
    servicesCompleted: 5,
    servicesTotal: 5,
  });

  assert.equal(card.grade, 'S');
  assert.ok(card.totalScore >= 92);
  assert.equal(card.safetyScore, 25);
  assert.equal(card.completionScore, 20);
  assert.ok(card.bonusMoney >= 400);
});

test('calculateTurnaroundRating downgrades grade when incidents and damage occur', () => {
  const card = calculateTurnaroundRating({
    elapsedSec: 360,
    targetSec: 180,
    safetyIncidents: 4,
    vehicleHealthPct: 45,
    servicesCompleted: 3,
    servicesTotal: 5,
  });

  assert.ok(card.grade === 'C' || card.grade === 'D');
  assert.equal(card.safetyScore, 0);
  assert.ok(card.totalScore < 68);
});

test('evaluateDailyChallenges returns only newly satisfied challenge ids', () => {
  const input = {
    elapsedSec: 150,
    safetyIncidents: 0,
    vehicleHealthPct: 96,
    servicesCompleted: 5,
    servicesTotal: 5,
    deIceCompleted: true,
  };
  const card = calculateTurnaroundRating(input);
  const completed = evaluateDailyChallenges(input, card, ['zero_incident']);

  assert.ok(!completed.includes('zero_incident'));
  assert.ok(completed.includes('speed_turnaround'));
  assert.ok(completed.includes('perfect_dock'));
  assert.ok(completed.includes('winter_deice'));
  assert.ok(completed.includes('emergency_response'));
  assert.ok(completed.includes('fod_walkaround'));
});

test('evaluateAchievements unlocks expected milestones and respects existing ids', () => {
  const unlocked = evaluateAchievements({
    completedTurnarounds: 1,
    latestGrade: 'S',
    safetyIncidents: 0,
    vehicleHealthPct: 97,
    unlockedAirportCount: 3,
    reputation: 120,
    deIceCompleted: true,
    existingIds: ['first_turnaround'],
  });

  assert.ok(!unlocked.includes('first_turnaround'));
  assert.ok(unlocked.includes('s_rank_pro'));
  assert.ok(unlocked.includes('safety_first'));
  assert.ok(unlocked.includes('globetrotter'));
  assert.ok(unlocked.includes('veteran_crew'));
  assert.ok(unlocked.includes('winter_specialist'));
  assert.equal(getReputationTitle(120), 'Senior Ramp Lead');
});
