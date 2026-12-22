import { AircraftTypeId } from './apronSimulation';
import {
  AIRCRAFT_DIMENSIONS,
  AircraftPoseQuery,
  AUTONOMOUS_GATE_SLOTS,
  checkAircraftOverlap,
  checkAircraftVsBuildings,
  computeAircraftHeading,
  HoldReason,
  isPathBlockedAhead,
  isRunwayOccupied,
  isSegmentOccupiedByOther,
  moveToward,
  normalizeAngle,
  pickAvailableRemoteGate,
  RUNWAY_EXIT_EAST_X,
  RUNWAY_HOLD_SHORT_X,
  RUNWAY_Z,
  TAXIWAY_IN_Z,
  TAXIWAY_OUT_Z,
  TrafficSegmentId,
  turnTowardAngle,
} from './aircraftTrafficController';
import { AirportDefinition, getAllAirports } from './worldAirports';

export type AircraftTrafficState =
  | 'SCHEDULED'
  | 'APPROACHING'
  | 'LANDING'
  | 'TAXIING_IN'
  | 'PARKED'
  | 'SERVICING'
  | 'READY_FOR_DEPARTURE'
  | 'PUSHBACK'
  | 'TAXIING_OUT'
  | 'TAKEOFF'
  | 'DEPARTED';

export type FlightScheduleStatus =
  | 'ON_TIME'
  | 'DELAYED'
  | 'CANCELLED'
  | 'APPROACHING'
  | 'LANDING'
  | 'BOARDING'
  | 'SERVICING'
  | 'DEPARTED';

export interface FlightScheduleEntry {
  id: string;
  flightNumber: string;
  airlineCode: string;
  airlineName: string;
  airlineLocalName: string;
  accentColor: string;
  aircraftType: AircraftTypeId;
  registration: string;
  originIata: string;
  originCity: string;
  destinationIata: string;
  destinationCity: string;
  gateId: '301' | '302' | '303' | '304';
  etaHour: number;
  etdHour: number;
  delayMinutes: number;
  cancelled: boolean;
  status: FlightScheduleStatus;
  reducedServiceAllowed: boolean;
  requiredServices: string[];
}

export interface AutonomousFlightActor {
  id: string;
  flightNumber: string;
  airlineName: string;
  accentColor: string;
  aircraftType: AircraftTypeId;
  registration: string;
  state: AircraftTrafficState;
  stateProgress: number; // 0..1 within state
  x: number;
  y: number;
  z: number;
  /** aircraftBuilder.ts convention: yaw=0 faces -Z (terminal), -PI/2 faces +X (east), +PI/2 faces -X (west). */
  yaw: number;
  /** aircraftBuilder.ts convention: pitch > 0 tilts nose UP, pitch < 0 tilts nose DOWN. */
  pitch: number;
  roll: number;
  speed: number;
  steerAngle: number; // front nosewheel steering angle (rad)
  gearDeploy: number; // 0 retracted .. 1 deployed
  wheelSpin: number;
  touchdownDip: number;
  targetGateId: '301' | '302' | '303' | '304';
  reservedGate: 'R1' | 'R2';
  reservedSegment: TrafficSegmentId | null;
  scheduleOffsetSec: number;
  elapsedSec: number;
  servicingTimer: number;
  holdingForClearance: boolean;
  holdReason: HoldReason | null;
}

export function formatHourMinute(hour: number): string {
  const norm = ((hour % 24) + 24) % 24;
  const hh = Math.floor(norm);
  const mm = Math.floor((norm - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function buildAirportFlightSchedule(
  airport: AirportDefinition,
  baseHour: number,
  deiceRequired: boolean,
): FlightScheduleEntry[] {
  const others = getAllAirports().filter((a) => a.id !== airport.id);
  const gates: Array<'301' | '302' | '303' | '304'> = ['301', '302', '303', '304'];
  const entries: FlightScheduleEntry[] = [];

  for (let i = 0; i < 8; i++) {
    const airline = airport.fictionalAirlines[i % airport.fictionalAirlines.length];
    const origin = others[i % others.length];
    const dest = others[(i + 3) % others.length];
    const acType = airport.preferredAircraft[i % airport.preferredAircraft.length];
    const gateId = gates[i % gates.length];
    const num = 110 + i * 37 + (airport.iata.charCodeAt(0) % 70);
    const flightNumber = `${airline.code}${num}`;
    const etaHour = (baseHour + (i - 1) * 0.45 + 24) % 24;
    const etdHour = (etaHour + 0.85) % 24;
    const delayed = i === 5;
    const cancelled = i === 7 && deiceRequired;

    const requiredServices = ['GPU', 'BAG', 'FUEL', 'CAT', 'WATER', 'LAV', 'CHECK', 'PUSH'];
    if (deiceRequired) requiredServices.splice(6, 0, 'DEICE');

    const status: FlightScheduleStatus = cancelled
      ? 'CANCELLED'
      : i < 4
        ? i % 2 === 0
          ? 'BOARDING'
          : 'SERVICING'
        : i === 4
          ? 'APPROACHING'
          : delayed
            ? 'DELAYED'
            : 'ON_TIME';

    entries.push({
      id: `${airport.id}_flt_${i}`,
      flightNumber,
      airlineCode: airline.code,
      airlineName: airline.name,
      airlineLocalName: airline.localName,
      accentColor: airline.accentColor,
      aircraftType: acType,
      registration: `${airport.icao.slice(0, 2)}-${400 + i * 19}`,
      originIata: origin.iata,
      originCity: origin.city,
      destinationIata: dest.iata,
      destinationCity: dest.city,
      gateId,
      etaHour,
      etdHour,
      delayMinutes: delayed ? 25 : 0,
      cancelled,
      status,
      reducedServiceAllowed: i === 2,
      requiredServices,
    });
  }

  return entries;
}

export function createInitialAutonomousTraffic(
  airport: AirportDefinition,
): AutonomousFlightActor[] {
  const airlines = airport.fictionalAirlines;
  const a0 = airlines[0];
  const a1 = airlines[1] ?? a0;

  return [
    {
      id: 'auto_arr_1',
      flightNumber: `${a0.code}408`,
      airlineName: a0.name,
      accentColor: a0.accentColor,
      aircraftType: airport.preferredAircraft[0] ?? 'A320',
      registration: `${airport.icao.slice(0, 2)}-812`,
      state: 'APPROACHING',
      stateProgress: 0.25,
      x: -360,
      y: 28,
      z: RUNWAY_Z,
      yaw: -Math.PI / 2, // facing East (+X) down the runway
      pitch: -0.055, // gentle nose-down approach
      roll: 0,
      speed: 52,
      steerAngle: 0,
      gearDeploy: 1,
      wheelSpin: 0,
      touchdownDip: 0,
      targetGateId: '303',
      reservedGate: 'R1',
      reservedSegment: 'GATE_R1',
      scheduleOffsetSec: 0,
      elapsedSec: 0,
      servicingTimer: 0,
      holdingForClearance: false,
      holdReason: null,
    },
    {
      id: 'auto_dep_1',
      flightNumber: `${a1.code}721`,
      airlineName: a1.name,
      accentColor: a1.accentColor,
      aircraftType: airport.preferredAircraft[1] ?? 'C919',
      registration: `${airport.icao.slice(0, 2)}-919`,
      state: 'TAXIING_OUT',
      stateProgress: 0.35,
      x: -110,
      y: 0,
      z: TAXIWAY_OUT_Z,
      yaw: Math.PI / 2, // facing West (-X) toward hold-short line
      pitch: 0,
      roll: 0,
      speed: 8.5,
      steerAngle: 0,
      gearDeploy: 1,
      wheelSpin: 0,
      touchdownDip: 0,
      targetGateId: '302',
      reservedGate: 'R2',
      reservedSegment: 'TAXIWAY_A2_OUT',
      scheduleOffsetSec: 8,
      elapsedSec: 0,
      servicingTimer: 0,
      holdingForClearance: false,
      holdReason: null,
    },
  ];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function smooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

const STATE_DURATIONS_SEC: Record<AircraftTrafficState, number> = {
  SCHEDULED: 9.5, // realistic quiet interval before next inbound flight
  APPROACHING: 9.5,
  LANDING: 6.8,
  TAXIING_IN: 11.5,
  PARKED: 3.0,
  SERVICING: 7.5,
  READY_FOR_DEPARTURE: 3.0,
  PUSHBACK: 5.2,
  TAXIING_OUT: 12.0,
  TAKEOFF: 7.8,
  DEPARTED: 5.5,
};

const NEXT_STATE: Record<AircraftTrafficState, AircraftTrafficState> = {
  SCHEDULED: 'APPROACHING',
  APPROACHING: 'LANDING',
  LANDING: 'TAXIING_IN',
  TAXIING_IN: 'PARKED',
  PARKED: 'SERVICING',
  SERVICING: 'READY_FOR_DEPARTURE',
  READY_FOR_DEPARTURE: 'PUSHBACK',
  PUSHBACK: 'TAXIING_OUT',
  TAXIING_OUT: 'TAKEOFF',
  TAKEOFF: 'DEPARTED',
  DEPARTED: 'SCHEDULED',
};

function desiredSegmentForState(
  state: AircraftTrafficState,
  reservedGate: 'R1' | 'R2',
): TrafficSegmentId | null {
  switch (state) {
    case 'LANDING':
    case 'TAKEOFF':
      return 'RUNWAY_MAIN';
    case 'TAXIING_IN':
      return 'TAXIWAY_A1_IN';
    case 'TAXIING_OUT':
      return 'TAXIWAY_A2_OUT';
    case 'PARKED':
    case 'SERVICING':
    case 'READY_FOR_DEPARTURE':
    case 'PUSHBACK':
      return reservedGate === 'R1' ? 'GATE_R1' : 'GATE_R2';
    default:
      return null;
  }
}

export function stepAutonomousTraffic(
  actors: AutonomousFlightActor[],
  rawDt: number,
  options?: {
    runwayBlocked?: boolean;
    deiceRequired?: boolean;
    externalObstacles?: AircraftPoseQuery[];
  },
): AutonomousFlightActor[] {
  const dt = Math.min(0.1, Math.max(0, rawDt));
  if (dt <= 0) return actors;

  const runwayBlocked = Boolean(options?.runwayBlocked);
  const serviceExtra = options?.deiceRequired ? 2.5 : 0;
  const externalObstacles = options?.externalObstacles ?? [];

  // Track active remote gate reservations so two aircraft NEVER occupy the same stand
  const reservedGates = new Set<string>();
  for (const a of actors) {
    if (a.state !== 'DEPARTED' && a.state !== 'SCHEDULED') {
      reservedGates.add(a.reservedGate);
    }
  }

  // Mutable working array so each actor sees live updated reservations & poses (prevents simultaneous grab)
  const working: AutonomousFlightActor[] = actors.map((a) => ({ ...a }));

  for (let idx = 0; idx < working.length; idx++) {
    const actor = working[idx];
    const dim = AIRCRAFT_DIMENSIONS[actor.aircraftType] ?? AIRCRAFT_DIMENSIONS.A320;
    const otherAircraft: AircraftPoseQuery[] = [];
    for (let j = 0; j < working.length; j++) {
      if (j === idx) continue;
      const o = working[j];
      if (o.state === 'SCHEDULED' || o.state === 'DEPARTED') continue;
      otherAircraft.push({ x: o.x, y: o.y, z: o.z, yaw: o.yaw, type: o.aircraftType });
    }
    const allObstacles = externalObstacles.length > 0
      ? [...otherAircraft, ...externalObstacles]
      : otherAircraft;

    let holdReason: HoldReason | null = null;
    const rwyBusy = isRunwayOccupied(actor.id, working);

    // 1. ATC Runway, Taxiway Segment & Separation Checks
    if (runwayBlocked && (actor.state === 'LANDING' || actor.state === 'TAKEOFF')) {
      holdReason = 'SNOW_CLOSURE';
    } else if (
      actor.state === 'APPROACHING' &&
      actor.stateProgress >= 0.88 &&
      (rwyBusy || runwayBlocked || isSegmentOccupiedByOther(actor.id, 'RUNWAY_MAIN', working))
    ) {
      holdReason = runwayBlocked ? 'SNOW_CLOSURE' : 'RUNWAY_OCCUPIED';
    } else if (
      actor.state === 'TAXIING_OUT' &&
      actor.stateProgress >= 0.86 &&
      (rwyBusy || runwayBlocked || isSegmentOccupiedByOther(actor.id, 'RUNWAY_MAIN', working))
    ) {
      holdReason = runwayBlocked ? 'SNOW_CLOSURE' : 'HOLD_SHORT_RWY';
    } else if (
      actor.state === 'LANDING' &&
      actor.stateProgress >= 0.96 &&
      isSegmentOccupiedByOther(actor.id, 'TAXIWAY_A1_IN', working)
    ) {
      holdReason = 'TAXIWAY_OCCUPIED';
    } else if (
      actor.state === 'PUSHBACK' &&
      actor.stateProgress >= 0.94 &&
      isSegmentOccupiedByOther(actor.id, 'TAXIWAY_A2_OUT', working)
    ) {
      holdReason = 'TAXIWAY_OCCUPIED';
    } else if (
      (actor.state === 'TAXIING_IN' || actor.state === 'TAXIING_OUT') &&
      isPathBlockedAhead(
        { x: actor.x, y: actor.y, z: actor.z, yaw: actor.yaw, type: actor.aircraftType },
        allObstacles,
        Math.max(54, dim.length * 1.25),
      )
    ) {
      holdReason = 'TRAFFIC_AHEAD';
    }

    const holding = holdReason !== null;
    let state = actor.state;
    let stateProgress = actor.stateProgress;
    let reservedGate = actor.reservedGate;

    if (!holding) {
      const duration =
        state === 'SERVICING'
          ? STATE_DURATIONS_SEC.SERVICING + serviceExtra
          : STATE_DURATIONS_SEC[state];
      stateProgress += dt / duration;
      if (stateProgress >= 1) {
        const next = NEXT_STATE[state];
        if (next === 'APPROACHING') {
          const picked = pickAvailableRemoteGate(reservedGates, actor.reservedGate);
          if (picked) {
            reservedGate = picked;
            reservedGates.add(picked);
          } else {
            stateProgress = 0.95;
            holdReason = 'GATE_RESERVED';
          }
        } else if (next === 'TAXIING_IN' && isSegmentOccupiedByOther(actor.id, 'TAXIWAY_A1_IN', working)) {
          stateProgress = 0.96;
          holdReason = 'TAXIWAY_OCCUPIED';
        } else if (next === 'TAXIING_OUT' && isSegmentOccupiedByOther(actor.id, 'TAXIWAY_A2_OUT', working)) {
          stateProgress = 0.94;
          holdReason = 'TAXIWAY_OCCUPIED';
        } else if ((next === 'LANDING' || next === 'TAKEOFF') && rwyBusy) {
          stateProgress = 0.94;
          holdReason = 'RUNWAY_OCCUPIED';
        }

        if (!holdReason) {
          state = next;
          stateProgress = 0;
        }
      }
    }

    const activeHolding = holdReason !== null;
    const activeGate = AUTONOMOUS_GATE_SLOTS[reservedGate] ?? AUTONOMOUS_GATE_SLOTS.R1;
    let targetX = actor.x;
    let targetY = actor.y;
    let targetZ = actor.z;
    let targetYaw = actor.yaw;
    let targetPitch = 0;
    let targetRoll = 0;
    let targetSpeed = 0;
    let targetGear = 1;
    let touchdownDip = actor.touchdownDip * Math.exp(-5.0 * dt);

    switch (state) {
      case 'SCHEDULED':
        targetX = -480;
        targetY = 58;
        targetZ = RUNWAY_Z;
        targetYaw = -Math.PI / 2; // nose faces East (+X)
        targetPitch = -0.04;
        targetSpeed = 0;
        targetGear = 0;
        break;
      case 'APPROACHING': {
        const t = smooth(stateProgress);
        targetX = lerp(-460, -188, t);
        targetY = lerp(46, 3.8, t);
        targetZ = RUNWAY_Z;
        targetYaw = -Math.PI / 2; // Eastbound (+X)
        targetPitch = lerp(-0.065, -0.02, t); // nose gently down on descent
        targetSpeed = dim.maxLandingSpeed;
        targetGear = t > 0.25 ? 1 : 0;
        break;
      }
      case 'LANDING': {
        const t = smooth(stateProgress);
        targetX = lerp(-188, RUNWAY_EXIT_EAST_X, t);
        targetY = t < 0.22 ? lerp(3.8, 0, t / 0.22) : 0;
        targetZ = RUNWAY_Z;
        targetYaw = -Math.PI / 2; // Eastbound (+X)
        targetPitch = t < 0.2 ? lerp(0.055, 0, t / 0.2) : 0; // nose-up landing flare
        if (actor.y > 0.15 && targetY <= 0.15) {
          touchdownDip = 0.28;
        }
        targetSpeed = lerp(dim.maxLandingSpeed * 0.85, dim.maxTaxiSpeed, t);
        targetGear = 1;
        break;
      }
      case 'TAXIING_IN': {
        // Dedicated Arrival Lane: Runway East Exit (186,190) -> Taxiway A1-IN (z=72) -> Gate R1/R2 (z=12)
        if (stateProgress < 0.34) {
          const t = smooth(stateProgress / 0.34);
          targetX = lerp(RUNWAY_EXIT_EAST_X, activeGate.entryX + 34, t);
          targetZ = lerp(RUNWAY_Z, TAXIWAY_IN_Z, t);
          targetSpeed = dim.maxTaxiSpeed;
        } else if (stateProgress < 0.72) {
          const t = smooth((stateProgress - 0.34) / 0.38);
          targetX = lerp(activeGate.entryX + 34, activeGate.x, t);
          targetZ = TAXIWAY_IN_Z;
          targetSpeed = dim.maxTaxiSpeed * 0.85;
        } else {
          const t = smooth((stateProgress - 0.72) / 0.28);
          targetX = activeGate.x;
          targetZ = lerp(TAXIWAY_IN_Z, activeGate.z, t);
          targetSpeed = dim.maxTaxiSpeed * (1 - t * 0.78);
        }
        const dx = targetX - actor.x;
        const dz = targetZ - actor.z;
        targetYaw = Math.hypot(dx, dz) > 0.15 ? computeAircraftHeading(dx, dz) : actor.yaw;
        targetY = 0;
        targetGear = 1;
        break;
      }
      case 'PARKED':
      case 'SERVICING':
      case 'READY_FOR_DEPARTURE':
        targetX = activeGate.x;
        targetY = 0;
        targetZ = activeGate.z;
        targetYaw = activeGate.parkYaw; // 0 = nose faces terminal (-Z)
        targetSpeed = 0;
        targetGear = 1;
        break;
      case 'PUSHBACK': {
        // Realistic tug pushback: tail-first South (+Z) while swinging nose smoothly West (+PI/2)
        const t = smooth(stateProgress);
        targetX = activeGate.x;
        targetY = 0;
        targetZ = lerp(activeGate.z, activeGate.z + 44, t);
        targetYaw = lerp(activeGate.parkYaw, Math.PI / 2, smooth(Math.max(0, t - 0.2) / 0.8));
        targetSpeed = 2.8;
        targetGear = 1;
        break;
      }
      case 'TAXIING_OUT': {
        // Dedicated Departure Lane: Gate pushback point -> A2-OUT (z=128) -> Hold-Short (-196) -> Runway (190)
        if (stateProgress < 0.28) {
          const t = smooth(stateProgress / 0.28);
          targetX = activeGate.x;
          targetZ = lerp(activeGate.z + 44, TAXIWAY_OUT_Z, t);
          targetSpeed = dim.maxTaxiSpeed * 0.76;
        } else if (stateProgress < 0.76) {
          const t = smooth((stateProgress - 0.28) / 0.48);
          targetX = lerp(activeGate.x, RUNWAY_HOLD_SHORT_X, t);
          targetZ = TAXIWAY_OUT_Z;
          targetSpeed = dim.maxTaxiSpeed;
        } else {
          const t = smooth((stateProgress - 0.76) / 0.24);
          targetX = lerp(RUNWAY_HOLD_SHORT_X, -182, t);
          targetZ = lerp(TAXIWAY_OUT_Z, RUNWAY_Z, t);
          targetSpeed = dim.maxTaxiSpeed * (1 - t * 0.2);
        }
        const dx = targetX - actor.x;
        const dz = targetZ - actor.z;
        targetYaw = Math.hypot(dx, dz) > 0.15 ? computeAircraftHeading(dx, dz) : actor.yaw;
        targetY = 0;
        targetGear = 1;
        break;
      }
      case 'TAKEOFF': {
        const t = stateProgress;
        targetX = lerp(-182, 410, t * t);
        targetZ = RUNWAY_Z;
        // Realistic nose rotation UP (+pitch) & smooth liftoff curve
        targetY = t > 0.44 ? Math.pow((t - 0.44) / 0.56, 1.45) * 64 : 0;
        targetPitch = t > 0.36 ? lerp(0, 0.18, (t - 0.36) / 0.64) : 0;
        targetYaw = -Math.PI / 2; // Eastbound (+X)
        targetSpeed = lerp(16, dim.maxTakeoffSpeed, t);
        targetGear = targetY > 8 ? 0 : 1;
        break;
      }
      case 'DEPARTED':
        targetX = 490;
        targetY = 72;
        targetZ = RUNWAY_Z;
        targetYaw = -Math.PI / 2;
        targetSpeed = 82;
        targetGear = 0;
        break;
    }

    // 2. Smooth velocity & steering controller
    const speedLimit = activeHolding ? 0 : targetSpeed;
    const accelRate =
      state === 'TAKEOFF'
        ? 14
        : state === 'LANDING'
          ? 12
          : speedLimit > actor.speed
            ? dim.groundAccel * 3.0
            : dim.groundBrake * 3.4;
    const speed = activeHolding
      ? moveToward(actor.speed, 0, dim.groundBrake * 4.2 * dt)
      : moveToward(actor.speed, speedLimit, accelRate * dt);

    const maxTurnRate =
      state === 'PUSHBACK' ? 0.95 : state === 'TAXIING_IN' || state === 'TAXIING_OUT' ? 1.45 : 2.8;
    const yaw =
      state === 'SCHEDULED' || state === 'DEPARTED'
        ? targetYaw
        : turnTowardAngle(actor.yaw, targetYaw, maxTurnRate * dt);

    const yawError = normalizeAngle(targetYaw - actor.yaw);
    const steerTarget =
      state === 'TAXIING_IN' || state === 'TAXIING_OUT' || state === 'PUSHBACK'
        ? Math.max(-0.52, Math.min(0.52, yawError * 1.35))
        : 0;
    const steerAngle = moveToward(actor.steerAngle, steerTarget, 1.8 * dt);

    const gearDeploy = moveToward(actor.gearDeploy, targetGear, dt * 0.65);
    const pitch = moveToward(actor.pitch, targetPitch, dt * 0.45);
    const roll = moveToward(actor.roll, targetRoll, dt * 0.45);
    const wheelSpin = targetY <= 0.15 ? actor.wheelSpin + speed * dt * 1.65 : actor.wheelSpin;

    const snapLerp = state === 'SCHEDULED' || state === 'DEPARTED' ? 1 : activeHolding ? 0 : Math.min(1, dt * 5.2);
    let nextX = actor.x + (targetX - actor.x) * snapLerp;
    let nextZ = actor.z + (targetZ - actor.z) * snapLerp;
    const nextY = Math.max(0, targetY - touchdownDip);

    // 3. Hard Multi-Part Collision Rollback (never allow physical overlap with aircraft or buildings)
    let collisionBlocked = false;
    if (state !== 'SCHEDULED' && state !== 'DEPARTED' && !activeHolding && nextY < 10) {
      const candidate: AircraftPoseQuery = { x: nextX, y: nextY, z: nextZ, yaw, type: actor.aircraftType };
      for (const other of allObstacles) {
        if (checkAircraftOverlap(candidate, other, 2.0)) {
          collisionBlocked = true;
          break;
        }
      }
      if (!collisionBlocked && state !== 'PARKED' && state !== 'SERVICING' && checkAircraftVsBuildings(candidate)) {
        collisionBlocked = true;
      }
      if (collisionBlocked) {
        nextX = actor.x;
        nextZ = actor.z;
        holdReason = 'TRAFFIC_AHEAD';
      }
    }

    const reservedSegment = desiredSegmentForState(state, reservedGate);

    working[idx] = {
      ...actor,
      state,
      stateProgress: collisionBlocked ? actor.stateProgress : stateProgress,
      x: activeHolding || collisionBlocked ? actor.x : nextX,
      y: activeHolding && state !== 'APPROACHING' ? actor.y : nextY,
      z: activeHolding || collisionBlocked ? actor.z : nextZ,
      yaw,
      pitch,
      roll,
      speed: activeHolding || collisionBlocked ? 0 : speed,
      steerAngle,
      gearDeploy,
      wheelSpin,
      touchdownDip,
      reservedGate,
      reservedSegment,
      elapsedSec: actor.elapsedSec + dt,
      holdingForClearance: activeHolding || collisionBlocked,
      holdReason,
    };
  }

  return working;
}
