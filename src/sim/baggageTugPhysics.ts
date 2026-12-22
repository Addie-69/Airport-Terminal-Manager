import { ApronSimulationState, getStandAircraftCenterZ, StandState } from './apronSimulation';
import { AirportBoxCollider, CollisionLayer } from './aircraftTrafficController';
import {
  ALL_STATIC_WORLD_COLLIDERS,
  DynamicCircleCollider,
  resolveCircleAgainstWorld,
  WORLD_DRIVE_BOUNDS,
} from './worldColliders';

export type TransmissionMode = 'AUTO' | 'MANUAL';
export type ManualGear = 'N' | '1' | '2' | '3' | 'R';
export type IndicatorState = 'off' | 'left' | 'right' | 'hazard';

export interface BaggageTugInput {
  throttle: number; // +1 forward, -1 brake/reverse, 0 coast
  steer: number; // +1 left, -1 right, 0 straight
  handbrake: boolean;
}

export interface TrailerCartState {
  x: number;
  z: number;
  yaw: number; // 0 faces +Z
  wheelSpin: number;
}

export interface VehicleSystemState {
  engineOn: boolean;
  parkingBrake: boolean;
  transmissionMode: TransmissionMode;
  manualGear: ManualGear;
  fuelPct: number; // 0..100
  engineTempC: number; // 20..115
  healthPct: number; // 0..100
  headlightsOn: boolean;
  indicator: IndicatorState;
  lastCollided?: boolean;
}

export interface BaggageTugState extends VehicleSystemState {
  x: number;
  z: number;
  yaw: number; // 0 faces +Z, forward = (sin(yaw), cos(yaw))
  speed: number; // signed longitudinal speed (m/s)
  steerAngle: number; // front wheel angle in radians (+left, -right)
  wheelSpin: number; // cumulative rolling angle in radians
  chassisPitch: number;
  chassisRoll: number;
  gear: 'D' | 'N' | 'R';
  braking: boolean;
  trailersCoupled: boolean;
  trailers: TrailerCartState[];
}

export const TUG_WHEELBASE = 1.95;
export const TUG_RADIUS = 1.35;
export const TUG_MAX_SPEED = 11.5; // ~41.4 km/h
export const TUG_MAX_REVERSE = 4.5; // ~16.2 km/h
export const TUG_ACCEL = 7.8;
export const TUG_REVERSE_ACCEL = 4.8;
export const TUG_BRAKE_DECEL = 18.0;
export const TUG_HANDBRAKE_DECEL = 26.0;
export const TUG_DRAG_DECEL = 2.4;
export const TUG_MAX_STEER = 0.62;
export const TUG_STEER_SPEED = 2.8;
export const TUG_STEER_RETURN = 3.8;

export const TRACTOR_REAR_HITCH = 1.55;
export const CART_FRONT_HITCH = 1.6;
export const CART_REAR_HITCH = 1.55;
export const MAX_ARTICULATION_RAD = 1.22;

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function createDefaultSystems(supportsManual = false): VehicleSystemState {
  return {
    engineOn: true,
    parkingBrake: false,
    transmissionMode: supportsManual ? 'AUTO' : 'AUTO',
    manualGear: '1',
    fuelPct: 100,
    engineTempC: 68,
    healthPct: 100,
    headlightsOn: true,
    indicator: 'off',
    lastCollided: false,
  };
}

function stepVehicleSystems(
  prev: VehicleSystemState,
  speedAbs: number,
  throttleAbs: number,
  collided: boolean,
  massFactor: number,
  dt: number,
): VehicleSystemState {
  const fuelBurn = prev.engineOn ? (0.008 + throttleAbs * 0.045 + speedAbs * 0.006) * massFactor * dt : 0;
  const nextFuel = Math.max(0, prev.fuelPct - fuelBurn);
  const engineOn = nextFuel <= 0 ? false : prev.engineOn;
  const targetTemp = engineOn ? 82 + Math.min(20, throttleAbs * 14 + speedAbs * 0.9) : 22;
  const nextTemp = prev.engineTempC + (targetTemp - prev.engineTempC) * (1 - Math.exp(-0.18 * dt));
  const dmg = collided && speedAbs > 1.8 ? Math.min(8, (speedAbs - 1.5) * 1.15) : 0;
  const nextHealth = Math.max(15, prev.healthPct - dmg);
  return {
    ...prev,
    engineOn,
    fuelPct: nextFuel,
    engineTempC: clamp(nextTemp, 18, 115),
    healthPct: nextHealth,
    lastCollided: collided,
  };
}

function gearCapMultiplier(mode: TransmissionMode, gear: ManualGear): number {
  if (mode === 'AUTO') return 1;
  switch (gear) {
    case 'N':
      return 0;
    case '1':
      return 0.4;
    case '2':
      return 0.72;
    case '3':
      return 1.0;
    case 'R':
      return 1.0;
  }
}

export function createInitialBaggageTugState(): BaggageTugState {
  // Staged cleanly side-by-side in West Ground Support Depot Row (z=16, clear pull-out straight to service lane z=40)
  const startX = -120;
  const startZ = 16;
  const startYaw = 0; // faces +Z out toward service corridor z=40
  const spacing = TRACTOR_REAR_HITCH + CART_FRONT_HITCH;

  const trailers: TrailerCartState[] = [1, 2, 3].map((idx) => ({
    x: startX - Math.sin(startYaw) * (idx * spacing),
    z: startZ - Math.cos(startYaw) * (idx * spacing),
    yaw: startYaw,
    wheelSpin: 0,
  }));

  return {
    ...createDefaultSystems(false),
    x: startX,
    z: startZ,
    yaw: startYaw,
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    chassisPitch: 0,
    chassisRoll: 0,
    gear: 'N',
    braking: false,
    trailersCoupled: true,
    trailers,
  };
}

export function toggleTugTrailerCoupling(state: BaggageTugState): BaggageTugState {
  if (!state.trailersCoupled) {
    // Allow recoupling when near the first detached trailer (or within 14m)
    const first = state.trailers[0];
    if (!first) return state;
    const dist = Math.hypot(state.x - first.x, state.z - first.z);
    if (dist > 14) return state;
    return { ...state, trailersCoupled: true };
  }
  return { ...state, trailersCoupled: false };
}

const _vehicleStandBoxes: AirportBoxCollider[] = [];

function fillVehicleStandBoxes(stands: StandState[], out: AirportBoxCollider[]): void {
  out.length = 0;
  for (let i = 0; i < stands.length; i++) {
    const s = stands[i];
    const pierX = s.x - 3.6;
    out.push({
      id: `pier_${s.standId}`,
      label: `Gate ${s.standId} Pier`,
      layer: CollisionLayer.BUILDING,
      minX: pierX - 4.6,
      maxX: pierX + 4.6,
      minZ: -39.8,
      maxZ: -33.2,
      height: 12,
    });
    if (s.phase !== 'TAXI_OUT') {
      const isWide =
        s.aircraftType === 'B777' ||
        s.aircraftType === 'B787' ||
        s.aircraftType === 'A350';
      const halfLen = isWide ? 28 : 19;
      const centerZ = getStandAircraftCenterZ(s) + s.pushbackOffsetZ;
      out.push({
        id: `ac_${s.standId}`,
        label: `Stand ${s.standId} Aircraft`,
        layer: CollisionLayer.AIRCRAFT,
        minX: s.x - (isWide ? 4.2 : 2.8),
        maxX: s.x + (isWide ? 4.2 : 2.8),
        minZ: centerZ - halfLen,
        maxZ: centerZ + halfLen,
        height: 18,
      });
    }
  }
}

export function stepBaggageTug(
  state: BaggageTugState,
  input: BaggageTugInput,
  simState: ApronSimulationState,
  rawDt: number,
  tractionMultiplier = 1.0,
  dynamicColliders?: DynamicCircleCollider[],
): BaggageTugState {
  const dt = clamp(rawDt, 0, 0.04);
  if (dt <= 0) return state;
  const traction = clamp(tractionMultiplier, 0.25, 1.0);
  const weightPenalty = state.trailersCoupled ? 0.88 : 1.08;
  const healthFactor = 0.6 + 0.4 * (state.healthPct / 100);

  // 1. Speed-sensitive front-axle steering angle
  const steerInput = clamp(input.steer, -1, 1);
  const effectiveMaxSteer = TUG_MAX_STEER / (1 + 0.045 * Math.abs(state.speed));
  const targetSteer = steerInput * effectiveMaxSteer * (0.72 + 0.28 * traction);
  const steerRate = (steerInput !== 0 ? TUG_STEER_SPEED : TUG_STEER_RETURN) * (0.65 + 0.35 * traction);
  const steerAngle = moveToward(state.steerAngle, targetSteer, steerRate * dt);

  // 2. Longitudinal acceleration, hydraulic braking & reverse gear engagement
  const rawThrottle = clamp(input.throttle, -1, 1);
  const enginePowered = state.engineOn && state.fuelPct > 0;
  const capMult = gearCapMultiplier(state.transmissionMode, state.manualGear);
  const throttle = enginePowered ? rawThrottle : 0;

  let nextSpeed = state.speed;
  let braking = false;

  if (input.handbrake || state.parkingBrake) {
    braking = Math.abs(state.speed) > 0.05;
    nextSpeed = moveToward(state.speed, 0, TUG_HANDBRAKE_DECEL * traction * dt);
  } else if (throttle > 0.05 && capMult > 0 && state.manualGear !== 'R') {
    if (state.speed < -0.35) {
      braking = true;
      nextSpeed = moveToward(state.speed, 0, TUG_BRAKE_DECEL * traction * dt);
    } else {
      nextSpeed = Math.min(
        TUG_MAX_SPEED * capMult * healthFactor * (state.trailersCoupled ? 1 : 1.12),
        state.speed + TUG_ACCEL * traction * weightPenalty * healthFactor * throttle * dt,
      );
    }
  } else if (throttle < -0.05) {
    if (state.speed > 0.35) {
      braking = true;
      nextSpeed = moveToward(state.speed, 0, TUG_BRAKE_DECEL * traction * dt);
    } else if (capMult > 0) {
      nextSpeed = Math.max(
        -TUG_MAX_REVERSE,
        state.speed + TUG_REVERSE_ACCEL * traction * weightPenalty * throttle * dt,
      );
    }
  } else {
    nextSpeed = moveToward(state.speed, 0, TUG_DRAG_DECEL * (0.55 + 0.45 * traction) * dt);
    if (Math.abs(nextSpeed) < 0.03) nextSpeed = 0;
  }

  // 3. Bicycle steering kinematics + midpoint heading integration
  const angularVel =
    Math.abs(nextSpeed) > 0.02
      ? (nextSpeed / TUG_WHEELBASE) * Math.tan(steerAngle) * (0.62 + 0.38 * traction)
      : 0;
  const midYaw = state.yaw + angularVel * dt * 0.5;
  const nextYaw = normalizeAngle(state.yaw + angularVel * dt);

  const rawX = state.x + Math.sin(midYaw) * nextSpeed * dt;
  const rawZ = state.z + Math.cos(midYaw) * nextSpeed * dt;

  // 4. Sliding collision against terminal, hangars, fuel tanks, parked cars, carts, city, buses & GSE vehicles
  fillVehicleStandBoxes(simState.stands, _vehicleStandBoxes);
  const resolved = resolveCircleAgainstWorld(
    rawX,
    rawZ,
    TUG_RADIUS,
    WORLD_DRIVE_BOUNDS,
    ALL_STATIC_WORLD_COLLIDERS,
    dynamicColliders,
    _vehicleStandBoxes,
  );
  if (resolved.collided) {
    nextSpeed *= 0.42;
  }

  // 5. Dynamic chassis suspension pitch & lateral roll
  const longAccel = (nextSpeed - state.speed) / dt;
  const targetPitch = clamp(-longAccel * 0.008, -0.055, 0.055);
  const latAccel = nextSpeed * angularVel;
  const targetRoll = clamp(latAccel * 0.018, -0.075, 0.075);
  const suspDamp = 1 - Math.exp(-10 * dt);
  const chassisPitch = state.chassisPitch + (targetPitch - state.chassisPitch) * suspDamp;
  const chassisRoll = state.chassisRoll + (targetRoll - state.chassisRoll) * suspDamp;

  const wheelSpin = state.wheelSpin + (nextSpeed * dt) / 0.32;
  const gear: 'D' | 'N' | 'R' =
    Math.abs(nextSpeed) < 0.08 ? 'N' : nextSpeed > 0 ? 'D' : 'R';

  // 6. Articulated multi-cart drawbar chain constraints (only when coupled!)
  let trailers = state.trailers;
  if (state.trailersCoupled && (Math.abs(nextSpeed) > 0.005 || Math.abs(angularVel) > 0.002)) {
    const nextTrailers: TrailerCartState[] = [];
    let leaderX = resolved.x;
    let leaderZ = resolved.z;
    let leaderYaw = nextYaw;
    let leaderRearOffset = TRACTOR_REAR_HITCH;

    for (let i = 0; i < state.trailers.length; i++) {
      const prevCart = state.trailers[i];
      const hitchX = leaderX - Math.sin(leaderYaw) * leaderRearOffset;
      const hitchZ = leaderZ - Math.cos(leaderYaw) * leaderRearOffset;

      const dx = hitchX - prevCart.x;
      const dz = hitchZ - prevCart.z;
      const rawCartYaw = dx * dx + dz * dz > 1e-6 ? Math.atan2(dx, dz) : prevCart.yaw;
      const relYaw = clamp(
        normalizeAngle(rawCartYaw - leaderYaw),
        -MAX_ARTICULATION_RAD,
        MAX_ARTICULATION_RAD,
      );
      const cartYaw = normalizeAngle(leaderYaw + relYaw);

      const cartX = hitchX - Math.sin(cartYaw) * CART_FRONT_HITCH;
      const cartZ = hitchZ - Math.cos(cartYaw) * CART_FRONT_HITCH;

      nextTrailers.push({
        x: cartX,
        z: cartZ,
        yaw: cartYaw,
        wheelSpin: prevCart.wheelSpin + (nextSpeed * dt) / 0.26,
      });

      leaderX = cartX;
      leaderZ = cartZ;
      leaderYaw = cartYaw;
      leaderRearOffset = CART_REAR_HITCH;
    }
    trailers = nextTrailers;
  }

  const sys = stepVehicleSystems(
    state,
    Math.abs(nextSpeed),
    Math.abs(throttle),
    resolved.collided,
    state.trailersCoupled ? 1.15 : 0.85,
    dt,
  );

  return {
    ...sys,
    x: resolved.x,
    z: resolved.z,
    yaw: nextYaw,
    speed: nextSpeed,
    steerAngle,
    wheelSpin,
    chassisPitch,
    chassisRoll,
    gear,
    braking,
    trailersCoupled: state.trailersCoupled,
    trailers,
  };
}

export interface GroundVehiclePhysicsSpec {
  wheelbase: number;
  radius: number;
  maxSpeed: number;
  maxReverse: number;
  accel: number;
  brakeDecel: number;
  dragDecel: number;
  maxSteer: number;
  steerRate: number;
  massKg: number;
  wheelRadius: number;
  supportsManual: boolean;
  label: string;
}

export interface SimpleGroundVehicleState extends VehicleSystemState {
  kind: 'fuel_bowser' | 'pushback_tractor' | 'snow_plow' | 'deice_truck' | 'catering_truck';
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  wheelSpin: number;
  chassisPitch: number;
  chassisRoll: number;
  gear: 'D' | 'N' | 'R';
  braking: boolean;
}

export const FUEL_BOWSER_SPEC: GroundVehiclePhysicsSpec = {
  wheelbase: 3.9,
  radius: 1.85,
  maxSpeed: 10.2, // heavy liquid-slosh tanker
  maxReverse: 3.4,
  accel: 4.5,
  brakeDecel: 12.2,
  dragDecel: 1.9,
  maxSteer: 0.48,
  steerRate: 1.9,
  massKg: 18500,
  wheelRadius: 0.48,
  supportsManual: true,
  label: 'Jet A-1 Fuel Bowser',
};

export const CATERING_TRUCK_SPEC: GroundVehiclePhysicsSpec = {
  wheelbase: 3.45,
  radius: 1.78,
  maxSpeed: 11.2, // agile box truck, softer suspension
  maxReverse: 4.0,
  accel: 5.8,
  brakeDecel: 15.2,
  dragDecel: 2.3,
  maxSteer: 0.56,
  steerRate: 2.45,
  massKg: 11200,
  wheelRadius: 0.44,
  supportsManual: true,
  label: 'Catering High-Lift',
};

export const PUSHBACK_TRACTOR_SPEC: GroundVehiclePhysicsSpec = {
  wheelbase: 2.85,
  radius: 1.65,
  maxSpeed: 7.4, // heavy torque ballast, tight turning
  maxReverse: 4.8,
  accel: 6.4,
  brakeDecel: 17.5,
  dragDecel: 3.2,
  maxSteer: 0.66,
  steerRate: 2.6,
  massKg: 24000,
  wheelRadius: 0.46,
  supportsManual: false,
  label: 'Pushback Tractor',
};

export const SNOW_PLOW_SPEC: GroundVehiclePhysicsSpec = {
  wheelbase: 3.6,
  radius: 2.05,
  maxSpeed: 12.2,
  maxReverse: 4.5,
  accel: 5.9,
  brakeDecel: 14.8,
  dragDecel: 2.6,
  maxSteer: 0.52,
  steerRate: 2.15,
  massKg: 19800,
  wheelRadius: 0.52,
  supportsManual: true,
  label: 'Snow Plow SP-01',
};

export const DEICE_TRUCK_SPEC: GroundVehiclePhysicsSpec = {
  wheelbase: 3.7,
  radius: 1.9,
  maxSpeed: 9.4,
  maxReverse: 3.6,
  accel: 4.8,
  brakeDecel: 13.5,
  dragDecel: 2.1,
  maxSteer: 0.51,
  steerRate: 2.05,
  massKg: 16200,
  wheelRadius: 0.48,
  supportsManual: true,
  label: 'De-Icing Truck DI-02',
};

export function createInitialFuelBowserState(): SimpleGroundVehicleState {
  return {
    ...createDefaultSystems(true),
    kind: 'fuel_bowser',
    x: -136,
    z: 16,
    yaw: 0,
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    chassisPitch: 0,
    chassisRoll: 0,
    gear: 'N',
    braking: false,
  };
}

export function createInitialCateringTruckState(): SimpleGroundVehicleState {
  return {
    ...createDefaultSystems(true),
    kind: 'catering_truck',
    x: -144,
    z: 16,
    yaw: 0,
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    chassisPitch: 0,
    chassisRoll: 0,
    gear: 'N',
    braking: false,
  };
}

export function createInitialPushbackTractorState(): SimpleGroundVehicleState {
  return {
    ...createDefaultSystems(false),
    kind: 'pushback_tractor',
    x: -128,
    z: 16,
    yaw: 0,
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    chassisPitch: 0,
    chassisRoll: 0,
    gear: 'N',
    braking: false,
  };
}

export function createInitialSnowPlowState(): SimpleGroundVehicleState {
  return {
    ...createDefaultSystems(true),
    kind: 'snow_plow',
    x: -159,
    z: 16,
    yaw: 0,
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    chassisPitch: 0,
    chassisRoll: 0,
    gear: 'N',
    braking: false,
  };
}

export function createInitialDeiceTruckState(): SimpleGroundVehicleState {
  return {
    ...createDefaultSystems(true),
    kind: 'deice_truck',
    x: -152,
    z: 16,
    yaw: 0,
    speed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    chassisPitch: 0,
    chassisRoll: 0,
    gear: 'N',
    braking: false,
  };
}

export function getSpecForVehicleKind(
  kind: SimpleGroundVehicleState['kind'],
): GroundVehiclePhysicsSpec {
  switch (kind) {
    case 'fuel_bowser':
      return FUEL_BOWSER_SPEC;
    case 'catering_truck':
      return CATERING_TRUCK_SPEC;
    case 'pushback_tractor':
      return PUSHBACK_TRACTOR_SPEC;
    case 'snow_plow':
      return SNOW_PLOW_SPEC;
    case 'deice_truck':
      return DEICE_TRUCK_SPEC;
  }
}

export function repairAndRefuelVehicle<T extends VehicleSystemState>(state: T): T {
  return {
    ...state,
    healthPct: 100,
    fuelPct: 100,
    engineTempC: 72,
    engineOn: true,
  };
}

export function stepGroundVehicle(
  state: SimpleGroundVehicleState,
  input: BaggageTugInput,
  simState: ApronSimulationState,
  rawDt: number,
  tractionMultiplier = 1.0,
  dynamicColliders?: DynamicCircleCollider[],
): SimpleGroundVehicleState {
  const dt = clamp(rawDt, 0, 0.04);
  if (dt <= 0) return state;

  // Snow plow has chained winter tyres for better grip on snow
  const rawTraction = clamp(tractionMultiplier, 0.25, 1.0);
  const traction = state.kind === 'snow_plow' ? Math.max(0.76, rawTraction + 0.25) : rawTraction;

  const spec = getSpecForVehicleKind(state.kind);
  const healthFactor = 0.6 + 0.4 * (state.healthPct / 100);
  const steerInput = clamp(input.steer, -1, 1);
  const effectiveMaxSteer = (spec.maxSteer / (1 + 0.05 * Math.abs(state.speed))) * (0.72 + 0.28 * traction);
  const steerAngle = moveToward(
    state.steerAngle,
    steerInput * effectiveMaxSteer,
    (steerInput !== 0 ? spec.steerRate : spec.steerRate * 1.4) * (0.65 + 0.35 * traction) * dt,
  );

  const rawThrottle = clamp(input.throttle, -1, 1);
  const enginePowered = state.engineOn && state.fuelPct > 0;
  const capMult = gearCapMultiplier(state.transmissionMode, state.manualGear);
  const throttle = enginePowered ? rawThrottle : 0;

  let nextSpeed = state.speed;
  let braking = false;

  if (input.handbrake || state.parkingBrake) {
    braking = Math.abs(state.speed) > 0.05;
    nextSpeed = moveToward(state.speed, 0, spec.brakeDecel * 1.35 * traction * dt);
  } else if (throttle > 0.05 && capMult > 0 && state.manualGear !== 'R') {
    if (state.speed < -0.35) {
      braking = true;
      nextSpeed = moveToward(state.speed, 0, spec.brakeDecel * traction * dt);
    } else {
      nextSpeed = Math.min(
        spec.maxSpeed * capMult * healthFactor,
        state.speed + spec.accel * traction * healthFactor * throttle * dt,
      );
    }
  } else if (throttle < -0.05) {
    if (state.speed > 0.35) {
      braking = true;
      nextSpeed = moveToward(state.speed, 0, spec.brakeDecel * traction * dt);
    } else if (capMult > 0) {
      nextSpeed = Math.max(-spec.maxReverse, state.speed + 4.2 * traction * throttle * dt);
    }
  } else {
    nextSpeed = moveToward(state.speed, 0, spec.dragDecel * (0.55 + 0.45 * traction) * dt);
    if (Math.abs(nextSpeed) < 0.03) nextSpeed = 0;
  }

  const angularVel =
    Math.abs(nextSpeed) > 0.02
      ? (nextSpeed / spec.wheelbase) * Math.tan(steerAngle) * (0.62 + 0.38 * traction)
      : 0;
  const midYaw = state.yaw + angularVel * dt * 0.5;
  const nextYaw = normalizeAngle(state.yaw + angularVel * dt);

  const rawX = state.x + Math.sin(midYaw) * nextSpeed * dt;
  const rawZ = state.z + Math.cos(midYaw) * nextSpeed * dt;

  fillVehicleStandBoxes(simState.stands, _vehicleStandBoxes);
  const resolved = resolveCircleAgainstWorld(
    rawX,
    rawZ,
    spec.radius,
    WORLD_DRIVE_BOUNDS,
    ALL_STATIC_WORLD_COLLIDERS,
    dynamicColliders,
    _vehicleStandBoxes,
  );
  if (resolved.collided) {
    nextSpeed *= 0.42;
  }

  // Distinct suspension feel (heavy fuel tanker rolls slightly more; catering truck pitches softly)
  const pitchGain = state.kind === 'catering_truck' ? 0.01 : state.kind === 'fuel_bowser' ? 0.009 : 0.0065;
  const rollGain = state.kind === 'fuel_bowser' ? 0.022 : state.kind === 'catering_truck' ? 0.02 : 0.013;
  const longAccel = (nextSpeed - state.speed) / dt;
  const targetPitch = clamp(-longAccel * pitchGain, -0.055, 0.055);
  const latAccel = nextSpeed * angularVel;
  const targetRoll = clamp(latAccel * rollGain, -0.075, 0.075);
  const damp = 1 - Math.exp(-10 * dt);

  const wheelSpin = state.wheelSpin + (nextSpeed * dt) / spec.wheelRadius;
  const gear: 'D' | 'N' | 'R' =
    Math.abs(nextSpeed) < 0.08 ? 'N' : nextSpeed > 0 ? 'D' : 'R';

  const massFactor = spec.massKg / 12000;
  const sys = stepVehicleSystems(
    state,
    Math.abs(nextSpeed),
    Math.abs(throttle),
    resolved.collided,
    massFactor,
    dt,
  );

  return {
    ...sys,
    kind: state.kind,
    x: resolved.x,
    z: resolved.z,
    yaw: nextYaw,
    speed: nextSpeed,
    steerAngle,
    wheelSpin,
    chassisPitch: state.chassisPitch + (targetPitch - state.chassisPitch) * damp,
    chassisRoll: state.chassisRoll + (targetRoll - state.chassisRoll) * damp,
    gear,
    braking,
  };
}
