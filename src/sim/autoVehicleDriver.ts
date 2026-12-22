import { getStandAircraftCenterZ, StandState } from './apronSimulation';
import { BaggageTugInput } from './baggageTugPhysics';
import { getStandServiceZones } from './groundOpsMissions';
import {
  AIRPORT_BUILDING_COLLIDERS,
  AIRCRAFT_DIMENSIONS,
  RUNWAY_Z,
} from './aircraftTrafficController';
import { DynamicCircleCollider } from './worldColliders';

export type AutoDriveVehicleKind =
  | 'baggage_tug'
  | 'fuel_bowser'
  | 'catering_truck'
  | 'pushback_tractor'
  | 'snow_plow'
  | 'deice_truck';

export interface AutoDriveTarget {
  x: number;
  z: number;
  stopRadius: number;
  label: string;
}

export interface AutoDrivePose {
  x: number;
  z: number;
  yaw: number; // 0 faces +Z, forward = (sin(yaw), cos(yaw))
  speed: number;
}

export interface AutoDriveDecision {
  input: BaggageTugInput;
  arrived: boolean;
  distance: number;
  angleErrorRad: number;
  obstacleDetected?: boolean;
}

export interface AutoDriveObstacleContext {
  stands?: StandState[];
  dynamicColliders?: DynamicCircleCollider[];
  excludeRadiusFromTarget?: boolean;
  ignoreTargetX?: number;
  ignoreTargetZ?: number;
}

export interface AutoDriveRecoveryState {
  stuckSec: number;
  recoverSec: number;
  recoverSteer: number;
}

export function createAutoDriveRecoveryState(): AutoDriveRecoveryState {
  return { stuckSec: 0, recoverSec: 0, recoverSteer: 1 };
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const APRON_CLEAR_LANE_Z = 44;

/**
 * Checks whether a single XZ point collides with any parked aircraft fuselage/core,
 * major terminal/hangar building, or dynamic vehicle/bus/car circle.
 */
function isPointBlocked(
  px: number,
  pz: number,
  margin: number,
  ctx?: AutoDriveObstacleContext,
): boolean {
  if (!ctx) return false;

  // Major airport buildings (terminal outer shell, ATC tower, hangars, fuel depot, fire station)
  for (let i = 0; i < AIRPORT_BUILDING_COLLIDERS.length; i++) {
    const b = AIRPORT_BUILDING_COLLIDERS[i];
    if (
      px >= b.minX - margin &&
      px <= b.maxX + margin &&
      pz >= b.minZ - margin &&
      pz <= b.maxZ + margin
    ) {
      return true;
    }
  }

  // Parked aircraft compact safety envelope (fuselage + nose + engine core)
  if (ctx.stands) {
    for (let i = 0; i < ctx.stands.length; i++) {
      const s = ctx.stands[i];
      if (s.phase === 'TAXI_OUT' || (s.phase === 'RETURNING' && s.phaseProgress < 0.42)) {
        continue;
      }
      const dims = AIRCRAFT_DIMENSIONS[s.aircraftType] ?? AIRCRAFT_DIMENSIONS.A320;
      const centerZ = getStandAircraftCenterZ(s) + s.pushbackOffsetZ;
      const dx = px - s.x;
      const dz = pz - centerZ;
      // Rotate query point into stand aircraft local frame
      const cosY = Math.cos(-s.pushbackYaw);
      const sinY = Math.sin(-s.pushbackYaw);
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;

      const halfFuseX = dims.fuselageRadius + margin;
      const halfFuseZ = dims.length * 0.46 + margin;
      if (Math.abs(lx) <= halfFuseX && Math.abs(lz) <= halfFuseZ) {
        return true;
      }
      // Also avoid inner wing box / engines
      if (Math.abs(lx) <= dims.wingspan * 0.34 + margin && Math.abs(lz) <= dims.length * 0.14 + margin) {
        return true;
      }
    }
  }

  // Dynamic vehicles, buses, cars, trailers
  if (ctx.dynamicColliders) {
    for (let i = 0; i < ctx.dynamicColliders.length; i++) {
      const c = ctx.dynamicColliders[i];
      const r = c.radius + margin;
      const dx = px - c.x;
      const dz = pz - c.z;
      if (dx * dx + dz * dz <= r * r) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Picks a safe intermediate waypoint along the open apron service corridor (z = 44)
 * so ground vehicles NEVER cut blindly across parked aircraft noses/fuselages.
 */
function pickSafeRouteWaypoint(
  pose: AutoDrivePose,
  targetX: number,
  targetZ: number,
): { x: number; z: number; isIntermediate: boolean } {
  const dx = Math.abs(targetX - pose.x);
  // If we are far laterally and either start or target sits inside the aircraft stand zone (z < 38),
  // exit onto the clear apron lane first, cruise laterally, then turn into the destination stand!
  if (dx > 19 && (pose.z < 37 || targetZ < 37)) {
    if (pose.z < 36) {
      // Pull out straight south onto the open service road (keep clear of wingtips)
      const safeOutX = Math.round(pose.x * 10) / 10;
      return { x: safeOutX, z: APRON_CLEAR_LANE_Z, isIntermediate: true };
    }
    // Already on open apron corridor: cruise along clear lane to destination X first
    return { x: targetX, z: APRON_CLEAR_LANE_Z, isIntermediate: true };
  }
  return { x: targetX, z: targetZ, isIntermediate: false };
}

/**
 * Pure ground-vehicle autopilot controller with lane-safe waypoint routing AND
 * active multi-feeler obstacle detection/avoidance:
 * - Vehicle heading convention: yaw = 0 faces +Z, forward = (sin(yaw), cos(yaw)).
 * - Steering sign convention: +steer turns left (increases yaw when moving forward).
 * - Never clips through planes, buildings, cars, or buses.
 */
export function computeAutoDriveInput(
  pose: AutoDrivePose,
  targetX: number,
  targetZ: number,
  stopRadius = 2.6,
  obstacles?: AutoDriveObstacleContext,
): AutoDriveDecision {
  const directDx = targetX - pose.x;
  const directDz = targetZ - pose.z;
  const directDist = Math.hypot(directDx, directDz);

  if (!Number.isFinite(directDist) || directDist <= stopRadius) {
    return {
      input: { throttle: 0, steer: 0, handbrake: true },
      arrived: true,
      distance: Number.isFinite(directDist) ? directDist : 0,
      angleErrorRad: 0,
      obstacleDetected: false,
    };
  }

  // Use safe apron-corridor waypoint when crossing between stands or bays
  const wp = obstacles?.stands
    ? pickSafeRouteWaypoint(pose, targetX, targetZ)
    : { x: targetX, z: targetZ, isIntermediate: false };

  const dx = wp.x - pose.x;
  const dz = wp.z - pose.z;
  const distance = Math.hypot(dx, dz);

  const targetYaw = Math.atan2(dx, dz);
  const angleError = normalizeAngle(targetYaw - pose.yaw);
  const absErr = Math.abs(angleError);

  // If the target is almost directly behind us within a short distance, reverse smoothly toward it
  const shouldReverse = !wp.isIntermediate && absErr > Math.PI * 0.62 && distance < 15;

  if (shouldReverse) {
    const revErr = normalizeAngle(angleError - Math.sign(angleError || 1) * Math.PI);
    const steer = clamp(-revErr * 1.9, -1, 1);
    const speedFactor = clamp(distance / 7, 0.35, 0.8);
    // Check rear obstacle before reversing
    const rx = pose.x - Math.sin(pose.yaw) * 4.2;
    const rz = pose.z - Math.cos(pose.yaw) * 4.2;
    const rearBlocked = isPointBlocked(rx, rz, 1.5, obstacles);
    return {
      input: {
        throttle: rearBlocked ? 0 : -speedFactor,
        steer,
        handbrake: rearBlocked,
      },
      arrived: false,
      distance: directDist,
      angleErrorRad: angleError,
      obstacleDetected: rearBlocked,
    };
  }

  let steer = clamp(angleError * 1.85, -1, 1);
  let turnScale = absErr > 1.05 ? 0.42 : absErr > 0.55 ? 0.68 : 1.0;
  let obstacleDetected = false;
  let emergencyStop = false;

  // Multi-feeler obstacle detection ahead (forward, slight L/R, wider L/R)
  if (obstacles && directDist > stopRadius + 1.2) {
    const margin = 1.95;
    const feelerOffsets = [0, 0.36, -0.36, 0.72, -0.72];
    let leftClearScore = 0;
    let rightClearScore = 0;
    let centerHitDist = Infinity;

    for (const d of [3.8, 7.2, 11.0]) {
      for (const angOff of feelerOffsets) {
        const a = pose.yaw + angOff;
        const fx = pose.x + Math.sin(a) * d;
        const fz = pose.z + Math.cos(a) * d;
        const hit = isPointBlocked(fx, fz, margin, obstacles);
        if (hit) {
          obstacleDetected = true;
          if (angOff === 0 && d < centerHitDist) centerHitDist = d;
          if (angOff > 0) leftClearScore -= 12 - d;
          if (angOff < 0) rightClearScore -= 12 - d;
        } else {
          if (angOff > 0) leftClearScore += 1;
          if (angOff < 0) rightClearScore += 1;
        }
      }
    }

    if (obstacleDetected) {
      const avoidDir = leftClearScore >= rightClearScore ? 1 : -1;
      if (centerHitDist < 4.5) {
        // Obstacle immediately ahead: stop safely & turn aggressively toward clear side
        emergencyStop = true;
        steer = avoidDir;
      } else if (centerHitDist < 8.5) {
        steer = clamp(steer * 0.35 + avoidDir * 0.95, -1, 1);
        turnScale = Math.min(turnScale, 0.45);
      } else {
        steer = clamp(steer * 0.65 + avoidDir * 0.6, -1, 1);
        turnScale = Math.min(turnScale, 0.72);
      }
    }
  }

  const approachScale =
    !wp.isIntermediate && directDist < 10
      ? clamp((directDist - stopRadius * 0.35) / 10, 0.28, 1.0)
      : 1.0;
  const throttle = emergencyStop ? 0 : clamp(turnScale * approachScale, 0.25, 1.0);
  const handbrake =
    emergencyStop || (!wp.isIntermediate && directDist < stopRadius + 1.8 && Math.abs(pose.speed) > 4.2);

  return {
    input: {
      throttle: handbrake ? 0 : throttle,
      steer,
      handbrake,
    },
    arrived: false,
    distance: directDist,
    angleErrorRad: angleError,
    obstacleDetected,
  };
}

/**
 * Wraps computeAutoDriveInput with automatic stuck-detection & reverse-unstick maneuver
 * so a ground vehicle can NEVER stay wedged against a cone, wingtip, or parked car.
 */
export function stepAutoDriveWithRecovery(
  recovery: AutoDriveRecoveryState,
  pose: AutoDrivePose,
  targetX: number,
  targetZ: number,
  stopRadius: number,
  dt: number,
  obstacles?: AutoDriveObstacleContext,
): AutoDriveDecision {
  if (recovery.recoverSec > 0) {
    recovery.recoverSec = Math.max(0, recovery.recoverSec - dt);
    return {
      input: { throttle: -0.6, steer: recovery.recoverSteer, handbrake: false },
      arrived: false,
      distance: Math.hypot(targetX - pose.x, targetZ - pose.z),
      angleErrorRad: 0,
      obstacleDetected: true,
    };
  }

  const decision = computeAutoDriveInput(pose, targetX, targetZ, stopRadius, obstacles);
  if (decision.arrived) {
    recovery.stuckSec = 0;
    return decision;
  }

  const wantsMove = Math.abs(decision.input.throttle) > 0.15 || decision.obstacleDetected;
  if (wantsMove && Math.abs(pose.speed) < 0.38) {
    recovery.stuckSec += dt;
    if (recovery.stuckSec > 1.25) {
      recovery.stuckSec = 0;
      recovery.recoverSec = 0.95;
      recovery.recoverSteer = decision.input.steer >= 0 ? -0.9 : 0.9;
    }
  } else {
    recovery.stuckSec = Math.max(0, recovery.stuckSec - dt * 1.5);
  }
  return decision;
}

/**
 * Computes the safe side-access apron service target position for any drivable ground vehicle.
 */
export function getAutoTargetForVehicle(
  kind: AutoDriveVehicleKind,
  stand: StandState,
  plowPassIndex = 0,
): AutoDriveTarget {
  const zones = getStandServiceZones(stand);
  const isWide =
    stand.aircraftType === 'B777' ||
    stand.aircraftType === 'B787' ||
    stand.aircraftType === 'A350';

  switch (kind) {
    case 'baggage_tug':
      return {
        x: zones.cargoZone.x + 1.5,
        z: zones.cargoZone.z,
        stopRadius: Math.max(3.6, zones.cargoZone.radius - 1.8),
        label: `Stand ${stand.standId} Cargo Zone`,
      };
    case 'fuel_bowser':
      return {
        x: zones.fuelZone.x - 1.5,
        z: zones.fuelZone.z,
        stopRadius: Math.max(3.8, zones.fuelZone.radius - 1.8),
        label: `Stand ${stand.standId} Fuel Zone`,
      };
    case 'catering_truck':
      return {
        x: stand.x + (isWide ? 8.8 : 6.8),
        z: stand.noseStopZ + (isWide ? 11.5 : 8.2),
        stopRadius: 3.8,
        label: `Stand ${stand.standId} Galley Door`,
      };
    case 'pushback_tractor':
      return {
        x: zones.nosePushZone.x,
        z: zones.nosePushZone.z,
        stopRadius: Math.max(3.2, zones.nosePushZone.radius - 2.0),
        label: `Stand ${stand.standId} Nose Push Zone`,
      };
    case 'deice_truck':
      return {
        x: stand.x - (isWide ? 12.0 : 9.8),
        z: stand.noseStopZ + 12,
        stopRadius: 4.8,
        label: `Stand ${stand.standId} De-Ice Bay`,
      };
    case 'snow_plow': {
      const waypoints: Array<[number, number]> = [
        [-135, RUNWAY_Z],
        [135, RUNWAY_Z],
        [135, RUNWAY_Z - 14],
        [-135, RUNWAY_Z - 14],
      ];
      const idx = ((plowPassIndex % waypoints.length) + waypoints.length) % waypoints.length;
      const [wx, wz] = waypoints[idx];
      return {
        x: wx,
        z: wz,
        stopRadius: 6.5,
        label: 'Runway 01 Snow Sweep',
      };
    }
  }
}

export type AutoDrivePhase = 'off' | 'to_stand' | 'to_home';

export const VEHICLE_HOME_SPOTS: Record<AutoDriveVehicleKind, AutoDriveTarget> = {
  baggage_tug: { x: -57, z: 11, stopRadius: 3.2, label: 'Baggage Tug Bay' },
  fuel_bowser: { x: -44, z: 22, stopRadius: 3.4, label: 'Fuel Bowser Bay' },
  catering_truck: { x: -36, z: 10, stopRadius: 3.4, label: 'Catering Bay' },
  pushback_tractor: { x: -69, z: 24, stopRadius: 3.2, label: 'Pushback Bay' },
  snow_plow: { x: -108, z: 68, stopRadius: 4.2, label: 'Snow Plow Depot' },
  deice_truck: { x: -88, z: 20, stopRadius: 3.6, label: 'De-Ice Bay' },
};

export function getHomeTargetForVehicle(kind: AutoDriveVehicleKind): AutoDriveTarget {
  return VEHICLE_HOME_SPOTS[kind];
}

export function isManualOverrideActive(input: BaggageTugInput): boolean {
  return Math.abs(input.throttle) > 0.1 || Math.abs(input.steer) > 0.1 || input.handbrake;
}
