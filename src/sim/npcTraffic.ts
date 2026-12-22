import { sampleClosedLoop, StandState, Waypoint2D } from './apronSimulation';

export type WorkerShift = 'morning_peak' | 'day_ops' | 'evening_peak' | 'night_skeleton';

export interface GroundCrewWorkerState {
  id: string;
  role: 'marshaller' | 'baggage' | 'fuel_tech' | 'inspector' | 'ramp_agent';
  assignedStandId: '301' | '302' | '303' | '304';
  x: number;
  z: number;
  yaw: number;
  walkPhase: number;
  active: boolean;
  progress: number;
  vestColor: number;
}

export interface AirportShuttleBusState {
  id: string;
  route: 'terminal_west' | 'terminal_east';
  progress: number;
  speed: number;
  x: number;
  z: number;
  yaw: number;
  stoppedAtGate: boolean;
}

// Dedicated West & East shuttle bus lanes strictly along the clear apron edge & outer flanks
// (never crossing through parked aircraft Stands 301–304!)
const SHUTTLE_BUS_LOOP_WEST: Waypoint2D[] = [
  { x: -96, z: 50.5 },
  { x: -14, z: 50.5 },
  { x: -10, z: 53.5 },
  { x: -14, z: 56.5 },
  { x: -96, z: 56.5 },
  { x: -100, z: 53.5 },
];

const SHUTTLE_BUS_LOOP_EAST: Waypoint2D[] = [
  { x: 14, z: 50.5 },
  { x: 138, z: 50.5 },
  { x: 142, z: 53.5 },
  { x: 138, z: 56.5 },
  { x: 14, z: 56.5 },
  { x: 10, z: 53.5 },
];

export function getShiftForHour(hour: number): WorkerShift {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 6 && h < 11) return 'morning_peak';
  if (h >= 11 && h < 17) return 'day_ops';
  if (h >= 17 && h < 22) return 'evening_peak';
  return 'night_skeleton';
}

export function createInitialGroundCrew(): GroundCrewWorkerState[] {
  return [
    { id: 'npc_1', role: 'marshaller', assignedStandId: '301', x: -78, z: -26, yaw: 0, walkPhase: 0, active: true, progress: 0.1, vestColor: 0xfacc15 },
    { id: 'npc_2', role: 'baggage', assignedStandId: '301', x: -71, z: 4, yaw: Math.PI, walkPhase: 1.1, active: true, progress: 0.4, vestColor: 0xf97316 },
    { id: 'npc_3', role: 'fuel_tech', assignedStandId: '302', x: -36, z: 2, yaw: 0.4, walkPhase: 2.0, active: true, progress: 0.2, vestColor: 0x38bdf8 },
    { id: 'npc_4', role: 'inspector', assignedStandId: '302', x: -19, z: -12, yaw: -0.6, walkPhase: 0.5, active: true, progress: 0.6, vestColor: 0xfacc15 },
    { id: 'npc_5', role: 'marshaller', assignedStandId: '303', x: 26, z: -25, yaw: 0, walkPhase: 0.8, active: true, progress: 0.3, vestColor: 0xfacc15 },
    { id: 'npc_6', role: 'ramp_agent', assignedStandId: '303', x: 32, z: -10, yaw: Math.PI * 0.7, walkPhase: 1.8, active: true, progress: 0.5, vestColor: 0x22c55e },
    { id: 'npc_7', role: 'baggage', assignedStandId: '304', x: 86, z: 6, yaw: -1.1, walkPhase: 2.4, active: true, progress: 0.7, vestColor: 0xf97316 },
    { id: 'npc_8', role: 'inspector', assignedStandId: '304', x: 70, z: -14, yaw: 0.2, walkPhase: 3.1, active: true, progress: 0.15, vestColor: 0x38bdf8 },
  ];
}

export function createInitialShuttleBuses(): AirportShuttleBusState[] {
  const w = sampleClosedLoop(SHUTTLE_BUS_LOOP_WEST, 0.12);
  const e = sampleClosedLoop(SHUTTLE_BUS_LOOP_EAST, 0.58);
  return [
    { id: 'bus_west', route: 'terminal_west', progress: 0.12, speed: 0.015, ...w, stoppedAtGate: false },
    { id: 'bus_east', route: 'terminal_east', progress: 0.58, speed: 0.014, ...e, stoppedAtGate: false },
  ];
}

export function stepGroundCrewAndBuses(
  workers: GroundCrewWorkerState[],
  buses: AirportShuttleBusState[],
  stands: StandState[],
  dayHour: number,
  rawDt: number,
  runwayHold = false,
): { workers: GroundCrewWorkerState[]; buses: AirportShuttleBusState[]; shift: WorkerShift } {
  const dt = Math.min(0.1, Math.max(0, rawDt));
  const shift = getShiftForHour(dayHour);
  const isNightSkeleton = shift === 'night_skeleton';

  // Deterministic patrol waypoints near each assigned aircraft stand (no random movement)
  const nextWorkers = workers.map((w, idx) => {
    const active = !isNightSkeleton || idx % 2 === 0;
    const stand = stands.find((s) => s.standId === w.assignedStandId);
    if (!stand || !active || dt <= 0) {
      return { ...w, active };
    }
    const isDocked = stand.phase === 'DOCKED_SERVICING' || stand.phase === 'BOARDING';
    const standBusy =
      stand.serviceOps.baggageActive ||
      stand.serviceOps.fuelActive ||
      stand.serviceOps.cateringActive;

    const side = idx % 2 === 0 ? 1 : -1;
    const routePts: Waypoint2D[] = isDocked
      ? [
          { x: stand.x + side * 14.5, z: stand.noseStopZ - 4 },
          { x: stand.x + side * 16.5, z: stand.noseStopZ + 12 },
          { x: stand.x + side * 15.2, z: stand.noseStopZ + 22 },
          { x: stand.x + side * 11.5, z: -31.5 },
        ]
      : [
          { x: stand.x - 4, z: -32.2 },
          { x: stand.x + 4, z: -32.2 },
        ];

    const speed = standBusy ? 0.085 : 0.045;
    const progress = (w.progress + dt * speed) % 1;
    const pose = sampleClosedLoop(routePts, progress);

    return {
      ...w,
      active,
      progress,
      x: pose.x,
      z: pose.z,
      yaw: pose.yaw,
      walkPhase: w.walkPhase + dt * (standBusy ? 9.5 : 5.5),
    };
  });

  // Shuttle buses hold safely whenever an aircraft is using the runway/taxiway/pushback route
  const nextBuses = buses.map((bus) => {
    if (runwayHold) {
      return { ...bus, stoppedAtGate: true };
    }
    const loop = bus.route === 'terminal_west' ? SHUTTLE_BUS_LOOP_WEST : SHUTTLE_BUS_LOOP_EAST;
    const inPickupStop = bus.progress > 0.14 && bus.progress < 0.17;
    const speedScale = isNightSkeleton ? 0.65 : 1.0;
    const progress = (bus.progress + dt * bus.speed * (inPickupStop ? 0.25 : 1) * speedScale) % 1;
    const pose = sampleClosedLoop(loop, progress);
    return {
      ...bus,
      progress,
      x: pose.x,
      z: pose.z,
      yaw: pose.yaw,
      stoppedAtGate: inPickupStop,
    };
  });

  return { workers: nextWorkers, buses: nextBuses, shift };
}
