import * as THREE from 'three';
import { RUNWAY_Z } from '../../sim/aircraftTrafficController';
import { SimpleGroundVehicleState } from '../../sim/baggageTugPhysics';
import { AirportMaterialLibrary } from '../materials';

export interface SnowBlanketHandle {
  group: THREE.Group;
  updateSnow: (snowAccumulation: number, runwaySnowCover: number) => void;
  dispose: () => void;
}

export function buildSnowBlanketSystem(): SnowBlanketHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const groundSnowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6eff8,
      roughness: 0.94,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );

  // Outer grass / airfield perimeter blanket
  const earthSnowGeo = track(new THREE.PlaneGeometry(1560, 1560));
  earthSnowGeo.rotateX(-Math.PI / 2);
  const earthSnow = new THREE.Mesh(earthSnowGeo, groundSnowMat);
  earthSnow.position.y = -0.02;
  earthSnow.receiveShadow = true;
  group.add(earthSnow);

  // Apron light snow frosting (keeps yellow/red markings subtly readable beneath)
  const apronFrostMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce8f5,
      roughness: 0.88,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const apronFrostGeo = track(new THREE.PlaneGeometry(356, 134));
  apronFrostGeo.rotateX(-Math.PI / 2);
  const apronFrost = new THREE.Mesh(apronFrostGeo, apronFrostMat);
  apronFrost.position.set(0, 0.048, -6);
  group.add(apronFrost);

  // Runway snow cover overlay (cleared dynamically when driving the Snow Plow!)
  const runwaySnowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2edf8,
      roughness: 0.9,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const runwaySnowGeo = track(new THREE.PlaneGeometry(910, 46));
  runwaySnowGeo.rotateX(-Math.PI / 2);
  const runwaySnow = new THREE.Mesh(runwaySnowGeo, runwaySnowMat);
  runwaySnow.position.set(0, 0.052, RUNWAY_Z);
  group.add(runwaySnow);

  // Plowed snow banks flanking the main service road & apron edge
  const bankGeo = track(new THREE.CylinderGeometry(1.1, 2.2, 240, 8));
  bankGeo.rotateZ(Math.PI / 2);
  const bankNorth = new THREE.Mesh(bankGeo, groundSnowMat);
  bankNorth.position.set(0, 0.2, -34.2);
  bankNorth.scale.set(1, 0.36, 0.72);
  group.add(bankNorth);

  const bankSouth = new THREE.Mesh(bankGeo, groundSnowMat);
  bankSouth.position.set(0, 0.2, 60.2);
  bankSouth.scale.set(1, 0.42, 0.85);
  group.add(bankSouth);

  const updateSnow = (snowAccumulation: number, runwaySnowCover: number) => {
    const s = Math.max(0, Math.min(1, snowAccumulation));
    const rw = Math.max(0, Math.min(1, runwaySnowCover));
    // Partial transparency lets lush landscaped grass lawns peek naturally beneath winter snow
    groundSnowMat.opacity = s * 0.56;
    apronFrostMat.opacity = s * 0.42;
    runwaySnowMat.opacity = rw * 0.78;
    const bankScale = 0.08 + s * 0.55;
    bankNorth.visible = s > 0.08;
    bankSouth.visible = s > 0.08;
    bankNorth.scale.set(1, bankScale * 0.85, 0.72);
    bankSouth.scale.set(1, bankScale, 0.85);
  };

  return {
    group,
    updateSnow,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface TyreTracksHandle {
  mesh: THREE.InstancedMesh;
  recordTrack: (x: number, z: number, yaw: number, axleHalfWidth: number) => void;
  clear: () => void;
  dispose: () => void;
}

const MAX_TRACK_SEGMENTS = 280;

export function buildTyreTracksPool(): TyreTracksHandle {
  const geo = new THREE.PlaneGeometry(0.42, 1.35);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x3f4c5c,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, MAX_TRACK_SEGMENTS);
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  dummy.position.set(0, -10, 0);
  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let i = 0; i < MAX_TRACK_SEGMENTS; i++) {
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;

  let cursor = 0;
  const recordTrack = (x: number, z: number, yaw: number, axleHalfWidth: number) => {
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);
    for (const side of [-1, 1]) {
      dummy.position.set(x + rightX * axleHalfWidth * side, 0.06, z + rightZ * axleHalfWidth * side);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(cursor, dummy.matrix);
      cursor = (cursor + 1) % MAX_TRACK_SEGMENTS;
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  const clear = () => {
    dummy.position.set(0, -10, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    for (let i = 0; i < MAX_TRACK_SEGMENTS; i++) {
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    cursor = 0;
  };

  return {
    mesh,
    recordTrack,
    clear,
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}

export interface DrivableSnowPlowHandle {
  group: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  interactiveProxy: THREE.Mesh;
  sync: (state: SimpleGroundVehicleState, simTime: number) => void;
  dispose: () => void;
}

export function buildDrivableSnowPlow(
  materials: AirportMaterialLibrary,
): DrivableSnowPlowHandle {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const orangeMat = track(
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.25 }),
  );
  const darkMetal = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.55 }),
  );
  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.8,
      roughness: 0.25,
    }),
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: new THREE.Color(0xfef9c3),
      emissiveIntensity: 1.6,
    }),
  );
  const brakeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.3,
    }),
  );

  // Heavy chassis frame
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(2.55, 0.72, 6.9)), darkMetal);
  chassis.position.set(0, 0.86, 0);
  chassis.castShadow = true;
  bodyTilt.add(chassis);

  // Orange winter cab
  const cab = new THREE.Mesh(track(new THREE.BoxGeometry(2.45, 2.0, 2.35)), orangeMat);
  cab.position.set(0, 2.15, 1.9);
  cab.castShadow = true;
  bodyTilt.add(cab);

  const windshield = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.18, 0.88, 0.14)),
    materials.towerGlass,
  );
  windshield.position.set(0, 2.45, 3.04);
  bodyTilt.add(windshield);

  // Rear salt/de-ice spreader hopper
  const hopper = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 1.35, 3.9)), orangeMat);
  hopper.position.set(0, 1.88, -1.4);
  hopper.castShadow = true;
  bodyTilt.add(hopper);

  const hopperTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.15, 0.35, 3.55)),
    materials.steelTrussWhite,
  );
  hopperTop.position.set(0, 2.66, -1.4);
  bodyTilt.add(hopperTop);

  // Rear hazard chevron bumper strip & salt spreader chute
  const hazardMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.48, metalness: 0.15 }),
  );
  const rearStripe = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.42, 0.24, 0.08)),
    hazardMat,
  );
  rearStripe.position.set(0, 1.48, -3.38);
  bodyTilt.add(rearStripe);

  const chute = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.28, 0.9, 10)),
    darkMetal,
  );
  chute.position.set(0, 0.9, -3.48);
  bodyTilt.add(chute);

  const exhaust = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.08, 0.09, 2.1, 8)),
    darkMetal,
  );
  exhaust.position.set(1.06, 2.45, 0.65);
  bodyTilt.add(exhaust);

  const cabBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.72, 0.16, 0.28)),
    darkMetal,
  );
  cabBar.position.set(0, 3.22, 1.9);
  bodyTilt.add(cabBar);

  // Angled heavy front steel plow blade
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.68, 4.15);
  bladeGroup.rotation.y = 0.22;
  const blade = new THREE.Mesh(track(new THREE.BoxGeometry(5.1, 1.18, 0.28)), materials.safetyYellow);
  blade.castShadow = true;
  bladeGroup.add(blade);
  const scraper = new THREE.Mesh(track(new THREE.BoxGeometry(5.15, 0.22, 0.38)), darkMetal);
  scraper.position.y = -0.52;
  bladeGroup.add(scraper);
  bodyTilt.add(bladeGroup);

  // Roof beacons & lights
  const beaconGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 0.34, 10));
  for (const bx of [-0.72, 0.72]) {
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(bx, 3.3, 1.9);
    bodyTilt.add(beacon);

    const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.22, 0.1)), headlightMat);
    hl.position.set(bx, 1.32, 3.12);
    bodyTilt.add(hl);

    const bl = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.2, 0.1)), brakeMat);
    bl.position.set(bx, 1.28, -3.48);
    bodyTilt.add(bl);
  }

  // Wheels
  const wheelGeo = track(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  const wheelCoords: Array<[number, number]> = [
    [-1.28, 2.05],
    [1.28, 2.05],
    [-1.28, -1.65],
    [1.28, -1.65],
    [-1.28, -2.75],
    [1.28, -2.75],
  ];
  for (const [wx, wz] of wheelCoords) {
    const w = new THREE.Mesh(wheelGeo, darkMetal);
    w.position.set(wx, 0.52, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  }

  const interactiveProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.2, 3.6, 8.8)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  interactiveProxy.position.set(0, 1.8, 0.4);
  interactiveProxy.layers.set(1);
  interactiveProxy.userData.interaction = {
    id: 'snow_plow_1',
    kind: 'drive_plow',
    title: 'Runway Snow Plow · SP-01',
    actionLabel: 'Dispatch Snow Plow (Clear Runway)',
    maxDistance: 14,
  };
  group.add(interactiveProxy);

  const sync = (state: SimpleGroundVehicleState, simTime: number) => {
    group.position.set(state.x, 0, state.z);
    group.rotation.y = state.yaw;
    bodyTilt.rotation.x = state.chassisPitch;
    bodyTilt.rotation.z = state.chassisRoll;
    for (let i = 0; i < wheels.length; i++) {
      wheels[i].rotation.x = state.wheelSpin;
      if (i < 2) wheels[i].rotation.y = state.steerAngle;
    }
    const pulse = 0.6 + 2.4 * (0.5 + 0.5 * Math.sin(simTime * 9.5));
    beaconMat.emissiveIntensity = pulse;
    headlightMat.emissiveIntensity = state.headlightsOn ? 2.4 : 0.08;
    brakeMat.emissiveIntensity = state.braking || state.parkingBrake ? 3.2 : 0.35;
  };

  return {
    group,
    beaconMat,
    brakeMat,
    interactiveProxy,
    sync,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export interface DrivableDeiceTruckHandle {
  group: THREE.Group;
  boomPivot: THREE.Group;
  sprayCone: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  interactiveProxy: THREE.Mesh;
  sync: (state: SimpleGroundVehicleState, simTime: number, spraying: boolean) => void;
  dispose: () => void;
}

export function buildDrivableDeiceTruck(
  materials: AirportMaterialLibrary,
): DrivableDeiceTruckHandle {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const tealMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.2 }),
  );
  const darkMetal = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.5 }),
  );
  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 1.5,
    }),
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: new THREE.Color(0xfef9c3),
      emissiveIntensity: 1.5,
    }),
  );
  const brakeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.3,
    }),
  );

  // Chassis
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 0.65, 6.8)), darkMetal);
  chassis.position.set(0, 0.8, 0);
  chassis.castShadow = true;
  bodyTilt.add(chassis);

  // Cab
  const cab = new THREE.Mesh(track(new THREE.BoxGeometry(2.3, 1.85, 2.2)), materials.steelTrussWhite);
  cab.position.set(0, 2.0, 2.0);
  cab.castShadow = true;
  bodyTilt.add(cab);

  const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(2.34, 0.35, 2.22)), tealMat);
  stripe.position.set(0, 1.65, 2.0);
  bodyTilt.add(stripe);

  const windshield = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.05, 0.78, 0.14)),
    materials.towerGlass,
  );
  windshield.position.set(0, 2.3, 3.07);
  bodyTilt.add(windshield);

  // Glycol heated tank
  const tankGeo = track(new THREE.CylinderGeometry(1.02, 1.02, 3.7, 16));
  tankGeo.rotateX(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, tealMat);
  tank.position.set(0, 1.98, -1.35);
  tank.castShadow = true;
  bodyTilt.add(tank);

  // Articulated spray boom + operator basket
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, 2.65, -2.5);
  const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.42, 5.2)), materials.steelTrussWhite);
  arm.position.set(0, 1.2, 2.1);
  arm.rotation.x = -0.35;
  arm.castShadow = true;
  boomPivot.add(arm);

  const basket = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.95, 1.05)), tealMat);
  basket.position.set(0, 2.35, 4.45);
  boomPivot.add(basket);

  const sprayMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const sprayGeo = track(new THREE.ConeGeometry(1.45, 5.8, 12, 1, true));
  sprayGeo.rotateX(Math.PI / 2);
  const sprayCone = new THREE.Mesh(sprayGeo, sprayMat);
  sprayCone.position.set(0, 2.3, 7.6);
  sprayCone.visible = false;
  boomPivot.add(sprayCone);
  bodyTilt.add(boomPivot);

  for (const bx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.2, 0.1)), headlightMat);
    hl.position.set(bx, 1.24, 3.12);
    bodyTilt.add(hl);
    const bl = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.18, 0.1)), brakeMat);
    bl.position.set(bx, 1.18, -3.42);
    bodyTilt.add(bl);
  }
  const beacon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 10)), beaconMat);
  beacon.position.set(0, 3.08, 2.0);
  bodyTilt.add(beacon);

  const wheelGeo = track(new THREE.CylinderGeometry(0.48, 0.48, 0.36, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels: THREE.Mesh[] = [];
  for (const [wx, wz] of [
    [-1.18, 2.1],
    [1.18, 2.1],
    [-1.18, -1.75],
    [1.18, -1.75],
  ]) {
    const w = new THREE.Mesh(wheelGeo, darkMetal);
    w.position.set(wx, 0.48, wz);
    w.castShadow = true;
    group.add(w);
    wheels.push(w);
  }

  const interactiveProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.4, 3.8, 7.8)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  interactiveProxy.position.set(0, 1.9, 0);
  interactiveProxy.layers.set(1);
  interactiveProxy.userData.interaction = {
    id: 'deice_truck_1',
    kind: 'drive_deice',
    title: 'Aircraft De-Icing Truck · DI-02',
    actionLabel: 'Dispatch De-Ice Truck (Glycol Spray)',
    maxDistance: 14,
  };
  group.add(interactiveProxy);

  const sync = (state: SimpleGroundVehicleState, simTime: number, spraying: boolean) => {
    group.position.set(state.x, 0, state.z);
    group.rotation.y = state.yaw;
    bodyTilt.rotation.x = state.chassisPitch;
    bodyTilt.rotation.z = state.chassisRoll;
    for (let i = 0; i < wheels.length; i++) {
      wheels[i].rotation.x = state.wheelSpin;
      if (i < 2) wheels[i].rotation.y = state.steerAngle;
    }
    const targetPitch = spraying ? -0.32 + Math.sin(simTime * 2.2) * 0.08 : 0.08;
    boomPivot.rotation.x += (targetPitch - boomPivot.rotation.x) * 0.1;
    boomPivot.rotation.y = spraying ? Math.sin(simTime * 1.4) * 0.28 : 0;
    sprayCone.visible = spraying;
    if (spraying) {
      sprayCone.scale.set(1, 1, 0.85 + Math.sin(simTime * 12) * 0.15);
    }
    beaconMat.emissiveIntensity = 0.8 + 1.8 * (0.5 + 0.5 * Math.sin(simTime * 7.5));
    headlightMat.emissiveIntensity = state.headlightsOn ? 2.4 : 0.08;
    brakeMat.emissiveIntensity = state.braking || state.parkingBrake ? 3.2 : 0.35;
  };

  return {
    group,
    boomPivot,
    sprayCone,
    beaconMat,
    brakeMat,
    interactiveProxy,
    sync,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
