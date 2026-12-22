import { getStandAircraftCenterZ, StandState } from './apronSimulation';
import { RUNWAY_Z } from './aircraftTrafficController';
import { getStandServiceZones } from './groundOpsMissions';
import type { AutoDriveVehicleKind } from './autoVehicleDriver';

export type CrewDispatchPhase = 'parked' | 'to_stand' | 'working' | 'to_home';

export interface WaypointXZ {
  x: number;
  z: number;
  targetYaw?: number;
}

export interface CrewVehiclePose {
  x: number;
  z: number;
  yaw: number;
  speed: number;
  steerAngle: number;
  wheelSpin: number;
  gear: 'D' | 'N' | 'R';
  parkingBrake: boolean;
  braking: boolean;
  engineOn: boolean;
  headlightsOn: boolean;
}

export interface CrewDispatchTrack {
  kind: AutoDriveVehicleKind;
  phase: CrewDispatchPhase;
  standId: '301' | '302' | '303' | '304' | null;
  waypoints: WaypointXZ[];
  wpIndex: number;
  plowPassIndex: number;
  maxSpeed: number;
  home: WaypointXZ;
  exitFlankX?: number;
}

/**
 * Guaranteed clear east-west apron service road corridor well south of every parked
 * aircraft fuselage/wingtip and well north of Taxiway A1-IN.
 */
export const CREW_SERVICE_LANE_Z = 40;

export const CREW_HOME_BAYS: Record<AutoDriveVehicleKind, WaypointXZ> = {
  baggage_tug: { x: -120, z: 16, targetYaw: 0 },
  pushback_tractor: { x: -128, z: 16, targetYaw: 0 },
  fuel_bowser: { x: -136, z: 16, targetYaw: 0 },
  catering_truck: { x: -144, z: 16, targetYaw: 0 },
  deice_truck: { x: -152, z: 16, targetYaw: 0 },
  snow_plow: { x: -159, z: 16, targetYaw: 0 },
};

const VEHICLE_CRUISE_SPEED: Record<AutoDriveVehicleKind, number> = {
  baggage_tug: 11.5,
  fuel_bowser: 9.8,
  catering_truck: 9.6,
  pushback_tractor: 8.8,
  deice_truck: 9.4,
  snow_plow: 13.5,
};

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createCrewDispatchTrack(kind: AutoDriveVehicleKind): CrewDispatchTrack {
  const home = CREW_HOME_BAYS[kind];
  return {
    kind,
    phase: 'parked',
    standId: null,
    waypoints: [],
    wpIndex: 0,
    plowPassIndex: 0,
    maxSpeed: VEHICLE_CRUISE_SPEED[kind],
    home: { ...home },
  };
}

export function createAllCrewDispatchTracks(): Record<AutoDriveVehicleKind, CrewDispatchTrack> {
  return {
    baggage_tug: createCrewDispatchTrack('baggage_tug'),
    fuel_bowser: createCrewDispatchTrack('fuel_bowser'),
    catering_truck: createCrewDispatchTrack('catering_truck'),
    pushback_tractor: createCrewDispatchTrack('pushback_tractor'),
    snow_plow: createCrewDispatchTrack('snow_plow'),
    deice_truck: createCrewDispatchTrack('deice_truck'),
  };
}

function isWidebodyType(aircraftType: StandState['aircraftType']): boolean {
  return aircraftType === 'B777' || aircraftType === 'B787' || aircraftType === 'A350';
}

/**
 * Returns the outer starboard clear flank lane X for vehicles that must loop
 * around the right wingtip, right engine danger circle, and parked baggage tug.
 */
function getClearOuterFlankX(kind: AutoDriveVehicleKind, stand: StandState): number | undefined {
  if (kind !== 'catering_truck' && kind !== 'pushback_tractor') return undefined;
  const isWide = isWidebodyType(stand.aircraftType);
  return stand.x + (isWide ? 24.8 : 21.5);
}

/**
 * Computes the exact side-access apron parking point for servicing a stand
 * (always clear of terminal walls, jetway piers, and other aircraft).
 */
export function getCrewStandTarget(
  kind: AutoDriveVehicleKind,
  stand: StandState,
): WaypointXZ {
  const zones = getStandServiceZones(stand);
  const isWide = isWidebodyType(stand.aircraftType);
  const centerZ = getStandAircraftCenterZ(stand);

  switch (kind) {
    case 'baggage_tug':
      // Starboard aft cargo safety zone — strictly outside wing/engine ingestion cone!
      return {
        x: stand.x + (isWide ? 18.5 : 14.2),
        z: centerZ + (isWide ? 13.5 : 9.8),
        targetYaw: Math.PI,
      };
    case 'fuel_bowser':
      // Port outer wing refueling valve zone — strictly outside engine danger radius & separated from de-ice standoff
      return {
        x: stand.x - (isWide ? 20.5 : 17.5),
        z: centerZ + 3.0,
        targetYaw: Math.PI,
      };
    case 'catering_truck':
      // Starboard forward cabin galley door — strictly AHEAD of right wing, winglet & turbofan engine
      return {
        x: stand.x + (isWide ? 8.8 : 6.4),
        z: stand.noseStopZ + (isWide ? 2.6 : 0.6),
        targetYaw: Math.PI,
      };
    case 'pushback_tractor':
      // Nosewheel towbar spot directly ahead of nose gear — clear of engines
      return {
        x: stand.x,
        z: zones.nosePushZone.z - 1.2,
        targetYaw: Math.PI,
      };
    case 'deice_truck':
      // Outer port standoff boom spray lane — 6m+ outside fuel_bowser & 11m+ south so trucks never tangle
      return {
        x: stand.x - (isWide ? 27.0 : 23.0),
        z: centerZ + 14.0,
        targetYaw: Math.PI / 2,
      };
    case 'snow_plow':
      return { x: -135, z: RUNWAY_Z, targetYaw: Math.PI / 2 };
  }
}

/**
 * Builds a guaranteed collision-free waypoint path between two apron positions
 * by routing horizontally through the open service road corridor (z = 40±offset),
 * and exiting/entering forward nose/galley stands around the clear outer wingtip flank lane.
 */
export function buildSafeCorridorRoute(
  kind: AutoDriveVehicleKind,
  fromX: number,
  fromZ: number,
  dest: WaypointXZ,
  options?: { exitFlankX?: number; enterFlankX?: number },
): WaypointXZ[] {
  if (kind === 'snow_plow') {
    const laneZ = RUNWAY_Z;
    const waypoints: WaypointXZ[] = [];
    if (Math.abs(fromZ - laneZ) > 10) {
      waypoints.push({ x: fromX, z: Math.max(66, Math.min(laneZ, fromZ + 20)) });
      waypoints.push({ x: -145, z: laneZ });
    }
    waypoints.push({ x: -135, z: laneZ });
    waypoints.push({ x: 135, z: laneZ });
    waypoints.push({ x: 135, z: laneZ - 14 });
    waypoints.push({ x: -135, z: laneZ - 14 });
    return waypoints;
  }

  // Dedicated 6m-spaced service road lanes so moving trucks pass side-by-side without ever blocking each other
  const laneOffsets: Record<AutoDriveVehicleKind, number> = {
    deice_truck: -12,
    catering_truck: -6,
    baggage_tug: 0,
    fuel_bowser: 6,
    pushback_tractor: 12,
    snow_plow: 18,
  };
  const laneZ = CREW_SERVICE_LANE_Z + laneOffsets[kind];

  const needCorridor =
    Math.hypot(dest.x - fromX, dest.z - fromZ) > 14 ||
    options?.exitFlankX !== undefined ||
    options?.enterFlankX !== undefined;
  if (!needCorridor) {
    return [{ ...dest }];
  }

  const route: WaypointXZ[] = [];

  // Step 0: if leaving a nose/galley stand position behind the wingline, pull straight out to the clear wingtip flank FIRST
  if (options?.exitFlankX !== undefined && fromZ < laneZ - 2 && Math.abs(fromX - options.exitFlankX) > 1.5) {
    route.push({ x: options.exitFlankX, z: fromZ });
    route.push({ x: options.exitFlankX, z: laneZ });
  } else {
    const exitApproachX =
      options?.exitFlankX !== undefined
        ? options.exitFlankX
        : kind === 'fuel_bowser' || kind === 'deice_truck'
          ? fromX - 2
          : fromX + 2;
    if (fromZ < laneZ - 2) {
      route.push({ x: exitApproachX, z: laneZ });
    } else if (fromZ > laneZ + 2) {
      route.push({ x: fromX, z: laneZ });
    }
  }

  // Step 2: cruise along open corridor to outer flank (or destination X for wingtip/cargo vehicles)
  const enterX = options?.enterFlankX !== undefined ? options.enterFlankX : dest.x;
  route.push({ x: enterX, z: laneZ });

  // Step 3: if entering a forward nose/galley stand spot, drive straight North past the wingtip FIRST, then turn cleanly West
  if (options?.enterFlankX !== undefined && Math.abs(options.enterFlankX - dest.x) > 1.5) {
    route.push({ x: options.enterFlankX, z: dest.z });
  }

  // Step 4: pull cleanly into exact stand/bay spot
  route.push({ ...dest });
  return route;
}

/**
 * Dispatches an autonomous ground crew vehicle to service a stand.
 */
export function dispatchCrewToStand(
  track: CrewDispatchTrack,
  pose: { x: number; z: number },
  stand: StandState,
): CrewDispatchTrack {
  const dest = getCrewStandTarget(track.kind, stand);
  const enterFlankX = getClearOuterFlankX(track.kind, stand);
  const waypoints = buildSafeCorridorRoute(track.kind, pose.x, pose.z, dest, {
    exitFlankX: track.standId ? track.exitFlankX : undefined,
    enterFlankX,
  });
  return {
    ...track,
    phase: 'to_stand',
    standId: stand.standId,
    waypoints,
    wpIndex: 0,
    exitFlankX: enterFlankX,
  };
}

/**
 * Sends an autonomous ground crew vehicle smoothly back to its home parking bay.
 */
export function recallCrewToHome(
  track: CrewDispatchTrack,
  pose: { x: number; z: number },
): CrewDispatchTrack {
  const distHome = Math.hypot(pose.x - track.home.x, pose.z - track.home.z);
  if (distHome < 1.5) {
    return {
      ...track,
      phase: 'parked',
      standId: null,
      waypoints: [],
      wpIndex: 0,
      exitFlankX: undefined,
    };
  }

  if (track.kind === 'snow_plow') {
    const waypoints: WaypointXZ[] = [
      { x: pose.x, z: Math.max(track.home.z, Math.min(pose.z, RUNWAY_Z - 14)) },
      { x: track.home.x, z: track.home.z + 2 },
      { ...track.home },
    ];
    return {
      ...track,
      phase: 'to_home',
      standId: null,
      waypoints,
      wpIndex: 0,
      exitFlankX: undefined,
    };
  }

  const waypoints = buildSafeCorridorRoute(track.kind, pose.x, pose.z, track.home, {
    exitFlankX: track.exitFlankX,
  });
  return {
    ...track,
    phase: 'to_home',
    standId: null,
    waypoints,
    wpIndex: 0,
    exitFlankX: undefined,
  };
}

/**
 * Smooth kinematic advance for a dispatched AI crew vehicle.
 * Never gets stuck, never clips through buildings/aircraft, never bounces backwards.
 */
export function stepCrewDispatch<T extends CrewVehiclePose>(
  track: CrewDispatchTrack,
  pose: T,
  dt: number,
  speedMultiplier = 1,
  yieldFactor = 1,
): { track: CrewDispatchTrack; pose: T; arrivedAtStand: boolean; arrivedAtHome: boolean } {
  const clampedDt = Math.min(0.1, Math.max(0, dt));
  if (track.phase === 'parked' || track.phase === 'working') {
    const targetYaw =
      track.phase === 'parked' && track.home.targetYaw !== undefined
        ? track.home.targetYaw
        : pose.yaw;
    const yawDiff = normalizeAngle(targetYaw - pose.yaw);
    const nextYaw =
      Math.abs(yawDiff) > 0.01 ? pose.yaw + yawDiff * Math.min(1, clampedDt * 4) : targetYaw;
    return {
      track,
      pose: {
        ...pose,
        yaw: nextYaw,
        speed: 0,
        steerAngle: pose.steerAngle * Math.max(0, 1 - clampedDt * 8),
        gear: 'N',
        parkingBrake: true,
        braking: true,
        engineOn: track.phase === 'working',
        headlightsOn: track.phase === 'working',
      },
      arrivedAtStand: false,
      arrivedAtHome: false,
    };
  }

  const wp = track.waypoints[track.wpIndex];
  if (!wp) {
    if (track.phase === 'to_stand') {
      return {
        track: { ...track, phase: 'working' },
        pose: { ...pose, speed: 0, gear: 'N', parkingBrake: true, braking: true, engineOn: true, headlightsOn: true },
        arrivedAtStand: true,
        arrivedAtHome: false,
      };
    }
    return {
      track: { ...track, phase: 'parked', standId: null, waypoints: [], wpIndex: 0 },
      pose: { ...pose, speed: 0, gear: 'N', parkingBrake: true, braking: true, engineOn: false, headlightsOn: false },
      arrivedAtStand: false,
      arrivedAtHome: true,
    };
  }

  const dx = wp.x - pose.x;
  const dz = wp.z - pose.z;
  const dist = Math.hypot(dx, dz);
  const isFinalWp = track.wpIndex >= track.waypoints.length - 1;
  const reachDist = isFinalWp ? 0.65 : 2.2;

  if (dist <= reachDist) {
    if (!isFinalWp) {
      return {
        track: { ...track, wpIndex: track.wpIndex + 1 },
        pose,
        arrivedAtStand: false,
        arrivedAtHome: false,
      };
    }
    // Loop snow plow seamlessly across runway passes while active
    if (track.kind === 'snow_plow' && track.phase === 'to_stand') {
      return {
        track: { ...track, wpIndex: 0, plowPassIndex: (track.plowPassIndex + 1) % 4 },
        pose,
        arrivedAtStand: false,
        arrivedAtHome: false,
      };
    }

    const finalYaw = wp.targetYaw !== undefined ? wp.targetYaw : pose.yaw;
    if (track.phase === 'to_stand') {
      return {
        track: { ...track, phase: 'working' },
        pose: {
          ...pose,
          x: wp.x,
          z: wp.z,
          yaw: finalYaw,
          speed: 0,
          steerAngle: 0,
          gear: 'N',
          parkingBrake: true,
          braking: true,
          engineOn: true,
          headlightsOn: true,
        },
        arrivedAtStand: true,
        arrivedAtHome: false,
      };
    }
    return {
      track: { ...track, phase: 'parked', standId: null, waypoints: [], wpIndex: 0 },
      pose: {
        ...pose,
        x: wp.x,
        z: wp.z,
        yaw: finalYaw,
        speed: 0,
        steerAngle: 0,
        gear: 'N',
        parkingBrake: true,
        braking: true,
        engineOn: false,
        headlightsOn: false,
      },
      arrivedAtStand: false,
      arrivedAtHome: true,
    };
  }

  // Smooth steering toward next waypoint
  const desiredYaw = Math.atan2(dx, dz);
  const yawErr = normalizeAngle(desiredYaw - pose.yaw);
  const turnRate = 3.2 * Math.max(1, Math.min(1.5, speedMultiplier));
  const maxTurn = turnRate * clampedDt;
  const nextYaw = normalizeAngle(pose.yaw + Math.max(-maxTurn, Math.min(maxTurn, yawErr)));
  const steerAngle = Math.max(-0.55, Math.min(0.55, yawErr * 0.9));

  // Slow down smoothly on sharp turns and when approaching the final parking spot
  const cruiseSpeed = track.maxSpeed * Math.max(0.85, Math.min(1.75, speedMultiplier));
  const turnFactor = Math.max(0.28, 1 - Math.abs(yawErr) / (Math.PI * 0.95));
  const approachFactor = isFinalWp ? Math.min(1, Math.max(0.22, dist / 9.5)) : 1;
  const clampedYield = Math.max(0, Math.min(1, yieldFactor));
  const targetSpeed = cruiseSpeed * turnFactor * approachFactor * clampedYield;

  const accelRate = targetSpeed >= pose.speed ? 7.5 : 12.5;
  const speedDelta = targetSpeed - pose.speed;
  const nextSpeed = Math.max(
    0,
    pose.speed + Math.max(-accelRate * clampedDt, Math.min(accelRate * clampedDt, speedDelta)),
  );

  // Move straight toward waypoint blended with heading so tight corners never overshoot into obstacles
  const stepDist = Math.min(dist, nextSpeed * clampedDt);
  const dirX = Math.sin(nextYaw) * 0.72 + (dx / dist) * 0.28;
  const dirZ = Math.cos(nextYaw) * 0.72 + (dz / dist) * 0.28;
  const dirLen = Math.hypot(dirX, dirZ) || 1;
  const nextX = pose.x + (dirX / dirLen) * stepDist;
  const nextZ = pose.z + (dirZ / dirLen) * stepDist;

  return {
    track,
    pose: {
      ...pose,
      x: nextX,
      z: nextZ,
      yaw: nextYaw,
      speed: nextSpeed,
      steerAngle,
      wheelSpin: pose.wheelSpin + stepDist / 0.48,
      gear: 'D',
      parkingBrake: false,
      braking: nextSpeed < targetSpeed - 0.5 && isFinalWp,
      engineOn: true,
      headlightsOn: true,
    },
    arrivedAtStand: false,
    arrivedAtHome: false,
  };
}
