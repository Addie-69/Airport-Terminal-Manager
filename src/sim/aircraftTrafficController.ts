import { AircraftTypeId } from './apronSimulation';

/**
 * Explicit bitmask collision layers for aircraft, vehicles, buildings, equipment, and ground.
 */
export const enum CollisionLayer {
  NONE = 0,
  GROUND = 1 << 0,
  AIRCRAFT = 1 << 1,
  VEHICLE = 1 << 2,
  BUILDING = 1 << 3,
  EQUIPMENT = 1 << 4,
}

export const COLLISION_MASKS: Record<CollisionLayer, number> = {
  [CollisionLayer.NONE]: 0,
  [CollisionLayer.GROUND]: CollisionLayer.NONE,
  [CollisionLayer.AIRCRAFT]:
    CollisionLayer.AIRCRAFT | CollisionLayer.VEHICLE | CollisionLayer.BUILDING | CollisionLayer.EQUIPMENT,
  [CollisionLayer.VEHICLE]:
    CollisionLayer.AIRCRAFT | CollisionLayer.VEHICLE | CollisionLayer.BUILDING | CollisionLayer.EQUIPMENT,
  [CollisionLayer.BUILDING]: CollisionLayer.AIRCRAFT | CollisionLayer.VEHICLE,
  [CollisionLayer.EQUIPMENT]: CollisionLayer.AIRCRAFT | CollisionLayer.VEHICLE,
};

export function layersCanCollide(layerA: CollisionLayer, layerB: CollisionLayer): boolean {
  const maskA = COLLISION_MASKS[layerA] ?? 0;
  const maskB = COLLISION_MASKS[layerB] ?? 0;
  return (maskA & layerB) !== 0 && (maskB & layerA) !== 0;
}

export interface AirportBoxCollider {
  id: string;
  label: string;
  layer: CollisionLayer;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

/**
 * Static building and major structure AABB colliders synchronized with terminalBuilder & towerAndApronBuilder.
 */
export const AIRPORT_BUILDING_COLLIDERS: AirportBoxCollider[] = [
  // Terminal perimeter walls with a 24m grand entrance doorway (x: -12..+12) so players can walk inside!
  { id: 'terminal_airside_w', label: 'Terminal West Airside Wall', layer: CollisionLayer.BUILDING, minX: -128, maxX: -12, minZ: -40.5, maxZ: -37.2, height: 22 },
  { id: 'terminal_airside_e', label: 'Terminal East Airside Wall', layer: CollisionLayer.BUILDING, minX: 12, maxX: 128, minZ: -40.5, maxZ: -37.2, height: 22 },
  { id: 'terminal_wall_back', label: 'Terminal Landside Wall', layer: CollisionLayer.BUILDING, minX: -128, maxX: 128, minZ: -86, maxZ: -81, height: 22 },
  { id: 'terminal_wall_west', label: 'Terminal West Wall', layer: CollisionLayer.BUILDING, minX: -128, maxX: -123, minZ: -81, maxZ: -40.5, height: 22 },
  { id: 'terminal_wall_east', label: 'Terminal East Wall', layer: CollisionLayer.BUILDING, minX: 123, maxX: 128, minZ: -81, maxZ: -40.5, height: 22 },
  { id: 'atc_tower', label: 'ATC Control Tower', layer: CollisionLayer.BUILDING, minX: 126, maxX: 144, minZ: -77, maxZ: -59, height: 76 },
  { id: 'west_hangar_1', label: 'West Cargo Hangar', layer: CollisionLayer.BUILDING, minX: -225, maxX: -167, minZ: -53, maxZ: -11, height: 22 },
  { id: 'west_hangar_2', label: 'Maintenance Hangar B', layer: CollisionLayer.BUILDING, minX: -286, maxX: -234, minZ: -44, maxZ: -8, height: 18 },
  { id: 'east_ops', label: 'Ground Ops & Garage', layer: CollisionLayer.BUILDING, minX: 174, maxX: 210, minZ: -40, maxZ: -16, height: 10 },
  { id: 'west_fire', label: 'Fire Station', layer: CollisionLayer.BUILDING, minX: -206, maxX: -178, minZ: 17, maxZ: 35, height: 9 },
  { id: 'east_fuel_farm', label: 'Jet A-1 Fuel Depot', layer: CollisionLayer.BUILDING, minX: 220, maxX: 268, minZ: -34, maxZ: 8, height: 12 },
];

export interface AircraftDimensions {
  length: number;
  wingspan: number;
  fuselageRadius: number;
  wingHalfSpan: number;
  tailSpan: number;
  minTurnRadius: number;
  maxTaxiSpeed: number;
  maxLandingSpeed: number;
  maxTakeoffSpeed: number;
  groundAccel: number;
  groundBrake: number;
}

export interface CollisionCircle {
  part: 'nose' | 'fuselage' | 'tail' | 'wing_left' | 'wing_right' | 'gear';
  layer: CollisionLayer;
  x: number;
  z: number;
  radius: number;
}

export type HoldReason =
  | 'RUNWAY_OCCUPIED'
  | 'TAXIWAY_OCCUPIED'
  | 'SNOW_CLOSURE'
  | 'TRAFFIC_AHEAD'
  | 'GATE_RESERVED'
  | 'HOLD_SHORT_RWY';

export type TrafficSegmentId =
  | 'RUNWAY_MAIN'
  | 'TAXIWAY_A1_IN'
  | 'TAXIWAY_A2_OUT'
  | 'GATE_R1'
  | 'GATE_R2';

export interface TaxiGateSlot {
  id: 'R1' | 'R2';
  standLabel: string;
  x: number;
  z: number;
  /** aircraftBuilder local nose is -Z, so yaw=0 faces North toward the terminal. */
  parkYaw: number;
  entryX: number;
}

/**
 * Separated autonomous remote gates kept well clear of hero stands 301..304 (x = -78..+78, z = -22).
 * Minimum center-to-center clearance from outermost hero stand = 62m; between R1 and R2 = 280m.
 */
export const AUTONOMOUS_GATE_SLOTS: Record<'R1' | 'R2', TaxiGateSlot> = {
  R1: {
    id: 'R1',
    standLabel: 'Stand 305 (East)',
    x: 140,
    z: 12,
    parkYaw: 0,
    entryX: 140,
  },
  R2: {
    id: 'R2',
    standLabel: 'Stand 300 (West)',
    x: -140,
    z: 12,
    parkYaw: 0,
    entryX: -140,
  },
};

/**
 * Widebody-safe airside lane separation:
 * - Hero stands 301..304 occupy z = -23 .. +46
 * - Taxiway A1-IN (Arrival westbound): z = 72
 * - Landscaped grass safety median: z = 88 .. 112 (24m grass buffer)
 * - Taxiway A2-OUT (Departure westbound): z = 128 (56m center-to-center from A1-IN!)
 * - Runway 36R/18L (Eastbound arrival/departure): z = 190 (62m south of A2-OUT!)
 */
export const TAXIWAY_IN_Z = 72;
export const TAXIWAY_OUT_Z = 128;
export const RUNWAY_Z = 190;
export const RUNWAY_HOLD_SHORT_X = -196;
export const RUNWAY_EXIT_EAST_X = 186;
export const MIN_ALTITUDE_SEPARATION_M = 14;
export const AIRCRAFT_CLEARANCE_MARGIN_M = 6.5;

export const AIRCRAFT_DIMENSIONS: Record<AircraftTypeId, AircraftDimensions> = {
  ARJ21: {
    length: 33.5,
    wingspan: 27.3,
    fuselageRadius: 1.9,
    wingHalfSpan: 13.7,
    tailSpan: 9.8,
    minTurnRadius: 20,
    maxTaxiSpeed: 9.8,
    maxLandingSpeed: 54,
    maxTakeoffSpeed: 68,
    groundAccel: 2.8,
    groundBrake: 4.5,
  },
  A320: {
    length: 37.6,
    wingspan: 35.8,
    fuselageRadius: 2.1,
    wingHalfSpan: 17.9,
    tailSpan: 12.5,
    minTurnRadius: 22,
    maxTaxiSpeed: 10.2,
    maxLandingSpeed: 58,
    maxTakeoffSpeed: 72,
    groundAccel: 2.6,
    groundBrake: 4.3,
  },
  C919: {
    length: 38.9,
    wingspan: 35.8,
    fuselageRadius: 2.1,
    wingHalfSpan: 17.9,
    tailSpan: 12.8,
    minTurnRadius: 23,
    maxTaxiSpeed: 10.2,
    maxLandingSpeed: 58,
    maxTakeoffSpeed: 73,
    groundAccel: 2.5,
    groundBrake: 4.2,
  },
  B787: {
    length: 56.0,
    wingspan: 56.0,
    fuselageRadius: 3.0,
    wingHalfSpan: 28.0,
    tailSpan: 19.5,
    minTurnRadius: 32,
    maxTaxiSpeed: 9.0,
    maxLandingSpeed: 62,
    maxTakeoffSpeed: 78,
    groundAccel: 2.1,
    groundBrake: 3.5,
  },
  B777: {
    length: 62.0,
    wingspan: 60.0,
    fuselageRadius: 3.2,
    wingHalfSpan: 30.0,
    tailSpan: 21.2,
    minTurnRadius: 34,
    maxTaxiSpeed: 8.8,
    maxLandingSpeed: 64,
    maxTakeoffSpeed: 80,
    groundAccel: 2.0,
    groundBrake: 3.4,
  },
  A350: {
    length: 66.8,
    wingspan: 64.7,
    fuselageRadius: 3.1,
    wingHalfSpan: 32.4,
    tailSpan: 22.0,
    minTurnRadius: 36,
    maxTaxiSpeed: 8.8,
    maxLandingSpeed: 63,
    maxTakeoffSpeed: 80,
    groundAccel: 2.0,
    groundBrake: 3.5,
  },
  G650: {
    length: 30.4,
    wingspan: 30.3,
    fuselageRadius: 1.42,
    wingHalfSpan: 15.15,
    tailSpan: 9.2,
    minTurnRadius: 16,
    maxTaxiSpeed: 7.5,
    maxLandingSpeed: 50,
    maxTakeoffSpeed: 64,
    groundAccel: 3.1,
    groundBrake: 4.8,
  },
  GLOBAL7500: {
    length: 33.8,
    wingspan: 31.7,
    fuselageRadius: 1.52,
    wingHalfSpan: 15.85,
    tailSpan: 9.8,
    minTurnRadius: 18,
    maxTaxiSpeed: 7.3,
    maxLandingSpeed: 52,
    maxTakeoffSpeed: 66,
    groundAccel: 2.95,
    groundBrake: 4.6,
  },
};

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function moveToward(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

export function turnTowardAngle(currentYaw: number, targetYaw: number, maxTurnRad: number): number {
  const diff = normalizeAngle(targetYaw - currentYaw);
  if (Math.abs(diff) <= maxTurnRad) return normalizeAngle(targetYaw);
  return normalizeAngle(currentYaw + Math.sign(diff) * maxTurnRad);
}

/**
 * Computes aircraft yaw in Three.js world space matching aircraftBuilder.ts where local -Z is the NOSE:
 * - Eastbound (+X, dx > 0, dz = 0)  => -PI / 2
 * - Westbound (-X, dx < 0, dz = 0)  => +PI / 2
 * - Northbound (-Z, dx = 0, dz < 0) => 0
 * - Southbound (+Z, dx = 0, dz > 0) => PI
 */
export function computeAircraftHeading(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/**
 * Computes multi-part collision bodies covering nose, main fuselage, tail stabilizer,
 * left/right wingtips, and landing gear footprint in world XZ coordinates.
 * Matches aircraftBuilder.ts convention: yaw = 0 faces -Z;
 * local forward = (-sin(yaw), -cos(yaw)), local right = (cos(yaw), -sin(yaw)).
 */
export function getAircraftCollisionBodies(
  x: number,
  z: number,
  yaw: number,
  type: AircraftTypeId,
): CollisionCircle[] {
  const dim = AIRCRAFT_DIMENSIONS[type] ?? AIRCRAFT_DIMENSIONS.A320;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  const noseX = x + fwdX * dim.length * 0.36;
  const noseZ = z + fwdZ * dim.length * 0.36;
  const tailX = x - fwdX * dim.length * 0.36;
  const tailZ = z - fwdZ * dim.length * 0.36;
  const wingBaseX = x - fwdX * 1.0;
  const wingBaseZ = z - fwdZ * 1.0;
  const wingLX = wingBaseX - rightX * dim.wingHalfSpan * 0.72;
  const wingLZ = wingBaseZ - rightZ * dim.wingHalfSpan * 0.72;
  const wingRX = wingBaseX + rightX * dim.wingHalfSpan * 0.72;
  const wingRZ = wingBaseZ + rightZ * dim.wingHalfSpan * 0.72;
  const gearX = x + fwdX * 1.0;
  const gearZ = z + fwdZ * 1.0;

  return [
    { part: 'nose', layer: CollisionLayer.AIRCRAFT, x: noseX, z: noseZ, radius: dim.fuselageRadius + 1.4 },
    { part: 'fuselage', layer: CollisionLayer.AIRCRAFT, x, z, radius: dim.fuselageRadius + 2.8 },
    { part: 'tail', layer: CollisionLayer.AIRCRAFT, x: tailX, z: tailZ, radius: dim.tailSpan * 0.3 + 1.0 },
    { part: 'wing_left', layer: CollisionLayer.AIRCRAFT, x: wingLX, z: wingLZ, radius: dim.wingHalfSpan * 0.25 + 1.0 },
    { part: 'wing_right', layer: CollisionLayer.AIRCRAFT, x: wingRX, z: wingRZ, radius: dim.wingHalfSpan * 0.25 + 1.0 },
    { part: 'gear', layer: CollisionLayer.AIRCRAFT, x: gearX, z: gearZ, radius: Math.max(4.0, dim.fuselageRadius * 2.0) },
  ];
}

export interface AircraftPoseQuery {
  x: number;
  y: number;
  z: number;
  yaw: number;
  type: AircraftTypeId;
}

/**
 * Checks whether two aircraft violate composite collision boundaries (including safety clearance margin).
 */
export function checkAircraftOverlap(
  a: AircraftPoseQuery,
  b: AircraftPoseQuery,
  clearanceMargin = AIRCRAFT_CLEARANCE_MARGIN_M,
): boolean {
  if (!layersCanCollide(CollisionLayer.AIRCRAFT, CollisionLayer.AIRCRAFT)) return false;
  if (Math.abs(a.y - b.y) >= MIN_ALTITUDE_SEPARATION_M) return false;
  const maxDimA = Math.max(
    AIRCRAFT_DIMENSIONS[a.type].length,
    AIRCRAFT_DIMENSIONS[a.type].wingspan,
  );
  const maxDimB = Math.max(
    AIRCRAFT_DIMENSIONS[b.type].length,
    AIRCRAFT_DIMENSIONS[b.type].wingspan,
  );
  const distSq = (a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z);
  const broadRad = (maxDimA + maxDimB) * 0.55 + clearanceMargin;
  if (distSq > broadRad * broadRad) return false;

  const bodiesA = getAircraftCollisionBodies(a.x, a.z, a.yaw, a.type);
  const bodiesB = getAircraftCollisionBodies(b.x, b.z, b.yaw, b.type);

  for (const ca of bodiesA) {
    for (const cb of bodiesB) {
      const dx = ca.x - cb.x;
      const dz = ca.z - cb.z;
      const minD = ca.radius + cb.radius + clearanceMargin;
      if (dx * dx + dz * dz < minD * minD) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks whether a circle intersects an axis-aligned building collider.
 */
export function checkCircleVsBox(
  cx: number,
  cz: number,
  radius: number,
  box: AirportBoxCollider,
): boolean {
  const nearestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const nearestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
  const dx = cx - nearestX;
  const dz = cz - nearestZ;
  return dx * dx + dz * dz < radius * radius;
}

/**
 * Checks whether any part of a ground-level aircraft collides with airport buildings/structures.
 */
export function checkAircraftVsBuildings(
  ac: AircraftPoseQuery,
  buildings: AirportBoxCollider[] = AIRPORT_BUILDING_COLLIDERS,
): AirportBoxCollider | null {
  if (ac.y > 14) return null;
  const bodies = getAircraftCollisionBodies(ac.x, ac.z, ac.yaw, ac.type);
  for (const box of buildings) {
    if (!layersCanCollide(CollisionLayer.AIRCRAFT, box.layer)) continue;
    if (ac.y > box.height) continue;
    for (const c of bodies) {
      if (checkCircleVsBox(c.x, c.z, c.radius, box)) {
        return box;
      }
    }
  }
  return null;
}

/**
 * Checks whether a ground vehicle circle collides with any airport building collider.
 */
export function checkVehicleVsBuildings(
  vehX: number,
  vehZ: number,
  vehRadius: number,
  buildings: AirportBoxCollider[] = AIRPORT_BUILDING_COLLIDERS,
): AirportBoxCollider | null {
  for (const box of buildings) {
    if (!layersCanCollide(CollisionLayer.VEHICLE, box.layer)) continue;
    if (checkCircleVsBox(vehX, vehZ, vehRadius, box)) {
      return box;
    }
  }
  return null;
}

/**
 * Checks whether an aircraft collides with a ground vehicle circle (x, z, radius).
 */
export function checkAircraftVsVehicle(
  ac: AircraftPoseQuery,
  vehX: number,
  vehZ: number,
  vehRadius: number,
): boolean {
  if (!layersCanCollide(CollisionLayer.AIRCRAFT, CollisionLayer.VEHICLE)) return false;
  if (ac.y > 4.5) return false;
  const bodies = getAircraftCollisionBodies(ac.x, ac.z, ac.yaw, ac.type);
  for (const c of bodies) {
    const dx = c.x - vehX;
    const dz = c.z - vehZ;
    const r = c.radius + vehRadius;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

/**
 * Checks whether a point/heading ahead on a taxiway has another aircraft blocking the path.
 * Uses aircraftBuilder.ts convention: forward = (-sin(yaw), -cos(yaw)).
 */
export function isPathBlockedAhead(
  actor: AircraftPoseQuery,
  others: AircraftPoseQuery[],
  lookAheadDist = 56,
): boolean {
  const fwdX = -Math.sin(actor.yaw);
  const fwdZ = -Math.cos(actor.yaw);
  const rightX = Math.cos(actor.yaw);
  const rightZ = -Math.sin(actor.yaw);

  for (const other of others) {
    if (Math.abs(actor.y - other.y) >= MIN_ALTITUDE_SEPARATION_M) continue;
    const dx = other.x - actor.x;
    const dz = other.z - actor.z;
    const fwdProj = dx * fwdX + dz * fwdZ;
    if (fwdProj <= -4 || fwdProj > lookAheadDist) continue;
    const latProj = Math.abs(dx * rightX + dz * rightZ);
    const wingspanBuffer =
      (AIRCRAFT_DIMENSIONS[actor.type].wingspan + AIRCRAFT_DIMENSIONS[other.type].wingspan) * 0.45 +
      AIRCRAFT_CLEARANCE_MARGIN_M;
    if (latProj < wingspanBuffer) {
      return true;
    }
  }
  return false;
}

/**
 * Assigns a free remote gate slot ('R1' or 'R2') ensuring two aircraft never reserve the same gate.
 */
export function pickAvailableRemoteGate(
  reservedGates: Set<string>,
  preferred?: 'R1' | 'R2',
): 'R1' | 'R2' | null {
  if (preferred && !reservedGates.has(preferred)) return preferred;
  if (!reservedGates.has('R1')) return 'R1';
  if (!reservedGates.has('R2')) return 'R2';
  return null;
}

/**
 * Evaluates whether the single runway (z=190) is occupied by another aircraft.
 */
export function isRunwayOccupied(
  actorId: string,
  actors: Array<{ id: string; state: string; y: number; z: number }>,
): boolean {
  for (const other of actors) {
    if (other.id === actorId) continue;
    if (
      other.state === 'LANDING' ||
      (other.state === 'TAKEOFF' && other.y < 32)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Segment-based ATC reservation check so conflicting aircraft never enter the same taxiway or runway corridor.
 */
export function isSegmentOccupiedByOther(
  actorId: string,
  segment: TrafficSegmentId,
  actors: Array<{ id: string; reservedSegment?: TrafficSegmentId | null; state: string }>,
): boolean {
  for (const other of actors) {
    if (other.id === actorId) continue;
    if (other.state === 'SCHEDULED' || other.state === 'DEPARTED') continue;
    if (other.reservedSegment === segment) return true;
  }
  return false;
}
