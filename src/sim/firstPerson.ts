import { ApronSimulationState, getStandAircraftCenterZ, StandState } from './apronSimulation';
import {
  ALL_STATIC_WORLD_COLLIDERS,
  DynamicCircleCollider,
  IRAQ_KARBALA_DESK_COLLIDER,
  resolveCircleAgainstWorld,
  WORLD_WALK_BOUNDS,
} from './worldColliders';
import { getAirportById } from './worldAirports';
import { AirportBoxCollider, CollisionLayer } from './aircraftTrafficController';

export type CameraMode =
  | 'orbit'
  | 'firstPerson'
  | 'driveTug'
  | 'driveFuel'
  | 'drivePushback'
  | 'drivePlow'
  | 'driveDeice'
  | 'driveCatering';

export interface PlayerInputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  jump: boolean;
}

export interface PlayerPose {
  x: number;
  y: number; // eye Y position
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number; // radians, 0 faces -Z
  pitch: number; // radians, clamped [-1.42, 1.42]
  grounded: boolean;
  walkDistance: number;
}

export type InteractionKind =
  | 'aircraft_pushback'
  | 'aircraft_status'
  | 'vdgs_panel'
  | 'floodlight_panel'
  | 'gse_vehicle'
  | 'drive_tug'
  | 'drive_fuel'
  | 'drive_pushback'
  | 'drive_plow'
  | 'drive_deice'
  | 'drive_catering'
  | 'gpu_unit'
  | 'belt_loader'
  | 'fuel_panel'
  | 'catering_lift';

export interface WorldInteractionTarget {
  id: string;
  kind: InteractionKind;
  standId?: '301' | '302' | '303' | '304';
  title: string;
  actionLabel: string;
  maxDistance: number;
}

export interface Aabb2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const EYE_HEIGHT = 1.75;
export const WALK_SPEED = 6.5;
export const SPRINT_SPEED = 13.0;
export const JUMP_VELOCITY = 5.6;
export const GRAVITY = 16.5;
export const PLAYER_RADIUS = 0.65;

export function createInitialPlayerPose(): PlayerPose {
  // Open apron corridor between Stand 301 & Stand 302 facing Terminal 3 & C919
  return {
    x: -52,
    y: EYE_HEIGHT,
    z: 18,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0.42, // slightly left toward Stand 301 & Terminal 3 sign
    pitch: 0.04,
    grounded: true,
    walkDistance: 0,
  };
}

export function buildStaticObstacles(stands: StandState[]): Aabb2D[] {
  const obstacles: Aabb2D[] = ALL_STATIC_WORLD_COLLIDERS.map((b) => ({
    minX: b.minX,
    maxX: b.maxX,
    minZ: b.minZ,
    maxZ: b.maxZ,
  }));

  // Gate piers & parked aircraft at each stand
  for (const s of stands) {
    const pierX = s.x - 3.6;
    obstacles.push({
      minX: pierX - 4.6,
      maxX: pierX + 4.6,
      minZ: -39.8,
      maxZ: -33.2,
    });

    // Only add compact landing-gear wheel strut colliders so players can walk freely under wings & belly!
    const isEmpty = s.phase === 'TAXI_OUT' || (s.phase === 'RETURNING' && s.phaseProgress < 0.42);
    if (!isEmpty) {
      const isWide =
        s.aircraftType === 'B777' ||
        s.aircraftType === 'B787' ||
        s.aircraftType === 'A350';
      const noseZ = s.noseStopZ + s.pushbackOffsetZ;
      const mainZ = getStandAircraftCenterZ(s) + (isWide ? 4.5 : 2.8) + s.pushbackOffsetZ;
      const gearHalfX = isWide ? 5.2 : 3.6;
      // Nose landing gear wheel strut
      obstacles.push({
        minX: s.x - 0.8,
        maxX: s.x + 0.8,
        minZ: noseZ - 0.9,
        maxZ: noseZ + 0.9,
      });
      // Left & right main landing gear wheel struts
      for (const side of [-1, 1]) {
        obstacles.push({
          minX: s.x + side * gearHalfX - 0.95,
          maxX: s.x + side * gearHalfX + 0.95,
          minZ: mainZ - 1.15,
          maxZ: mainZ + 1.15,
        });
      }
    }
  }

  return obstacles;
}

function buildDynamicStandBoxes(stands: StandState[], out: AirportBoxCollider[]): void {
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
    // Compact landing gear struts only — lets ground crew walk freely under aircraft fuselage & wings
    const isEmpty = s.phase === 'TAXI_OUT' || (s.phase === 'RETURNING' && s.phaseProgress < 0.42);
    if (!isEmpty) {
      const isWide =
        s.aircraftType === 'B777' ||
        s.aircraftType === 'B787' ||
        s.aircraftType === 'A350';
      const noseZ = s.noseStopZ + s.pushbackOffsetZ;
      const mainZ = getStandAircraftCenterZ(s) + (isWide ? 4.5 : 2.8) + s.pushbackOffsetZ;
      const gearHalfX = isWide ? 5.2 : 3.6;
      out.push({
        id: `ac_${s.standId}_nose`,
        label: `Stand ${s.standId} Nose Gear`,
        layer: CollisionLayer.AIRCRAFT,
        minX: s.x - 0.8,
        maxX: s.x + 0.8,
        minZ: noseZ - 0.9,
        maxZ: noseZ + 0.9,
        height: 2.5,
      });
      for (const side of [-1, 1]) {
        out.push({
          id: `ac_${s.standId}_main_${side > 0 ? 'r' : 'l'}`,
          label: `Stand ${s.standId} Main Gear`,
          layer: CollisionLayer.AIRCRAFT,
          minX: s.x + side * gearHalfX - 0.95,
          maxX: s.x + side * gearHalfX + 0.95,
          minZ: mainZ - 1.15,
          maxZ: mainZ + 1.15,
          height: 3.0,
        });
      }
    }
  }
}

const _standBoxScratch: AirportBoxCollider[] = [];

export function applyLookDelta(
  pose: PlayerPose,
  deltaX: number,
  deltaY: number,
  sensitivity = 0.0022,
): PlayerPose {
  const maxPitch = 1.42;
  const yaw = pose.yaw - deltaX * sensitivity;
  const pitch = Math.max(-maxPitch, Math.min(maxPitch, pose.pitch - deltaY * sensitivity));
  return { ...pose, yaw, pitch };
}

export function stepFirstPersonPlayer(
  pose: PlayerPose,
  input: PlayerInputState,
  simState: ApronSimulationState,
  rawDt: number,
  dynamicColliders?: DynamicCircleCollider[],
): PlayerPose {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt <= 0) return pose;

  const moveZ = Number(input.forward) - Number(input.backward);
  const moveX = Number(input.right) - Number(input.left);

  // Forward vector in XZ plane for yaw (0 faces -Z)
  const sinY = Math.sin(pose.yaw);
  const cosY = Math.cos(pose.yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  let wishX = fwdX * moveZ + rightX * moveX;
  let wishZ = fwdZ * moveZ + rightZ * moveX;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1e-4) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const targetSpeed = input.sprint ? SPRINT_SPEED : WALK_SPEED;
  const targetVx = wishX * targetSpeed;
  const targetVz = wishZ * targetSpeed;

  const accel = 1 - Math.exp(-12 * dt);
  const vx = pose.vx + (targetVx - pose.vx) * accel;
  const vz = pose.vz + (targetVz - pose.vz) * accel;

  // Vertical jump & gravity
  let vy = pose.vy;
  let grounded = pose.grounded;
  if (input.jump && grounded) {
    vy = JUMP_VELOCITY;
    grounded = false;
  }
  vy -= GRAVITY * dt;

  let y = pose.y + vy * dt;
  if (y <= EYE_HEIGHT) {
    y = EYE_HEIGHT;
    vy = 0;
    grounded = true;
  }

  // Sliding XZ collision against terminal, interior furniture/shops, hangars, fuel tanks, parked cars, carts, city, buses & GSE vehicles
  buildDynamicStandBoxes(simState.stands, _standBoxScratch);
  if (getAirportById(simState.currentAirportId).country === 'IRAQ') {
    _standBoxScratch.push(IRAQ_KARBALA_DESK_COLLIDER);
  }
  const resolved = resolveCircleAgainstWorld(
    pose.x + vx * dt,
    pose.z + vz * dt,
    PLAYER_RADIUS,
    WORLD_WALK_BOUNDS,
    ALL_STATIC_WORLD_COLLIDERS,
    dynamicColliders,
    _standBoxScratch,
  );
  const nextX = resolved.x;
  const nextZ = resolved.z;

  const movedDist = Math.hypot(nextX - pose.x, nextZ - pose.z);
  const walkDistance = grounded ? pose.walkDistance + movedDist : pose.walkDistance;

  return {
    ...pose,
    x: nextX,
    y,
    z: nextZ,
    vx,
    vy,
    vz,
    grounded,
    walkDistance,
  };
}
