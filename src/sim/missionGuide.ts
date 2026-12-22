import { getStandAircraftCenterZ, StandState } from './apronSimulation';
import {
  getAirlineRewardMultiplier,
  MissionStepKey,
  MissionStepView,
  STEP_REWARDS,
} from './groundOpsMissions';

export type GuidedStepKey = MissionStepKey | 'deice' | 'complete';

export interface GuidedWorldTarget {
  x: number;
  y: number;
  z: number;
  colorHex: number;
  label: string;
}

export interface GuidedStepDot {
  key: GuidedStepKey;
  number: number;
  shortLabel: string;
  done: boolean;
  current: boolean;
  active: boolean;
  progress: number;
}

export interface GuidedMissionObjective {
  standId: '301' | '302' | '303' | '304';
  flightNumber: string;
  aircraftType: string;
  key: GuidedStepKey;
  stepNumber: number;
  totalSteps: number;
  headline: string;
  instruction: string;
  ctaLabel: string;
  isActive: boolean;
  progress: number; // 0..1
  rewardMoney: number;
  rewardXp: number;
  worldTarget: GuidedWorldTarget;
  steps: GuidedStepDot[];
}

export function getStandTargetForGuidedStep(
  stand: StandState,
  step: GuidedStepKey,
): GuidedWorldTarget {
  const centerZ = getStandAircraftCenterZ(stand);
  switch (step) {
    case 'gpu':
      return {
        x: stand.x + 8.5,
        y: 1.5,
        z: stand.noseStopZ + 4.5,
        colorHex: 0xfbbf24,
        label: 'GPU Cart',
      };
    case 'baggage':
      return {
        x: stand.x + 12.5,
        y: 1.8,
        z: centerZ + 4.2,
        colorHex: 0x38bdf8,
        label: 'Cargo Bay',
      };
    case 'fuel':
      return {
        x: stand.x - 13.5,
        y: 2.0,
        z: centerZ + 1.8,
        colorHex: 0xf59e0b,
        label: 'Fuel Valve',
      };
    case 'catering':
      return {
        x: stand.x + 10.5,
        y: 2.5,
        z: centerZ - 6.8,
        colorHex: 0x34d399,
        label: 'Galley Door',
      };
    case 'deice':
      return {
        x: stand.x,
        y: 3.5,
        z: centerZ,
        colorHex: 0x38bdf8,
        label: 'De-Ice Zone',
      };
    case 'pushback':
      return {
        x: stand.x,
        y: 2.0,
        z: stand.noseStopZ - 5.5,
        colorHex: 0xa78bfa,
        label: 'Nose Gear',
      };
    case 'complete':
    default:
      return {
        x: stand.x,
        y: 2.5,
        z: stand.noseStopZ,
        colorHex: 0x10b981,
        label: 'Cleared',
      };
  }
}

/**
 * Computes a single crystal-clear, beginner-friendly active mission objective
 * so the player always knows the exact next step without decoding icons or jargon.
 */
export function getGuidedMissionObjective(
  stand: StandState,
  checklist: MissionStepView[],
  deiceRequired: boolean,
): GuidedMissionObjective {
  const byKey = new Map<MissionStepKey, MissionStepView>();
  for (const s of checklist) byKey.set(s.key, s);

  const gpu = byKey.get('gpu');
  const bag = byKey.get('baggage');
  const fuel = byKey.get('fuel');
  const cat = byKey.get('catering');
  const push = byKey.get('pushback');

  const deiceDone = !deiceRequired || stand.serviceOps.deiceProgress >= 1;
  const deiceActive = deiceRequired && stand.serviceOps.deiceActive;
  const deiceProgress = stand.serviceOps.deiceProgress;

  // Ordered sequence the player follows step-by-step
  const ordered: Array<{
    key: GuidedStepKey;
    shortLabel: string;
    done: boolean;
    active: boolean;
    progress: number;
  }> = [
    {
      key: 'gpu',
      shortLabel: 'GPU',
      done: Boolean(gpu?.completed),
      active: false,
      progress: gpu?.progress ?? 0,
    },
    {
      key: 'baggage',
      shortLabel: 'BAG',
      done: Boolean(bag?.completed),
      active: Boolean(bag?.active),
      progress: bag?.progress ?? 0,
    },
    {
      key: 'fuel',
      shortLabel: 'FUEL',
      done: Boolean(fuel?.completed),
      active: Boolean(fuel?.active),
      progress: fuel?.progress ?? 0,
    },
    {
      key: 'catering',
      shortLabel: 'CAT',
      done: Boolean(cat?.completed),
      active: Boolean(cat?.active),
      progress: cat?.progress ?? 0,
    },
  ];

  if (deiceRequired) {
    ordered.push({
      key: 'deice',
      shortLabel: 'ICE',
      done: deiceDone,
      active: deiceActive,
      progress: deiceProgress,
    });
  }

  ordered.push({
    key: 'pushback',
    shortLabel: 'PUSH',
    done: Boolean(push?.completed),
    active: Boolean(push?.active),
    progress: push?.progress ?? 0,
  });

  const currentIdx = ordered.findIndex((s) => !s.done);
  const totalSteps = ordered.length;

  const steps: GuidedStepDot[] = ordered.map((s, idx) => ({
    key: s.key,
    number: idx + 1,
    shortLabel: s.shortLabel,
    done: s.done,
    current: idx === currentIdx,
    active: s.active,
    progress: s.progress,
  }));

  // Live operational briefings while the stand transitions between departure, empty gate, arrival & deplaning
  if (stand.phase === 'TAXI_OUT' || stand.phase === 'PUSHBACK' || stand.phase === 'JETWAY_RETRACTING') {
    return {
      standId: stand.standId,
      flightNumber: stand.flightNumber,
      aircraftType: stand.aircraftType,
      key: 'complete',
      stepNumber: totalSteps,
      totalSteps,
      headline: stand.phase === 'TAXI_OUT' ? `${stand.flightNumber} Taking Off` : `Pushback in Progress`,
      instruction:
        stand.phase === 'TAXI_OUT'
          ? `Aircraft climbing out from Stand ${stand.standId}. Gate clears shortly.`
          : `Clearing Stand ${stand.standId} onto departure route.`,
      ctaLabel: stand.phase === 'TAXI_OUT' ? 'Departing' : 'Pushing Back',
      isActive: true,
      progress: stand.phaseProgress,
      rewardMoney: 0,
      rewardXp: 0,
      worldTarget: getStandTargetForGuidedStep(stand, 'complete'),
      steps,
    };
  }

  if (stand.phase === 'RETURNING') {
    const isOpen = stand.phaseProgress < 0.28;
    const isDeplaning = stand.phaseProgress >= 0.88;
    return {
      standId: stand.standId,
      flightNumber: stand.flightNumber,
      aircraftType: stand.aircraftType,
      key: 'complete',
      stepNumber: 1,
      totalSteps,
      headline: isOpen
        ? `Gate ${stand.standId} Open`
        : isDeplaning
          ? `Passengers Exiting`
          : `${stand.flightNumber} Arriving`,
      instruction: isOpen
        ? `Next aircraft approaching in flight queue. Please stand by.`
        : isDeplaning
          ? `Passengers exiting ${stand.flightNumber} (${Math.round((stand.deplaningProgress ?? 0) * 100)}%). Prepare ground crew.`
          : `Landing on runway and taxiing to Stand ${stand.standId}.`,
      ctaLabel: isOpen ? 'Awaiting Flight' : isDeplaning ? 'Deplaning' : 'Arriving',
      isActive: true,
      progress: stand.phaseProgress,
      rewardMoney: 0,
      rewardXp: 0,
      worldTarget: getStandTargetForGuidedStep(stand, 'complete'),
      steps,
    };
  }

  if (currentIdx === -1) {
    return {
      standId: stand.standId,
      flightNumber: stand.flightNumber,
      aircraftType: stand.aircraftType,
      key: 'complete',
      stepNumber: totalSteps,
      totalSteps,
      headline: `Stand ${stand.standId} Cleared for Takeoff!`,
      instruction: `Great job! ${stand.flightNumber} is ready. Next flight arrives shortly.`,
      ctaLabel: 'Flight Cleared',
      isActive: false,
      progress: 1,
      rewardMoney: 0,
      rewardXp: 0,
      worldTarget: getStandTargetForGuidedStep(stand, 'complete'),
      steps,
    };
  }

  const cur = ordered[currentIdx];
  const stepNum = currentIdx + 1;
  const pct = Math.round(cur.progress * 100);

  let headline = '';
  let instruction = '';
  let ctaLabel = '';
  let rewardMoney = 0;
  let rewardXp = 0;

  const mult = getAirlineRewardMultiplier(stand);
  switch (cur.key) {
    case 'gpu':
      headline = `Connect Power`;
      instruction = `Plug GPU into Stand ${stand.standId}.`;
      ctaLabel = `Connect GPU`;
      rewardMoney = Math.round(STEP_REWARDS.gpu.money * mult);
      rewardXp = STEP_REWARDS.gpu.xp;
      break;
    case 'baggage':
      headline = `Load Bags`;
      instruction = cur.active
        ? `Crew loading bags (${pct}%).`
        : `Dispatch Baggage Tug to Stand ${stand.standId}.`;
      ctaLabel = cur.active ? `Loading · ${pct}%` : `Dispatch Baggage Crew`;
      rewardMoney = Math.round(STEP_REWARDS.baggage.money * mult);
      rewardXp = STEP_REWARDS.baggage.xp;
      break;
    case 'fuel':
      headline = `Refuel Plane`;
      instruction = cur.active
        ? `Crew refuelling (${pct}%).`
        : `Dispatch Fuel Truck to Stand ${stand.standId}.`;
      ctaLabel = cur.active ? `Fueling · ${pct}%` : `Dispatch Fuel Crew`;
      rewardMoney = Math.round(STEP_REWARDS.fuel.money * mult);
      rewardXp = STEP_REWARDS.fuel.xp;
      break;
    case 'catering':
      headline = `Catering Meals`;
      instruction = cur.active
        ? `Crew loading meals (${pct}%).`
        : `Dispatch Catering Truck to Stand ${stand.standId}.`;
      ctaLabel = cur.active ? `Catering · ${pct}%` : `Dispatch Catering`;
      rewardMoney = Math.round(STEP_REWARDS.catering.money * mult);
      rewardXp = STEP_REWARDS.catering.xp;
      break;
    case 'deice':
      headline = `De-Ice Wings`;
      instruction = cur.active
        ? `Crew spraying glycol (${pct}%).`
        : `Dispatch De-Ice Truck to Stand ${stand.standId}.`;
      ctaLabel = cur.active ? `De-Icing · ${pct}%` : `Dispatch De-Ice Crew`;
      rewardMoney = Math.round(450 * mult);
      rewardXp = 55;
      break;
    case 'pushback':
    default:
      headline = `Pushback & Takeoff`;
      instruction = cur.active
        ? `Crew pushing out (${pct}%).`
        : `Dispatch Pushback Tug to clear departure.`;
      ctaLabel = cur.active ? `Pushback · ${pct}%` : `Dispatch Pushback`;
      rewardMoney = Math.round(STEP_REWARDS.pushback.money * mult);
      rewardXp = STEP_REWARDS.pushback.xp;
      break;
  }

  return {
    standId: stand.standId,
    flightNumber: stand.flightNumber,
    aircraftType: stand.aircraftType,
    key: cur.key,
    stepNumber: stepNum,
    totalSteps,
    headline,
    instruction,
    ctaLabel,
    isActive: cur.active,
    progress: cur.progress,
    rewardMoney,
    rewardXp,
    worldTarget: getStandTargetForGuidedStep(stand, cur.key),
    steps,
  };
}
