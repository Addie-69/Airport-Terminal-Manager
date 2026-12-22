import {
  TAXIWAY_OUT_Z,
} from './aircraftTrafficController';
import { getSingleRunwayOwner, isRunwaySafetyHoldActive } from './runwayAtcLogic';
import {
  ALL_FLEET_AIRCRAFT,
  getAirlineById,
  type AircraftCategory,
  type AirlineId,
  type AirlineLogoMotif,
  type LiveryPatternId,
} from './airlineRegistry';
import {
  createInitialLiveFlightTracks,
  type LiveAircraftTrack,
  stepLiveFlightTracks,
} from './liveFlightTracker';
import {
  AutonomousFlightActor,
  buildAirportFlightSchedule,
  createInitialAutonomousTraffic,
  FlightScheduleEntry,
  stepAutonomousTraffic,
} from './flightSchedule';
import {
  AirportShuttleBusState,
  createInitialGroundCrew,
  createInitialShuttleBuses,
  getShiftForHour,
  GroundCrewWorkerState,
  stepGroundCrewAndBuses,
  WorkerShift,
} from './npcTraffic';
import {
  getAirportById,
  getSeasonalWeatherForAirport,
  getSnowTargetAccumulation,
  isWinterSnowWeather,
  SeasonId,
} from './worldAirports';

export type TimeOfDayId = 'morning' | 'dusk' | 'overcast' | 'night';

export type WeatherId =
  | 'clear'
  | 'rain'
  | 'fog'
  | 'windy'
  | 'light_snow'
  | 'heavy_snow'
  | 'snowstorm'
  | 'freezing_fog'
  | 'frosty_morning'
  | 'clear_winter_night';

export type CameraPresetId =
  | 'overview'
  | 'stand301'
  | 'stand302'
  | 'stand303'
  | 'stand304'
  | 'jetway'
  | 'tower'
  | 'apronWalk';

export type TurnaroundPhase =
  | 'DOCKED_SERVICING'
  | 'BOARDING'
  | 'JETWAY_RETRACTING'
  | 'PUSHBACK'
  | 'TAXI_OUT'
  | 'RETURNING';

export type AircraftTypeId =
  | 'C919'
  | 'B777'
  | 'A320'
  | 'B787'
  | 'ARJ21'
  | 'A350'
  | 'G650'
  | 'GLOBAL7500';

export interface StandServiceOps {
  gpuConnected: boolean;
  baggageMode: 'unload' | 'load';
  baggageActive: boolean;
  baggageProgress: number; // 0..1
  baggageBagsTransferred: number;
  baggageBagsTotal: number;
  fuelActive: boolean;
  fuelProgress: number; // 0..1
  fuelTargetLiters: number;
  cateringActive: boolean;
  cateringProgress: number; // 0..1
  cateringLift: number; // 0 (stowed) .. 1 (raised to cabin door)
  waterActive: boolean;
  waterProgress: number; // 0..1
  lavatoryActive: boolean;
  lavatoryProgress: number; // 0..1
  deiceActive: boolean;
  deiceProgress: number; // 0..1
  safetyCheckDone: boolean;
  equipmentDisconnected: boolean;
}

export interface StandState {
  standId: '301' | '302' | '303' | '304';
  x: number;
  noseStopZ: number;
  flightNumber: string;
  airlineZh: string;
  airlineEn: string;
  destinationZh: string;
  destinationEn: string;
  aircraftType: AircraftTypeId;
  registration: string;
  liveryAccent: string;
  phase: TurnaroundPhase;
  phaseProgress: number; // 0..1 within current phase
  jetwayExtension: number; // 0 (retracted) .. 1 (docked)
  pushbackOffsetZ: number; // meters pushed back along +Z
  pushbackYaw: number; // radians rotated onto taxiway lead-out
  vdgsText: string;
  hasDualJetway: boolean;
  serviceOps: StandServiceOps;
  flightRotation?: number;
  deplaningProgress?: number; // 0..1 while passengers exit new arriving flight
  aircraftId?: string;
  aircraftName?: string;
  airlineId?: AirlineId;
  liverySecondary?: string;
  liveryPattern?: LiveryPatternId;
  logoMotif?: AirlineLogoMotif;
  aircraftCategory?: AircraftCategory;
  /** Total scheduled turnaround window for the current flight (seconds) */
  departureTimeTotalSec?: number;
  /** Remaining time until scheduled departure (seconds; negative when late) */
  departureTimeRemainingSec?: number;
  /** True once the flight has passed its scheduled departure time */
  departureLate?: boolean;
}

export interface ServiceVehicleState {
  id: string;
  kind: 'baggage_train' | 'fuel_truck' | 'follow_me' | 'fire_tender' | 'lavatory_truck';
  progress: number; // 0..1 along loop
  speed: number; // loop fraction per second
  x: number;
  z: number;
  yaw: number;
}

export interface TaxiAircraftState {
  progress: number; // 0..1 along Taxiway A3
  x: number;
  z: number;
  yaw: number;
  strobePhase: number;
}

export interface ApronSimulationState {
  simTime: number;
  paused: boolean;
  speedMultiplier: 1 | 2;
  timeOfDay: TimeOfDayId;
  dayCycleAuto: boolean;
  dayHour: number; // 0..24
  weather: WeatherId;
  activeCamera: CameraPresetId;
  selectedStandId: '301' | '302' | '303' | '304';
  missionStandId: '301' | '302' | '303' | '304' | null;
  stands: StandState[];
  vehicles: ServiceVehicleState[];
  taxiAircraft: TaxiAircraftState;
  currentAirportId: string;
  season: SeasonId;
  temperatureC: number;
  snowAccumulation: number; // 0..1
  runwaySnowCover: number; // 0..1
  deiceRequired: boolean;
  autonomousFlights: AutonomousFlightActor[];
  workers: GroundCrewWorkerState[];
  shuttleBuses: AirportShuttleBusState[];
  currentShift: WorkerShift;
  flightSchedule: FlightScheduleEntry[];
  liveTracks: LiveAircraftTrack[];
}

export interface CameraPresetConfig {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetConfig> = {
  overview: {
    id: 'overview',
    label: 'Overview',
    position: [-112, 46, 98],
    target: [6, 8, -20],
  },
  stand301: {
    id: 'stand301',
    label: 'Stand 301',
    position: [-106, 15, 28],
    target: [-78, 4.5, -8],
  },
  stand302: {
    id: 'stand302',
    label: 'Stand 302',
    position: [-56, 17, 42],
    target: [-26, 5.5, 0],
  },
  stand303: {
    id: 'stand303',
    label: 'Stand 303',
    position: [-4, 15, 34],
    target: [26, 4.5, -6],
  },
  stand304: {
    id: 'stand304',
    label: 'Stand 304',
    position: [110, 17, 42],
    target: [78, 5.5, 0],
  },
  jetway: {
    id: 'jetway',
    label: 'Jetway & VDGS',
    position: [-46, 9.5, -4],
    target: [-28, 6.2, -28],
  },
  tower: {
    id: 'tower',
    label: 'ATC Tower',
    position: [52, 24, 58],
    target: [128, 38, -62],
  },
  apronWalk: {
    id: 'apronWalk',
    label: 'Apron Level',
    position: [8, 2.4, 34],
    target: [-26, 6.5, -18],
  },
};

export interface Waypoint2D {
  x: number;
  z: number;
}

// Strictly separated, non-overlapping one-way lanes (zero intersections with parked planes or active taxiways!)
// Inner apron service road behind all stand tails (max tail Z ~ 38, north of Taxiway A1-IN z=72)
const SERVICE_ROAD_LOOP: Waypoint2D[] = [
  { x: -136, z: 54 },
  { x: 136, z: 54 },
  { x: 142, z: 57 },
  { x: 136, z: 60 },
  { x: -136, z: 60 },
  { x: -142, z: 57 },
];

// Dedicated head-of-stand GSE service lane strictly between aircraft tails and outer road
const INNER_GSE_LOOP: Waypoint2D[] = [
  { x: -102, z: 42 },
  { x: 102, z: 42 },
  { x: 106, z: 45 },
  { x: 102, z: 48 },
  { x: -102, z: 48 },
  { x: -106, z: 45 },
];

// ARFF Fire Tender perimeter safety patrol road STRICTLY SOUTH of Runway 190 (never crosses taxiway/runway!)
const PERIMETER_SAFETY_LOOP: Waypoint2D[] = [
  { x: -195, z: 224 },
  { x: 195, z: 224 },
  { x: 202, z: 229 },
  { x: 195, z: 234 },
  { x: -195, z: 234 },
  { x: -202, z: 229 },
];

/**
 * Samples a closed polyline with smooth corner blending for yaw so vehicles turn naturally
 * instead of violently snapping 90 degrees at corners.
 */
export function sampleClosedLoop(
  points: Waypoint2D[],
  tInput: number,
): { x: number; z: number; yaw: number } {
  const t = ((tInput % 1) + 1) % 1;
  const n = points.length;
  let totalLength = 0;
  const segLengths: number[] = [];

  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    segLengths.push(len);
    totalLength += len;
  }

  const targetDist = t * totalLength;
  const pointAtDist = (distInput: number): { x: number; z: number } => {
    let d = ((distInput % totalLength) + totalLength) % totalLength;
    for (let i = 0; i < n; i++) {
      const segLen = segLengths[i];
      if (d <= segLen || i === n - 1) {
        const a = points[i];
        const b = points[(i + 1) % n];
        const alpha = segLen > 0 ? Math.min(1, Math.max(0, d / segLen)) : 0;
        return {
          x: a.x + (b.x - a.x) * alpha,
          z: a.z + (b.z - a.z) * alpha,
        };
      }
      d -= segLen;
    }
    return { x: points[0].x, z: points[0].z };
  };

  // Look slightly behind and ahead for smooth continuous corner tangent (eliminates 90° snap glitches)
  const sampleStep = Math.min(3.5, totalLength * 0.015);
  const pos = pointAtDist(targetDist);
  const prev = pointAtDist(targetDist - sampleStep);
  const next = pointAtDist(targetDist + sampleStep);
  const x = prev.x * 0.22 + pos.x * 0.56 + next.x * 0.22;
  const z = prev.z * 0.22 + pos.z * 0.56 + next.z * 0.22;
  const yaw = Math.atan2(next.x - prev.x, next.z - prev.z);
  return { x, z, yaw };
}

export function createStandServiceOps(aircraftType: AircraftTypeId): StandServiceOps {
  const isWide = aircraftType === 'B777' || aircraftType === 'B787' || aircraftType === 'A350';
  const isJet = aircraftType === 'G650' || aircraftType === 'GLOBAL7500';
  const bagsTotal = isWide ? 24 : isJet ? 6 : aircraftType === 'ARJ21' ? 10 : 14;
  const fuelTargetLiters = isWide
    ? 48500
    : isJet
      ? aircraftType === 'G650'
        ? 11200
        : 13800
      : aircraftType === 'ARJ21'
        ? 9800
        : 15400;

  return {
    gpuConnected: false,
    baggageMode: 'load',
    baggageActive: false,
    baggageProgress: 0,
    baggageBagsTransferred: 0,
    baggageBagsTotal: bagsTotal,
    fuelActive: false,
    fuelProgress: 0,
    fuelTargetLiters,
    cateringActive: false,
    cateringProgress: 0,
    cateringLift: 0,
    waterActive: false,
    waterProgress: 0,
    lavatoryActive: false,
    lavatoryProgress: 0,
    deiceActive: false,
    deiceProgress: 0,
    safetyCheckDone: false,
    equipmentDisconnected: false,
  };
}

export function getTimeOfDayFromHour(hour: number): TimeOfDayId {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 6.5 && h < 11.5) return 'morning';
  if (h >= 11.5 && h < 16.5) return 'overcast';
  if (h >= 16.5 && h < 19.5) return 'dusk';
  return 'night';
}

export function getDefaultHourForTimeOfDay(mode: TimeOfDayId): number {
  switch (mode) {
    case 'morning':
      return 8.5;
    case 'overcast':
      return 13.5;
    case 'dusk':
      return 17.75;
    case 'night':
      return 21.5;
  }
}

export function getStandAircraftNoseGearZ(aircraftType: AircraftTypeId): number {
  // Matches aircraftBuilder.ts: noseGearZ = -spec.length / 2 + spec.radius * 2.55
  switch (aircraftType) {
    case 'C919':
      return -38.9 / 2 + 1.95 * 2.55; // -14.4775
    case 'A320':
      return -37.6 / 2 + 1.98 * 2.55; // -13.751
    case 'ARJ21':
      return -33.5 / 2 + 1.68 * 2.55; // -12.466
    case 'B777':
      return -62.0 / 2 + 3.1 * 2.55; // -23.095
    case 'B787':
      return -56.0 / 2 + 2.88 * 2.55; // -20.656
    case 'A350':
      return -66.8 / 2 + 2.98 * 2.55; // -25.801
    case 'G650':
      return -30.4 / 2 + 1.38 * 2.55; // -11.681
    case 'GLOBAL7500':
      return -33.8 / 2 + 1.48 * 2.55; // -13.126
  }
}

export function getStandAircraftCenterZ(stand: Pick<StandState, 'noseStopZ' | 'aircraftType'>): number {
  return stand.noseStopZ - getStandAircraftNoseGearZ(stand.aircraftType);
}

export function createInitialSimulationState(): ApronSimulationState {
  const seedProfiles = [
    ALL_FLEET_AIRCRAFT[0], // Farhan Express (FH-P101, A320)
    ALL_FLEET_AIRCRAFT[15], // Aahan Airways (AH-P101, C919)
    ALL_FLEET_AIRCRAFT[10], // Mddie Aviation (MD-P101, B787)
    ALL_FLEET_AIRCRAFT[5], // Addie Airlines (AD-P101, A350)
  ];
  const standXs: Array<['301' | '302' | '303' | '304', number, number, string, string]> = [
    ['301', -78, -20, '上海 PVG', 'Shanghai Pudong'],
    ['302', -26, -23, '孟买 BOM', 'Mumbai Chhatrapati'],
    ['303', 26, -20, '纳杰夫 NJF', 'Najaf International'],
    ['304', 78, -22, '德黑兰 IKA', 'Tehran Imam Khomeini'],
  ];
  const stands: StandState[] = standXs.map(([standId, x, noseStopZ, destZh, destEn], idx) => {
    const p = seedProfiles[idx];
    const isWide = p.model === 'B777' || p.model === 'A350' || p.model === 'B787';
    const airlineCfg = getAirlineById(p.airlineId);
    const turnaroundSec = airlineCfg.turnaroundTimeSec + 25; // generous winter weather buffer
    return {
      standId,
      x,
      noseStopZ,
      flightNumber: p.defaultFlightNumber,
      airlineZh: p.airlineCode,
      airlineEn: p.airlineName.toUpperCase(),
      destinationZh: destZh,
      destinationEn: destEn,
      aircraftType: p.model,
      registration: p.registration,
      liveryAccent: p.primaryColor,
      liverySecondary: p.secondaryColor,
      liveryPattern: p.liveryPattern,
      logoMotif: p.logoMotif,
      airlineId: p.airlineId,
      aircraftId: p.id,
      aircraftName: p.name,
      aircraftCategory: p.category,
      phase: idx % 2 === 0 ? 'BOARDING' : 'DOCKED_SERVICING',
      phaseProgress: 0.25 + idx * 0.14,
      jetwayExtension: 1,
      pushbackOffsetZ: 0,
      pushbackYaw: 0,
      vdgsText: idx % 2 === 0 ? 'BOARDING' : 'STOP OK',
      hasDualJetway: isWide,
      serviceOps: createStandServiceOps(p.model),
      departureTimeTotalSec: turnaroundSec,
      departureTimeRemainingSec: turnaroundSec,
      departureLate: false,
    };
  });

  const v1 = sampleClosedLoop(SERVICE_ROAD_LOOP, 0.08);
  const v2 = sampleClosedLoop(INNER_GSE_LOOP, 0.52);
  const v3 = sampleClosedLoop(SERVICE_ROAD_LOOP, 0.72);
  const v4 = sampleClosedLoop(PERIMETER_SAFETY_LOOP, 0.18);
  const v5 = sampleClosedLoop(INNER_GSE_LOOP, 0.15);

  return {
    simTime: 0,
    paused: false,
    speedMultiplier: 1,
    timeOfDay: 'dusk',
    dayCycleAuto: false,
    dayHour: 17.75,
    weather: 'heavy_snow',
    activeCamera: 'overview',
    selectedStandId: '301',
    missionStandId: '301',
    stands,
    vehicles: [
      {
        id: 'baggage_1',
        kind: 'baggage_train',
        progress: 0.08,
        speed: 0.011,
        ...v1,
      },
      {
        id: 'fuel_1',
        kind: 'fuel_truck',
        progress: 0.52,
        speed: 0.0085,
        ...v2,
      },
      {
        id: 'follow_1',
        kind: 'follow_me',
        progress: 0.72,
        speed: 0.014,
        ...v3,
      },
      {
        id: 'fire_1',
        kind: 'fire_tender',
        progress: 0.18,
        speed: 0.01,
        ...v4,
      },
      {
        id: 'lavatory_1',
        kind: 'lavatory_truck',
        progress: 0.15,
        speed: 0.0095,
        ...v5,
      },
    ],
    taxiAircraft: {
      progress: 0.12,
      x: -180,
      z: TAXIWAY_OUT_Z,
      yaw: -Math.PI / 2, // facing East (+X) along A2-OUT
      strobePhase: 0,
    },
    currentAirportId: 'beijing',
    season: 'winter',
    temperatureC: -6,
    snowAccumulation: 0.78,
    runwaySnowCover: 0.55,
    deiceRequired: true,
    autonomousFlights: createInitialAutonomousTraffic(getAirportById('beijing')),
    workers: createInitialGroundCrew(),
    shuttleBuses: createInitialShuttleBuses(),
    currentShift: getShiftForHour(17.75),
    flightSchedule: buildAirportFlightSchedule(getAirportById('beijing'), 17.75, false),
    liveTracks: createInitialLiveFlightTracks('beijing', 17.75),
  };
}

export function triggerStandPushback(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
): ApronSimulationState {
  // Strict single-runway ATC lock: never allow a 2nd aircraft to push back while another occupies taxiway/runway!
  const runwayOwner = getSingleRunwayOwner(state.stands);
  if (runwayOwner !== null && runwayOwner !== standId) {
    return state;
  }

  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    if (stand.phase === 'DOCKED_SERVICING' || stand.phase === 'BOARDING') {
      return {
        ...stand,
        phase: 'JETWAY_RETRACTING' as TurnaroundPhase,
        phaseProgress: 0,
        vdgsText: 'DEP PREP',
        serviceOps: {
          ...stand.serviceOps,
          gpuConnected: false,
          baggageActive: false,
          fuelActive: false,
          cateringActive: false,
        },
      };
    }
    return stand;
  });

  return {
    ...state,
    selectedStandId: standId,
    stands,
  };
}

export function swapStandAircraftType(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
  aircraftType: AircraftTypeId,
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    const isWide = aircraftType === 'B777' || aircraftType === 'B787' || aircraftType === 'A350';
    return {
      ...stand,
      aircraftType,
      hasDualJetway: isWide,
      serviceOps: createStandServiceOps(aircraftType),
    };
  });
  return { ...state, stands };
}

export function toggleStandGpu(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    if (stand.phase !== 'DOCKED_SERVICING' && stand.phase !== 'BOARDING') return stand;
    return {
      ...stand,
      serviceOps: {
        ...stand.serviceOps,
        gpuConnected: !stand.serviceOps.gpuConnected,
      },
    };
  });
  return { ...state, stands };
}

export function startStandBaggageOps(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
  instantBoost = 0,
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    if (stand.phase !== 'DOCKED_SERVICING' && stand.phase !== 'BOARDING') return stand;
    const prev = stand.serviceOps;
    if (prev.baggageProgress >= 1) return stand;
    const nextProgress = Math.min(1, prev.baggageProgress + instantBoost);
    return {
      ...stand,
      serviceOps: {
        ...prev,
        baggageActive: nextProgress < 1,
        baggageProgress: nextProgress,
        baggageBagsTransferred: Math.round(nextProgress * prev.baggageBagsTotal),
      },
    };
  });
  return { ...state, stands };
}

export function startStandFuelOps(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
  instantBoost = 0,
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    if (stand.phase !== 'DOCKED_SERVICING' && stand.phase !== 'BOARDING') return stand;
    const prev = stand.serviceOps;
    if (prev.fuelProgress >= 1) return stand;
    const nextProgress = Math.min(1, prev.fuelProgress + instantBoost);
    return {
      ...stand,
      serviceOps: {
        ...prev,
        gpuConnected: true, // grounding + external power active during fueling
        fuelActive: nextProgress < 1,
        fuelProgress: nextProgress,
      },
    };
  });
  return { ...state, stands };
}

export function startStandCateringOps(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
  instantBoost = 0,
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    if (stand.phase !== 'DOCKED_SERVICING' && stand.phase !== 'BOARDING') return stand;
    const prev = stand.serviceOps;
    if (prev.cateringProgress >= 1) return stand;
    const nextProgress = Math.min(1, prev.cateringProgress + instantBoost);
    return {
      ...stand,
      serviceOps: {
        ...prev,
        cateringActive: nextProgress < 1,
        cateringProgress: nextProgress,
      },
    };
  });
  return { ...state, stands };
}

export function startStandWaterOps(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
  instantBoost = 0,
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    if (stand.phase !== 'DOCKED_SERVICING' && stand.phase !== 'BOARDING') return stand;
    const prev = stand.serviceOps;
    if (prev.waterProgress >= 1) return stand;
    const nextProgress = Math.min(1, prev.waterProgress + instantBoost);
    return {
      ...stand,
      serviceOps: {
        ...prev,
        waterActive: nextProgress < 1,
        waterProgress: nextProgress,
      },
    };
  });
  return { ...state, stands };
}

export function startStandLavatoryOps(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
  instantBoost = 0,
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    if (stand.phase !== 'DOCKED_SERVICING' && stand.phase !== 'BOARDING') return stand;
    const prev = stand.serviceOps;
    if (prev.lavatoryProgress >= 1) return stand;
    const nextProgress = Math.min(1, prev.lavatoryProgress + instantBoost);
    return {
      ...stand,
      serviceOps: {
        ...prev,
        lavatoryActive: nextProgress < 1,
        lavatoryProgress: nextProgress,
      },
    };
  });
  return { ...state, stands };
}

export function startStandDeiceOps(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
  instantBoost = 0,
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    if (stand.phase !== 'DOCKED_SERVICING' && stand.phase !== 'BOARDING') return stand;
    const prev = stand.serviceOps;
    if (prev.deiceProgress >= 1) return stand;
    const nextProgress = Math.min(1, prev.deiceProgress + instantBoost);
    return {
      ...stand,
      serviceOps: {
        ...prev,
        deiceActive: nextProgress < 1,
        deiceProgress: nextProgress,
      },
    };
  });
  return { ...state, stands };
}

export function completeStandSafetyCheck(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    return {
      ...stand,
      serviceOps: {
        ...stand.serviceOps,
        safetyCheckDone: true,
      },
    };
  });
  return { ...state, stands };
}

export function disconnectStandEquipment(
  state: ApronSimulationState,
  standId: '301' | '302' | '303' | '304',
): ApronSimulationState {
  const stands = state.stands.map((stand) => {
    if (stand.standId !== standId) return stand;
    return {
      ...stand,
      serviceOps: {
        ...stand.serviceOps,
        gpuConnected: false,
        baggageActive: false,
        fuelActive: false,
        cateringActive: false,
        waterActive: false,
        lavatoryActive: false,
        deiceActive: false,
        equipmentDisconnected: true,
      },
    };
  });
  return { ...state, stands };
}

export function canStandDepart(
  stand: StandState,
  deiceRequired: boolean,
): { ready: boolean; missing: string[] } {
  const ops = stand.serviceOps;
  const missing: string[] = [];
  if (ops.baggageProgress < 1) missing.push('BAG');
  if (ops.fuelProgress < 1) missing.push('FUEL');
  if (ops.cateringProgress < 1) missing.push('CAT');
  if (ops.waterProgress < 1) missing.push('WATER');
  if (ops.lavatoryProgress < 1) missing.push('LAV');
  if (deiceRequired && ops.deiceProgress < 1) missing.push('DEICE');
  if (!ops.safetyCheckDone) missing.push('CHECK');
  if (!ops.equipmentDisconnected) missing.push('DISC');
  return { ready: missing.length === 0, missing };
}

export function clearRunwaySnow(
  state: ApronSimulationState,
  amount: number,
): ApronSimulationState {
  if (amount <= 0) return state;
  const runwaySnowCover = Math.max(0, state.runwaySnowCover - amount);
  const snowAccumulation = Math.max(0, state.snowAccumulation - amount * 0.25);
  return {
    ...state,
    runwaySnowCover,
    snowAccumulation,
  };
}

export function setSeasonAndWeather(
  state: ApronSimulationState,
  season: SeasonId,
  weatherOverride?: WeatherId,
): ApronSimulationState {
  const airport = getAirportById(state.currentAirportId);
  const seasonal = getSeasonalWeatherForAirport(airport, season, state.dayHour);
  const weather = weatherOverride ?? seasonal.weather;
  const isSnow = isWinterSnowWeather(weather);
  const temperatureC =
    weatherOverride && isSnow
      ? Math.min(seasonal.temperatureC, weather === 'snowstorm' ? -8 : -2)
      : seasonal.temperatureC;
  const targetSnow = getSnowTargetAccumulation(weather);
  const deiceRequired = isSnow || temperatureC <= 2;

  return {
    ...state,
    season,
    weather,
    temperatureC,
    snowAccumulation: targetSnow,
    runwaySnowCover: targetSnow * 0.85,
    deiceRequired,
    flightSchedule: buildAirportFlightSchedule(airport, state.dayHour, deiceRequired),
  };
}

export function applyAirportSwitch(
  state: ApronSimulationState,
  airportId: string,
  seasonOverride?: SeasonId,
): ApronSimulationState {
  const airport = getAirportById(airportId);
  const season = seasonOverride ?? state.season;
  const seasonal = getSeasonalWeatherForAirport(airport, season, state.dayHour);
  const targetSnow = getSnowTargetAccumulation(seasonal.weather);
  const deiceRequired = isWinterSnowWeather(seasonal.weather) || seasonal.temperatureC <= 2;

  const destinationPool = ['Beijing', 'Shanghai', 'Mumbai', 'Delhi', 'Tehran', 'Najaf', 'Islamabad', 'Karachi'];
  const orderedSeedIndices = [0, 15, 10, 5];
  const stands: StandState[] = state.stands.map((stand, idx) => {
    const fleetIdx = orderedSeedIndices[idx % orderedSeedIndices.length];
    const p = ALL_FLEET_AIRCRAFT[fleetIdx % ALL_FLEET_AIRCRAFT.length];
    const dest = destinationPool[(idx + airport.city.length) % destinationPool.length];
    const airlineCfg = getAirlineById(p.airlineId);
    const turnaroundSec = airlineCfg.turnaroundTimeSec + (deiceRequired || seasonal.weather === 'rain' ? 25 : 0);
    return {
      ...stand,
      flightNumber: p.defaultFlightNumber,
      airlineZh: p.airlineCode,
      airlineEn: p.airlineName.toUpperCase(),
      destinationZh: dest,
      destinationEn: dest,
      aircraftType: p.model,
      registration: p.registration,
      liveryAccent: p.primaryColor,
      liverySecondary: p.secondaryColor,
      liveryPattern: p.liveryPattern,
      logoMotif: p.logoMotif,
      airlineId: p.airlineId,
      aircraftId: p.id,
      aircraftName: p.name,
      aircraftCategory: p.category,
      phase: idx % 2 === 0 ? 'BOARDING' : 'DOCKED_SERVICING',
      phaseProgress: 0.25 + idx * 0.1,
      jetwayExtension: 1,
      pushbackOffsetZ: 0,
      pushbackYaw: 0,
      vdgsText: deiceRequired ? 'DEICE REQ' : 'STOP OK',
      hasDualJetway: p.model === 'B777' || p.model === 'A350' || p.model === 'B787',
      serviceOps: createStandServiceOps(p.model),
      departureTimeTotalSec: turnaroundSec,
      departureTimeRemainingSec: turnaroundSec,
      departureLate: false,
    };
  });

  return {
    ...state,
    currentAirportId: airport.id,
    season,
    weather: seasonal.weather,
    timeOfDay: seasonal.timeOfDay,
    temperatureC: seasonal.temperatureC,
    snowAccumulation: targetSnow,
    runwaySnowCover: targetSnow * 0.85,
    deiceRequired,
    selectedStandId: '301',
    missionStandId: '301',
    stands,
    autonomousFlights: createInitialAutonomousTraffic(airport),
    flightSchedule: buildAirportFlightSchedule(airport, state.dayHour, deiceRequired),
    liveTracks: createInitialLiveFlightTracks(airport.id, state.dayHour),
  };
}

export function formatPhaseLabel(phase: TurnaroundPhase): string {
  switch (phase) {
    case 'DOCKED_SERVICING':
      return 'Ground Servicing';
    case 'BOARDING':
      return 'Passenger Boarding';
    case 'JETWAY_RETRACTING':
      return 'Jetway Retracting';
    case 'PUSHBACK':
      return 'Pushback Active';
    case 'TAXI_OUT':
      return 'Taxiing to Runway';
    case 'RETURNING':
      return 'Arriving on Stand';
  }
}

export function formatVdgsStatus(stand: StandState): string {
  switch (stand.phase) {
    case 'DOCKED_SERVICING':
      return stand.serviceOps.gpuConnected ? 'GPU ON · SVC' : 'STOP OK';
    case 'BOARDING':
      return stand.serviceOps.fuelProgress >= 1 ? 'FUEL OK · BRD' : 'BOARDING';
    case 'JETWAY_RETRACTING':
      return 'BRIDGE CLR';
    case 'PUSHBACK':
      return 'PUSHBACK';
    case 'TAXI_OUT':
      return 'GATE OPEN';
    case 'RETURNING': {
      if (stand.phaseProgress < 0.28) return 'GATE OPEN';
      if (stand.phaseProgress >= 0.88) {
        const pct = Math.round(((stand.phaseProgress - 0.88) / 0.12) * 100);
        return `DEPLANING ${pct}%`;
      }
      if (stand.phaseProgress < 0.60) return 'APPROACH';
      const dist = Math.max(0, Math.round(((0.88 - stand.phaseProgress) / 0.28) * 120));
      return dist > 0 ? `TAXI ${dist}m` : 'STOP OK';
    }
  }
}

const PHASE_DURATIONS: Record<TurnaroundPhase, number> = {
  DOCKED_SERVICING: 28,
  BOARDING: 24,
  JETWAY_RETRACTING: 5.5,
  PUSHBACK: 16.0,
  TAXI_OUT: 78.0,
  RETURNING: 130.0,
};

function nextPhase(phase: TurnaroundPhase): TurnaroundPhase {
  switch (phase) {
    case 'DOCKED_SERVICING':
      return 'BOARDING';
    case 'BOARDING':
      return 'JETWAY_RETRACTING';
    case 'JETWAY_RETRACTING':
      return 'PUSHBACK';
    case 'PUSHBACK':
      return 'TAXI_OUT';
    case 'TAXI_OUT':
      return 'RETURNING';
    case 'RETURNING':
      return 'DOCKED_SERVICING';
  }
}

export function resetStandDepartureTimer(
  stand: StandState,
  weather: WeatherId,
  deiceRequired: boolean,
): StandState {
  const windowSec =
    getAirlineById(stand.airlineId ?? 'farhan').turnaroundTimeSec +
    (deiceRequired || weather === 'rain' ? 25 : 0);
  return {
    ...stand,
    departureTimeTotalSec: windowSec,
    departureTimeRemainingSec: windowSec,
    departureLate: false,
  };
}

export function stepApronSimulation(
  state: ApronSimulationState,
  rawDt: number,
  unlockedAircraftTypes?: AircraftTypeId[],
  unlockedStandCount = 4,
): ApronSimulationState {
  if (state.paused || rawDt <= 0) return state;

  const dt = Math.min(rawDt, 0.1) * state.speedMultiplier;
  const simTime = state.simTime + dt;

  // Optional smooth Day/Night clock (1 game hour per 18 real seconds)
  let dayHour = state.dayHour;
  let timeOfDay = state.timeOfDay;
  let weather = state.weather;
  let temperatureC = state.temperatureC;
  if (state.dayCycleAuto) {
    const prevBand = Math.floor(dayHour / 4);
    dayHour = (dayHour + dt * (1 / 18)) % 24;
    timeOfDay = getTimeOfDayFromHour(dayHour);
    const nextBand = Math.floor(dayHour / 4);
    if (nextBand !== prevBand) {
      const airport = getAirportById(state.currentAirportId);
      const seasonal = getSeasonalWeatherForAirport(airport, state.season, dayHour);
      weather = seasonal.weather;
      temperatureC = seasonal.temperatureC;
    }
  }

  const targetSnow = getSnowTargetAccumulation(weather);
  const snowRate = targetSnow > state.snowAccumulation ? 0.018 : 0.012;
  const snowAccumulation =
    state.snowAccumulation +
    Math.sign(targetSnow - state.snowAccumulation) *
      Math.min(Math.abs(targetSnow - state.snowAccumulation), snowRate * dt);
  const runwayTarget = targetSnow * 0.88;
  const runwaySnowCover =
    state.runwaySnowCover +
    (runwayTarget > state.runwaySnowCover
      ? Math.min(runwayTarget - state.runwaySnowCover, 0.014 * dt)
      : -Math.min(state.runwaySnowCover - runwayTarget, 0.01 * dt));
  const deiceRequired = isWinterSnowWeather(weather) || temperatureC <= 2;

  const activeRunwayOwner = getSingleRunwayOwner(state.stands);

  const stands = state.stands.map((stand, standIdx) => {
    const isStandUnlocked = standIdx < Math.max(1, unlockedStandCount);
    const duration = PHASE_DURATIONS[stand.phase];
    const isPlayerMissionStand = state.missionStandId === stand.standId;
    const isDocked = stand.phase === 'DOCKED_SERVICING' || stand.phase === 'BOARDING';

    // ONLY the player can dispatch any docked aircraft — planes wait patiently at their stand until manually pushed back!
    let progress = stand.phaseProgress;
    let phase = stand.phase;
    const anotherOwnsRunway = activeRunwayOwner !== null && activeRunwayOwner !== stand.standId;

    if (isDocked) {
      progress = Math.min(0.95, progress + dt / duration);
    } else if (phase === 'RETURNING' && progress < 0.28 && anotherOwnsRunway) {
      // ATC HOLD: wait at open sky stack until active runway aircraft clears!
      progress = Math.min(0.26, progress + dt / duration);
    } else if (phase === 'JETWAY_RETRACTING' && progress >= 0.96 && anotherOwnsRunway) {
      // ATC HOLD: do not push onto taxiway/runway while another plane is taking off or landing!
      progress = 0.96;
    } else {
      progress += dt / duration;
      if (progress >= 1) {
        phase = nextPhase(phase);
        progress = progress - 1;
      }
    }

    let jetwayExtension = 1;
    let pushbackOffsetZ = 0;
    let pushbackYaw = 0;
    let deplaningProgress = 0;
    let flightNumber = stand.flightNumber;
    let registration = stand.registration;
    let liveryAccent = stand.liveryAccent;
    let liverySecondary = stand.liverySecondary;
    let liveryPattern = stand.liveryPattern;
    let logoMotif = stand.logoMotif;
    let airlineId = stand.airlineId;
    let airlineEn = stand.airlineEn;
    let airlineZh = stand.airlineZh;
    let aircraftId = stand.aircraftId;
    let aircraftName = stand.aircraftName;
    let aircraftCategory = stand.aircraftCategory;
    let aircraftType = stand.aircraftType;
    let hasDualJetway = stand.hasDualJetway;
    let flightRotation = stand.flightRotation ?? 0;
    const defaultWindow =
      getAirlineById(airlineId ?? 'farhan').turnaroundTimeSec + (deiceRequired || weather === 'rain' ? 25 : 0);
    let departureTimeTotalSec = stand.departureTimeTotalSec ?? defaultWindow;
    let departureTimeRemainingSec = stand.departureTimeRemainingSec ?? departureTimeTotalSec;
    let departureLate = stand.departureLate ?? false;

    if (phase === 'JETWAY_RETRACTING') {
      jetwayExtension = 1 - smoothstep(0, 1, progress);
    } else if (phase === 'PUSHBACK') {
      jetwayExtension = 0;
      const pushDist = smoothstep(0, 1, progress) * 44;
      pushbackOffsetZ = pushDist;
      // Smooth pushback rotation onto apron west taxi lane (yaw = +PI/2 faces West toward hold-short)
      pushbackYaw = smoothstep(0.35, 1, progress) * (Math.PI / 2);
    } else if (phase === 'TAXI_OUT') {
      jetwayExtension = 0;
      pushbackOffsetZ = 44;
      pushbackYaw = Math.PI / 2;
    } else if (phase === 'RETURNING') {
      // Stage A (0..0.28): Gate stays visibly EMPTY ('GATE OPEN') after previous takeoff
      if (stand.phaseProgress < 0.28 && progress >= 0.28) {
        flightRotation = (flightRotation + 1) % ALL_FLEET_AIRCRAFT.length;
        const standNum = Number(stand.standId) || 301;
        const poolIdx = (flightRotation * 5 + (standNum - 301) * 7) % ALL_FLEET_AIRCRAFT.length;
        const incoming = ALL_FLEET_AIRCRAFT[poolIdx];
        flightNumber = incoming.defaultFlightNumber;
        registration = incoming.registration;
        liveryAccent = incoming.primaryColor;
        liverySecondary = incoming.secondaryColor;
        liveryPattern = incoming.liveryPattern;
        logoMotif = incoming.logoMotif;
        airlineId = incoming.airlineId;
        airlineEn = incoming.airlineName.toUpperCase();
        airlineZh = incoming.airlineCode;
        aircraftId = incoming.id;
        aircraftName = incoming.name;
        aircraftCategory = incoming.category;
        if (!unlockedAircraftTypes || unlockedAircraftTypes.includes(incoming.model) || incoming.category !== 'passenger') {
          aircraftType = incoming.model;
        } else {
          aircraftType = unlockedAircraftTypes[flightRotation % unlockedAircraftTypes.length];
        }
        hasDualJetway = aircraftType === 'B777' || aircraftType === 'B787' || aircraftType === 'A350';
      }

      if (progress < 0.28) {
        pushbackOffsetZ = 0;
        pushbackYaw = 0;
        jetwayExtension = 0;
      } else if (progress < 0.88) {
        // Stage B (0.28..0.88): Slow landing on Runway 01 -> Rollout -> Rounded turns -> Taxiway IN -> Dock
        pushbackOffsetZ = 0;
        pushbackYaw = 0;
        jetwayExtension = progress > 0.84 ? smoothstep(0.84, 0.88, progress) : 0;
      } else {
        // Stage C (0.88..1.00): Docked & passengers deplaning smoothly into terminal
        pushbackOffsetZ = 0;
        pushbackYaw = 0;
        jetwayExtension = 1;
        deplaningProgress = (progress - 0.88) / 0.12;
      }
    }

    // Step active Ground Service Operations & Scheduled Departure Countdown on docked unlocked stands
    let serviceOps = stand.serviceOps;
    if (!isStandUnlocked) {
      // Keep locked stands completely fresh with full countdown so unlocking never starts LATE
      departureTimeTotalSec = defaultWindow;
      departureTimeRemainingSec = defaultWindow;
      departureLate = false;
    } else if (phase === 'RETURNING' && progress >= 0.28 && stand.phaseProgress < 0.28) {
      serviceOps = createStandServiceOps(aircraftType);
      const nextWindow =
        getAirlineById(airlineId ?? 'farhan').turnaroundTimeSec + (deiceRequired || weather === 'rain' ? 25 : 0);
      departureTimeTotalSec = nextWindow;
      departureTimeRemainingSec = nextWindow;
      departureLate = false;
    } else if (phase === 'DOCKED_SERVICING' || phase === 'BOARDING') {
      departureTimeRemainingSec = Math.max(-180, departureTimeRemainingSec - dt);
      departureLate = departureTimeRemainingSec < 0;
      let {
        baggageActive,
        baggageProgress,
        baggageBagsTransferred,
        fuelActive,
        fuelProgress,
        cateringActive,
        cateringProgress,
        cateringLift,
        waterActive,
        waterProgress,
        lavatoryActive,
        lavatoryProgress,
        deiceActive,
        deiceProgress,
      } = serviceOps;

      if (baggageActive && baggageProgress < 1) {
        baggageProgress = Math.min(1, baggageProgress + dt / 7.5);
        baggageBagsTransferred = Math.round(baggageProgress * serviceOps.baggageBagsTotal);
        if (baggageProgress >= 1) baggageActive = false;
      }

      if (fuelActive && fuelProgress < 1) {
        fuelProgress = Math.min(1, fuelProgress + dt / 8.0);
        if (fuelProgress >= 1) fuelActive = false;
      }

      if (cateringActive && cateringProgress < 1) {
        cateringLift = Math.min(1, cateringLift + dt * 1.4);
        if (cateringLift > 0.85) {
          cateringProgress = Math.min(1, cateringProgress + dt / 6.5);
        }
        if (cateringProgress >= 1) cateringActive = false;
      } else {
        cateringLift = Math.max(0, cateringLift - dt * 1.1);
      }

      if (waterActive && waterProgress < 1) {
        waterProgress = Math.min(1, waterProgress + dt / 5.5);
        if (waterProgress >= 1) waterActive = false;
      }

      if (lavatoryActive && lavatoryProgress < 1) {
        lavatoryProgress = Math.min(1, lavatoryProgress + dt / 5.5);
        if (lavatoryProgress >= 1) lavatoryActive = false;
      }

      if (deiceActive && deiceProgress < 1) {
        deiceProgress = Math.min(1, deiceProgress + dt / 6.5);
        if (deiceProgress >= 1) deiceActive = false;
      }

      serviceOps = {
        ...serviceOps,
        baggageActive,
        baggageProgress,
        baggageBagsTransferred,
        fuelActive,
        fuelProgress,
        cateringActive,
        cateringProgress,
        cateringLift,
        waterActive,
        waterProgress,
        lavatoryActive,
        lavatoryProgress,
        deiceActive,
        deiceProgress,
      };
    } else {
      serviceOps = {
        ...serviceOps,
        baggageActive: false,
        fuelActive: false,
        cateringActive: false,
        waterActive: false,
        lavatoryActive: false,
        deiceActive: false,
        cateringLift: Math.max(0, serviceOps.cateringLift - dt * 1.5),
      };
    }

    const updated: StandState = {
      ...stand,
      aircraftType,
      hasDualJetway,
      flightNumber,
      registration,
      liveryAccent,
      liverySecondary,
      liveryPattern,
      logoMotif,
      airlineId,
      airlineEn,
      airlineZh,
      aircraftId,
      aircraftName,
      aircraftCategory,
      flightRotation,
      deplaningProgress,
      phase,
      phaseProgress: progress,
      jetwayExtension,
      pushbackOffsetZ,
      pushbackYaw,
      vdgsText: '',
      serviceOps,
      departureTimeTotalSec,
      departureTimeRemainingSec,
      departureLate,
    };
    updated.vdgsText = formatVdgsStatus(updated);
    return updated;
  });

  const vehicles = state.vehicles.map((v) => {
    const loop =
      v.kind === 'fuel_truck' || v.kind === 'lavatory_truck'
        ? INNER_GSE_LOOP
        : v.kind === 'fire_tender'
          ? PERIMETER_SAFETY_LOOP
          : SERVICE_ROAD_LOOP;
    const progress = (v.progress + dt * v.speed) % 1;
    const pose = sampleClosedLoop(loop, progress);
    return {
      ...v,
      progress,
      ...pose,
    };
  });

  // Build collision obstacles for hero parked stands (skip departed/empty gates so flights taxi freely)
  const standObstacles = stands
    .filter((st) => st.phase !== 'TAXI_OUT' && !(st.phase === 'RETURNING' && st.phaseProgress < 0.42))
    .map((st) => {
      const isWide =
        st.aircraftType === 'B777' ||
        st.aircraftType === 'B787' ||
        st.aircraftType === 'A350';
      return {
        x: st.x,
        y: 0,
        z: st.noseStopZ + (isWide ? 28 : 19.5) + st.pushbackOffsetZ,
        yaw: st.pushbackYaw,
        type: st.aircraftType,
      };
    });

  // Legacy conflicting taxiAircraft kept parked off-route so each taxiway/runway strictly serves ONE direction
  // with zero face-to-face collisions against autonomousFlights.
  const taxiAircraft: TaxiAircraftState = {
    progress: 0,
    x: -999,
    z: TAXIWAY_OUT_Z,
    yaw: Math.PI / 2,
    strobePhase: (simTime * 1.4) % 1,
  };

  const autonomousFlights = stepAutonomousTraffic(state.autonomousFlights, dt, {
    runwayBlocked: runwaySnowCover > 0.78,
    deiceRequired,
    externalObstacles: standObstacles,
  });

  const runwayHoldActive = isRunwaySafetyHoldActive(stands);
  const npcUpdate = stepGroundCrewAndBuses(
    state.workers,
    state.shuttleBuses,
    stands,
    dayHour,
    dt,
    runwayHoldActive,
  );

  const nextBaseState: ApronSimulationState = {
    ...state,
    simTime,
    dayHour,
    timeOfDay,
    weather,
    temperatureC,
    snowAccumulation,
    runwaySnowCover,
    deiceRequired,
    stands,
    vehicles,
    taxiAircraft,
    autonomousFlights,
    workers: npcUpdate.workers,
    shuttleBuses: npcUpdate.buses,
    currentShift: npcUpdate.shift,
  };
  nextBaseState.liveTracks = stepLiveFlightTracks(state.liveTracks ?? createInitialLiveFlightTracks(state.currentAirportId, dayHour), rawDt, nextBaseState);
  return nextBaseState;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
