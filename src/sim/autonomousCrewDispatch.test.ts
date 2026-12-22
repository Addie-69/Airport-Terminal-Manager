import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSimulationState } from './apronSimulation';
import { checkVehicleVsBuildings } from './aircraftTrafficController';
import {
  createAllCrewDispatchTracks,
  CREW_HOME_BAYS,
  dispatchCrewToStand,
  recallCrewToHome,
  stepCrewDispatch,
} from './autonomousCrewDispatch';
import {
  createInitialBaggageTugState,
  createInitialCateringTruckState,
  createInitialDeiceTruckState,
  createInitialFuelBowserState,
  createInitialPushbackTractorState,
  createInitialSnowPlowState,
} from './baggageTugPhysics';
import type { AutoDriveVehicleKind } from './autoVehicleDriver';
import type { CrewVehiclePose } from './autonomousCrewDispatch';

test('every crew vehicle dispatches smoothly to Stand 301 without hitting buildings and parks cleanly back home', () => {
  const sim = createInitialSimulationState();
  const stand = sim.stands[0];
  const tracks = createAllCrewDispatchTracks();

  const cases: Array<[AutoDriveVehicleKind, CrewVehiclePose]> = [
    ['baggage_tug', createInitialBaggageTugState()],
    ['fuel_bowser', createInitialFuelBowserState()],
    ['catering_truck', createInitialCateringTruckState()],
    ['pushback_tractor', createInitialPushbackTractorState()],
    ['deice_truck', createInitialDeiceTruckState()],
  ];

  for (const [kind, initialPose] of cases) {
    let track = dispatchCrewToStand(tracks[kind], initialPose, stand);
    let pose = { ...initialPose };
    let reachedStand = false;

    for (let i = 0; i < 650; i++) {
      const step = stepCrewDispatch(track, pose, 0.05, 1.0);
      track = step.track;
      pose = step.pose;
      assert.ok(Number.isFinite(pose.x) && Number.isFinite(pose.z), `${kind} NaN position`);
      assert.equal(
        checkVehicleVsBuildings(pose.x, pose.z, 1.2),
        null,
        `${kind} clipped building at (${pose.x.toFixed(1)}, ${pose.z.toFixed(1)})`,
      );
      if (step.arrivedAtStand) {
        reachedStand = true;
        break;
      }
    }
    assert.equal(reachedStand, true, `${kind} should reach Stand 301 cleanly`);
    assert.equal(track.phase, 'working');

    // Now recall cleanly back to its exact home bay
    track = recallCrewToHome(track, pose);
    let returnedHome = false;
    for (let i = 0; i < 650; i++) {
      const step = stepCrewDispatch(track, pose, 0.05, 1.0);
      track = step.track;
      pose = step.pose;
      assert.equal(checkVehicleVsBuildings(pose.x, pose.z, 1.2), null);
      if (step.arrivedAtHome) {
        returnedHome = true;
        break;
      }
    }
    assert.equal(returnedHome, true, `${kind} should park back home`);
    assert.equal(track.phase, 'parked');
    const home = CREW_HOME_BAYS[kind];
    assert.ok(Math.hypot(pose.x - home.x, pose.z - home.z) < 1.5, `${kind} parked accurately in bay`);
  }
});

test('snow plow sweeps runway continuously on dispatch and returns home on recall', () => {
  const sim = createInitialSimulationState();
  const tracks = createAllCrewDispatchTracks();
  let pose = createInitialSnowPlowState();
  let track = dispatchCrewToStand(tracks.snow_plow, pose, sim.stands[0]);
  assert.equal(track.phase, 'to_stand');

  let maxX = pose.x;
  for (let i = 0; i < 900; i++) {
    const step = stepCrewDispatch(track, pose, 0.05, 1.2);
    track = step.track;
    pose = step.pose;
    if (pose.x > maxX) maxX = pose.x;
  }
  assert.ok(maxX > 100, `snow plow should sweep across runway, maxX=${maxX}`);

  track = recallCrewToHome(track, pose);
  let returnedHome = false;
  for (let i = 0; i < 900; i++) {
    const step = stepCrewDispatch(track, pose, 0.05, 1.2);
    track = step.track;
    pose = step.pose;
    if (step.arrivedAtHome) {
      returnedHome = true;
      break;
    }
  }
  assert.equal(returnedHome, true);
  assert.equal(track.phase, 'parked');
});

test('hired crew speed multiplier makes AI ground trucks arrive faster', () => {
  const sim = createInitialSimulationState();
  const stand = sim.stands[0];
  const baseTracks = createAllCrewDispatchTracks();

  const runTicks = (speedMult: number) => {
    let track = dispatchCrewToStand(baseTracks.baggage_tug, createInitialBaggageTugState(), stand);
    let pose = createInitialBaggageTugState();
    for (let i = 1; i <= 600; i++) {
      const step = stepCrewDispatch(track, pose, 0.05, speedMult);
      track = step.track;
      pose = step.pose;
      if (step.arrivedAtStand) return i;
    }
    return 600;
  };

  assert.ok(runTicks(1.5) < runTicks(1.0));
});

test('all 5 crew trucks clear aircraft fuselage and engine danger colliders without stalling on Stands 301 and 302', async () => {
  const { getAircraftExclusionZones } = await import('./runwayAtcLogic');
  const { computeTrafficYieldFactor } = await import('./vehiclePhysicsLogic');
  const sim = createInitialSimulationState();
  const acObstacles = getAircraftExclusionZones(sim.stands).map((z) => ({
    id: z.id,
    x: z.x,
    z: z.z,
    radius: z.radius,
  }));

  const cases: Array<[AutoDriveVehicleKind, CrewVehiclePose]> = [
    ['baggage_tug', createInitialBaggageTugState()],
    ['fuel_bowser', createInitialFuelBowserState()],
    ['catering_truck', createInitialCateringTruckState()],
    ['pushback_tractor', createInitialPushbackTractorState()],
    ['deice_truck', createInitialDeiceTruckState()],
  ];

  for (const stand of [sim.stands[0], sim.stands[1]]) {
    for (const [kind, initialPose] of cases) {
      let track = dispatchCrewToStand(createAllCrewDispatchTracks()[kind], initialPose, stand);
      let pose = { ...initialPose };
      let reachedStand = false;

      for (let i = 0; i < 1400; i++) {
        const yFactor = computeTrafficYieldFactor(kind, pose.x, pose.z, pose.yaw, kind, acObstacles);
        const step = stepCrewDispatch(track, pose, 0.05, 1.0, yFactor);
        track = step.track;
        pose = step.pose;
        if (step.arrivedAtStand) {
          reachedStand = true;
          break;
        }
      }
      assert.equal(reachedStand, true, `${kind} stalled against aircraft collider heading to Stand ${stand.standId} (stuck at x=${pose.x.toFixed(1)}, z=${pose.z.toFixed(1)})`);

      track = recallCrewToHome(track, pose);
      let returnedHome = false;
      for (let i = 0; i < 1400; i++) {
        const yFactor = computeTrafficYieldFactor(kind, pose.x, pose.z, pose.yaw, kind, acObstacles);
        const step = stepCrewDispatch(track, pose, 0.05, 1.0, yFactor);
        track = step.track;
        pose = step.pose;
        if (step.arrivedAtHome) {
          returnedHome = true;
          break;
        }
      }
      assert.equal(returnedHome, true, `${kind} stalled against aircraft collider returning from Stand ${stand.standId} (stuck at x=${pose.x.toFixed(1)}, z=${pose.z.toFixed(1)})`);
    }
  }
});

test('all 5 ground trucks dispatched together to Stand 301 never deadlock or park on top of each other', async () => {
  const { getAircraftExclusionZones } = await import('./runwayAtcLogic');
  const { computeTrafficYieldFactor } = await import('./vehiclePhysicsLogic');
  const sim = createInitialSimulationState();
  const stand = sim.stands[0];
  const acObs = getAircraftExclusionZones(sim.stands).map((z) => ({
    id: z.id,
    x: z.x,
    z: z.z,
    radius: z.radius,
  }));

  const kinds: AutoDriveVehicleKind[] = [
    'baggage_tug',
    'fuel_bowser',
    'catering_truck',
    'deice_truck',
    'pushback_tractor',
  ];
  const initPoses: Record<AutoDriveVehicleKind, CrewVehiclePose> = {
    baggage_tug: createInitialBaggageTugState(),
    fuel_bowser: createInitialFuelBowserState(),
    catering_truck: createInitialCateringTruckState(),
    deice_truck: createInitialDeiceTruckState(),
    pushback_tractor: createInitialPushbackTractorState(),
    snow_plow: createInitialSnowPlowState(),
  };

  const baseTracks = createAllCrewDispatchTracks();
  const tracks = Object.fromEntries(
    kinds.map((k) => [k, dispatchCrewToStand(baseTracks[k], initPoses[k], stand)]),
  ) as Record<AutoDriveVehicleKind, ReturnType<typeof dispatchCrewToStand>>;
  const poses = { ...initPoses };
  const arrived = new Set<AutoDriveVehicleKind>();

  for (let i = 0; i < 1600 && arrived.size < kinds.length; i++) {
    const obstacles = [
      ...kinds.map((k) => ({ id: k, x: poses[k].x, z: poses[k].z, radius: k === 'fuel_bowser' ? 2.4 : 2.2 })),
      ...acObs,
    ];
    for (const k of kinds) {
      if (arrived.has(k)) continue;
      const yf = computeTrafficYieldFactor(k, poses[k].x, poses[k].z, poses[k].yaw, k, obstacles);
      const step = stepCrewDispatch(tracks[k], poses[k], 0.05, 1.0, yf);
      tracks[k] = step.track;
      poses[k] = step.pose;
      if (step.arrivedAtStand) arrived.add(k);
    }
  }

  for (const k of kinds) {
    assert.ok(arrived.has(k), `${k} did not arrive at Stand 301 during simultaneous dispatch (stuck at ${poses[k].x.toFixed(1)}, ${poses[k].z.toFixed(1)})`);
  }

  // Confirm generous spacing between all final parked stand spots (no overlaps!)
  for (let a = 0; a < kinds.length; a++) {
    for (let b = a + 1; b < kinds.length; b++) {
      const ka = kinds[a];
      const kb = kinds[b];
      const dist = Math.hypot(poses[ka].x - poses[kb].x, poses[ka].z - poses[kb].z);
      assert.ok(dist >= 5.5, `${ka} and ${kb} parked too close (${dist.toFixed(1)}m) at Stand 301`);
    }
  }
});
