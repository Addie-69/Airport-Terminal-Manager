import { formatCurrency, getAirlineById } from './airlineRegistry';
import {
  ApronSimulationState,
  createStandServiceOps,
  StandState,
  stepApronSimulation,
} from './apronSimulation';

export { formatCurrency };

export type MissionStepKey = 'gpu' | 'baggage' | 'fuel' | 'catering' | 'pushback';

export interface MissionStepView {
  key: MissionStepKey;
  shortLabel: string;
  label: string;
  progress: number; // 0..1
  completed: boolean;
  active: boolean;
  rewardMoney: number;
  rewardXp: number;
}

export interface RewardEvent {
  id: number;
  label: string;
  money: number;
  xp: number;
}

export interface CareerState {
  money: number;
  xp: number;
  level: number;
  rankTitle: string;
  completedTurnarounds: number;
  activeStandId: '301' | '302' | '303' | '304';
  claimedSteps: Record<MissionStepKey, boolean>;
  claimedByStand?: Partial<Record<'301' | '302' | '303' | '304', Record<MissionStepKey, boolean>>>;
  lastRewardEvent: RewardEvent | null;
  currentAirportId: string;
  unlockedAirportIds: string[];
}

export interface RankTier {
  level: number;
  rankTitle: string;
  minXp: number;
}

export const RANK_TIERS: RankTier[] = [
  { level: 1, rankTitle: 'Apron Trainee', minXp: 0 },
  { level: 2, rankTitle: 'Ramp Coordinator', minXp: 350 },
  { level: 3, rankTitle: 'Junior Marshal', minXp: 800 },
  { level: 4, rankTitle: 'Lead Ground Marshal', minXp: 1400 },
  { level: 5, rankTitle: 'Apron Supervisor', minXp: 2150 },
  { level: 6, rankTitle: 'Turnaround Manager', minXp: 3050 },
  { level: 7, rankTitle: 'Terminal Operations Lead', minXp: 4150 },
  { level: 8, rankTitle: 'Fleet Dispatch Officer', minXp: 5450 },
  { level: 9, rankTitle: 'Regional Hub Director', minXp: 6950 },
  { level: 10, rankTitle: 'Executive Air Director', minXp: 8650 },
  { level: 11, rankTitle: 'International Chief Ops', minXp: 10550 },
  { level: 12, rankTitle: 'Grand Terminal Director', minXp: 12800 },
];

export const STEP_REWARDS: Record<MissionStepKey, { money: number; xp: number }> = {
  gpu: { money: 400, xp: 35 },
  baggage: { money: 850, xp: 75 },
  fuel: { money: 950, xp: 85 },
  catering: { money: 650, xp: 55 },
  pushback: { money: 1200, xp: 110 },
};

export const TURNAROUND_BONUS = { money: 1500, xp: 140 };
export const ON_TIME_BONUS = { money: 650, xp: 85 };

export function getAirlineRewardMultiplier(stand?: Pick<StandState, 'airlineId'>): number {
  return getAirlineById(stand?.airlineId ?? 'farhan').rewardMultiplier;
}

const STORAGE_KEY = 'china_hub_apron_career_v1';

export function getRankForXp(xp: number): {
  level: number;
  rankTitle: string;
  currentLevelXp: number;
  nextLevelXp: number;
} {
  let current = RANK_TIERS[0];
  let next = RANK_TIERS[1];

  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) {
      current = RANK_TIERS[i];
      next = RANK_TIERS[i + 1] ?? RANK_TIERS[i];
    }
  }

  return {
    level: current.level,
    rankTitle: current.rankTitle,
    currentLevelXp: current.minXp,
    nextLevelXp: next.minXp,
  };
}

export function createEmptyClaimedSteps(): Record<MissionStepKey, boolean> {
  return {
    gpu: false,
    baggage: false,
    fuel: false,
    catering: false,
    pushback: false,
  };
}

export function createInitialCareerState(): CareerState {
  const rank = getRankForXp(0);
  return {
    money: 3500,
    xp: 0,
    level: rank.level,
    rankTitle: rank.rankTitle,
    completedTurnarounds: 0,
    activeStandId: '301',
    claimedSteps: createEmptyClaimedSteps(),
    lastRewardEvent: null,
    currentAirportId: 'delhi',
    unlockedAirportIds: ['delhi'],
  };
}

export function loadCareerState(): CareerState {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialCareerState();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialCareerState();
    const parsed = JSON.parse(raw) as Partial<CareerState>;
    const xp = typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, parsed.xp) : 0;
    const money =
      typeof parsed.money === 'number' && Number.isFinite(parsed.money) ? Math.max(0, parsed.money) : 3500;
    const completedTurnarounds =
      typeof parsed.completedTurnarounds === 'number' && Number.isFinite(parsed.completedTurnarounds)
        ? Math.max(0, parsed.completedTurnarounds)
        : 0;
    const rank = getRankForXp(xp);
    const unlockedAirportIds = Array.isArray(parsed.unlockedAirportIds)
      ? Array.from(new Set(['delhi', ...parsed.unlockedAirportIds.filter((v) => typeof v === 'string')]))
      : ['delhi'];
    const currentAirportId =
      typeof parsed.currentAirportId === 'string' && parsed.currentAirportId.length > 0
        ? parsed.currentAirportId
        : 'delhi';
    return {
      money,
      xp,
      level: rank.level,
      rankTitle: rank.rankTitle,
      completedTurnarounds,
      activeStandId: '301',
      claimedSteps: createEmptyClaimedSteps(),
      lastRewardEvent: null,
      currentAirportId,
      unlockedAirportIds,
    };
  } catch {
    return createInitialCareerState();
  }
}

export function saveCareerState(state: CareerState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        money: state.money,
        xp: state.xp,
        completedTurnarounds: state.completedTurnarounds,
        currentAirportId: state.currentAirportId,
        unlockedAirportIds: state.unlockedAirportIds,
      }),
    );
  } catch {
    // ignore storage quota/privacy errors
  }
}

export function unlockAirport(
  career: CareerState,
  airportId: string,
  cost: number,
): { career: CareerState; unlocked: boolean } {
  if (career.unlockedAirportIds.includes(airportId)) {
    return { career: { ...career, currentAirportId: airportId }, unlocked: true };
  }
  if (career.money < cost) {
    return { career, unlocked: false };
  }
  const nextEventId = (career.lastRewardEvent?.id ?? 0) + 1;
  return {
    unlocked: true,
    career: {
      ...career,
      money: career.money - cost,
      currentAirportId: airportId,
      unlockedAirportIds: [...career.unlockedAirportIds, airportId],
      lastRewardEvent: {
        id: nextEventId,
        label: `Hub Unlocked · ${airportId.toUpperCase()}`,
        money: -cost,
        xp: 0,
      },
    },
  };
}

export function awardRunwayClearingBonus(
  career: CareerState,
  money = 550,
  xp = 60,
): CareerState {
  const nextXp = career.xp + xp;
  const rank = getRankForXp(nextXp);
  const nextEventId = (career.lastRewardEvent?.id ?? 0) + 1;
  return {
    ...career,
    money: career.money + money,
    xp: nextXp,
    level: rank.level,
    rankTitle: rank.rankTitle,
    lastRewardEvent: {
      id: nextEventId,
      label: 'Runway Snow Clearing Complete',
      money,
      xp,
    },
  };
}

export function awardKarbalaShuttleBonus(
  career: CareerState,
  money = 1850,
  xp = 165,
): CareerState {
  const nextXp = career.xp + xp;
  const rank = getRankForXp(nextXp);
  const nextEventId = (career.lastRewardEvent?.id ?? 0) + 1;
  return {
    ...career,
    money: career.money + money,
    xp: nextXp,
    level: rank.level,
    rankTitle: rank.rankTitle,
    currentAirportId: 'najaf',
    lastRewardEvent: {
      id: nextEventId,
      label: 'Najaf→Karbala Road Shuttle Dispatch',
      money,
      xp,
    },
  };
}

export function getActiveMissionChecklist(
  stand: StandState,
  career: CareerState,
): MissionStepView[] {
  const ops = stand.serviceOps;
  const standClaimed =
    career.claimedByStand?.[stand.standId] ??
    (career.activeStandId === stand.standId ? career.claimedSteps : createEmptyClaimedSteps());
  const pushbackDone =
    standClaimed.pushback ||
    stand.phase === 'PUSHBACK' ||
    stand.phase === 'TAXI_OUT';
  const pushbackActive = stand.phase === 'JETWAY_RETRACTING';
  const mult = getAirlineRewardMultiplier(stand);
  const scaleMoney = (base: number) => Math.round(base * mult);

  return [
    {
      key: 'gpu',
      shortLabel: 'GPU',
      label: 'Connect 400Hz Ground Power',
      progress: ops.gpuConnected || standClaimed.gpu ? 1 : 0,
      completed: ops.gpuConnected || standClaimed.gpu,
      active: !ops.gpuConnected && !standClaimed.gpu,
      rewardMoney: scaleMoney(STEP_REWARDS.gpu.money),
      rewardXp: STEP_REWARDS.gpu.xp,
    },
    {
      key: 'baggage',
      shortLabel: 'BAG',
      label: ops.baggageMode === 'unload' ? 'Unload Belly Baggage' : 'Load Belly Baggage',
      progress: standClaimed.baggage ? 1 : ops.baggageProgress,
      completed: standClaimed.baggage || ops.baggageProgress >= 1,
      active: ops.baggageActive && ops.baggageProgress < 1,
      rewardMoney: scaleMoney(STEP_REWARDS.baggage.money),
      rewardXp: STEP_REWARDS.baggage.xp,
    },
    {
      key: 'fuel',
      shortLabel: 'FUEL',
      label: 'Pump Jet A-1 Fuel',
      progress: standClaimed.fuel ? 1 : ops.fuelProgress,
      completed: standClaimed.fuel || ops.fuelProgress >= 1,
      active: ops.fuelActive && ops.fuelProgress < 1,
      rewardMoney: scaleMoney(STEP_REWARDS.fuel.money),
      rewardXp: STEP_REWARDS.fuel.xp,
    },
    {
      key: 'catering',
      shortLabel: 'CAT',
      label: 'High-Lift Catering Service',
      progress: standClaimed.catering ? 1 : ops.cateringProgress,
      completed: standClaimed.catering || ops.cateringProgress >= 1,
      active: ops.cateringActive && ops.cateringProgress < 1,
      rewardMoney: scaleMoney(STEP_REWARDS.catering.money),
      rewardXp: STEP_REWARDS.catering.xp,
    },
    {
      key: 'pushback',
      shortLabel: 'PUSH',
      label: 'Disconnect & Pushback Tug',
      progress: pushbackDone ? 1 : pushbackActive ? stand.phaseProgress * 0.5 : 0,
      completed: pushbackDone,
      active: pushbackActive,
      rewardMoney: scaleMoney(STEP_REWARDS.pushback.money),
      rewardXp: STEP_REWARDS.pushback.xp,
    },
  ];
}

export function isStandReadyForPushback(stand: StandState): boolean {
  const ops = stand.serviceOps;
  return ops.baggageProgress >= 1 && ops.fuelProgress >= 1 && ops.cateringProgress >= 1;
}

const STAND_ORDER: Array<'301' | '302' | '303' | '304'> = ['301', '302', '303', '304'];

export function syncCareerWithSim(
  career: CareerState,
  simState: ApronSimulationState,
): { career: CareerState; nextStandId: '301' | '302' | '303' | '304' | null } {
  let money = career.money;
  let xp = career.xp;
  let completedTurnarounds = career.completedTurnarounds;
  let activeStandId = career.activeStandId;
  let nextStandId: '301' | '302' | '303' | '304' | null = null;
  let lastRewardEvent = career.lastRewardEvent;
  let nextEventId = (career.lastRewardEvent?.id ?? 0) + 1;
  let changed = false;

  const claimedByStand: Partial<Record<'301' | '302' | '303' | '304', Record<MissionStepKey, boolean>>> = {
    ...(career.claimedByStand ?? {}),
  };

  for (const stand of simState.stands) {
    const prevClaimed =
      claimedByStand[stand.standId] ??
      (stand.standId === career.activeStandId
        ? career.claimedSteps
        : createEmptyClaimedSteps());

    // Reset a stand's mission flags when the gate is empty waiting for a new flight
    if (stand.phase === 'RETURNING' && stand.phaseProgress < 0.28) {
      if (Object.values(prevClaimed).some(Boolean)) {
        claimedByStand[stand.standId] = createEmptyClaimedSteps();
        changed = true;
      }
      continue;
    }

    const claimed = { ...prevClaimed };
    let standDirty = false;

    const standMult = getAirlineRewardMultiplier(stand);
    const grant = (key: MissionStepKey, label: string) => {
      if (claimed[key]) return;
      claimed[key] = true;
      standDirty = true;
      const reward = STEP_REWARDS[key];
      const payout = Math.round(reward.money * standMult);
      money += payout;
      xp += reward.xp;
      lastRewardEvent = {
        id: nextEventId++,
        label,
        money: payout,
        xp: reward.xp,
      };
    };

    if (stand.serviceOps.gpuConnected) {
      grant('gpu', `400Hz GPU Online · Stand ${stand.standId}`);
    }
    if (stand.serviceOps.baggageProgress >= 1) {
      grant('baggage', `Baggage Loaded · ${stand.flightNumber}`);
    }
    if (stand.serviceOps.fuelProgress >= 1) {
      grant('fuel', `Jet A-1 Fuel Complete · ${stand.flightNumber}`);
    }
    if (stand.serviceOps.cateringProgress >= 1) {
      grant('catering', `Catering Serviced · ${stand.flightNumber}`);
    }
    if (stand.phase === 'PUSHBACK' || stand.phase === 'TAXI_OUT') {
      grant('pushback', `Pushback Dispatched · ${stand.flightNumber}`);
    }

    // Complete turnaround contract independently when all 5 steps for THIS stand are claimed & pushed back
    const allServiced =
      claimed.gpu && claimed.baggage && claimed.fuel && claimed.catering && claimed.pushback;
    if (
      allServiced &&
      (stand.phase === 'TAXI_OUT' || (stand.phase === 'PUSHBACK' && stand.phaseProgress > 0.7))
    ) {
      const wasOnTime = !stand.departureLate && (stand.departureTimeRemainingSec ?? 1) > 0;
      const baseTurnaround = Math.round(TURNAROUND_BONUS.money * standMult);
      const onTimeExtra = wasOnTime ? Math.round(ON_TIME_BONUS.money * standMult) : 0;
      const totalMoney = baseTurnaround + onTimeExtra;
      const totalXp = TURNAROUND_BONUS.xp + (wasOnTime ? ON_TIME_BONUS.xp : 0);
      money += totalMoney;
      xp += totalXp;
      completedTurnarounds += 1;
      lastRewardEvent = {
        id: nextEventId++,
        label: wasOnTime
          ? `On-Time Turnaround · Stand ${stand.standId}`
          : `Turnaround Complete (Late) · Stand ${stand.standId}`,
        money: totalMoney,
        xp: totalXp,
      };
      claimedByStand[stand.standId] = createEmptyClaimedSteps();
      changed = true;

      if (stand.standId === activeStandId) {
        const currIdx = STAND_ORDER.indexOf(activeStandId);
        const dockedAlt =
          STAND_ORDER.map((id, offset) => STAND_ORDER[(currIdx + 1 + offset) % STAND_ORDER.length]).find(
            (id) => {
              const st = simState.stands.find((s) => s.standId === id);
              return st && (st.phase === 'DOCKED_SERVICING' || st.phase === 'BOARDING');
            },
          ) ?? STAND_ORDER[(currIdx + 1) % STAND_ORDER.length];
        activeStandId = dockedAlt;
        nextStandId = dockedAlt;
      }
      continue;
    }

    if (standDirty) {
      claimedByStand[stand.standId] = claimed;
      changed = true;
    }
  }

  if (!changed && money === career.money && xp === career.xp && lastRewardEvent === career.lastRewardEvent) {
    return { career, nextStandId: null };
  }

  const rank = getRankForXp(xp);
  const activeClaimed = claimedByStand[activeStandId] ?? createEmptyClaimedSteps();
  return {
    career: {
      ...career,
      money,
      xp,
      level: rank.level,
      rankTitle: rank.rankTitle,
      completedTurnarounds,
      activeStandId,
      claimedSteps: activeClaimed,
      claimedByStand,
      lastRewardEvent,
    },
    nextStandId,
  };
}

export function getStandServiceZones(stand: StandState): {
  cargoZone: { x: number; z: number; radius: number };
  fuelZone: { x: number; z: number; radius: number };
  nosePushZone: { x: number; z: number; radius: number };
} {
  const isWide =
    stand.aircraftType === 'B777' ||
    stand.aircraftType === 'B787' ||
    stand.aircraftType === 'A350';
  return {
    cargoZone: {
      x: stand.x + (isWide ? 7.5 : 5.8),
      z: stand.noseStopZ + (isWide ? 33 : 23),
      radius: 7.5,
    },
    fuelZone: {
      x: stand.x - (isWide ? 11.5 : 8.5),
      z: stand.noseStopZ + (isWide ? 24 : 16),
      radius: 7.8,
    },
    nosePushZone: {
      x: stand.x,
      z: stand.noseStopZ - 3.5,
      radius: 7.5,
    },
  };
}

export function assignMissionStand(
  simState: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
): ApronSimulationState {
  const stands = simState.stands.map((s) => {
    if (s.standId !== standId) return s;
    if (s.phase === 'TAXI_OUT' || s.phase === 'PUSHBACK' || s.phase === 'RETURNING') {
      return {
        ...s,
        phase: 'DOCKED_SERVICING' as const,
        phaseProgress: 0.2,
        jetwayExtension: 1,
        pushbackOffsetZ: 0,
        pushbackYaw: 0,
        serviceOps: createStandServiceOps(s.aircraftType),
      };
    }
    return {
      ...s,
      serviceOps: createStandServiceOps(s.aircraftType),
    };
  });
  return stepApronSimulation(
    {
      ...simState,
      selectedStandId: standId,
      missionStandId: standId,
      stands,
    },
    0.001,
  );
}

export interface ContextualHintInput {
  stand: StandState;
  deiceRequired: boolean;
  targetLabel?: string | null;
  cameraMode?: string;
}

export function getContextualGameplayHint(input: ContextualHintInput): string {
  const { stand, deiceRequired, targetLabel, cameraMode } = input;
  const ops = stand.serviceOps;

  if (targetLabel && cameraMode === 'firstPerson') {
    return `Press E — ${targetLabel}`;
  }

  if (stand.phase === 'PUSHBACK') {
    return `Stand ${stand.standId} pushback underway — monitor wingtip clearance.`;
  }
  if (stand.phase === 'TAXI_OUT') {
    return `Stand ${stand.standId} cleared for taxi — proceed to next assigned stand.`;
  }
  if (stand.phase === 'JETWAY_RETRACTING') {
    return `Jetway retracting at Stand ${stand.standId} — stand by for pushback.`;
  }

  if (!ops.gpuConnected) {
    return `Connect the ground power cable at Stand ${stand.standId}.`;
  }
  if (ops.baggageProgress < 1) {
    return ops.baggageActive
      ? `Loading baggage carts at Stand ${stand.standId} (${Math.round(ops.baggageProgress * 100)}%).`
      : `Load the marked baggage carts at Stand ${stand.standId}.`;
  }
  if (ops.fuelProgress < 1) {
    return ops.fuelActive
      ? `Refuelling aircraft at Stand ${stand.standId} (${Math.round(ops.fuelProgress * 100)}%).`
      : `Drive the fuel bowser to Stand ${stand.standId} to refuel.`;
  }
  if (ops.cateringProgress < 1) {
    return ops.cateringActive
      ? `Catering service active at Stand ${stand.standId} (${Math.round(ops.cateringProgress * 100)}%).`
      : `Service Stand ${stand.standId} with the catering truck.`;
  }
  if (deiceRequired && ops.deiceProgress < 1) {
    return ops.deiceActive
      ? `De-icing aircraft at Stand ${stand.standId} (${Math.round(ops.deiceProgress * 100)}%).`
      : `Complete aircraft de-icing at Stand ${stand.standId} before pushback.`;
  }

  return `Attach the pushback tug at Stand ${stand.standId} to clear departure.`;
}

