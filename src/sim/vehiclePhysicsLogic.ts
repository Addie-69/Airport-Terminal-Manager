import type { AutoDriveVehicleKind } from './autoVehicleDriver';

/** Standard gravitational acceleration (m/s^2). */
export const GRAVITY_MS2 = 9.81;

export type GroundVehiclePhysicsKind = AutoDriveVehicleKind | 'shuttle_bus';

export interface VehiclePhysicsSpec {
  massKg: number;
  springK: number; // N/m normalized per kg (natural freq^2)
  damperC: number; // damping coefficient (1/s)
  maxPitchRad: number;
  maxRollRad: number;
  wheelRadiusM: number;
  accelMs2: number;
  brakingMs2: number;
  dragPerSec: number;
  yieldRadiusM: number;
  stopDistanceM: number;
}

export const VEHICLE_PHYSICS_SPECS: Record<GroundVehiclePhysicsKind, VehiclePhysicsSpec> = {
  baggage_tug: {
    massKg: 3200,
    springK: 48,
    damperC: 9.2,
    maxPitchRad: 0.055,
    maxRollRad: 0.065,
    wheelRadiusM: 0.38,
    accelMs2: 5.4,
    brakingMs2: 9.2,
    dragPerSec: 0.35,
    yieldRadiusM: 12.0,
    stopDistanceM: 6.2,
  },
  fuel_bowser: {
    massKg: 18500,
    springK: 28,
    damperC: 7.4,
    maxPitchRad: 0.042,
    maxRollRad: 0.072,
    wheelRadiusM: 0.52,
    accelMs2: 2.8,
    brakingMs2: 5.6,
    dragPerSec: 0.22,
    yieldRadiusM: 15.0,
    stopDistanceM: 8.5,
  },
  catering_truck: {
    massKg: 11800,
    springK: 32,
    damperC: 7.6,
    maxPitchRad: 0.05,
    maxRollRad: 0.095,
    wheelRadiusM: 0.48,
    accelMs2: 3.3,
    brakingMs2: 6.4,
    dragPerSec: 0.26,
    yieldRadiusM: 14.0,
    stopDistanceM: 7.8,
  },
  pushback_tractor: {
    massKg: 26000,
    springK: 60,
    damperC: 11.2,
    maxPitchRad: 0.025,
    maxRollRad: 0.032,
    wheelRadiusM: 0.56,
    accelMs2: 2.4,
    brakingMs2: 6.8,
    dragPerSec: 0.3,
    yieldRadiusM: 14.0,
    stopDistanceM: 7.4,
  },
  deice_truck: {
    massKg: 13400,
    springK: 34,
    damperC: 8.0,
    maxPitchRad: 0.046,
    maxRollRad: 0.082,
    wheelRadiusM: 0.48,
    accelMs2: 3.1,
    brakingMs2: 6.1,
    dragPerSec: 0.26,
    yieldRadiusM: 14.5,
    stopDistanceM: 8.0,
  },
  snow_plow: {
    massKg: 16200,
    springK: 42,
    damperC: 9.0,
    maxPitchRad: 0.036,
    maxRollRad: 0.055,
    wheelRadiusM: 0.54,
    accelMs2: 3.5,
    brakingMs2: 6.5,
    dragPerSec: 0.28,
    yieldRadiusM: 16.0,
    stopDistanceM: 9.0,
  },
  shuttle_bus: {
    massKg: 14800,
    springK: 30,
    damperC: 7.8,
    maxPitchRad: 0.044,
    maxRollRad: 0.078,
    wheelRadiusM: 0.46,
    accelMs2: 2.9,
    brakingMs2: 6.0,
    dragPerSec: 0.24,
    yieldRadiusM: 15.0,
    stopDistanceM: 8.5,
  },
};

export interface VehicleSuspensionState {
  bounceY: number; // meters above rest height (clamped)
  bounceVy: number; // m/s vertical suspension velocity
  pitchRad: number; // +nose down on braking, -nose up on accel
  rollRad: number; // lateral lean when cornering
  prevSpeed: number;
  prevYaw: number;
}

export function createVehicleSuspensionState(): VehicleSuspensionState {
  return {
    bounceY: 0,
    bounceVy: 0,
    pitchRad: 0,
    rollRad: 0,
    prevSpeed: 0,
    prevYaw: 0,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Integrates spring-damper gravity suspension dynamics (bounceY, pitchRad, rollRad)
 * from real acceleration, braking, cornering centripetal force, and tarmac expansion joints.
 */
export function stepVehicleSuspension(
  state: VehicleSuspensionState,
  kind: GroundVehiclePhysicsKind,
  speedMs: number,
  yawRad: number,
  dt: number,
  distanceTraveledM: number,
): VehicleSuspensionState {
  const clampedDt = clamp(dt, 0, 0.08);
  if (clampedDt <= 0) return state;

  const spec = VEHICLE_PHYSICS_SPECS[kind];
  const accel = (speedMs - state.prevSpeed) / clampedDt;
  const yawRate = normalizeAngle(yawRad - state.prevYaw) / clampedDt;

  // Longitudinal squat (acceleration raises nose) & dive (braking drops nose)
  const targetPitch = clamp((-accel / GRAVITY_MS2) * 0.065, -spec.maxPitchRad, spec.maxPitchRad);
  // Lateral body roll proportional to v * yawRate / g
  const lateralG = (speedMs * yawRate) / GRAVITY_MS2;
  const targetRoll = clamp(lateralG * 0.14, -spec.maxRollRad, spec.maxRollRad);

  const smoothRate = 1 - Math.exp(-8.5 * clampedDt);
  const pitchRad = state.pitchRad + (targetPitch - state.pitchRad) * smoothRate;
  const rollRad = state.rollRad + (targetRoll - state.rollRad) * smoothRate;

  // Vertical spring-damper suspension with subtle road seam impulse proportional to speed
  const seamImpulse =
    Math.abs(speedMs) > 0.8
      ? Math.sin(distanceTraveledM * 0.42) * Math.min(0.18, Math.abs(speedMs) * 0.014)
      : 0;
  // Rest equilibrium with gravity offset balanced by preload spring -> restoring force = -k*y - c*vy
  const springAccel = -spec.springK * state.bounceY - spec.damperC * state.bounceVy + seamImpulse * spec.springK;
  let bounceVy = state.bounceVy + springAccel * clampedDt;
  let bounceY = state.bounceY + bounceVy * clampedDt;
  bounceY = clamp(bounceY, -0.09, 0.11);
  if (bounceY <= -0.09 && bounceVy < 0) bounceVy = -bounceVy * 0.15;
  if (bounceY >= 0.11 && bounceVy > 0) bounceVy = -bounceVy * 0.15;

  return {
    bounceY,
    bounceVy,
    pitchRad,
    rollRad,
    prevSpeed: speedMs,
    prevYaw: yawRad,
  };
}

/**
 * Weather grip factor (1.0 dry clear tarmac -> 0.52 heavy snow/ice).
 */
export function getGroundGripFactor(weather: string, snowAccumulation: number): number {
  const snowPenalty = clamp(snowAccumulation, 0, 1) * 0.34;
  if (weather === 'snowstorm' || weather === 'freezing_fog') return clamp(0.62 - snowPenalty * 0.35, 0.44, 1);
  if (weather === 'heavy_snow' || weather === 'light_snow') return clamp(0.76 - snowPenalty * 0.45, 0.5, 1);
  if (weather === 'rain') return 0.78;
  return clamp(1 - snowPenalty * 0.4, 0.55, 1);
}

export interface YieldObstaclePose {
  id: string;
  x: number;
  z: number;
  radius: number;
}

/**
 * Checks whether any other vehicle/obstacle lies inside the forward safety cone
 * so buses & AI crew trucks yield smoothly instead of driving through each other.
 */
export function computeTrafficYieldFactor(
  selfId: string,
  selfX: number,
  selfZ: number,
  selfYaw: number,
  kind: GroundVehiclePhysicsKind,
  obstacles: YieldObstaclePose[],
): number {
  const spec = VEHICLE_PHYSICS_SPECS[kind];
  const fwdX = Math.sin(selfYaw);
  const fwdZ = Math.cos(selfYaw);
  let minFactor = 1;

  for (const obs of obstacles) {
    if (obs.id === selfId) continue;
    const dx = obs.x - selfX;
    const dz = obs.z - selfZ;
    const dist = Math.hypot(dx, dz);
    if (dist > spec.yieldRadiusM + obs.radius || dist < 0.01) continue;

    // Project onto forward axis & lateral axis
    const forwardDist = dx * fwdX + dz * fwdZ;
    const lateralDist = Math.abs(dx * -fwdZ + dz * fwdX);
    if (forwardDist <= 0.4) continue; // behind or side-by-side
    if (lateralDist > obs.radius + 2.3) continue; // separate lane

    const clearance = forwardDist - obs.radius;
    if (clearance <= spec.stopDistanceM) {
      return 0;
    }
    const factor = clamp((clearance - spec.stopDistanceM) / (spec.yieldRadiusM - spec.stopDistanceM), 0.15, 1);
    if (factor < minFactor) minFactor = factor;
  }

  return minFactor;
}
