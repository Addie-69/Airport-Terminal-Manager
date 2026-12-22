import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSimulationState, getStandAircraftCenterZ, stepApronSimulation } from './apronSimulation';
import { AutoDriveVehicleKind, getHomeTargetForVehicle } from './autoVehicleDriver';
import { createInitialPlayerPose, stepFirstPersonPlayer } from './firstPerson';
import { createInitialCareerState, getActiveMissionChecklist } from './groundOpsMissions';
import { getGuidedMissionObjective } from './missionGuide';
import { getHighwayCarPose } from './worldColliders';

test('missionGuide starts with Step 1 Connect Ground Power when stand is fresh', () => {
  const sim = createInitialSimulationState();
  const career = createInitialCareerState();
  const stand = sim.stands.find((s) => s.standId === career.activeStandId)!;
  const checklist = getActiveMissionChecklist(stand, career);
  const obj = getGuidedMissionObjective(stand, checklist, false);

  assert.equal(obj.key, 'gpu');
  assert.equal(obj.stepNumber, 1);
  assert.equal(obj.totalSteps, 5);
  assert.equal(obj.ctaLabel, 'Connect GPU');
  assert.ok(obj.rewardMoney > 0);
  assert.ok(obj.worldTarget.z !== 0);
});

test('missionGuide includes De-Ice step in winter snow conditions before Pushback', () => {
  const sim = createInitialSimulationState();
  const career = createInitialCareerState();
  const stand = sim.stands.find((s) => s.standId === career.activeStandId)!;
  stand.serviceOps.gpuConnected = true;
  stand.serviceOps.baggageProgress = 1;
  stand.serviceOps.fuelProgress = 1;
  stand.serviceOps.cateringProgress = 1;
  stand.serviceOps.deiceProgress = 0;

  const checklist = getActiveMissionChecklist(stand, career);
  const obj = getGuidedMissionObjective(stand, checklist, true);

  assert.equal(obj.key, 'deice');
  assert.equal(obj.stepNumber, 5);
  assert.equal(obj.totalSteps, 6);
  assert.equal(obj.ctaLabel, 'Dispatch De-Ice Crew');
});

test('missionGuide advances to Pushback once De-Ice is finished', () => {
  const sim = createInitialSimulationState();
  const career = createInitialCareerState();
  const stand = sim.stands.find((s) => s.standId === career.activeStandId)!;
  stand.serviceOps.gpuConnected = true;
  stand.serviceOps.baggageProgress = 1;
  stand.serviceOps.fuelProgress = 1;
  stand.serviceOps.cateringProgress = 1;
  stand.serviceOps.deiceProgress = 1;

  const checklist = getActiveMissionChecklist(stand, career);
  const obj = getGuidedMissionObjective(stand, checklist, true);

  assert.equal(obj.key, 'pushback');
  assert.equal(obj.stepNumber, 6);
  assert.equal(obj.totalSteps, 6);
});

test('missionGuide shows active progress message when baggage tug is loading', () => {
  const sim = createInitialSimulationState();
  const career = createInitialCareerState();
  const stand = sim.stands.find((s) => s.standId === career.activeStandId)!;
  stand.serviceOps.gpuConnected = true;
  stand.serviceOps.baggageActive = true;
  stand.serviceOps.baggageProgress = 0.42;

  const checklist = getActiveMissionChecklist(stand, career);
  const obj = getGuidedMissionObjective(stand, checklist, false);

  assert.equal(obj.key, 'baggage');
  assert.equal(obj.isActive, true);
  assert.match(obj.ctaLabel, /42%/);
});

test('player can walk freely under parked aircraft wings and belly', () => {
  const sim = createInitialSimulationState();
  const stand = sim.stands.find((s) => s.standId === '301')!;
  const centerZ = getStandAircraftCenterZ(stand);
  // Start on starboard side under wing and walk straight across beneath the fuselage belly to port side
  let pose = {
    ...createInitialPlayerPose(),
    x: stand.x + 8.5,
    y: 1.72,
    z: centerZ - 1.5,
    yaw: Math.PI / 2, // faces -X straight underneath fuselage belly
    pitch: 0,
  };
  for (let i = 0; i < 40; i++) {
    pose = stepFirstPersonPlayer(
      pose,
      { forward: true, backward: false, left: false, right: false, sprint: false, jump: false },
      sim,
      0.05,
    );
  }
  assert.ok(pose.x < stand.x + 1.0, `Expected player to walk under belly past centerline, got x=${pose.x.toFixed(2)} (stand.x=${stand.x})`);
});

test('highway cars maintain constant spacing per lane without passing through each other', () => {
  const t0a = getHighwayCarPose(0, 0);
  const t0b = getHighwayCarPose(2, 0);
  const t1a = getHighwayCarPose(0, 15.5);
  const t1b = getHighwayCarPose(2, 15.5);
  const dx0 = ((t0b.x - t0a.x) % 520 + 520) % 520;
  const dx1 = ((t1b.x - t1a.x) % 520 + 520) % 520;
  assert.ok(Math.abs(dx0 - dx1) < 0.05);
});

test('legacy taxiAircraft stays off-route and shuttle buses avoid stands', () => {
  let sim = createInitialSimulationState();
  sim = stepApronSimulation(sim, 2.0);
  assert.ok(sim.taxiAircraft.x < -500);
  // Buses stay outside parked aircraft stand zones (|x| <= 142, z in 50.5..56.5 or clear perimeter)
  for (const bus of sim.shuttleBuses) {
    assert.ok(Number.isFinite(bus.x) && Number.isFinite(bus.z));
    assert.ok(bus.z >= 49.5 && bus.z <= 57.5);
  }
});

test('every drivable vehicle has a distinct valid home parking bay', () => {
  const kinds: AutoDriveVehicleKind[] = [
    'baggage_tug',
    'fuel_bowser',
    'catering_truck',
    'pushback_tractor',
    'snow_plow',
    'deice_truck',
  ];
  const seen = new Set<string>();
  for (const kind of kinds) {
    const home = getHomeTargetForVehicle(kind);
    assert.ok(Number.isFinite(home.x) && Number.isFinite(home.z));
    const key = `${home.x},${home.z}`;
    assert.ok(!seen.has(key), `duplicate home bay for ${kind}`);
    seen.add(key);
  }
});

test('stand returning cycle keeps gate open and jetway retracted before next plane arrives', () => {
  let sim = createInitialSimulationState();
  sim = {
    ...sim,
    stands: sim.stands.map((s) =>
      s.standId === '304'
        ? { ...s, phase: 'RETURNING' as const, phaseProgress: 0.1 }
        : s,
    ),
  };
  const next = stepApronSimulation(sim, 0.5);
  const st = next.stands.find((s) => s.standId === '304')!;
  assert.equal(st.phase, 'RETURNING');
  assert.ok(st.phaseProgress < 0.42);
  assert.equal(st.jetwayExtension, 0);
});
