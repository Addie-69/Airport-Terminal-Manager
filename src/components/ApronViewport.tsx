import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  applyAirportSwitch,
  ApronSimulationState,
  CAMERA_PRESETS,
  CameraPresetId,
  clearRunwaySnow,
  completeStandSafetyCheck,
  disconnectStandEquipment,
  formatPhaseLabel,
  getDefaultHourForTimeOfDay,
  getStandAircraftCenterZ,
  setSeasonAndWeather,
  startStandBaggageOps,
  startStandCateringOps,
  startStandDeiceOps,
  startStandFuelOps,
  startStandLavatoryOps,
  startStandWaterOps,
  stepApronSimulation,
  TimeOfDayId,
  toggleStandGpu,
  triggerStandPushback,
  WeatherId,
} from '../sim/apronSimulation';
import {
  AutoDrivePhase,
  AutoDriveRecoveryState,
  AutoDriveVehicleKind,
  createAutoDriveRecoveryState,
} from '../sim/autoVehicleDriver';
import {
  createAllCrewDispatchTracks,
  CrewDispatchPhase,
  dispatchCrewToStand,
  recallCrewToHome,
  stepCrewDispatch,
} from '../sim/autonomousCrewDispatch';
import {
  computeStandAircraftPose,
  getAircraftExclusionZones,
  getSingleRunwayOwner,
  isRunwaySafetyHoldActive,
} from '../sim/runwayAtcLogic';
import {
  createDefaultFleetState,
  FleetProgressionState,
  getCrewServiceSpeedMultiplier,
} from '../sim/fleetAndCrew';
import {
  BaggageTugInput,
  createInitialBaggageTugState,
  createInitialCateringTruckState,
  createInitialDeiceTruckState,
  createInitialFuelBowserState,
  createInitialPushbackTractorState,
  createInitialSnowPlowState,
  getSpecForVehicleKind,
  IndicatorState,
  ManualGear,
  repairAndRefuelVehicle,
  stepBaggageTug,
  stepGroundVehicle,
  toggleTugTrailerCoupling,
} from '../sim/baggageTugPhysics';
import { AudioMixerSettings } from '../audio/audioSettings';
import { GraphicsQuality } from '../sim/saveSystem';
import { buildCountryAirportDecor } from '../three/builders/countryDecorBuilder';
import { buildTerminalInteriorAndHeritage } from '../three/builders/terminalInteriorAndHeritageBuilder';
import { buildDrivableCateringTruck } from '../three/builders/cateringTruckBuilder';
import {
  getAirportById,
  getRoadTractionForWeather,
  SeasonId,
} from '../sim/worldAirports';
import {
  applyLookDelta,
  CameraMode,
  createInitialPlayerPose,
  EYE_HEIGHT,
  PlayerInputState,
  stepFirstPersonPlayer,
  WorldInteractionTarget,
} from '../sim/firstPerson';
import {
  checkAircraftVsVehicle,
  checkVehicleVsBuildings,
} from '../sim/aircraftTrafficController';
import {
  buildDrivableVehicleColliderList,
  DynamicCircleCollider,
  fillDynamicVehicleColliders,
} from '../sim/worldColliders';
import {
  getStandServiceZones,
  MissionStepKey,
} from '../sim/groundOpsMissions';
import { ApronAudioEngine } from '../audio/apronAudio';
import { createAtmosphereRig } from '../three/atmosphere';
import { AircraftController, buildAircraft } from '../three/builders/aircraftBuilder';
import {
  buildDrivableBaggageTug,
  buildDrivableFuelBowser,
  buildDrivablePushbackTractor,
  buildGseFleet,
  buildPushbackTractor,
} from '../three/builders/gseBuilder';
import { buildJetway, JetwayController } from '../three/builders/jetwayBuilder';
import {
  buildStandServiceRig,
  StandServiceRigHandle,
} from '../three/builders/standServiceRigBuilder';
import { buildNpcAndShuttleFleet } from '../three/builders/npcAndBusBuilder';
import {
  buildDrivableDeiceTruck,
  buildDrivableSnowPlow,
  buildSnowBlanketSystem,
  buildTyreTracksPool,
} from '../three/builders/snowAndWinterBuilder';
import { buildTerminalComplex } from '../three/builders/terminalBuilder';
import { buildTowerAndApronEnvironment } from '../three/builders/towerAndApronBuilder';
import { buildLowPolyCityAndAirportUpgrades } from '../three/builders/lowPolyCityBuilder';
import { buildAirportRichScenery } from '../three/builders/airportRichSceneryBuilder';
import {
  computeTrafficYieldFactor,
  createVehicleSuspensionState,
  getGroundGripFactor,
  stepVehicleSuspension,
} from '../sim/vehiclePhysicsLogic';
import { buildDistantMountainRange } from '../three/builders/distantMountainsBuilder';
import { buildMissionBeacon } from '../three/builders/missionBeaconBuilder';
import { getStandTargetForGuidedStep, GuidedStepKey } from '../sim/missionGuide';
import { createAirportMaterials } from '../three/materials';
import { VirtualControlState } from './MobileTouchControls';

import { VehicleCameraMode, VehicleControlActions, VehicleTelemetryFull } from './VehicleDashboard';

export interface TugTelemetry {
  speedKmh: number;
  gear: 'D' | 'N' | 'R';
  braking: boolean;
}

export type ExtendedServiceKey = 'water' | 'lavatory' | 'deice' | 'safety' | 'disconnect';

export interface ViewportImperativeApi {
  setCameraPreset: (preset: CameraPresetId) => void;
  setTimeOfDay: (mode: TimeOfDayId) => void;
  toggleDayCycleAuto: () => void;
  setWeather: (weather: WeatherId) => void;
  setSeason: (season: SeasonId) => void;
  switchAirport: (airportId: string, seasonOverride?: SeasonId) => void;
  setMuted: (muted: boolean) => void;
  setAudioMixer: (mixer: AudioMixerSettings) => void;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  setFpsTarget: (fps: 30 | 60) => void;
  setCameraSensitivity: (sensitivity: number) => void;
  playAudioCue: (cue: 'step' | 'complete' | 'hitch') => void;
  setVirtualInput: (input: VirtualControlState) => void;
  setCameraMode: (mode: CameraMode) => void;
  triggerInteraction: () => void;
  performMissionAction: (step: MissionStepKey, standId: '301' | '302' | '303' | '304') => void;
  performExtendedService: (step: ExtendedServiceKey, standId: '301' | '302' | '303' | '304') => void;
  dispatchCrewVehicle: (kind: AutoDriveVehicleKind) => void;
  syncExternalState: (updater: (prev: ApronSimulationState) => ApronSimulationState) => void;
  finishIntroToFirstPerson: () => void;
  getAverageVehicleHealth: () => number;
  vehicleActions: VehicleControlActions;
}

interface ApronViewportProps {
  initialState: ApronSimulationState;
  initialMixer?: AudioMixerSettings;
  initialQuality?: GraphicsQuality;
  initialFpsTarget?: 30 | 60;
  initialCameraSensitivity?: number;
  fleet?: FleetProgressionState;
  titleMode?: boolean;
  introActive?: boolean;
  onIntroShot?: (shotIndex: number, progress: number) => void;
  onIntroComplete?: () => void;
  onSafetyIncident?: (reason: string) => void;
  onSimSnapshot: (state: ApronSimulationState) => void;
  onCameraModeChange: (mode: CameraMode) => void;
  onTargetChange: (target: WorldInteractionTarget | null) => void;
  onTugTelemetry: (telemetry: TugTelemetry) => void;
  onVehicleTelemetry?: (telemetry: VehicleTelemetryFull) => void;
  onInteractionFeedback: (message: string | null) => void;
  onRunwaySnowCleared?: () => void;
  onOpenFleetNeeded?: () => void;
  onBindApi: (api: ViewportImperativeApi) => void;
}

const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _chaseLookCurr = new THREE.Vector3();
const _moveForward = new THREE.Vector3();
const _moveRight = new THREE.Vector3();
const _rayMouse = new THREE.Vector2();
const _centerNdc = new THREE.Vector2(0, 0);

const TIME_ORDER: TimeOfDayId[] = ['morning', 'dusk', 'overcast', 'night'];
const TIME_LABELS: Record<TimeOfDayId, string> = {
  morning: 'Morning Clear',
  dusk: 'Golden Dusk',
  overcast: 'Overcast',
  night: 'Night Ops',
};

const INTRO_SHOT_PATHS: Array<{
  from: [number, number, number];
  to: [number, number, number];
  lookFrom: [number, number, number];
  lookTo: [number, number, number];
}> = [
  { from: [-104, 48, 140], to: [72, 36, 134], lookFrom: [-8, 8, 8], lookTo: [8, 8, 8] },
  { from: [-126, 26, 232], to: [42, 22, 218], lookFrom: [-16, 4, 190], lookTo: [22, 5, 190] },
  { from: [-62, 16, 62], to: [22, 13, 54], lookFrom: [-28, 3, 22], lookTo: [6, 3, 20] },
  { from: [-54, 7.5, 48], to: [-42, 3.0, 26], lookFrom: [-42, 3.5, -18], lookTo: [-42, 2.8, -22] },
  { from: [-42, 2.2, 22], to: [-42, 1.82, 14], lookFrom: [-42, 3.0, -24], lookTo: [-42, 2.7, -26] },
];

function detectSoftwareWebGl(): boolean {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

export const ApronViewport: React.FC<ApronViewportProps> = ({
  initialState,
  initialMixer,
  initialQuality = 'medium',
  initialFpsTarget = 60,
  initialCameraSensitivity = 1.0,
  fleet,
  titleMode = false,
  introActive = false,
  onIntroShot,
  onIntroComplete,
  onSafetyIncident,
  onSimSnapshot,
  onCameraModeChange,
  onTargetChange,
  onTugTelemetry,
  onVehicleTelemetry,
  onInteractionFeedback,
  onRunwaySnowCleared,
  onOpenFleetNeeded,
  onBindApi,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const simStateRef = useRef<ApronSimulationState>(initialState);
  const snapshotCbRef = useRef(onSimSnapshot);
  const modeCbRef = useRef(onCameraModeChange);
  const targetCbRef = useRef(onTargetChange);
  const tugTelemetryCbRef = useRef(onTugTelemetry);
  const vehicleTelemetryCbRef = useRef(onVehicleTelemetry);
  const feedbackCbRef = useRef(onInteractionFeedback);
  const runwayClearCbRef = useRef(onRunwaySnowCleared);
  const openFleetCbRef = useRef(onOpenFleetNeeded);
  const bindApiCbRef = useRef(onBindApi);
  const titleModeRef = useRef(titleMode);
  const introActiveRef = useRef(introActive);
  const introShotCbRef = useRef(onIntroShot);
  const introCompleteCbRef = useRef(onIntroComplete);
  const safetyIncidentCbRef = useRef(onSafetyIncident);
  const initialMixerRef = useRef(initialMixer);
  const initialQualityRef = useRef<GraphicsQuality>(initialQuality);
  const fleetRef = useRef<FleetProgressionState>(fleet ?? createDefaultFleetState());
  const cameraSensitivityRef = useRef<number>(Math.max(0.3, Math.min(2.0, initialCameraSensitivity)));
  const virtualInputRef = useRef<VirtualControlState>({
    moveX: 0,
    moveY: 0,
    brakeOrJump: false,
    sprintOrReverse: false,
  });
  const [contextLost, setContextLost] = useState(false);

  snapshotCbRef.current = onSimSnapshot;
  modeCbRef.current = onCameraModeChange;
  targetCbRef.current = onTargetChange;
  tugTelemetryCbRef.current = onTugTelemetry;
  vehicleTelemetryCbRef.current = onVehicleTelemetry;
  feedbackCbRef.current = onInteractionFeedback;
  runwayClearCbRef.current = onRunwaySnowCleared;
  openFleetCbRef.current = onOpenFleetNeeded;
  fleetRef.current = fleet ?? createDefaultFleetState();
  bindApiCbRef.current = onBindApi;
  titleModeRef.current = titleMode;
  introActiveRef.current = introActive;
  introShotCbRef.current = onIntroShot;
  introCompleteCbRef.current = onIntroComplete;
  safetyIncidentCbRef.current = onSafetyIncident;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGl();
    const isMobileTouch =
      window.matchMedia?.('(pointer: coarse)').matches || window.innerHeight <= 520;
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isMobileTouch,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobileTouch ? 1.0 : 1.25),
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobileTouch;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();

    // Studio IBL environment map for authentic metallic & glass reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const initialPreset = CAMERA_PRESETS[simStateRef.current.activeCamera];
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.4, 3000);
    camera.position.set(...initialPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.55 * cameraSensitivityRef.current;
    controls.panSpeed = 0.75;
    controls.zoomSpeed = 0.85;
    controls.minDistance = 12;
    controls.maxDistance = 320;
    controls.maxPolarAngle = Math.PI / 2 - 0.025;
    controls.update();

    let camTransitionActive = false;
    _camPosTarget.set(...initialPreset.position);
    _camLookTarget.set(...initialPreset.target);

    controls.addEventListener('start', () => {
      camTransitionActive = false;
    });

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const materials = createAirportMaterials(maxAniso, isSoftwareGl);
    const atmosphere = createAtmosphereRig(scene, renderer, materials, isSoftwareGl);

    // 1. Apron Tarmac, Taxiway, ATC Tower, Floodlights & Horizon
    const apronEnv = buildTowerAndApronEnvironment(
      simStateRef.current.stands,
      materials,
      maxAniso,
      isSoftwareGl,
    );
    scene.add(apronEnv.group);

    // 1b. Low-Poly Surrounding City, Expressway Commuter Cars & Airport Upgrades
    const lowPolyCity = buildLowPolyCityAndAirportUpgrades(materials);
    scene.add(lowPolyCity.group);
    const richScenery = buildAirportRichScenery(materials);
    scene.add(richScenery.group);
    richScenery.setSnowCover(simStateRef.current.snowAccumulation);

    // 1c. 360° Layered Snow-Capped Alpine Mountain Range & Foothill Forests
    const distantMountains = buildDistantMountainRange(
      maxAniso,
      simStateRef.current.snowAccumulation,
    );
    scene.add(distantMountains.group);

    // 1d. Floating 3D Mission Target Beacon (shows players exactly where to go)
    const missionBeacon = buildMissionBeacon();
    scene.add(missionBeacon.group);

    // 2. Terminal 3 Concourse, Country-Specific Architectural Decor & Live VDGS Displays
    const terminal = buildTerminalComplex(
      simStateRef.current.stands,
      materials,
      maxAniso,
    );
    scene.add(terminal.group);

    const countryDecor = buildCountryAirportDecor();
    scene.add(countryDecor.group);
    const terminalInterior = buildTerminalInteriorAndHeritage();
    scene.add(terminalInterior.group);

    // 3. Jetways, Parked Aircraft, Stand Service Rigs & Pushback Tugs per Stand
    const jetways = new Map<string, JetwayController>();
    const standAircraft = new Map<string, AircraftController>();
    const standServiceRigs = new Map<string, StandServiceRigHandle>();
    const pushbackTugs = new Map<string, ReturnType<typeof buildPushbackTractor>>();
    const interactables: THREE.Object3D[] = [
      ...apronEnv.interactiveProxies,
      ...terminal.interactiveProxies,
    ];

    const initialUnlockedPlanes = Math.max(1, fleetRef.current.unlockedPlaneCount);
    for (let standIdx = 0; standIdx < simStateRef.current.stands.length; standIdx++) {
      const stand = simStateRef.current.stands[standIdx];
      const standUnlocked = standIdx < initialUnlockedPlanes;
      const ac = buildAircraft(
        {
          type: stand.aircraftType,
          airlineZh: stand.airlineZh,
          airlineEn: stand.airlineEn,
          registration: stand.registration,
          accentColor: stand.liveryAccent,
          secondaryColor: stand.liverySecondary,
          liveryPattern: stand.liveryPattern,
          logoMotif: stand.logoMotif,
          standId: stand.standId,
        },
        materials,
        maxAniso,
      );
      ac.group.position.set(stand.x, 0, getStandAircraftCenterZ(stand));
      ac.group.visible = standUnlocked;
      ac.setSnowCover?.(simStateRef.current.snowAccumulation);
      scene.add(ac.group);
      standAircraft.set(stand.standId, ac);
      interactables.push(ac.hitProxy);
      (ac as AircraftController & { __acKey?: string }).__acKey = `${stand.aircraftType}:${stand.registration}:${stand.airlineId ?? ''}:${stand.liveryPattern ?? ''}`;

      const jw = buildJetway(
        {
          standX: stand.x,
          pierZ: -36.5,
          doorOffsetX: ac.doorL1Local.x,
          doorZ: ac.group.position.z + ac.doorL1Local.z,
          doorHeight: ac.doorL1Local.y,
          hasDualArm: stand.hasDualJetway,
        },
        materials,
      );
      jw.setExtension(standUnlocked ? stand.jetwayExtension : 0);
      scene.add(jw.group);
      jetways.set(stand.standId, jw);

      const serviceRig = buildStandServiceRig(stand, materials);
      serviceRig.group.visible = standUnlocked;
      scene.add(serviceRig.group);
      if (standUnlocked) {
        serviceRig.sync(
          stand,
          simStateRef.current.simTime,
          simStateRef.current.missionStandId === stand.standId,
        );
      }
      standServiceRigs.set(stand.standId, serviceRig);
      interactables.push(...serviceRig.interactiveProxies);

      const tug = buildPushbackTractor(materials);
      tug.group.visible = false;
      scene.add(tug.group);
      pushbackTugs.set(stand.standId, tug);
    }

    // 4. Live Taxiing Aircraft on Taxiway A3
    const taxiPlane = buildAircraft(
      {
        type: 'GLOBAL7500',
        airlineZh: 'MRS',
        airlineEn: 'MURSAL AIRLINES',
        registration: 'MR-B301',
        accentColor: '#7e22ce',
        secondaryColor: '#f59e0b',
        liveryPattern: 'royal_stripe',
        logoMotif: 'royal_crown',
      },
      materials,
      maxAniso,
    );
    taxiPlane.group.position.set(
      simStateRef.current.taxiAircraft.x,
      0,
      simStateRef.current.taxiAircraft.z,
    );
    taxiPlane.group.rotation.y = simStateRef.current.taxiAircraft.yaw;
    taxiPlane.group.visible = false;
    scene.add(taxiPlane.group);

    // 5. Animated Ground Support Fleet & Player-Drivable Vehicles
    const gseFleet = buildGseFleet(materials, maxAniso);
    scene.add(gseFleet.group);
    interactables.push(...gseFleet.interactiveProxies);

    const drivableTug = buildDrivableBaggageTug(materials);
    let tugState = createInitialBaggageTugState();
    drivableTug.sync(tugState, 0);
    scene.add(drivableTug.group);
    interactables.push(drivableTug.interactiveProxy);

    const drivableFuel = buildDrivableFuelBowser(materials, maxAniso);
    let fuelState = createInitialFuelBowserState();
    drivableFuel.sync(fuelState, 0);
    scene.add(drivableFuel.group);
    interactables.push(drivableFuel.interactiveProxy);

    const drivablePushback = buildDrivablePushbackTractor(materials);
    let pushbackState = createInitialPushbackTractorState();
    drivablePushback.sync(pushbackState, 0);
    scene.add(drivablePushback.group);
    interactables.push(drivablePushback.interactiveProxy);

    // 6. Winter Snow Blanket, Tyre Tracks, Snow Plow, De-Icing Truck, Autonomous Flights & NPCs
    const snowBlanket = buildSnowBlanketSystem();
    snowBlanket.updateSnow(simStateRef.current.snowAccumulation, simStateRef.current.runwaySnowCover);
    scene.add(snowBlanket.group);

    const tyreTracks = buildTyreTracksPool();
    scene.add(tyreTracks.mesh);
    let lastTrackX = -999;
    let lastTrackZ = -999;

    const drivablePlow = buildDrivableSnowPlow(materials);
    let plowState = createInitialSnowPlowState();
    drivablePlow.sync(plowState, 0);
    scene.add(drivablePlow.group);
    interactables.push(drivablePlow.interactiveProxy);

    const drivableDeice = buildDrivableDeiceTruck(materials);
    let deiceState = createInitialDeiceTruckState();
    drivableDeice.sync(deiceState, 0, false);
    scene.add(drivableDeice.group);
    interactables.push(drivableDeice.interactiveProxy);

    const drivableCatering = buildDrivableCateringTruck(materials);
    let cateringState = createInitialCateringTruckState();
    drivableCatering.sync(cateringState, 0, 0);
    scene.add(drivableCatering.group);
    interactables.push(drivableCatering.interactiveProxy);

    const npcAndBuses = buildNpcAndShuttleFleet(
      simStateRef.current.workers,
      simStateRef.current.shuttleBuses,
      materials,
    );
    npcAndBuses.sync(simStateRef.current.workers, []);
    scene.add(npcAndBuses.group);

    // Autonomous approaching/landing/takeoff flight aircraft models
    const autoAircraftMeshes: AircraftController[] = [
      buildAircraft(
        {
          type: 'G650',
          airlineZh: 'SMR',
          airlineEn: 'SAMIR AIR',
          registration: 'SM-J201',
          accentColor: '#ea580c',
          secondaryColor: '#0f172a',
          liveryPattern: 'diagonal_tail',
          logoMotif: 'apex_falcon',
        },
        materials,
        maxAniso,
      ),
      buildAircraft(
        {
          type: 'A320',
          airlineZh: 'AHN',
          airlineEn: 'AAHAN AIRWAYS',
          registration: 'AH-P102',
          accentColor: '#0891b2',
          secondaryColor: '#e0f2fe',
          liveryPattern: 'horizon_wave',
          logoMotif: 'twin_star',
        },
        materials,
        maxAniso,
      ),
    ];
    for (const ac of autoAircraftMeshes) {
      ac.group.visible = false;
      scene.add(ac.group);
    }

    // Apply initial airport palette, country-style architectural decor & banner
    const initialAirport = getAirportById(simStateRef.current.currentAirportId);
    apronEnv.applyAirportPalette(initialAirport.palette);
    terminal.updateTerminalAirport(initialAirport);
    countryDecor.setCountry(initialAirport.country);
    terminalInterior.setCountry(initialAirport.country);

    // Web Audio engine for cold-weather ambient music, engines, announcements & chimes
    const audioEngine = new ApronAudioEngine();
    if (initialMixerRef.current) {
      audioEngine.setMixer(initialMixerRef.current);
    }

    const applyQuality = (q: GraphicsQuality) => {
      if (isSoftwareGl) return;
      if (q === 'low') {
        renderer.setPixelRatio(1);
        renderer.shadowMap.enabled = false;
      } else if (q === 'medium') {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobileTouch ? 1.0 : 1.25));
        renderer.shadowMap.enabled = !isMobileTouch;
        renderer.shadowMap.type = THREE.PCFShadowMap;
      } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }
      renderer.shadowMap.needsUpdate = true;
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    };
    applyQuality(initialQualityRef.current);

    // Apply initial atmosphere lighting, snow blanket & foliage snow frosting
    let lastTimeOfDay: TimeOfDayId = simStateRef.current.timeOfDay;
    let lastWeather: WeatherId = simStateRef.current.weather;
    let lastSnowPushMs = 0;
    let plowBonusAwardedForWave = false;
    let introElapsed = 0;
    let lastReportedIntroShot = -1;
    let lastIntroPushMs = 0;
    let lastVehicleIncidentMs = 0;
    let shadowFrameCounter = 0;
    const _dynamicColliders: DynamicCircleCollider[] = [];
    // Pure AI Airport Manager dispatch tracks: guaranteed collision-free corridor routing
    const crewTracks = createAllCrewDispatchTracks();
    const autoDrivePhase: Record<AutoDriveVehicleKind, AutoDrivePhase> = {
      baggage_tug: 'off',
      fuel_bowser: 'off',
      catering_truck: 'off',
      pushback_tractor: 'off',
      snow_plow: 'off',
      deice_truck: 'off',
    };
    const autoDriveRecovery: Record<AutoDriveVehicleKind, AutoDriveRecoveryState> = {
      baggage_tug: createAutoDriveRecoveryState(),
      fuel_bowser: createAutoDriveRecoveryState(),
      catering_truck: createAutoDriveRecoveryState(),
      pushback_tractor: createAutoDriveRecoveryState(),
      snow_plow: createAutoDriveRecoveryState(),
      deice_truck: createAutoDriveRecoveryState(),
    };
    void autoDriveRecovery;
    const suspStates = {
      baggage_tug: createVehicleSuspensionState(),
      fuel_bowser: createVehicleSuspensionState(),
      catering_truck: createVehicleSuspensionState(),
      pushback_tractor: createVehicleSuspensionState(),
      snow_plow: createVehicleSuspensionState(),
      deice_truck: createVehicleSuspensionState(),
    };
    const tripDist = {
      baggage_tug: 0,
      fuel_bowser: 0,
      catering_truck: 0,
      pushback_tractor: 0,
      snow_plow: 0,
      deice_truck: 0,
    };
    const syncLegacyPhaseString = () => {
      const mapPhase = (p: CrewDispatchPhase): AutoDrivePhase =>
        p === 'to_stand' ? 'to_stand' : p === 'to_home' ? 'to_home' : 'off';
      autoDrivePhase.baggage_tug = mapPhase(crewTracks.baggage_tug.phase);
      autoDrivePhase.fuel_bowser = mapPhase(crewTracks.fuel_bowser.phase);
      autoDrivePhase.catering_truck = mapPhase(crewTracks.catering_truck.phase);
      autoDrivePhase.pushback_tractor = mapPhase(crewTracks.pushback_tractor.phase);
      autoDrivePhase.snow_plow = mapPhase(crewTracks.snow_plow.phase);
      autoDrivePhase.deice_truck = mapPhase(crewTracks.deice_truck.phase);
    };
    const prevOpsByStand = new Map<
      '301' | '302' | '303' | '304',
      {
        phase: string;
        baggageProgress: number;
        fuelProgress: number;
        cateringProgress: number;
        deiceProgress: number;
      }
    >();
    for (const st of simStateRef.current.stands) {
      prevOpsByStand.set(st.standId, {
        phase: st.phase,
        baggageProgress: st.serviceOps.baggageProgress,
        fuelProgress: st.serviceOps.fuelProgress,
        cateringProgress: st.serviceOps.cateringProgress,
        deiceProgress: st.serviceOps.deiceProgress,
      });
    }
    let plowPassIndex = 0;
    atmosphere.applyAtmosphere(
      lastTimeOfDay,
      lastWeather,
      apronEnv.floodSpotLights,
      simStateRef.current.snowAccumulation,
      initialAirport.palette.hillColor,
    );
    snowBlanket.updateSnow(simStateRef.current.snowAccumulation, simStateRef.current.runwaySnowCover);
    apronEnv.applySnowFoliage(simStateRef.current.snowAccumulation);
    distantMountains.applyPaletteAndSnow(initialAirport.palette, simStateRef.current.snowAccumulation);
    standAircraft.forEach((ac) => ac.setSnowCover?.(simStateRef.current.snowAccumulation));

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // First-Person, Tug Driving & World Interaction State
    let cameraMode: CameraMode = 'orbit';
    let playerPose = createInitialPlayerPose();
    let activeTarget: WorldInteractionTarget | null = null;
    let feedbackTimer = 0;
    let isDraggingLook = false;
    let chaseOrbitYaw = 0.22;
    let chaseOrbitHeight = 5.4;
    let lastDragPos = { x: 0, y: 0 };
    let pointerDownPos = { x: 0, y: 0 };

    let lastPushReminderMs = 0;

    document.body.dataset.cameraMode = 'orbit';
    document.body.dataset.fpTarget = '';
    document.body.dataset.timeOfDay = lastTimeOfDay;
    document.body.dataset.weather = lastWeather;
    document.body.dataset.dayCycleAuto = String(simStateRef.current.dayCycleAuto);
    document.body.dataset.audioMuted = 'false';
    document.body.dataset.playerPos = `${playerPose.x.toFixed(1)},${playerPose.z.toFixed(1)}`;
    document.body.dataset.tugPos = `${tugState.x.toFixed(1)},${tugState.z.toFixed(1)}`;
    document.body.dataset.fuelPos = `${fuelState.x.toFixed(1)},${fuelState.z.toFixed(1)}`;
    document.body.dataset.pushbackPos = `${pushbackState.x.toFixed(1)},${pushbackState.z.toFixed(1)}`;
    document.body.dataset.tugSpeed = '0';

    const emitFeedback = (msg: string) => {
      window.clearTimeout(feedbackTimer);
      feedbackCbRef.current(msg);
      feedbackTimer = window.setTimeout(() => {
        feedbackCbRef.current(null);
      }, 2800);
    };

    const setActiveTarget = (nextTarget: WorldInteractionTarget | null) => {
      const sameId = activeTarget?.id === nextTarget?.id;
      const sameLabel = activeTarget?.actionLabel === nextTarget?.actionLabel;
      if (sameId && sameLabel) return;
      activeTarget = nextTarget;
      document.body.dataset.fpTarget = nextTarget?.id ?? '';
      targetCbRef.current(nextTarget);
    };

    document.body.dataset.airport = initialAirport.id;
    document.body.dataset.season = simStateRef.current.season;
    document.body.dataset.snow = simStateRef.current.snowAccumulation.toFixed(2);
    document.body.dataset.tempC = String(simStateRef.current.temperatureC);
    document.body.dataset.runwaySnow = simStateRef.current.runwaySnowCover.toFixed(2);
    document.body.dataset.shift = simStateRef.current.currentShift;
    document.body.dataset.autoFlights = simStateRef.current.autonomousFlights.map((f) => f.state).join(',');

    let vehicleCamMode: VehicleCameraMode = 'chase';

    const isDrivingMode = (m: CameraMode) =>
      m === 'driveTug' ||
      m === 'driveFuel' ||
      m === 'drivePushback' ||
      m === 'drivePlow' ||
      m === 'driveDeice' ||
      m === 'driveCatering';

    const getActiveVehiclePose = (m: CameraMode) => {
      if (m === 'driveFuel') return fuelState;
      if (m === 'drivePushback') return pushbackState;
      if (m === 'drivePlow') return plowState;
      if (m === 'driveDeice') return deiceState;
      if (m === 'driveCatering') return cateringState;
      return tugState;
    };

    const getActiveVehicleKind = (m: CameraMode): VehicleTelemetryFull['kind'] => {
      if (m === 'driveFuel') return 'fuel_bowser';
      if (m === 'drivePushback') return 'pushback_tractor';
      if (m === 'drivePlow') return 'snow_plow';
      if (m === 'driveDeice') return 'deice_truck';
      if (m === 'driveCatering') return 'catering_truck';
      return 'baggage_tug';
    };

    const updateActiveVehicle = (
      fn: <T extends typeof tugState | typeof fuelState>(curr: T) => T,
    ) => {
      if (cameraMode === 'driveFuel') fuelState = fn(fuelState);
      else if (cameraMode === 'drivePushback') pushbackState = fn(pushbackState);
      else if (cameraMode === 'drivePlow') plowState = fn(plowState);
      else if (cameraMode === 'driveDeice') deiceState = fn(deiceState);
      else if (cameraMode === 'driveCatering') cateringState = fn(cateringState);
      else if (cameraMode === 'driveTug') tugState = fn(tugState);
    };

    const buildVehicleTelemetry = (m: CameraMode): VehicleTelemetryFull => {
      const vp = getActiveVehiclePose(m);
      const kind = getActiveVehicleKind(m);
      const spec = kind === 'baggage_tug' ? null : getSpecForVehicleKind(kind);
      return {
        kind,
        label: spec ? spec.label : 'Baggage Tug',
        speedKmh: Math.round(Math.abs(vp.speed) * 3.6),
        gear: vp.gear,
        braking: vp.braking,
        steerAngleRad: vp.steerAngle,
        engineOn: vp.engineOn,
        parkingBrake: vp.parkingBrake,
        transmissionMode: vp.transmissionMode,
        manualGear: vp.manualGear,
        supportsManual: spec ? spec.supportsManual : false,
        fuelPct: vp.fuelPct,
        engineTempC: vp.engineTempC,
        healthPct: vp.healthPct,
        headlightsOn: vp.headlightsOn,
        indicator: vp.indicator,
        trailersCoupled: kind === 'baggage_tug' ? tugState.trailersCoupled : undefined,
        vehicleCamMode,
        autoDrive: autoDrivePhase[kind] !== 'off',
      };
    };

    const pushTelemetryNow = () => {
      if (!isDrivingMode(cameraMode)) return;
      const t = buildVehicleTelemetry(cameraMode);
      tugTelemetryCbRef.current({ speedKmh: t.speedKmh, gear: t.gear, braking: t.braking });
      vehicleTelemetryCbRef.current?.(t);
    };

    const MANUAL_GEARS: ManualGear[] = ['R', 'N', '1', '2', '3'];
    const vehicleActions: VehicleControlActions = {
      toggleEngine: () => {
        audioEngine.unlock();
        updateActiveVehicle((v) => ({ ...v, engineOn: v.fuelPct > 0 ? !v.engineOn : false }));
        const vp = getActiveVehiclePose(cameraMode);
        audioEngine.playHitchClick();
        emitFeedback(vp.engineOn ? 'Engine Started' : 'Engine Stopped');
        pushTelemetryNow();
      },
      toggleParkingBrake: () => {
        audioEngine.unlock();
        updateActiveVehicle((v) => ({ ...v, parkingBrake: !v.parkingBrake }));
        const vp = getActiveVehiclePose(cameraMode);
        audioEngine.playHitchClick();
        emitFeedback(vp.parkingBrake ? 'Parking Brake ENGAGED' : 'Parking Brake RELEASED');
        pushTelemetryNow();
      },
      toggleTransmission: () => {
        updateActiveVehicle((v) => ({
          ...v,
          transmissionMode: v.transmissionMode === 'AUTO' ? 'MANUAL' : 'AUTO',
        }));
        const vp = getActiveVehiclePose(cameraMode);
        emitFeedback(`Transmission · ${vp.transmissionMode}`);
        pushTelemetryNow();
      },
      shiftGear: (dir: 1 | -1) => {
        updateActiveVehicle((v) => {
          const idx = MANUAL_GEARS.indexOf(v.manualGear);
          const nextIdx = Math.max(0, Math.min(MANUAL_GEARS.length - 1, idx + dir));
          return { ...v, manualGear: MANUAL_GEARS[nextIdx] };
        });
        audioEngine.playHitchClick();
        pushTelemetryNow();
      },
      toggleHeadlights: () => {
        updateActiveVehicle((v) => ({ ...v, headlightsOn: !v.headlightsOn }));
        const vp = getActiveVehiclePose(cameraMode);
        emitFeedback(vp.headlightsOn ? 'Headlights ON' : 'Headlights OFF');
        pushTelemetryNow();
      },
      setIndicator: (next: IndicatorState) => {
        updateActiveVehicle((v) => ({ ...v, indicator: next }));
        pushTelemetryNow();
      },
      soundHorn: () => {
        audioEngine.unlock();
        audioEngine.playHorn();
      },
      cycleCamera: () => {
        vehicleCamMode =
          vehicleCamMode === 'chase' ? 'cab' : vehicleCamMode === 'cab' ? 'reverse' : 'chase';
        emitFeedback(
          vehicleCamMode === 'cab'
            ? 'Camera · First-Person Cab View'
            : vehicleCamMode === 'reverse'
              ? 'Camera · Rear Parking Camera'
              : 'Camera · Chase Follow',
        );
        pushTelemetryNow();
      },
      repairAndRefuel: () => {
        updateActiveVehicle((v) => repairAndRefuelVehicle(v));
        audioEngine.playStepChime();
        emitFeedback('Maintenance Complete · Fuel 100% · Condition 100%');
        pushTelemetryNow();
      },
      toggleCoupling: () => {
        if (cameraMode !== 'driveTug') return;
        const prev = tugState.trailersCoupled;
        tugState = toggleTugTrailerCoupling(tugState);
        audioEngine.playHitchClick();
        if (tugState.trailersCoupled !== prev) {
          emitFeedback(tugState.trailersCoupled ? 'Baggage Trailers Coupled' : 'Baggage Trailers Uncoupled');
        } else {
          emitFeedback('Reverse closer to trailers to recouple');
        }
        pushTelemetryNow();
      },
      toggleAutoDrive: () => {
        if (!isDrivingMode(cameraMode)) return;
        const kind = getActiveVehicleKind(cameraMode);
        const turningOn = autoDrivePhase[kind] === 'off';
        autoDrivePhase[kind] = turningOn ? 'to_stand' : 'off';
        if (turningOn) {
          updateActiveVehicle((v) => ({ ...v, engineOn: true, parkingBrake: false }));
        }
        audioEngine.playHitchClick();
        emitFeedback(
          turningOn
            ? 'AUTO-DRIVE ON · Driving to aircraft automatically'
            : 'AUTO-DRIVE OFF · Manual WASD / Joystick control',
        );
        pushTelemetryNow();
      },
    };

    const dispatchVehicleToActiveStand = (kind: AutoDriveVehicleKind, explicitStandId?: '301' | '302' | '303' | '304') => {
      audioEngine.unlock();
      if (
        (kind === 'catering_truck' || kind === 'deice_truck' || kind === 'snow_plow') &&
        !fleetRef.current.ownedVehicles.includes(kind)
      ) {
        const pretty =
          kind === 'catering_truck'
            ? 'Catering High-Lift'
            : kind === 'deice_truck'
              ? 'De-Ice Truck'
              : 'Heavy Snow Plow';
        emitFeedback(`Buy ${pretty} in Fleet & Crew menu first`);
        openFleetCbRef.current?.();
        return;
      }

      const targetStandId =
        explicitStandId ?? simStateRef.current.missionStandId ?? simStateRef.current.selectedStandId;
      const stand = simStateRef.current.stands.find((s) => s.standId === targetStandId) ?? simStateRef.current.stands[0];
      if (!stand) return;

      if (kind === 'snow_plow') {
        if (crewTracks.snow_plow.phase === 'to_stand') {
          crewTracks.snow_plow = recallCrewToHome(crewTracks.snow_plow, plowState);
          syncLegacyPhaseString();
          emitFeedback('Snow Plow recalled to depot');
        } else {
          crewTracks.snow_plow = dispatchCrewToStand(crewTracks.snow_plow, plowState, stand);
          syncLegacyPhaseString();
          emitFeedback('AI Crew · Snow Plow sweeping Runway 01');
        }
        audioEngine.playHitchClick();
        return;
      }

      simStateRef.current = { ...simStateRef.current, selectedStandId: stand.standId };
      if (kind === 'baggage_tug') {
        crewTracks.baggage_tug = dispatchCrewToStand(crewTracks.baggage_tug, tugState, stand);
        emitFeedback(`AI Crew · Baggage Tug dispatched to Stand ${stand.standId}`);
      } else if (kind === 'fuel_bowser') {
        crewTracks.fuel_bowser = dispatchCrewToStand(crewTracks.fuel_bowser, fuelState, stand);
        emitFeedback(`AI Crew · Fuel Truck dispatched to Stand ${stand.standId}`);
      } else if (kind === 'catering_truck') {
        crewTracks.catering_truck = dispatchCrewToStand(crewTracks.catering_truck, cateringState, stand);
        emitFeedback(`AI Crew · Catering Truck dispatched to Stand ${stand.standId}`);
      } else if (kind === 'deice_truck') {
        crewTracks.deice_truck = dispatchCrewToStand(crewTracks.deice_truck, deiceState, stand);
        emitFeedback(`AI Crew · De-Ice Truck dispatched to Stand ${stand.standId}`);
      } else if (kind === 'pushback_tractor') {
        if (stand.phase === 'DOCKED_SERVICING' || stand.phase === 'BOARDING') {
          crewTracks.pushback_tractor = dispatchCrewToStand(crewTracks.pushback_tractor, pushbackState, stand);
          emitFeedback(`AI Crew · Pushback Tug dispatched to Stand ${stand.standId}`);
        } else {
          emitFeedback(`Stand ${stand.standId} · ${formatPhaseLabel(stand.phase)}`);
        }
      }
      syncLegacyPhaseString();
      audioEngine.playHitchClick();
      snapshotCbRef.current(simStateRef.current);
    };

    const applyCameraMode = (nextMode: CameraMode, resetToPreset = true, _spawnFromVehicle = false) => {
      // Airport Manager mode: players NEVER enter or drive vehicles/buses
      if (isDrivingMode(nextMode)) {
        const mappedKind: AutoDriveVehicleKind =
          nextMode === 'driveFuel'
            ? 'fuel_bowser'
            : nextMode === 'driveCatering'
              ? 'catering_truck'
              : nextMode === 'drivePushback'
                ? 'pushback_tractor'
                : nextMode === 'drivePlow'
                  ? 'snow_plow'
                  : nextMode === 'driveDeice'
                    ? 'deice_truck'
                    : 'baggage_tug';
        dispatchVehicleToActiveStand(mappedKind);
        return;
      }

      if (cameraMode === nextMode) return;
      audioEngine.unlock();
      cameraMode = nextMode;
      document.body.dataset.cameraMode = nextMode;
      modeCbRef.current(nextMode);
      isDraggingLook = false;

      if (nextMode !== 'firstPerson' && document.pointerLockElement === renderer.domElement) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore pointer lock exit failures
        }
      }

      if (nextMode === 'firstPerson') {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        camTransitionActive = false;
        controls.enabled = false;
        playerPose = createInitialPlayerPose();
        camera.position.set(playerPose.x, playerPose.y, playerPose.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.set(playerPose.pitch, playerPose.yaw, 0, 'YXZ');
        document.body.dataset.playerPos = `${playerPose.x.toFixed(1)},${playerPose.z.toFixed(1)}`;
        emitFeedback('Manager Walk · Drag/Click look · Tap ACT to dispatch · Walk inside terminal');
      } else {
        setActiveTarget(null);
        camera.rotation.order = 'XYZ';
        controls.enabled = true;
        if (resetToPreset) {
          const cfg = CAMERA_PRESETS[simStateRef.current.activeCamera];
          _camPosTarget.set(...cfg.position);
          _camLookTarget.set(...cfg.target);
          camTransitionActive = true;
        }
        controls.update();
      }
    };

    const runMissionStepAction = (
      step: MissionStepKey,
      standId: '301' | '302' | '303' | '304',
    ) => {
      audioEngine.unlock();
      const stand = simStateRef.current.stands.find((s) => s.standId === standId);
      if (!stand) return;

      if (step === 'gpu') {
        simStateRef.current = toggleStandGpu(
          { ...simStateRef.current, selectedStandId: standId },
          standId,
        );
        const updated = simStateRef.current.stands.find((s) => s.standId === standId);
        audioEngine.playHitchClick();
        emitFeedback(
          updated?.serviceOps.gpuConnected
            ? `400Hz GPU Connected · Stand ${standId}`
            : `400Hz GPU Disconnected · Stand ${standId}`,
        );
      } else if (step === 'baggage') {
        dispatchVehicleToActiveStand('baggage_tug', standId);
        return;
      } else if (step === 'fuel') {
        dispatchVehicleToActiveStand('fuel_bowser', standId);
        return;
      } else if (step === 'catering') {
        dispatchVehicleToActiveStand('catering_truck', standId);
        return;
      } else if (step === 'pushback') {
        dispatchVehicleToActiveStand('pushback_tractor', standId);
        return;
      }
      snapshotCbRef.current(simStateRef.current);
    };

    const performWorldInteraction = (target: WorldInteractionTarget | null) => {
      audioEngine.unlock();
      if (!target) return;

      if (target.kind === 'drive_tug') {
        dispatchVehicleToActiveStand('baggage_tug');
        return;
      }
      if (target.kind === 'drive_fuel') {
        dispatchVehicleToActiveStand('fuel_bowser');
        return;
      }
      if (target.kind === 'drive_pushback') {
        dispatchVehicleToActiveStand('pushback_tractor');
        return;
      }
      if (target.kind === 'drive_plow') {
        dispatchVehicleToActiveStand('snow_plow');
        return;
      }
      if (target.kind === 'drive_deice') {
        dispatchVehicleToActiveStand('deice_truck');
        return;
      }
      if (target.kind === 'drive_catering') {
        dispatchVehicleToActiveStand('catering_truck');
        return;
      }

      if (target.kind === 'gpu_unit' && target.standId) {
        runMissionStepAction('gpu', target.standId);
        return;
      }
      if (target.kind === 'belt_loader' && target.standId) {
        runMissionStepAction('baggage', target.standId);
        return;
      }
      if (target.kind === 'fuel_panel' && target.standId) {
        runMissionStepAction('fuel', target.standId);
        return;
      }
      if (target.kind === 'catering_lift' && target.standId) {
        runMissionStepAction('catering', target.standId);
        return;
      }

      if (target.kind === 'aircraft_pushback' || target.kind === 'vdgs_panel') {
        const standId = target.standId;
        if (!standId) return;
        const stand = simStateRef.current.stands.find((s) => s.standId === standId);
        if (!stand) return;

        if (stand.phase === 'DOCKED_SERVICING' || stand.phase === 'BOARDING') {
          runMissionStepAction('pushback', standId);
        } else {
          simStateRef.current = { ...simStateRef.current, selectedStandId: standId };
          snapshotCbRef.current(simStateRef.current);
          emitFeedback(`Stand ${standId} · ${formatPhaseLabel(stand.phase)}`);
        }
        return;
      }

      if (target.kind === 'floodlight_panel') {
        const idx = TIME_ORDER.indexOf(simStateRef.current.timeOfDay);
        const nextMode = TIME_ORDER[(idx + 1) % TIME_ORDER.length];
        lastTimeOfDay = nextMode;
        atmosphere.applyAtmosphere(nextMode, lastWeather, apronEnv.floodSpotLights);
        simStateRef.current = {
          ...simStateRef.current,
          timeOfDay: nextMode,
          dayCycleAuto: false,
          dayHour: getDefaultHourForTimeOfDay(nextMode),
        };
        document.body.dataset.timeOfDay = nextMode;
        document.body.dataset.dayCycleAuto = 'false';
        snapshotCbRef.current(simStateRef.current);
        emitFeedback(`Apron Lighting · ${TIME_LABELS[nextMode]}`);
        return;
      }

      if (target.kind === 'gse_vehicle') {
        const nextPaused = !simStateRef.current.paused;
        simStateRef.current = { ...simStateRef.current, paused: nextPaused };
        snapshotCbRef.current(simStateRef.current);
        emitFeedback(
          nextPaused ? 'Apron Ground Traffic Paused' : 'Apron Ground Traffic Resumed',
        );
      }
    };

    // Keyboard WASD/Arrows/Sprint/Jump/Brake + V/T mode toggles + E interact
    const keysDown = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      audioEngine.unlock();

      if (e.code === 'KeyV' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        applyCameraMode(cameraMode === 'firstPerson' ? 'orbit' : 'firstPerson');
        return;
      }

      if (e.code === 'KeyT' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
        dispatchVehicleToActiveStand('baggage_tug');
        return;
      }

      if (
        e.code === 'KeyE' &&
        !e.repeat &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        cameraMode === 'firstPerson'
      ) {
        performWorldInteraction(activeTarget);
        return;
      }

      if (e.code === 'Space' && cameraMode === 'firstPerson') {
        e.preventDefault();
      }

      keysDown.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // Raycaster & Pointer Lock / Drag-to-Look Listeners
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    const onPointerDown = (e: PointerEvent) => {
      audioEngine.unlock();
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (
        (cameraMode === 'firstPerson' || isDrivingMode(cameraMode)) &&
        e.button === 0 &&
        document.pointerLockElement !== renderer.domElement
      ) {
        isDraggingLook = true;
        lastDragPos = { x: e.clientX, y: e.clientY };
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const sens = cameraSensitivityRef.current;
      if (cameraMode === 'firstPerson') {
        if (document.pointerLockElement === renderer.domElement) {
          // Clamp first-frame pointer-lock spike deltas so camera never snaps erratically
          const clampedX = Math.max(-90, Math.min(90, e.movementX));
          const clampedY = Math.max(-90, Math.min(90, e.movementY));
          playerPose = applyLookDelta(playerPose, clampedX, clampedY, 0.0018 * sens);
        } else if (isDraggingLook) {
          const dx = e.clientX - lastDragPos.x;
          const dy = e.clientY - lastDragPos.y;
          lastDragPos = { x: e.clientX, y: e.clientY };
          playerPose = applyLookDelta(playerPose, dx, dy, 0.0028 * sens);
        }
      } else if (isDrivingMode(cameraMode) && isDraggingLook) {
        const dx = e.clientX - lastDragPos.x;
        const dy = e.clientY - lastDragPos.y;
        lastDragPos = { x: e.clientX, y: e.clientY };
        chaseOrbitYaw -= dx * 0.0042 * sens;
        chaseOrbitHeight = Math.max(1.6, Math.min(9.5, chaseOrbitHeight + dy * 0.022 * sens));
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      isDraggingLook = false;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);

      if (cameraMode === 'firstPerson') {
        if (
          e.pointerType === 'mouse' &&
          dist <= 5 &&
          document.pointerLockElement !== renderer.domElement
        ) {
          try {
            const maybePromise = renderer.domElement.requestPointerLock?.() as unknown;
            if (
              maybePromise &&
              typeof (maybePromise as Promise<void>).catch === 'function'
            ) {
              (maybePromise as Promise<void>).catch(() => {});
            }
          } catch {
            // Pointer lock blocked in sandbox/headless; drag-to-look remains active
          }
        }
        return;
      }

      if (isDrivingMode(cameraMode)) return;

      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _rayMouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _rayMouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_rayMouse, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const standId = hits[0].object.userData.standId as '301' | '302' | '303' | '304' | undefined;
        if (standId) {
          const standIdx = ['301', '302', '303', '304'].indexOf(standId);
          if (standIdx >= Math.max(1, fleetRef.current.unlockedPlaneCount)) {
            emitFeedback(`Stand ${standId} is locked — unlock it in Fleet first!`);
            return;
          }
          simStateRef.current = { ...simStateRef.current, selectedStandId: standId };
          snapshotCbRef.current(simStateRef.current);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Resize listener (immediately re-render so resizing never leaves a cleared buffer)
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    // Expose imperative API to HUD controls
    bindApiCbRef.current({
      setCameraPreset: (presetId: CameraPresetId) => {
        audioEngine.unlock();
        if (cameraMode !== 'orbit') {
          applyCameraMode('orbit', false);
        }
        const cfg = CAMERA_PRESETS[presetId];
        _camPosTarget.set(...cfg.position);
        _camLookTarget.set(...cfg.target);
        camTransitionActive = true;
        simStateRef.current = { ...simStateRef.current, activeCamera: presetId };
        snapshotCbRef.current(simStateRef.current);
      },
      setTimeOfDay: (mode: TimeOfDayId) => {
        audioEngine.unlock();
        lastTimeOfDay = mode;
        atmosphere.applyAtmosphere(mode, lastWeather, apronEnv.floodSpotLights);
        simStateRef.current = {
          ...simStateRef.current,
          timeOfDay: mode,
          dayCycleAuto: false,
          dayHour: getDefaultHourForTimeOfDay(mode),
        };
        document.body.dataset.timeOfDay = mode;
        document.body.dataset.dayCycleAuto = 'false';
        snapshotCbRef.current(simStateRef.current);
      },
      toggleDayCycleAuto: () => {
        audioEngine.unlock();
        const nextAuto = !simStateRef.current.dayCycleAuto;
        simStateRef.current = { ...simStateRef.current, dayCycleAuto: nextAuto };
        document.body.dataset.dayCycleAuto = String(nextAuto);
        emitFeedback(nextAuto ? 'Auto Day/Night Cycle Enabled' : 'Day/Night Clock Manual');
        snapshotCbRef.current(simStateRef.current);
      },
      setWeather: (weather: WeatherId) => {
        audioEngine.unlock();
        lastWeather = weather;
        const ap = getAirportById(simStateRef.current.currentAirportId);
        const isSnow =
          weather === 'light_snow' ||
          weather === 'heavy_snow' ||
          weather === 'snowstorm' ||
          weather === 'freezing_fog' ||
          weather === 'frosty_morning' ||
          weather === 'clear_winter_night';
        const nextSim = setSeasonAndWeather(
          simStateRef.current,
          isSnow ? 'winter' : simStateRef.current.season,
          weather,
        );
        simStateRef.current = nextSim;
        if (nextSim.runwaySnowCover > 0.5) plowBonusAwardedForWave = false;
        snowBlanket.updateSnow(nextSim.snowAccumulation, nextSim.runwaySnowCover);
        distantMountains.applyPaletteAndSnow(ap.palette, nextSim.snowAccumulation);
        atmosphere.applyAtmosphere(
          lastTimeOfDay,
          weather,
          apronEnv.floodSpotLights,
          nextSim.snowAccumulation,
          ap.palette.hillColor,
        );
        document.body.dataset.weather = weather;
        document.body.dataset.snow = nextSim.snowAccumulation.toFixed(2);
        document.body.dataset.tempC = String(nextSim.temperatureC);
        snapshotCbRef.current(simStateRef.current);
        emitFeedback(`Weather · ${weather.replace(/_/g, ' ').toUpperCase()} (${nextSim.temperatureC}°C)`);
      },
      setSeason: (season: SeasonId) => {
        audioEngine.unlock();
        const ap = getAirportById(simStateRef.current.currentAirportId);
        const nextSim = setSeasonAndWeather(simStateRef.current, season);
        simStateRef.current = nextSim;
        lastWeather = nextSim.weather;
        if (nextSim.runwaySnowCover > 0.5) plowBonusAwardedForWave = false;
        if (nextSim.snowAccumulation < 0.05) tyreTracks.clear();
        snowBlanket.updateSnow(nextSim.snowAccumulation, nextSim.runwaySnowCover);
        distantMountains.applyPaletteAndSnow(ap.palette, nextSim.snowAccumulation);
        atmosphere.applyAtmosphere(
          nextSim.timeOfDay,
          nextSim.weather,
          apronEnv.floodSpotLights,
          nextSim.snowAccumulation,
          ap.palette.hillColor,
        );
        document.body.dataset.season = season;
        document.body.dataset.weather = nextSim.weather;
        document.body.dataset.snow = nextSim.snowAccumulation.toFixed(2);
        document.body.dataset.tempC = String(nextSim.temperatureC);
        snapshotCbRef.current(simStateRef.current);
        emitFeedback(`${ap.city} · ${season.toUpperCase()} (${nextSim.temperatureC}°C)`);
      },
      switchAirport: (airportId: string, seasonOverride?: SeasonId) => {
        audioEngine.unlock();
        const ap = getAirportById(airportId);
        const nextSim = applyAirportSwitch(simStateRef.current, airportId, seasonOverride);
        simStateRef.current = nextSim;
        lastTimeOfDay = nextSim.timeOfDay;
        lastWeather = nextSim.weather;
        plowBonusAwardedForWave = false;
        tyreTracks.clear();
        apronEnv.applyAirportPalette(ap.palette);
        terminal.updateTerminalAirport(ap);
        countryDecor.setCountry(ap.country);
        terminalInterior.setCountry(ap.country);
        snowBlanket.updateSnow(nextSim.snowAccumulation, nextSim.runwaySnowCover);
        distantMountains.applyPaletteAndSnow(ap.palette, nextSim.snowAccumulation);
        atmosphere.applyAtmosphere(
          nextSim.timeOfDay,
          nextSim.weather,
          apronEnv.floodSpotLights,
          nextSim.snowAccumulation,
          ap.palette.hillColor,
        );
        document.body.dataset.airport = ap.id;
        document.body.dataset.country = ap.country;
        document.body.dataset.season = nextSim.season;
        document.body.dataset.timeOfDay = nextSim.timeOfDay;
        document.body.dataset.weather = nextSim.weather;
        document.body.dataset.snow = nextSim.snowAccumulation.toFixed(2);
        document.body.dataset.tempC = String(nextSim.temperatureC);
        snapshotCbRef.current(simStateRef.current);
        emitFeedback(`Arrived at ${ap.fictionalName} (${ap.iata}) · ${ap.country}`);
      },
      setMuted: (muted: boolean) => {
        audioEngine.unlock();
        audioEngine.setMuted(muted);
        document.body.dataset.audioMuted = String(muted);
      },
      setAudioMixer: (mixer: AudioMixerSettings) => {
        audioEngine.unlock();
        audioEngine.setMixer(mixer);
      },
      setGraphicsQuality: (quality: GraphicsQuality) => {
        applyQuality(quality);
        emitFeedback(`Graphics Quality · ${quality.toUpperCase()}`);
      },
      setFpsTarget: (fps: 30 | 60) => {
        fpsTargetVal = fps === 30 ? 30 : 60;
        document.body.dataset.fpsTarget = String(fpsTargetVal);
        emitFeedback(`Frame Rate Target · ${fpsTargetVal} FPS`);
      },
      setCameraSensitivity: (sensitivity: number) => {
        const clamped = Math.max(0.3, Math.min(2.0, sensitivity));
        cameraSensitivityRef.current = clamped;
        controls.rotateSpeed = 0.55 * clamped;
      },
      playAudioCue: (cue: 'step' | 'complete' | 'hitch') => {
        if (cue === 'complete') audioEngine.playMissionComplete();
        else if (cue === 'step') audioEngine.playStepChime();
        else audioEngine.playHitchClick();
      },
      setVirtualInput: (input: VirtualControlState) => {
        virtualInputRef.current = input;
      },
      setCameraMode: (mode: CameraMode) => {
        applyCameraMode(mode);
      },
      finishIntroToFirstPerson: () => {
        introElapsed = 0;
        lastReportedIntroShot = -1;
        playerPose = {
          ...createInitialPlayerPose(),
          x: -42,
          z: 14,
          yaw: 0,
          pitch: 0.04,
        };
        applyCameraMode('firstPerson', false);
      },
      getAverageVehicleHealth: () => {
        const list = [
          tugState.healthPct,
          fuelState.healthPct,
          cateringState.healthPct,
          pushbackState.healthPct,
          plowState.healthPct,
          deiceState.healthPct,
        ];
        return Math.round(list.reduce((sum, v) => sum + v, 0) / list.length);
      },
      triggerInteraction: () => {
        performWorldInteraction(activeTarget);
      },
      performMissionAction: (step, standId) => {
        const targetId = standId ?? simStateRef.current.selectedStandId;
        if (['301', '302', '303', '304'].indexOf(targetId) >= Math.max(1, fleetRef.current.unlockedPlaneCount)) {
          emitFeedback(`Stand ${targetId} is locked — unlock it in Fleet first!`);
          return;
        }
        runMissionStepAction(step, targetId);
      },
      performExtendedService: (step, standId) => {
        const targetId = standId ?? simStateRef.current.selectedStandId;
        if (['301', '302', '303', '304'].indexOf(targetId) >= Math.max(1, fleetRef.current.unlockedPlaneCount)) {
          emitFeedback(`Stand ${targetId} is locked — unlock it in Fleet first!`);
          return;
        }
        audioEngine.unlock();
        if (step === 'water') {
          simStateRef.current = startStandWaterOps(simStateRef.current, targetId);
          emitFeedback(`Potable Water Service Started · Stand ${targetId}`);
        } else if (step === 'lavatory') {
          simStateRef.current = startStandLavatoryOps(simStateRef.current, targetId);
          emitFeedback(`Lavatory Service Started · Stand ${targetId}`);
        } else if (step === 'deice') {
          dispatchVehicleToActiveStand('deice_truck', targetId);
          return;
        } else if (step === 'safety') {
          simStateRef.current = completeStandSafetyCheck(simStateRef.current, targetId);
          emitFeedback(`Safety Walk-Around Verified · Stand ${targetId}`);
        } else if (step === 'disconnect') {
          simStateRef.current = disconnectStandEquipment(simStateRef.current, targetId);
          emitFeedback(`Ground Equipment Disconnected · Stand ${targetId}`);
        }
        audioEngine.playHitchClick();
        snapshotCbRef.current(simStateRef.current);
      },
      dispatchCrewVehicle: (kind) => {
        dispatchVehicleToActiveStand(kind);
      },
      syncExternalState: (updater) => {
        simStateRef.current = updater(simStateRef.current);
        snapshotCbRef.current(simStateRef.current);
      },
      vehicleActions,
    });

    // Animation loop (with Software-WebGL afterDraw fence pacing)
    let frameId = 0;
    let disposed = false;
    let lastClockMs = performance.now();
    let lastHudPushMs = 0;
    let lastRaycastMs = 0;
    let fpsTargetVal: 30 | 60 = initialFpsTarget === 30 ? 30 : 60;
    let lastRenderMs = 0;
    let fpsFrames = 0;
    let fpsWindowStartMs = performance.now();
    document.body.dataset.fpsTarget = String(fpsTargetVal);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const now = performance.now();
      // Honor 30 FPS battery-saver target cleanly without starving requestAnimationFrame
      if (!isSoftwareGl && fpsTargetVal === 30 && now - lastRenderMs < 31.5) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      lastRenderMs = now;
      const rawDt = Math.min(0.1, Math.max(0.001, (now - lastClockMs) / 1000));
      lastClockMs = now;

      // Measure real FPS rolling over 1s window for profiling & verification
      fpsFrames++;
      if (now - fpsWindowStartMs >= 1000) {
        const measuredFps = Math.round((fpsFrames * 1000) / (now - fpsWindowStartMs));
        document.body.dataset.fps = String(measuredFps);
        fpsFrames = 0;
        fpsWindowStartMs = now;
      }

      // Advance simulation logic (hired crew speed up servicing & turnarounds!)
      const crewMult = getCrewServiceSpeedMultiplier(fleetRef.current);
      simStateRef.current = stepApronSimulation(
        simStateRef.current,
        rawDt * crewMult,
        fleetRef.current.unlockedAircraftTypes,
        fleetRef.current.unlockedPlaneCount,
      );
      let sim = simStateRef.current;

      // Sync zero-cost additive floodlight & ATC tower beacon halos for Night/Dusk/Rain beauty
      const glowTarget =
        sim.timeOfDay === 'night' || sim.weather === 'clear_winter_night'
          ? 1.0
          : sim.timeOfDay === 'dusk'
            ? 0.62
            : sim.weather === 'rain' || sim.weather === 'fog' || sim.weather === 'snowstorm'
              ? 0.45
              : sim.timeOfDay === 'overcast'
                ? 0.25
                : 0.0;
      const towerPulse = Math.max(0, Math.sin(sim.simTime * 2.8));
      apronEnv.setNightGlowIntensity(glowTarget, towerPulse);

      // Distance LOD: update interior flag/NPC animations every frame nearby, skip extra work when far away
      const camDistToTerminal = Math.hypot(camera.position.x, camera.position.z + 55);
      if (camDistToTerminal < 195 || fpsFrames % 4 === 0) {
        terminalInterior.update(sim.simTime);
      }

      // Sync automatic Day/Night cycle, Weather & Snow Blanket overlays
      const currAirport = getAirportById(sim.currentAirportId);
      if (sim.timeOfDay !== lastTimeOfDay || sim.weather !== lastWeather || now - lastSnowPushMs > 600) {
        lastTimeOfDay = sim.timeOfDay;
        lastWeather = sim.weather;
        lastSnowPushMs = now;
        atmosphere.applyAtmosphere(
          lastTimeOfDay,
          lastWeather,
          apronEnv.floodSpotLights,
          sim.snowAccumulation,
          currAirport.palette.hillColor,
        );
        // Dynamic PBR surface sheen for wet rain vs frosted snow vs dry clear apron
        const isWetRain = lastWeather === 'rain';
        const isSnowy = sim.snowAccumulation > 0.08 || lastWeather.includes('snow');
        materials.apronConcrete.roughness = isWetRain ? 0.28 : isSnowy ? 0.78 : 0.92;
        materials.asphalt.roughness = isWetRain ? 0.22 : isSnowy ? 0.82 : 0.88;
        snowBlanket.updateSnow(sim.snowAccumulation, sim.runwaySnowCover);
        richScenery.setSnowCover(sim.snowAccumulation);
        apronEnv.applySnowFoliage(sim.snowAccumulation);
        standAircraft.forEach((ac) => ac.setSnowCover?.(sim.snowAccumulation));
        document.body.dataset.timeOfDay = lastTimeOfDay;
        document.body.dataset.weather = lastWeather;
        document.body.dataset.snow = sim.snowAccumulation.toFixed(2);
        document.body.dataset.runwaySnow = sim.runwaySnowCover.toFixed(2);
        document.body.dataset.tempC = String(sim.temperatureC);
        document.body.dataset.shift = sim.currentShift;
        document.body.dataset.autoFlights = sim.autonomousFlights.map((f) => f.state).join(',');
      }
      atmosphere.updateWeather(rawDt, camera.position, sim.weather);
      lowPolyCity.update(
        sim.simTime,
        sim.weather === 'snowstorm' ? 2.4 : sim.weather === 'heavy_snow' ? 1.6 : 1.0,
      );
      richScenery.update(sim.simTime);

      // Update floating 3D Mission Target Beacon so players clearly spot the next objective
      if (titleModeRef.current || introActiveRef.current) {
        missionBeacon.update(sim.simTime, null);
      } else {
        const mStandBeacon = sim.stands.find((s) => s.standId === sim.missionStandId);
        if (mStandBeacon) {
          const ops = mStandBeacon.serviceOps;
          const nextKey: GuidedStepKey = !ops.gpuConnected
            ? 'gpu'
            : ops.baggageProgress < 1
              ? 'baggage'
              : ops.fuelProgress < 1
                ? 'fuel'
                : ops.cateringProgress < 1
                  ? 'catering'
                  : sim.deiceRequired && ops.deiceProgress < 1
                    ? 'deice'
                    : mStandBeacon.phase === 'DOCKED_SERVICING' || mStandBeacon.phase === 'BOARDING'
                      ? 'pushback'
                      : 'complete';
          missionBeacon.update(
            sim.simTime,
            nextKey === 'complete' ? null : getStandTargetForGuidedStep(mStandBeacon, nextKey),
          );
        } else {
          missionBeacon.update(sim.simTime, null);
        }
      }

      // Sync 3D stands, aircraft, jetways, service rigs, pushback tugs & VDGS boards
      let anyServicingActive = false;
      let anyGpuOn = false;

      for (const stand of sim.stands) {
        let ac = standAircraft.get(stand.standId);
        // Live 3D mesh swap whenever an unlocked aircraft model arrives at this stand!
        const desiredKey = `${stand.aircraftType}:${stand.registration}:${stand.airlineId ?? ''}:${stand.liveryPattern ?? ''}`;
        if (ac && (ac as AircraftController & { __acKey?: string }).__acKey !== desiredKey) {
          const oldProxyIdx = interactables.indexOf(ac.hitProxy);
          if (oldProxyIdx >= 0) interactables.splice(oldProxyIdx, 1);
          scene.remove(ac.group);
          ac.dispose();
          ac = buildAircraft(
            {
              type: stand.aircraftType,
              airlineZh: stand.airlineZh,
              airlineEn: stand.airlineEn,
              registration: stand.registration,
              accentColor: stand.liveryAccent,
              secondaryColor: stand.liverySecondary,
              liveryPattern: stand.liveryPattern,
              logoMotif: stand.logoMotif,
              standId: stand.standId,
            },
            materials,
            maxAniso,
          );
          (ac as AircraftController & { __acKey?: string }).__acKey = desiredKey;
          scene.add(ac.group);
          standAircraft.set(stand.standId, ac);
          interactables.push(ac.hitProxy);
        }
        const jw = jetways.get(stand.standId);
        const rig = standServiceRigs.get(stand.standId);
        const tug = pushbackTugs.get(stand.standId);
        const vdgs = terminal.vdgsDisplays.get(stand.standId);
        const isWide =
          stand.aircraftType === 'B777' ||
          stand.aircraftType === 'B787' ||
          stand.aircraftType === 'A350';

        if (stand.serviceOps.gpuConnected) anyGpuOn = true;
        if (
          stand.serviceOps.baggageActive ||
          stand.serviceOps.fuelActive ||
          stand.serviceOps.cateringActive
        ) {
          anyServicingActive = true;
        }

        const standIdx = sim.stands.findIndex((s) => s.standId === stand.standId);
        const standUnlocked = standIdx < Math.max(1, fleetRef.current.unlockedPlaneCount);

        if (ac) {
          const pose = computeStandAircraftPose(stand, {
            weather: sim.weather,
            runwaySnowCover: sim.runwaySnowCover,
          });
          ac.group.visible = standUnlocked && pose.visible;
          if (ac.group.visible) {
            ac.group.position.set(pose.x, pose.y, pose.z);
            ac.group.rotation.order = 'YXZ';
            ac.group.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ');
            const isRunning = stand.phase === 'PUSHBACK' || stand.phase === 'TAXI_OUT' || stand.phase === 'RETURNING';
            const isDocked = stand.phase === 'DOCKED_SERVICING' || stand.phase === 'BOARDING';
            ac.setBeacons(sim.simTime, isRunning, rawDt, isDocked);
            ac.setFlightKinematics?.({
              gearDeploy: pose.gearDeploy,
              wheelSpin: pose.wheelSpin,
              airborne: pose.y > 0.4,
              vibration: stand.phase === 'TAXI_OUT' && pose.y < 0.4 ? 0.022 : 0,
            });
            ac.setOpacity?.(pose.opacity);
            const deiceClean = stand.serviceOps.deiceProgress;
            ac.setSnowCover?.(Math.max(0, sim.snowAccumulation * (1 - deiceClean * 0.92)));
          }
        }

        if (jw) {
          jw.setExtension(standUnlocked ? stand.jetwayExtension : 0);
        }

        if (rig) {
          rig.group.visible = standUnlocked;
          if (standUnlocked) {
            rig.sync(stand, sim.simTime, sim.missionStandId === stand.standId);
          }
        }

        if (tug && ac) {
          const showTug =
            standUnlocked && (stand.phase === 'PUSHBACK' || stand.phase === 'JETWAY_RETRACTING');
          tug.group.visible = showTug;
          if (showTug) {
            const noseDist = isWide ? 27 : 18.5;
            const sinY = Math.sin(stand.pushbackYaw);
            const cosY = Math.cos(stand.pushbackYaw);
            tug.group.position.set(
              ac.group.position.x - sinY * noseDist,
              0,
              ac.group.position.z - cosY * noseDist,
            );
            tug.group.rotation.y = stand.pushbackYaw + Math.PI;
          }
        }

        if (vdgs) {
          vdgs.update(
            standUnlocked ? stand.flightNumber : 'LOCKED',
            standUnlocked ? stand.aircraftType : 'BUY IN FLEET',
            standUnlocked ? stand.vdgsText : `SLOT ${standIdx + 1}`,
          );
        }
      }

      // Legacy conflicting taxiPlane kept hidden so each taxiway/runway strictly has ONE plane direction
      taxiPlane.group.visible = false;

      // Hide all idle patrolling GSE vehicles — ground crew vehicles ONLY move when dispatched by the Manager
      gseFleet.baggageTrain.visible = false;
      gseFleet.fuelTruck.visible = false;
      gseFleet.fireTender.visible = false;
      gseFleet.lavatoryTruck.visible = false;
      gseFleet.followMeCar.visible = false;

      // ATC Tower beacon pulse
      apronEnv.towerBeaconMat.emissiveIntensity =
        Math.sin(sim.simTime * 3.1) > 0.3 ? 3.2 : 0.4;

      // Compute combined keyboard + virtual touch controls for driving vehicles
      const vInput = virtualInputRef.current;
      const kbThrottle =
        (keysDown.has('KeyW') || keysDown.has('ArrowUp') ? 1 : 0) -
        (keysDown.has('KeyS') || keysDown.has('ArrowDown') ? 1 : 0);
      const kbSteer =
        (keysDown.has('KeyA') || keysDown.has('ArrowLeft') ? 1 : 0) -
        (keysDown.has('KeyD') || keysDown.has('ArrowRight') ? 1 : 0);
      const driveInput: BaggageTugInput = {
        throttle: Math.max(-1, Math.min(1, kbThrottle + vInput.moveY + (vInput.sprintOrReverse ? -1 : 0))),
        steer: Math.max(-1, Math.min(1, kbSteer - vInput.moveX)),
        handbrake: keysDown.has('Space') || vInput.brakeOrJump,
      };

      // Hide duplicate autonomous R1/R2 ghost planes — all live aircraft strictly use the 4 real ATC-locked Stands 301–304
      // so zero planes ever overlap West Depot trucks, shuttle buses, or each other!
      for (let i = 0; i < autoAircraftMeshes.length; i++) {
        const ac = autoAircraftMeshes[i];
        if (ac) ac.group.visible = false;
      }

      // Sync NPC Ground Crew Workers and Deplaning Passengers (ambient looping shuttle buses removed)
      npcAndBuses.sync(sim.workers, []);
      npcAndBuses.syncDeplaningPassengers(sim.stands, sim.simTime);

      // Single-runway safety hold + aircraft fuselage/engine ingestion danger exclusion zones
      const runwayHold = isRunwaySafetyHoldActive(sim.stands);
      const acZones = getAircraftExclusionZones(sim.stands);
      if (runwayHold && crewTracks.snow_plow.phase === 'to_stand') {
        crewTracks.snow_plow = recallCrewToHome(crewTracks.snow_plow, plowState);
        emitFeedback('Runway active — Snow Plow clearing runway');
      }

      // Compute inter-vehicle, fuselage & spinning engine yield factors BEFORE stepping crew trucks
      const grip = getGroundGripFactor(sim.weather, sim.snowAccumulation);
      const yieldObstacles = [
        { id: 'baggage_tug', x: tugState.x, z: tugState.z, radius: 2.2 },
        { id: 'fuel_bowser', x: fuelState.x, z: fuelState.z, radius: 2.4 },
        { id: 'catering_truck', x: cateringState.x, z: cateringState.z, radius: 2.3 },
        { id: 'pushback_tractor', x: pushbackState.x, z: pushbackState.z, radius: 2.2 },
        { id: 'deice_truck', x: deiceState.x, z: deiceState.z, radius: 2.3 },
        { id: 'snow_plow', x: plowState.x, z: plowState.z, radius: 2.6 },
        ...acZones.map((z) => ({
          id: z.id,
          x: z.x,
          z: z.z,
          radius: z.radius,
        })),
      ];
      const tugYield = computeTrafficYieldFactor('baggage_tug', tugState.x, tugState.z, tugState.yaw, 'baggage_tug', yieldObstacles);
      const fuelYield = computeTrafficYieldFactor('fuel_bowser', fuelState.x, fuelState.z, fuelState.yaw, 'fuel_bowser', yieldObstacles);
      const catYield = computeTrafficYieldFactor('catering_truck', cateringState.x, cateringState.z, cateringState.yaw, 'catering_truck', yieldObstacles);
      const pushYield = computeTrafficYieldFactor('pushback_tractor', pushbackState.x, pushbackState.z, pushbackState.yaw, 'pushback_tractor', yieldObstacles);
      const deiceYield = computeTrafficYieldFactor('deice_truck', deiceState.x, deiceState.z, deiceState.yaw, 'deice_truck', yieldObstacles);
      const plowYield = computeTrafficYieldFactor('snow_plow', plowState.x, plowState.z, plowState.yaw, 'snow_plow', yieldObstacles);

      // Guaranteed collision-free AI ground crew corridor dispatch (Airport Manager mode)
      const tugStep = stepCrewDispatch(crewTracks.baggage_tug, tugState, rawDt, crewMult, tugYield);
      crewTracks.baggage_tug = tugStep.track;
      tugState = { ...tugState, ...tugStep.pose };
      // Articulated smooth following for the 3 baggage carts behind the AI tug
      if (tugState.trailers.length > 0 && tugState.trailersCoupled) {
        let leadX = tugState.x;
        let leadZ = tugState.z;
        let leadYaw = tugState.yaw;
        const hitchedDist = 4.0;
        const nextTrailers = tugState.trailers.map((tr) => {
          const anchorX = leadX - Math.sin(leadYaw) * hitchedDist;
          const anchorZ = leadZ - Math.cos(leadYaw) * hitchedDist;
          const dx = anchorX - tr.x;
          const dz = anchorZ - tr.z;
          const dist = Math.hypot(dx, dz);
          let tx = tr.x;
          let tz = tr.z;
          let tyaw = tr.yaw;
          if (dist > 0.08) {
            tyaw = Math.atan2(leadX - tr.x, leadZ - tr.z);
            tx = leadX - Math.sin(tyaw) * hitchedDist;
            tz = leadZ - Math.cos(tyaw) * hitchedDist;
          }
          leadX = tx;
          leadZ = tz;
          leadYaw = tyaw;
          return { ...tr, x: tx, z: tz, yaw: tyaw, wheelSpin: tr.wheelSpin + dist / 0.36 };
        });
        tugState = { ...tugState, trailers: nextTrailers };
      }

      const fuelStep = stepCrewDispatch(crewTracks.fuel_bowser, fuelState, rawDt, crewMult, fuelYield);
      crewTracks.fuel_bowser = fuelStep.track;
      fuelState = { ...fuelState, ...fuelStep.pose };

      const pushStep = stepCrewDispatch(crewTracks.pushback_tractor, pushbackState, rawDt, crewMult, pushYield);
      crewTracks.pushback_tractor = pushStep.track;
      pushbackState = { ...pushbackState, ...pushStep.pose };

      const plowStep = stepCrewDispatch(crewTracks.snow_plow, plowState, rawDt, crewMult, plowYield);
      crewTracks.snow_plow = plowStep.track;
      plowState = { ...plowState, ...plowStep.pose };
      if (!runwayHold && crewTracks.snow_plow.phase === 'to_stand' && Math.abs(plowState.speed) > 1.2 && sim.runwaySnowCover > 0.02 && plowState.z > 42) {
        const cleared = 0.09 * rawDt * crewMult;
        const prevCover = sim.runwaySnowCover;
        simStateRef.current = clearRunwaySnow(sim, cleared);
        sim = simStateRef.current;
        snowBlanket.updateSnow(sim.snowAccumulation, sim.runwaySnowCover);
        if (prevCover >= 0.25 && sim.runwaySnowCover < 0.25 && !plowBonusAwardedForWave) {
          plowBonusAwardedForWave = true;
          runwayClearCbRef.current?.();
          crewTracks.snow_plow = recallCrewToHome(crewTracks.snow_plow, plowState);
          audioEngine.playMissionComplete();
          emitFeedback('Runway Snow Cleared! +$550 / +60 XP · Plow returning to depot');
        }
      }

      const deiceStep = stepCrewDispatch(crewTracks.deice_truck, deiceState, rawDt, crewMult, deiceYield);
      crewTracks.deice_truck = deiceStep.track;
      deiceState = { ...deiceState, ...deiceStep.pose };

      const cateringStep = stepCrewDispatch(crewTracks.catering_truck, cateringState, rawDt, crewMult, catYield);
      crewTracks.catering_truck = cateringStep.track;
      cateringState = { ...cateringState, ...cateringStep.pose };

      syncLegacyPhaseString();

      // Snow tracks for moving AI crew trucks (subtle visual polish)
      if (sim.snowAccumulation > 0.14) {
        const movingTruck =
          tugState.speed > 1.2
            ? tugState
            : fuelState.speed > 1.2
              ? fuelState
              : plowState.speed > 1.2
                ? plowState
                : null;
        if (movingTruck && Math.hypot(movingTruck.x - lastTrackX, movingTruck.z - lastTrackZ) > 1.4) {
          lastTrackX = movingTruck.x;
          lastTrackZ = movingTruck.z;
          tyreTracks.recordTrack(movingTruck.x, movingTruck.z, movingTruck.yaw, 0.85);
        }
      }

      const deiceTargetStand = sim.stands.find(
        (s) => s.standId === (crewTracks.deice_truck.standId ?? sim.missionStandId),
      );
      const isDeiceSpraying =
        Boolean(deiceTargetStand?.serviceOps.deiceActive) ||
        crewTracks.deice_truck.phase === 'working';

      // Update gravity spring-damper suspension dynamics (bounceY, pitchRad, rollRad) for every vehicle
      const updateSusp = (
        key: keyof typeof suspStates,
        pose: { speed: number; yaw: number },
        mult: number,
      ) => {
        tripDist[key] += Math.abs(pose.speed) * rawDt * Math.max(0.25, mult * grip);
        suspStates[key] = stepVehicleSuspension(suspStates[key], key, pose.speed, pose.yaw, rawDt, tripDist[key]);
      };
      updateSusp('baggage_tug', tugState, tugYield);
      updateSusp('fuel_bowser', fuelState, fuelYield);
      updateSusp('catering_truck', cateringState, catYield);
      updateSusp('pushback_tractor', pushbackState, pushYield);
      updateSusp('snow_plow', plowState, plowYield);
      updateSusp('deice_truck', deiceState, deiceYield);

      // Sync all 6 autonomous ground crew vehicle meshes + gravity suspension bounce/pitch/roll
      drivableTug.sync(tugState, sim.simTime);
      drivableTug.group.position.y = suspStates.baggage_tug.bounceY;
      drivableFuel.sync(fuelState, sim.simTime);
      drivableFuel.group.position.y = suspStates.fuel_bowser.bounceY;
      drivablePushback.sync(pushbackState, sim.simTime);
      drivablePushback.group.position.y = suspStates.pushback_tractor.bounceY;
      drivablePlow.sync(plowState, sim.simTime);
      drivablePlow.group.position.y = suspStates.snow_plow.bounceY;
      drivableDeice.sync(deiceState, sim.simTime, isDeiceSpraying);
      drivableDeice.group.position.y = suspStates.deice_truck.bounceY;
      const cateringTargetStand = sim.stands.find(
        (s) => s.standId === (crewTracks.catering_truck.standId ?? sim.missionStandId),
      );
      drivableCatering.sync(
        cateringState,
        sim.simTime,
        cateringTargetStand?.serviceOps.cateringActive
          ? cateringTargetStand.serviceOps.cateringProgress
          : 0,
      );
      drivableCatering.group.position.y = suspStates.catering_truck.bounceY;

      // Start ground servicing cleanly on WHICHEVER stand (301–304) each AI crew truck was dispatched to
      const isDockedPhase = (p: string) => p === 'DOCKED_SERVICING' || p === 'BOARDING';

      if (tugStep.arrivedAtStand && crewTracks.baggage_tug.standId) {
        const st = sim.stands.find((s) => s.standId === crewTracks.baggage_tug.standId);
        if (st && isDockedPhase(st.phase) && !st.serviceOps.baggageActive && st.serviceOps.baggageProgress < 1) {
          simStateRef.current = startStandBaggageOps(sim, st.standId);
          sim = simStateRef.current;
          audioEngine.playHitchClick();
          emitFeedback(`Baggage Crew Loading · Stand ${st.standId}`);
        }
      }

      if (fuelStep.arrivedAtStand && crewTracks.fuel_bowser.standId) {
        const st = sim.stands.find((s) => s.standId === crewTracks.fuel_bowser.standId);
        if (st && isDockedPhase(st.phase) && !st.serviceOps.fuelActive && st.serviceOps.fuelProgress < 1) {
          simStateRef.current = startStandFuelOps(sim, st.standId);
          sim = simStateRef.current;
          audioEngine.playHitchClick();
          emitFeedback(`Fuel Crew Refuelling · Stand ${st.standId}`);
        }
      }

      if (cateringStep.arrivedAtStand && crewTracks.catering_truck.standId) {
        const st = sim.stands.find((s) => s.standId === crewTracks.catering_truck.standId);
        if (st && isDockedPhase(st.phase) && !st.serviceOps.cateringActive && st.serviceOps.cateringProgress < 1) {
          simStateRef.current = startStandCateringOps(sim, st.standId);
          sim = simStateRef.current;
          audioEngine.playHitchClick();
          emitFeedback(`Catering Crew Loading · Stand ${st.standId}`);
        }
      }

      if (deiceStep.arrivedAtStand && crewTracks.deice_truck.standId) {
        const st = sim.stands.find((s) => s.standId === crewTracks.deice_truck.standId);
        if (st && isDockedPhase(st.phase) && !st.serviceOps.deiceActive && st.serviceOps.deiceProgress < 1) {
          simStateRef.current = startStandDeiceOps(sim, st.standId);
          sim = simStateRef.current;
          audioEngine.playHitchClick();
          emitFeedback(`De-Ice Crew Spraying · Stand ${st.standId}`);
        }
      }

      if ((pushStep.arrivedAtStand || crewTracks.pushback_tractor.phase === 'working') && crewTracks.pushback_tractor.standId) {
        const st = sim.stands.find((s) => s.standId === crewTracks.pushback_tractor.standId);
        if (st && isDockedPhase(st.phase)) {
          const ops = st.serviceOps;
          const deiceOk = !sim.deiceRequired || ops.deiceProgress >= 1;
          if (ops.baggageProgress >= 1 && ops.fuelProgress >= 1 && ops.cateringProgress >= 1 && deiceOk) {
            const owner = getSingleRunwayOwner(sim.stands);
            if (owner !== null && owner !== st.standId) {
              if (now - lastPushReminderMs > 3000) {
                lastPushReminderMs = now;
                emitFeedback(`ATC Hold: Stand ${owner} is taking off/landing — wait for runway clear!`);
              }
            } else {
              simStateRef.current = triggerStandPushback(sim, st.standId);
              sim = simStateRef.current;
              crewTracks.pushback_tractor = recallCrewToHome(crewTracks.pushback_tractor, pushbackState);
              audioEngine.playHitchClick();
              emitFeedback(`Pushback Engaged · Stand ${st.standId}`);
            }
          } else if (pushStep.arrivedAtStand && now - lastPushReminderMs > 3000) {
            lastPushReminderMs = now;
            emitFeedback(`Finish BAG, FUEL, CAT${sim.deiceRequired ? ' & DE-ICE' : ''} before Pushback`);
          }
        }
      }

      // Automatically recall every AI crew truck cleanly back to its West Depot bay when its assigned stand finishes
      for (const st of sim.stands) {
        const prev = prevOpsByStand.get(st.standId);
        if (prev) {
          if (prev.baggageProgress < 1 && st.serviceOps.baggageProgress >= 1 && crewTracks.baggage_tug.standId === st.standId) {
            crewTracks.baggage_tug = recallCrewToHome(crewTracks.baggage_tug, tugState);
            emitFeedback(`Bags Complete (Stand ${st.standId}) · Tug returning to bay`);
          }
          if (prev.fuelProgress < 1 && st.serviceOps.fuelProgress >= 1 && crewTracks.fuel_bowser.standId === st.standId) {
            crewTracks.fuel_bowser = recallCrewToHome(crewTracks.fuel_bowser, fuelState);
            emitFeedback(`Refuel Complete (Stand ${st.standId}) · Bowser returning to bay`);
          }
          if (prev.cateringProgress < 1 && st.serviceOps.cateringProgress >= 1 && crewTracks.catering_truck.standId === st.standId) {
            crewTracks.catering_truck = recallCrewToHome(crewTracks.catering_truck, cateringState);
            emitFeedback(`Catering Complete (Stand ${st.standId}) · Truck returning to bay`);
          }
          if (prev.deiceProgress < 1 && st.serviceOps.deiceProgress >= 1 && crewTracks.deice_truck.standId === st.standId) {
            crewTracks.deice_truck = recallCrewToHome(crewTracks.deice_truck, deiceState);
            emitFeedback(`De-Ice Complete (Stand ${st.standId}) · Truck returning to bay`);
          }
          if (prev.phase === 'PUSHBACK' && st.phase === 'TAXI_OUT') {
            if (crewTracks.pushback_tractor.standId === st.standId) {
              crewTracks.pushback_tractor = recallCrewToHome(crewTracks.pushback_tractor, pushbackState);
            }
            emitFeedback(`Stand ${st.standId} Cleared · ${st.flightNumber} taking off!`);
          }
        }
        prevOpsByStand.set(st.standId, {
          phase: st.phase,
          baggageProgress: st.serviceOps.baggageProgress,
          fuelProgress: st.serviceOps.fuelProgress,
          cateringProgress: st.serviceOps.cateringProgress,
          deiceProgress: st.serviceOps.deiceProgress,
        });
      }

      // Update camera while driving any ground vehicle (Chase / First-Person Cab / Reverse Parking Cam)
      if (isDrivingMode(cameraMode)) {
        const vp = getActiveVehiclePose(cameraMode);
        const vKind = getActiveVehicleKind(cameraMode);

        if (vehicleCamMode === 'cab') {
          const cabHeight = vKind === 'fuel_bowser' || vKind === 'snow_plow' || vKind === 'catering_truck' ? 2.15 : 1.65;
          const cabFwd = vKind === 'fuel_bowser' || vKind === 'catering_truck' ? 2.6 : 0.4;
          const sinY = Math.sin(vp.yaw);
          const cosY = Math.cos(vp.yaw);
          camera.position.set(vp.x + sinY * cabFwd, cabHeight, vp.z + cosY * cabFwd);
          _camLookTarget.set(
            vp.x + sinY * (cabFwd + 14),
            cabHeight - 0.55,
            vp.z + cosY * (cabFwd + 14),
          );
          camera.lookAt(_camLookTarget);
        } else if (vehicleCamMode === 'reverse' || vp.gear === 'R' && vehicleCamMode === 'chase' && Math.abs(vp.speed) > 0.6 && vp.speed < -0.5) {
          const sinY = Math.sin(vp.yaw);
          const cosY = Math.cos(vp.yaw);
          _camPosTarget.set(vp.x - sinY * 4.5, 2.35, vp.z - cosY * 4.5);
          _camLookTarget.set(vp.x - sinY * 16, 0.35, vp.z - cosY * 16);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 8.5, rawDt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 8.5, rawDt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 8.5, rawDt);
          _chaseLookCurr.x = THREE.MathUtils.damp(_chaseLookCurr.x, _camLookTarget.x, 10.5, rawDt);
          _chaseLookCurr.y = THREE.MathUtils.damp(_chaseLookCurr.y, _camLookTarget.y, 10.5, rawDt);
          _chaseLookCurr.z = THREE.MathUtils.damp(_chaseLookCurr.z, _camLookTarget.z, 10.5, rawDt);
          camera.lookAt(_chaseLookCurr);
        } else {
          if (!isDraggingLook && Math.abs(vp.speed) > 1.2) {
            chaseOrbitYaw = THREE.MathUtils.damp(chaseOrbitYaw, 0.2, 2.0, rawDt);
          }

          const camYaw = vp.yaw + chaseOrbitYaw;
          const baseFollow = cameraMode === 'driveTug' ? 14.8 : 12.6;
          const followDist = baseFollow + Math.min(2.2, Math.abs(vp.speed) * 0.16);
          _camPosTarget.set(
            vp.x - Math.sin(camYaw) * followDist,
            chaseOrbitHeight,
            vp.z - Math.cos(camYaw) * followDist,
          );
          _camLookTarget.set(
            vp.x - Math.sin(vp.yaw) * 2.0,
            cameraMode === 'driveFuel' ? 1.45 : 0.95,
            vp.z - Math.cos(vp.yaw) * 2.0,
          );

          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 7.5, rawDt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 7.5, rawDt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 7.5, rawDt);

          _chaseLookCurr.x = THREE.MathUtils.damp(_chaseLookCurr.x, _camLookTarget.x, 10.5, rawDt);
          _chaseLookCurr.y = THREE.MathUtils.damp(_chaseLookCurr.y, _camLookTarget.y, 10.5, rawDt);
          _chaseLookCurr.z = THREE.MathUtils.damp(_chaseLookCurr.z, _camLookTarget.z, 10.5, rawDt);
          camera.lookAt(_chaseLookCurr);
        }

        audioEngine.update({
          vehicleSpeedAbs: Math.abs(vp.speed),
          vehicleDriving: true,
          vehicleEngineOn: vp.engineOn,
          vehicleKind: vKind,
          reversing: vp.gear === 'R',
          servicingActive: anyServicingActive,
          gpuOn: anyGpuOn,
          weather: sim.weather,
          season: sim.season,
          aircraftActive: sim.autonomousFlights.some((f) => f.state !== 'SCHEDULED' && f.state !== 'DEPARTED'),
        });
      } else {
        audioEngine.update({
          vehicleSpeedAbs: 0,
          vehicleDriving: false,
          reversing: false,
          servicingActive: anyServicingActive,
          gpuOn: anyGpuOn,
          weather: sim.weather,
          season: sim.season,
          aircraftActive: sim.autonomousFlights.some((f) => f.state !== 'SCHEDULED' && f.state !== 'DEPARTED'),
        });
      }

      if (cameraMode === 'firstPerson') {
        const fpInput: PlayerInputState = {
          forward: keysDown.has('KeyW') || keysDown.has('ArrowUp') || vInput.moveY > 0.25,
          backward: keysDown.has('KeyS') || keysDown.has('ArrowDown') || vInput.moveY < -0.25,
          left: keysDown.has('KeyA') || keysDown.has('ArrowLeft') || vInput.moveX < -0.25,
          right: keysDown.has('KeyD') || keysDown.has('ArrowRight') || vInput.moveX > 0.25,
          sprint: keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || vInput.sprintOrReverse,
          jump: keysDown.has('Space') || vInput.brakeOrJump,
        };

        const drivables = buildDrivableVehicleColliderList(
          tugState,
          fuelState,
          cateringState,
          pushbackState,
          plowState,
          deiceState,
        );
        fillDynamicVehicleColliders(_dynamicColliders, sim, {
          drivableVehicles: drivables,
          tugTrailers: tugState.trailers,
          includeHighwayCars: playerPose.z < -125,
        });
        let remainingDt = rawDt;
        while (remainingDt > 0.0001) {
          const stepDt = Math.min(0.04, remainingDt);
          playerPose = stepFirstPersonPlayer(playerPose, fpInput, sim, stepDt, _dynamicColliders);
          remainingDt -= stepDt;
        }

        const speed2d = Math.hypot(playerPose.vx, playerPose.vz);
        const moveIntensity = Math.min(1, speed2d / 6.5);
        const headBob =
          !prefersReducedMotion && playerPose.grounded
            ? Math.sin(playerPose.walkDistance * 2.1) * 0.045 * moveIntensity
            : 0;

        camera.position.set(playerPose.x, playerPose.y + headBob, playerPose.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.set(playerPose.pitch, playerPose.yaw, 0, 'YXZ');

        // Throttled center-reticle raycast for interactive apron targets
        if (now - lastRaycastMs > 75) {
          lastRaycastMs = now;
          raycaster.setFromCamera(_centerNdc, camera);
          const hits = raycaster.intersectObjects(interactables, false);
          let resolvedTarget: WorldInteractionTarget | null = null;

          for (const hit of hits) {
            const candidate = hit.object.userData.interaction as WorldInteractionTarget | undefined;
            if (!candidate) continue;
            if (hit.distance > candidate.maxDistance) continue;

            if (candidate.standId) {
              const stand = sim.stands.find((s) => s.standId === candidate.standId);
              if (stand && stand.phase === 'TAXI_OUT' && candidate.kind === 'aircraft_pushback') {
                continue;
              }
              if (stand && stand.phase !== 'DOCKED_SERVICING' && stand.phase !== 'BOARDING') {
                resolvedTarget = {
                  ...candidate,
                  actionLabel: `Inspect Stand ${stand.standId} · ${formatPhaseLabel(stand.phase)}`,
                };
                break;
              }
            }

            resolvedTarget = candidate;
            break;
          }

          setActiveTarget(resolvedTarget);
        }
      } else if (cameraMode === 'orbit') {
        // Smooth damped camera preset transitions
        if (camTransitionActive) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosTarget.x, 5.2, rawDt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosTarget.y, 5.2, rawDt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosTarget.z, 5.2, rawDt);

          controls.target.x = THREE.MathUtils.damp(controls.target.x, _camLookTarget.x, 5.8, rawDt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _camLookTarget.y, 5.8, rawDt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _camLookTarget.z, 5.8, rawDt);

          if (
            camera.position.distanceTo(_camPosTarget) < 0.25 &&
            controls.target.distanceTo(_camLookTarget) < 0.25
          ) {
            camTransitionActive = false;
          }
        }

        // Keyboard WASD/Arrow panning in Orbit mode
        if (keysDown.size > 0) {
          const panSpeed = 36 * rawDt;
          camera.getWorldDirection(_moveForward);
          _moveForward.y = 0;
          _moveForward.normalize();
          _moveRight.crossVectors(_moveForward, camera.up).normalize();

          let dx = 0;
          let dz = 0;
          if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) {
            dx += _moveForward.x * panSpeed;
            dz += _moveForward.z * panSpeed;
          }
          if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) {
            dx -= _moveForward.x * panSpeed;
            dz -= _moveForward.z * panSpeed;
          }
          if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) {
            dx += _moveRight.x * panSpeed;
            dz += _moveRight.z * panSpeed;
          }
          if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) {
            dx -= _moveRight.x * panSpeed;
            dz -= _moveRight.z * panSpeed;
          }
          if (dx !== 0 || dz !== 0) {
            camTransitionActive = false;
            camera.position.x += dx;
            camera.position.z += dz;
            controls.target.x += dx;
            controls.target.z += dz;
          }
        }

        controls.update();
      }

      // First-time 5-shot in-engine Cinematic Introduction using real airport assets
      if (introActiveRef.current) {
        introElapsed += rawDt;
        const shotDuration = 3.5;
        const totalDuration = shotDuration * 5;
        const progress = Math.min(1, introElapsed / totalDuration);
        const shotIdx = Math.min(4, Math.floor(introElapsed / shotDuration));
        const localT = Math.min(1, (introElapsed - shotIdx * shotDuration) / shotDuration);
        // Smoothstep easing for cinematic glide
        const e = localT * localT * (3 - 2 * localT);
        const s = INTRO_SHOT_PATHS[shotIdx];
        camera.position.set(
          THREE.MathUtils.lerp(s.from[0], s.to[0], e),
          THREE.MathUtils.lerp(s.from[1], s.to[1], e),
          THREE.MathUtils.lerp(s.from[2], s.to[2], e),
        );
        controls.target.set(
          THREE.MathUtils.lerp(s.lookFrom[0], s.lookTo[0], e),
          THREE.MathUtils.lerp(s.lookFrom[1], s.lookTo[1], e),
          THREE.MathUtils.lerp(s.lookFrom[2], s.lookTo[2], e),
        );
        camera.lookAt(controls.target);

        if (shotIdx !== lastReportedIntroShot || now - lastIntroPushMs > 120) {
          lastReportedIntroShot = shotIdx;
          lastIntroPushMs = now;
          introShotCbRef.current?.(shotIdx, progress);
        }

        if (introElapsed >= totalDuration) {
          introElapsed = 0;
          lastReportedIntroShot = -1;
          playerPose = {
            ...createInitialPlayerPose(),
            x: -42,
            z: 14,
            yaw: 0,
            pitch: 0.04,
          };
          applyCameraMode('firstPerson', false);
          introCompleteCbRef.current?.();
        }
      } else if (titleModeRef.current && cameraMode === 'orbit') {
        // Sweeping 3/4 establishing shot showcasing glowing sky, clouds, ATC tower, aircraft & live vehicles
        const t = sim.simTime * 0.065;
        camera.position.set(
          -86 + Math.sin(t) * 18,
          26 + Math.sin(t * 1.2) * 2.5,
          96 + Math.cos(t) * 10,
        );
        controls.target.set(16, 11, -12);
        controls.update();
      }

      if (renderer.shadowMap.enabled) {
        shadowFrameCounter = (shadowFrameCounter + 1) % 8;
        if (shadowFrameCounter === 0) {
          renderer.shadowMap.needsUpdate = true;
        }
      }
      renderer.render(scene, camera);

      // Throttled HUD snapshot, driving telemetry, debug dataset & render stats push (<= 4Hz for silky high FPS)
      if (now - lastHudPushMs > 240) {
        lastHudPushMs = now;
        document.body.dataset.drawCalls = String(renderer.info.render.calls);
        document.body.dataset.triangles = String(renderer.info.render.triangles);
        document.body.dataset.tugPos = `${tugState.x.toFixed(1)},${tugState.z.toFixed(1)}`;
        document.body.dataset.fuelPos = `${fuelState.x.toFixed(1)},${fuelState.z.toFixed(1)}`;
        document.body.dataset.pushbackPos = `${pushbackState.x.toFixed(1)},${pushbackState.z.toFixed(1)}`;
        document.body.dataset.plowPos = `${plowState.x.toFixed(1)},${plowState.z.toFixed(1)}`;
        document.body.dataset.cateringPos = `${cateringState.x.toFixed(1)},${cateringState.z.toFixed(1)}`;
        document.body.dataset.autoDrivePhases =
          `tug:${crewTracks.baggage_tug.phase},fuel:${crewTracks.fuel_bowser.phase},cat:${crewTracks.catering_truck.phase},push:${crewTracks.pushback_tractor.phase},deice:${crewTracks.deice_truck.phase},plow:${crewTracks.snow_plow.phase}`;
        document.body.dataset.playerPos = `${playerPose.x.toFixed(1)},${playerPose.z.toFixed(1)}`;
        document.body.dataset.tugSpeed = isDrivingMode(cameraMode)
          ? `${Math.round(Math.abs(getActiveVehiclePose(cameraMode).speed) * 3.6)}`
          : '0';
        snapshotCbRef.current(sim);
        if (isDrivingMode(cameraMode)) {
          pushTelemetryNow();
        }
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    // Signal readiness for verification and start loop
    document.body.dataset.sceneReady = 'true';
    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.clearTimeout(feedbackTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      audioEngine.dispose();
      atmosphere.dispose();
      apronEnv.dispose();
      lowPolyCity.dispose();
      richScenery.dispose();
      distantMountains.dispose();
      missionBeacon.dispose();
      terminal.dispose();
      countryDecor.dispose();
      terminalInterior.dispose();
      gseFleet.dispose();
      drivableTug.dispose();
      drivableFuel.dispose();
      drivablePushback.dispose();
      drivablePlow.dispose();
      drivableDeice.dispose();
      drivableCatering.dispose();
      snowBlanket.dispose();
      tyreTracks.dispose();
      npcAndBuses.dispose();
      autoAircraftMeshes.forEach((a) => a.dispose());
      taxiPlane.dispose();
      jetways.forEach((j) => j.dispose());
      standAircraft.forEach((a) => a.dispose());
      standServiceRigs.forEach((r) => r.dispose());
      pushbackTugs.forEach((t) => t.dispose());
      materials.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full bg-slate-950 touch-none select-none">
      <div
        ref={mountRef}
        data-testid="apron-webgl-canvas"
        className="w-full h-full touch-none"
        aria-label="Interactive 3D Chinese airport apron and terminal scene"
      />
      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 text-slate-200 text-sm">
          Graphics context paused. Restoring 3D airport environment...
        </div>
      )}
    </div>
  );
};
