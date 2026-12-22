import { getStandAircraftCenterZ, StandState, WeatherId } from './apronSimulation';
import { computeAircraftFlightSpeeds } from './airlineRegistry';
import {
  RUNWAY_EXIT_EAST_X,
  RUNWAY_HOLD_SHORT_X,
  RUNWAY_Z,
  TAXIWAY_IN_Z,
  TAXIWAY_OUT_Z,
} from './aircraftTrafficController';

export interface AircraftWorldPose {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  gearDeploy: number;
  wheelSpin: number;
  opacity: number;
  speedKmh: number;
  altitudeFt: number;
  thrustPct: number;
  sequenceStep: string;
}

export interface AircraftDangerZone {
  id: string;
  standId: string;
  x: number;
  z: number;
  radius: number;
  kind: 'fuselage' | 'engine';
}

interface Pt2 {
  x: number;
  z: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Generates a smooth polyline where every 90-degree corner is replaced with a real
 * quadratic Bezier taxiway fillet curve (radius `cornerRadius`) so aircraft stay
 * strictly on the road centerline and turn smoothly like real airliners.
 */
function buildRoundedTaxiPath(corners: Pt2[], cornerRadius = 22, arcSegments = 12): Pt2[] {
  if (corners.length < 3) return corners.slice();
  const out: Pt2[] = [{ ...corners[0] }];
  for (let i = 1; i < corners.length - 1; i++) {
    const prev = corners[i - 1];
    const curr = corners[i];
    const next = corners[i + 1];
    const v1x = prev.x - curr.x;
    const v1z = prev.z - curr.z;
    const len1 = Math.hypot(v1x, v1z);
    const v2x = next.x - curr.x;
    const v2z = next.z - curr.z;
    const len2 = Math.hypot(v2x, v2z);
    if (len1 < 0.01 || len2 < 0.01) {
      out.push({ ...curr });
      continue;
    }
    const r = Math.min(cornerRadius, len1 * 0.45, len2 * 0.45);
    const pStart = { x: curr.x + (v1x / len1) * r, z: curr.z + (v1z / len1) * r };
    const pEnd = { x: curr.x + (v2x / len2) * r, z: curr.z + (v2z / len2) * r };
    for (let s = 0; s <= arcSegments; s++) {
      const t = s / arcSegments;
      const omt = 1 - t;
      out.push({
        x: omt * omt * pStart.x + 2 * omt * t * curr.x + t * t * pEnd.x,
        z: omt * omt * pStart.z + 2 * omt * t * curr.z + t * t * pEnd.z,
      });
    }
  }
  out.push({ ...corners[corners.length - 1] });
  return out;
}

interface TaxiSchedule {
  points: Pt2[];
  cumDist: number[];
  cumTime: number[];
  segSpeed: number[];
  segCurvature: number[];
  totalDist: number;
  totalTime: number;
}

/**
 * Builds a curvature-aware taxi schedule along a rounded polyline:
 * aircraft decelerate smoothly before and through turns and accelerate gradually
 * back to cruise taxi speed on straight taxiways.
 */
function buildCurvatureTaxiSchedule(
  points: Pt2[],
  cruiseTaxiKmh: number,
  turnTaxiKmh = Math.max(15, Math.round(cruiseTaxiKmh * 0.62)),
): TaxiSchedule {
  const n = points.length;
  const cumDist: number[] = [0];
  const segLen: number[] = [];
  const segCurv: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const l = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
    segLen.push(l);
    cumDist.push(cumDist[i] + l);
  }

  for (let i = 0; i < n - 1; i++) {
    const pPrev = points[Math.max(0, i - 1)];
    const pCurr = points[i];
    const pNext = points[i + 1];
    const pAfter = points[Math.min(n - 1, i + 2)];
    const a1 = Math.atan2(pCurr.z - pPrev.z, pCurr.x - pPrev.x);
    const a2 = Math.atan2(pNext.z - pCurr.z, pNext.x - pCurr.x);
    const a3 = Math.atan2(pAfter.z - pNext.z, pAfter.x - pNext.x);
    const turnIn = i > 0 ? Math.abs(Math.atan2(Math.sin(a2 - a1), Math.cos(a2 - a1))) : 0;
    const turnOut = i < n - 2 ? Math.abs(Math.atan2(Math.sin(a3 - a2), Math.cos(a3 - a2))) : 0;
    const l = Math.max(0.5, segLen[i]);
    segCurv.push((turnIn + turnOut) / l);
  }

  // Compute raw target speed per segment and smooth forward/backward so planes slow BEFORE turns
  const rawSpeed: number[] = segCurv.map((c) => {
    const turnBlend = clamp(c / 0.012, 0, 1);
    return lerp(cruiseTaxiKmh, turnTaxiKmh, turnBlend);
  });

  const smoothSpeed = rawSpeed.slice();
  // Backward pass: decelerate ahead of upcoming turns
  for (let i = smoothSpeed.length - 2; i >= 0; i--) {
    const allowed = smoothSpeed[i + 1] + segLen[i] * 0.42;
    smoothSpeed[i] = Math.min(smoothSpeed[i], allowed);
  }
  // Forward pass: accelerate gradually exiting turns
  for (let i = 1; i < smoothSpeed.length; i++) {
    const allowed = smoothSpeed[i - 1] + segLen[i - 1] * 0.34;
    smoothSpeed[i] = Math.min(smoothSpeed[i], allowed);
  }

  const cumTime: number[] = [0];
  for (let i = 0; i < segLen.length; i++) {
    const v = Math.max(6, smoothSpeed[i]);
    cumTime.push(cumTime[i] + segLen[i] / v);
  }

  return {
    points,
    cumDist,
    cumTime,
    segSpeed: smoothSpeed,
    segCurvature: segCurv,
    totalDist: cumDist[cumDist.length - 1] || 0,
    totalTime: cumTime[cumTime.length - 1] || 1,
  };
}

/**
 * Samples position, smooth heading, distance, curvature, and instantaneous speed
 * along a curvature-aware taxi schedule at normalized progress `uRaw` (0..1).
 * AircraftBuilder convention: local nose faces -Z, so yaw = atan2(-dx, -dz).
 */
function sampleTaxiSchedule(
  sched: TaxiSchedule,
  uRaw: number,
): { x: number; z: number; yaw: number; dist: number; speedKmh: number; curvature: number } {
  const u = clamp(uRaw, 0, 1);
  if (sched.totalDist < 0.001) {
    return { x: sched.points[0].x, z: sched.points[0].z, yaw: 0, dist: 0, speedKmh: 0, curvature: 0 };
  }

  const targetT = u * sched.totalTime;
  let segIdx = 0;
  for (let i = 0; i < sched.segSpeed.length; i++) {
    if (targetT <= sched.cumTime[i + 1] || i === sched.segSpeed.length - 1) {
      segIdx = i;
      break;
    }
  }
  const t0 = sched.cumTime[segIdx];
  const t1 = sched.cumTime[segIdx + 1];
  const alpha = t1 - t0 > 0.0001 ? clamp((targetT - t0) / (t1 - t0), 0, 1) : 0;
  const targetD = lerp(sched.cumDist[segIdx], sched.cumDist[segIdx + 1], alpha);

  const posAtDist = (dInput: number): Pt2 => {
    const d = clamp(dInput, 0, sched.totalDist);
    for (let i = 0; i < sched.segSpeed.length; i++) {
      const d0 = sched.cumDist[i];
      const d1 = sched.cumDist[i + 1];
      if (d <= d1 || i === sched.segSpeed.length - 1) {
        const a = d1 - d0 > 0.0001 ? clamp((d - d0) / (d1 - d0), 0, 1) : 0;
        return {
          x: lerp(sched.points[i].x, sched.points[i + 1].x, a),
          z: lerp(sched.points[i].z, sched.points[i + 1].z, a),
        };
      }
    }
    return sched.points[sched.points.length - 1];
  };

  const p = posAtDist(targetD);
  const back = posAtDist(Math.max(0, targetD - 3.2));
  const fwd = posAtDist(Math.min(sched.totalDist, targetD + 3.2));
  const dx = fwd.x - back.x;
  const dz = fwd.z - back.z;
  const yaw = Math.hypot(dx, dz) > 0.001 ? Math.atan2(-dx, -dz) : 0;

  return {
    x: p.x,
    z: p.z,
    yaw,
    dist: targetD,
    speedKmh: Math.round(sched.segSpeed[segIdx] ?? 18),
    curvature: sched.segCurvature[segIdx] ?? 0,
  };
}

export type ReservedZoneId =
  | 'RUNWAY_01'
  | 'TAXIWAY_OUT'
  | 'TAXIWAY_IN'
  | 'WEST_CONNECTOR'
  | 'EAST_CONNECTOR'
  | `GATE_${StandState['standId']}`;

/**
 * Returns the exact set of reserved runway, taxiway, connector, and gate zones
 * held by every stand aircraft right now.
 */
export function getOccupiedTrafficZones(stands: StandState[]): Record<ReservedZoneId, StandState['standId'] | null> {
  const zones: Record<ReservedZoneId, StandState['standId'] | null> = {
    RUNWAY_01: null,
    TAXIWAY_OUT: null,
    TAXIWAY_IN: null,
    WEST_CONNECTOR: null,
    EAST_CONNECTOR: null,
    GATE_301: null,
    GATE_302: null,
    GATE_303: null,
    GATE_304: null,
  };

  for (const s of stands) {
    const gateKey: ReservedZoneId = `GATE_${s.standId}`;
    if (s.phase === 'DOCKED_SERVICING' || s.phase === 'BOARDING' || s.phase === 'JETWAY_RETRACTING') {
      zones[gateKey] = s.standId;
    } else if (s.phase === 'PUSHBACK') {
      zones[gateKey] = s.standId;
      zones.TAXIWAY_OUT = s.standId;
    } else if (s.phase === 'TAXI_OUT') {
      if (s.phaseProgress < 0.34) {
        zones.TAXIWAY_OUT = s.standId;
        zones.WEST_CONNECTOR = s.standId;
      } else if (s.phaseProgress < 0.44) {
        zones.WEST_CONNECTOR = s.standId;
        zones.RUNWAY_01 = s.standId;
      } else {
        zones.RUNWAY_01 = s.standId;
      }
    } else if (s.phase === 'RETURNING') {
      if (s.phaseProgress >= 0.28 && s.phaseProgress < 0.62) {
        zones.RUNWAY_01 = s.standId;
      } else if (s.phaseProgress >= 0.62 && s.phaseProgress < 0.72) {
        zones.EAST_CONNECTOR = s.standId;
        zones.TAXIWAY_IN = s.standId;
      } else if (s.phaseProgress >= 0.72 && s.phaseProgress < 0.88) {
        zones.TAXIWAY_IN = s.standId;
        zones[gateKey] = s.standId;
      } else if (s.phaseProgress >= 0.88) {
        zones[gateKey] = s.standId;
      }
    }
  }
  return zones;
}

/**
 * Checks whether a stand is currently occupying the active taxiway/runway traffic slot.
 * Only ONE stand aircraft may occupy this slot at any moment!
 */
export function isStandOccupyingRunwayOrRoute(stand: StandState): boolean {
  if (
    stand.phase === 'JETWAY_RETRACTING' ||
    stand.phase === 'PUSHBACK' ||
    stand.phase === 'TAXI_OUT'
  ) {
    return true;
  }
  if (stand.phase === 'RETURNING' && stand.phaseProgress >= 0.28 && stand.phaseProgress < 0.88) {
    return true;
  }
  return false;
}

/**
 * Returns the standId currently owning the single runway ATC slot (or null if runway is clear).
 */
export function getSingleRunwayOwner(stands: StandState[]): StandState['standId'] | null {
  for (const s of stands) {
    if (isStandOccupyingRunwayOrRoute(s)) return s.standId;
  }
  return null;
}

/**
 * Verifies pairwise fuselage + wingtip clearance between all visible ground/taxiing stand aircraft.
 * Returns any conflicting stand pair IDs (empty array = completely collision-free).
 */
export function findAircraftOverlapPairs(stands: StandState[]): Array<[string, string, number]> {
  const conflicts: Array<[string, string, number]> = [];
  const poses = stands.map((st) => ({ st, pose: computeStandAircraftPose(st) }));
  for (let i = 0; i < poses.length; i++) {
    const a = poses[i];
    if (!a.pose.visible || a.pose.y > 12) continue;
    const radA = a.st.aircraftType === 'A350' || a.st.aircraftType === 'B777' || a.st.aircraftType === 'B787' ? 21.5 : 15.5;
    for (let j = i + 1; j < poses.length; j++) {
      const b = poses[j];
      if (!b.pose.visible || b.pose.y > 12) continue;
      const radB = b.st.aircraftType === 'A350' || b.st.aircraftType === 'B777' || b.st.aircraftType === 'B787' ? 21.5 : 15.5;
      const dist = Math.hypot(a.pose.x - b.pose.x, a.pose.z - b.pose.z);
      if (dist < radA + radB) {
        conflicts.push([a.st.standId, b.st.standId, dist]);
      }
    }
  }
  return conflicts;
}

/**
 * True when any aircraft is pushing back, taxiing, taking off, landing, or rolling out on the runway.
 * Ground vehicles & buses hold safely clear of taxiway/runway whenever true!
 */
export function isRunwaySafetyHoldActive(stands: StandState[]): boolean {
  return getSingleRunwayOwner(stands) !== null;
}

/**
 * Computes physical fuselage and spinning jet engine ingestion danger exclusion circles
 * for all grounded parked aircraft so trucks and buses never overlap planes or enter engine zones.
 */
export function getAircraftExclusionZones(stands: StandState[]): AircraftDangerZone[] {
  const zones: AircraftDangerZone[] = [];
  for (const st of stands) {
    // Skip departed/airborne or empty open gates
    if (st.phase === 'TAXI_OUT') continue;
    if (st.phase === 'RETURNING' && st.phaseProgress < 0.82) continue;

    const isWide =
      st.aircraftType === 'B777' ||
      st.aircraftType === 'B787' ||
      st.aircraftType === 'A350';
    const centerZ = getStandAircraftCenterZ(st) + st.pushbackOffsetZ;
    const x = st.x;
    const engineOffsetX = isWide ? 10.2 : 6.4;
    const engineZ = centerZ - (isWide ? 2.8 : 1.6);

    zones.push({
      id: `fuselage_${st.standId}`,
      standId: st.standId,
      x,
      z: centerZ,
      radius: isWide ? 8.0 : 5.4,
      kind: 'fuselage',
    });
    zones.push({
      id: `engine_l_${st.standId}`,
      standId: st.standId,
      x: x - engineOffsetX,
      z: engineZ,
      radius: isWide ? 6.0 : 4.6,
      kind: 'engine',
    });
    zones.push({
      id: `engine_r_${st.standId}`,
      standId: st.standId,
      x: x + engineOffsetX,
      z: engineZ,
      radius: isWide ? 6.0 : 4.6,
      kind: 'engine',
    });
  }
  return zones;
}

/**
 * Computes exact, slow, realistic world position & attitude for every stand aircraft.
 * Convention (aircraftBuilder.ts): local nose faces -Z -> yaw = 0 (-Z terminal), yaw = -PI/2 (+X east), yaw = +PI/2 (-X west), yaw = PI (+Z south).
 *
 * Departure (TAXI_OUT, 52s):
 *   0.00..0.44: Smooth rounded taxi from pushback point -> West -> curved turn South to Runway 01 -> curved turn East lining up on RUNWAY_Z (190)
 *   0.44..0.50: Brief realistic runway hold / lineup spool-up
 *   0.50..1.00: Slow gradual acceleration roll -> Vr gentle nose rotation -> slow majestic climb -> gear retract -> soft sky fade
 *
 * Arrival (RETURNING, 68s):
 *   0.00..0.28: Gate open (empty stand awaiting incoming flight)
 *   0.28..0.46: Slow glideslope descent onto Runway 01 (z = 190) with gentle flare & touchdown
 *   0.46..0.60: Long smooth deceleration rollout East on Runway 01 down to slow taxi speed
 *   0.60..0.88: Smooth rounded taxi-off North along East connector -> rounded turn West strictly along Taxiway IN (z=72) -> rounded turn North onto stand centerline -> slow final roll straight into parking stop!
 *   0.88..1.00: Docked cleanly at stand while passengers deplane!
 */
export function computeStandAircraftPose(
  stand: StandState,
  env?: { weather?: WeatherId; runwaySnowCover?: number },
): AircraftWorldPose {
  const baseZ = getStandAircraftCenterZ(stand);
  const speeds = computeAircraftFlightSpeeds(stand.aircraftType, env);

  if (stand.phase === 'DOCKED_SERVICING' || stand.phase === 'BOARDING' || stand.phase === 'JETWAY_RETRACTING') {
    return {
      visible: true,
      x: stand.x,
      y: 0,
      z: baseZ,
      yaw: 0,
      pitch: 0,
      roll: 0,
      gearDeploy: 1,
      wheelSpin: 0,
      opacity: 1,
      speedKmh: 0,
      altitudeFt: 0,
      thrustPct: stand.phase === 'JETWAY_RETRACTING' ? 12 : 0,
      sequenceStep: stand.phase === 'JETWAY_RETRACTING' ? 'Jetway Retracting' : stand.phase === 'BOARDING' ? 'Boarding' : 'At Gate',
    };
  }

  if (stand.phase === 'PUSHBACK') {
    return {
      visible: true,
      x: stand.x,
      y: 0,
      z: baseZ + stand.pushbackOffsetZ,
      yaw: stand.pushbackYaw,
      pitch: 0,
      roll: 0,
      gearDeploy: 1,
      wheelSpin: stand.pushbackOffsetZ / 0.55,
      opacity: 1,
      speedKmh: 6,
      altitudeFt: 0,
      thrustPct: 18,
      sequenceStep: 'Pushback',
    };
  }

  if (stand.phase === 'TAXI_OUT') {
    const p = clamp(stand.phaseProgress, 0, 1);
    const startZ = baseZ + 44;

    if (p < 0.44) {
      // Smooth rounded taxi path strictly following stand lead-out -> painted TAXIWAY_OUT_Z (z=128)
      // -> West hold-short connector -> Runway 01 lineup (never cuts across parked aircraft!)
      const taxiOutPath = buildRoundedTaxiPath(
        [
          { x: stand.x, z: startZ },
          { x: stand.x, z: TAXIWAY_OUT_Z },
          { x: RUNWAY_HOLD_SHORT_X, z: TAXIWAY_OUT_Z },
          { x: RUNWAY_HOLD_SHORT_X, z: RUNWAY_Z },
          { x: RUNWAY_HOLD_SHORT_X + 56, z: RUNWAY_Z },
        ],
        20,
        16,
      );
      const sched = buildCurvatureTaxiSchedule(taxiOutPath, speeds.taxiKmh);
      const sample = sampleTaxiSchedule(sched, p / 0.44);
      return {
        visible: true,
        x: sample.x,
        y: 0,
        z: sample.z,
        yaw: sample.yaw,
        pitch: 0,
        roll: 0,
        gearDeploy: 1,
        wheelSpin: sample.dist / 0.55,
        opacity: 1,
        speedKmh: sample.speedKmh,
        altitudeFt: 0,
        thrustPct: sample.speedKmh < speeds.taxiKmh * 0.7 ? 16 : 24,
        sequenceStep: sample.curvature > 0.008 ? 'Turning · Taxi to Runway' : 'Taxi to Runway',
      };
    }

    if (p < 0.50) {
      // 1. Align with runway & spool engines smoothly from idle to takeoff thrust
      const spool = (p - 0.44) / 0.06;
      return {
        visible: true,
        x: RUNWAY_HOLD_SHORT_X + 56,
        y: 0,
        z: RUNWAY_Z,
        yaw: -Math.PI / 2,
        pitch: 0,
        roll: 0,
        gearDeploy: 1,
        wheelSpin: 0,
        opacity: 1,
        speedKmh: 0,
        altitudeFt: 0,
        thrustPct: Math.round(lerp(24, 62, spool)),
        sequenceStep: 'Runway Lineup & Spool-Up',
      };
    }

    // 2–7. Gradual acceleration from rest -> thrust builds -> progressive Vr speed -> rotation -> liftoff -> gear retract
    const rt = (p - 0.50) / 0.50;
    const rollDist = Math.pow(rt, 2.25) * 640;
    const x = RUNWAY_HOLD_SHORT_X + 56 + rollDist;
    const speedKmh = Math.round(
      rt < 0.48
        ? lerp(0, speeds.rotationVrKmh, Math.pow(rt / 0.48, 1.35))
        : lerp(speeds.rotationVrKmh, speeds.liftoffKmh + 115, (rt - 0.48) / 0.52),
    );
    const thrustPct = Math.round(rt < 0.22 ? lerp(62, 98, rt / 0.22) : 98);
    const pitch = rt > 0.42 ? smoothstep(0.42, 0.68, rt) * 0.19 : 0;
    const y = rt > 0.48 ? Math.pow((rt - 0.48) / 0.52, 1.95) * 112 : 0;
    const altitudeFt = Math.round(y * 28);
    const roll = rt > 0.52 ? Math.sin(((rt - 0.52) / 0.48) * Math.PI) * 0.04 : 0;
    // Gear retracts cleanly AFTER positive climb rate (> 0.58)
    const gearDeploy = rt > 0.58 ? clamp(1 - (rt - 0.58) * 3.8, 0, 1) : 1;
    const opacity = rt > 0.80 ? clamp(1 - (rt - 0.80) / 0.20, 0, 1) : 1;
    const sequenceStep =
      rt < 0.42
        ? 'Accelerating'
        : rt < 0.49
          ? 'Rotating (Vr)'
          : rt < 0.58
            ? 'Liftoff'
            : 'Climb & Gear Retract';

    return {
      visible: opacity > 0.02,
      x,
      y,
      z: RUNWAY_Z,
      yaw: -Math.PI / 2, // facing East (+X)
      pitch,
      roll,
      gearDeploy,
      wheelSpin: rollDist / 0.55,
      opacity,
      speedKmh,
      altitudeFt,
      thrustPct,
      sequenceStep,
    };
  }

  // RETURNING cycle (slow, majestic controlled approach -> descend -> align -> touchdown -> brake -> exit -> taxi to gate):
  const p = clamp(stand.phaseProgress, 0, 1);

  if (p < 0.28) {
    return {
      visible: false,
      x: stand.x,
      y: 0,
      z: baseZ,
      yaw: 0,
      pitch: 0,
      roll: 0,
      gearDeploy: 1,
      wheelSpin: 0,
      opacity: 0,
      speedKmh: Math.round(speeds.approachVappKmh + (1 - p / 0.28) * 180),
      altitudeFt: Math.round(1800 + (1 - p / 0.28) * 9000),
      thrustPct: 44,
      sequenceStep: 'Inbound En Route',
    };
  }

  if (p < 0.46) {
    // 1–3. Controlled approach speed (230–270 km/h passenger), gradual descent, runway alignment & flare
    const g = (p - 0.28) / 0.18;
    const x = lerp(-460, -150, g);
    const y = Math.pow(1 - g, 1.85) * 88;
    const pitch = g < 0.74 ? -0.05 : lerp(-0.05, 0.08, (g - 0.74) / 0.26);
    const roll = Math.sin((1 - g) * Math.PI) * -0.025;
    const gearDeploy = clamp(0.15 + g * 1.6, 0, 1);
    const opacity = clamp(g * 2.8, 0, 1);
    const speedKmh = Math.round(lerp(speeds.approachVappKmh, speeds.touchdownKmh, smoothstep(0, 1, g)));
    return {
      visible: opacity > 0.02,
      x,
      y,
      z: RUNWAY_Z,
      yaw: -Math.PI / 2, // Eastbound landing heading
      pitch,
      roll,
      gearDeploy,
      wheelSpin: g > 0.9 ? (g - 0.9) * 28 : 0,
      opacity,
      speedKmh,
      altitudeFt: Math.round(y * 28),
      thrustPct: Math.round(lerp(42, 22, g)),
      sequenceStep: g < 0.74 ? 'Final Approach' : 'Landing Flare',
    };
  }

  if (p < 0.60) {
    // 4–6. Touchdown, wheels spin & progressive braking smoothly down to taxi speed (15–30 km/h)
    const rt = (p - 0.46) / 0.14;
    const brakeU = 1 - Math.pow(1 - rt, 1.9);
    const bounce = Math.exp(-rt * 11) * Math.sin(rt * 22) * 0.32;
    const x = lerp(-150, RUNWAY_EXIT_EAST_X - 56, brakeU);
    const speedKmh = Math.round(lerp(speeds.touchdownKmh, speeds.taxiKmh, brakeU));
    return {
      visible: true,
      x,
      y: Math.max(-0.14, bounce),
      z: RUNWAY_Z,
      yaw: -Math.PI / 2,
      pitch: Math.max(0, (1 - rt * 3.0) * 0.06),
      roll: 0,
      gearDeploy: 1,
      wheelSpin: (x + 150) / 0.55,
      opacity: 1,
      speedKmh,
      altitudeFt: 0,
      thrustPct: Math.round(lerp(56, 18, rt)),
      sequenceStep: rt < 0.25 ? 'Touchdown & Reverse Thrust' : 'Decelerating & Braking',
    };
  }

  if (p < 0.88) {
    // 7. Exit runway smoothly & taxi to assigned gate along TAXIWAY_IN_Z with turn slowdowns
    const tx = (p - 0.60) / 0.28;
    const arrivalPath = buildRoundedTaxiPath(
      [
        { x: RUNWAY_EXIT_EAST_X - 56, z: RUNWAY_Z },
        { x: RUNWAY_EXIT_EAST_X, z: RUNWAY_Z },
        { x: RUNWAY_EXIT_EAST_X, z: TAXIWAY_IN_Z },
        { x: stand.x, z: TAXIWAY_IN_Z },
        { x: stand.x, z: baseZ },
      ],
      20,
      16,
    );
    const sched = buildCurvatureTaxiSchedule(arrivalPath, speeds.taxiKmh);
    const sample = sampleTaxiSchedule(sched, tx);
    const gateApproachScale = tx > 0.88 ? lerp(1, 0.18, (tx - 0.88) / 0.12) : 1;
    const speedKmh = Math.round(sample.speedKmh * gateApproachScale);
    return {
      visible: true,
      x: sample.x,
      y: 0,
      z: sample.z,
      yaw: sample.yaw,
      pitch: 0,
      roll: 0,
      gearDeploy: 1,
      wheelSpin: 610 + sample.dist / 0.55,
      opacity: 1,
      speedKmh,
      altitudeFt: 0,
      thrustPct: sample.curvature > 0.008 ? 12 : 16,
      sequenceStep: sample.curvature > 0.008 ? 'Turning · Taxiing to Gate' : 'Taxiing to Gate',
    };
  }

  // Docked cleanly at stand while passengers deplane (0.88..1.00)
  return {
    visible: true,
    x: stand.x,
    y: 0,
    z: baseZ,
    yaw: 0,
    pitch: 0,
    roll: 0,
    gearDeploy: 1,
    wheelSpin: 0,
    opacity: 1,
    speedKmh: 0,
    altitudeFt: 0,
    thrustPct: 0,
    sequenceStep: 'Parked · Deplaning',
  };
}
