export type MissionRatingGrade = 'S' | 'A' | 'B' | 'C' | 'D';

export interface TurnaroundScoreInput {
  elapsedSec: number;
  targetSec?: number;
  safetyIncidents: number;
  vehicleHealthPct: number;
  servicesCompleted: number;
  servicesTotal: number;
  parkingAccuracyPct?: number;
  deIceCompleted?: boolean;
}

export interface TurnaroundScorecard {
  grade: MissionRatingGrade;
  totalScore: number; // 0..100
  timeScore: number; // 0..25
  safetyScore: number; // 0..25
  accuracyScore: number; // 0..20
  completionScore: number; // 0..20
  conditionScore: number; // 0..10
  reputationAward: number;
  bonusMoney: number;
  summary: string;
}

export interface DailyChallengeDef {
  id: string;
  title: string;
  description: string;
  category: 'turnaround' | 'parking' | 'safety' | 'winter' | 'emergency' | 'inspection';
  rewardMoney: number;
  rewardXp: number;
  rewardReputation: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  badgeCode: string;
}

export const DAILY_CHALLENGES: DailyChallengeDef[] = [
  {
    id: 'speed_turnaround',
    title: 'Precision Turnaround',
    description: 'Complete a full turnaround within 180 seconds with no missed services.',
    category: 'turnaround',
    rewardMoney: 420,
    rewardXp: 160,
    rewardReputation: 25,
  },
  {
    id: 'zero_incident',
    title: 'Zero-Incident Shift',
    description: 'Finish a turnaround with zero aircraft or vehicle safety incidents.',
    category: 'safety',
    rewardMoney: 350,
    rewardXp: 140,
    rewardReputation: 20,
  },
  {
    id: 'perfect_dock',
    title: 'Clean Apron Docking',
    description: 'Keep vehicle condition at 92% or higher across the entire turnaround.',
    category: 'parking',
    rewardMoney: 300,
    rewardXp: 120,
    rewardReputation: 15,
  },
  {
    id: 'winter_deice',
    title: 'Cold-Weather Readiness',
    description: 'Complete a de-icing service or snow plow clearance during winter ops.',
    category: 'winter',
    rewardMoney: 480,
    rewardXp: 185,
    rewardReputation: 30,
  },
  {
    id: 'emergency_response',
    title: 'Rapid Ops Dispatch',
    description: 'Reach an A or S rating on any aircraft turnaround mission.',
    category: 'emergency',
    rewardMoney: 520,
    rewardXp: 210,
    rewardReputation: 35,
  },
  {
    id: 'fod_walkaround',
    title: 'Apron Safety Inspection',
    description: 'Complete a turnaround while maintaining 100% of required ground services.',
    category: 'inspection',
    rewardMoney: 260,
    rewardXp: 110,
    rewardReputation: 12,
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_turnaround',
    title: 'First Pushback',
    description: 'Complete your first full aircraft turnaround.',
    badgeCode: 'OPS-1',
  },
  {
    id: 's_rank_pro',
    title: 'Platinum Ramp Lead',
    description: 'Earn an S rating on any turnaround mission.',
    badgeCode: 'RANK-S',
  },
  {
    id: 'safety_first',
    title: 'Safety Marshal',
    description: 'Finish a turnaround with zero incidents and >=95% vehicle health.',
    badgeCode: 'SAFE',
  },
  {
    id: 'globetrotter',
    title: 'Regional Network',
    description: 'Unlock 3 or more airports across the global map.',
    badgeCode: 'MAP-3',
  },
  {
    id: 'veteran_crew',
    title: 'Station Veteran',
    description: 'Reach 100 reputation points through reliable ground operations.',
    badgeCode: 'REP-100',
  },
  {
    id: 'winter_specialist',
    title: 'Frost Ops Certified',
    description: 'Complete a turnaround with winter de-icing or snow ops.',
    badgeCode: 'ICE-OPS',
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function calculateTurnaroundRating(input: TurnaroundScoreInput): TurnaroundScorecard {
  const targetSec = input.targetSec ?? 180;
  const totalServices = Math.max(1, input.servicesTotal);
  const completedRatio = clamp(input.servicesCompleted / totalServices, 0, 1);

  // Time score (0..25): full points at or under target, graceful decay up to 2.4x target.
  const overtimeRatio = Math.max(0, (input.elapsedSec - targetSec) / targetSec);
  const timeScore = Math.round(clamp(25 * (1 - overtimeRatio * 0.72), 4, 25));

  // Safety score (0..25): each incident deducts 7 points.
  const safetyScore = Math.round(clamp(25 - Math.max(0, input.safetyIncidents) * 7, 0, 25));

  // Accuracy score (0..20): defaults cleanly when not explicitly tracked.
  const accPct = input.parkingAccuracyPct ?? (input.safetyIncidents === 0 ? 96 : Math.max(60, 96 - input.safetyIncidents * 10));
  const accuracyScore = Math.round(clamp((accPct / 100) * 20, 0, 20));

  // Completion score (0..20)
  const completionScore = Math.round(completedRatio * 20);

  // Vehicle condition score (0..10)
  const healthPct = clamp(input.vehicleHealthPct, 0, 100);
  const conditionScore = Math.round((healthPct / 100) * 10);

  const totalScore = clamp(
    timeScore + safetyScore + accuracyScore + completionScore + conditionScore,
    0,
    100,
  );

  let grade: MissionRatingGrade = 'D';
  let reputationAward = 5;
  let bonusMoney = 40;
  let summary = 'Completed — focus on separation and turnaround pace next shift.';

  if (totalScore >= 92 && input.safetyIncidents === 0) {
    grade = 'S';
    reputationAward = 35;
    bonusMoney = 450;
    summary = 'Flawless turnaround — zero incidents, sharp timing, and clean apron ops.';
  } else if (totalScore >= 82) {
    grade = 'A';
    reputationAward = 24;
    bonusMoney = 280;
    summary = 'Strong dispatch execution with safe ramp discipline.';
  } else if (totalScore >= 68) {
    grade = 'B';
    reputationAward = 16;
    bonusMoney = 160;
    summary = 'Solid turnaround. Trim delays or bumps to push into A/S tier.';
  } else if (totalScore >= 52) {
    grade = 'C';
    reputationAward = 10;
    bonusMoney = 90;
    summary = 'Turnaround cleared, though safety or timing left margin on the apron.';
  }

  return {
    grade,
    totalScore,
    timeScore,
    safetyScore,
    accuracyScore,
    completionScore,
    conditionScore,
    reputationAward,
    bonusMoney,
    summary,
  };
}

export function evaluateDailyChallenges(
  input: TurnaroundScoreInput,
  card: TurnaroundScorecard,
  alreadyCompletedIds: string[],
): string[] {
  const unlocked = new Set(alreadyCompletedIds);
  const newlyCompleted: string[] = [];

  const check = (id: string, condition: boolean) => {
    if (condition && !unlocked.has(id)) {
      unlocked.add(id);
      newlyCompleted.push(id);
    }
  };

  check('speed_turnaround', input.elapsedSec <= 180 && input.servicesCompleted >= input.servicesTotal);
  check('zero_incident', input.safetyIncidents === 0);
  check('perfect_dock', input.vehicleHealthPct >= 92);
  check('winter_deice', Boolean(input.deIceCompleted));
  check('emergency_response', card.grade === 'S' || card.grade === 'A');
  check('fod_walkaround', input.servicesCompleted >= input.servicesTotal);

  return newlyCompleted;
}

export function evaluateAchievements(params: {
  completedTurnarounds: number;
  latestGrade: MissionRatingGrade;
  safetyIncidents: number;
  vehicleHealthPct: number;
  unlockedAirportCount: number;
  reputation: number;
  deIceCompleted?: boolean;
  existingIds: string[];
}): string[] {
  const existing = new Set(params.existingIds);
  const newlyUnlocked: string[] = [];

  const award = (id: string, ok: boolean) => {
    if (ok && !existing.has(id)) {
      existing.add(id);
      newlyUnlocked.push(id);
    }
  };

  award('first_turnaround', params.completedTurnarounds >= 1);
  award('s_rank_pro', params.latestGrade === 'S');
  award('safety_first', params.safetyIncidents === 0 && params.vehicleHealthPct >= 95);
  award('globetrotter', params.unlockedAirportCount >= 3);
  award('veteran_crew', params.reputation >= 100);
  award('winter_specialist', Boolean(params.deIceCompleted));

  return newlyUnlocked;
}

export function getReputationTitle(reputation: number): string {
  if (reputation >= 300) return 'Station Director';
  if (reputation >= 180) return 'Chief Apron Supervisor';
  if (reputation >= 100) return 'Senior Ramp Lead';
  if (reputation >= 45) return 'Certified Turnaround Tech';
  return 'Junior Ground Crew';
}
