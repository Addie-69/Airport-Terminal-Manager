import * as THREE from 'three';
import { BaggageTugState, SimpleGroundVehicleState } from '../../sim/baggageTugPhysics';
import { AirportMaterialLibrary } from '../materials';
import { createFuelTankTexture } from '../textures';

export interface GseFleetHandle {
  group: THREE.Group;
  baggageTrain: THREE.Group;
  fuelTruck: THREE.Group;
  followMeCar: THREE.Group;
  fireTender: THREE.Group;
  lavatoryTruck: THREE.Group;
  interactiveProxies: THREE.Mesh[];
  dispose: () => void;
}

export interface DrivableBaggageTugHandle {
  group: THREE.Group;
  tractor: THREE.Group;
  interactiveProxy: THREE.Mesh;
  sync: (state: BaggageTugState, simTime: number) => void;
  dispose: () => void;
}

export interface DrivableSimpleVehicleHandle {
  group: THREE.Group;
  interactiveProxy: THREE.Mesh;
  sync: (state: SimpleGroundVehicleState, simTime: number) => void;
  dispose: () => void;
}

function addWheelSet(
  parent: THREE.Group,
  positions: Array<[number, number]>,
  radius: number,
  width: number,
  materials: AirportMaterialLibrary,
  track: <T extends { dispose: () => void }>(d: T) => T,
) {
  const wheelGeo = track(new THREE.CylinderGeometry(radius, radius, width, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of positions) {
    const w = new THREE.Mesh(wheelGeo, materials.rubberTire);
    w.position.set(wx, radius, wz);
    w.castShadow = true;
    parent.add(w);
  }
}

export function buildPushbackTractor(materials: AirportMaterialLibrary): {
  group: THREE.Group;
  dispose: () => void;
} {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Low-profile widebody/narrowbody pushback tug
  const chassisGeo = track(new THREE.BoxGeometry(2.3, 0.72, 4.6));
  const chassis = new THREE.Mesh(chassisGeo, materials.safetyYellow);
  chassis.position.set(0, 0.74, 0);
  chassis.castShadow = true;
  group.add(chassis);

  const cabGeo = track(new THREE.BoxGeometry(2.05, 0.85, 1.8));
  const cab = new THREE.Mesh(cabGeo, materials.jetwayAccent);
  cab.position.set(0, 1.5, 0.4);
  group.add(cab);

  const glassGeo = track(new THREE.BoxGeometry(1.92, 0.56, 1.86));
  const glass = new THREE.Mesh(glassGeo, materials.cockpitGlass);
  glass.position.set(0, 1.52, 0.4);
  group.add(glass);

  const beaconGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 10));
  const beacon = new THREE.Mesh(beaconGeo, materials.safetyYellow);
  beacon.position.set(0, 2.04, 0.4);
  group.add(beacon);

  // Heavy towbar extending toward aircraft nose gear (-Z)
  const towbarGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8));
  towbarGeo.rotateX(Math.PI / 2);
  const towbar = new THREE.Mesh(towbarGeo, materials.safetyRed);
  towbar.position.set(0, 0.52, -3.6);
  group.add(towbar);

  addWheelSet(
    group,
    [
      [-1.08, -1.45],
      [1.08, -1.45],
      [-1.08, 1.45],
      [1.08, 1.45],
    ],
    0.46,
    0.34,
    materials,
    track,
  );

  const shadowGeo = track(new THREE.CircleGeometry(2.8, 16));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(shadowGeo, materials.contactShadow);
  shadow.scale.set(0.7, 1, 1.3);
  shadow.position.set(0, 0.02, 0);
  group.add(shadow);

  return {
    group,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function buildGseFleet(
  materials: AirportMaterialLibrary,
  maxAnisotropy: number,
): GseFleetHandle {
  const group = new THREE.Group();
  const interactiveProxies: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // 1. Baggage Tug + 3 Luggage Carts (along airside service road)
  const baggageTrain = new THREE.Group();
  const tugBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.45, 0.85, 2.7)),
    materials.safetyYellow,
  );
  tugBody.position.set(0, 0.72, 0);
  tugBody.castShadow = true;
  baggageTrain.add(tugBody);

  const tugCab = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.32, 0.78, 1.15)),
    materials.cockpitGlass,
  );
  tugCab.position.set(0, 1.48, 0.25);
  baggageTrain.add(tugCab);

  addWheelSet(
    baggageTrain,
    [
      [-0.72, -0.85],
      [0.72, -0.85],
      [-0.72, 0.85],
      [0.72, 0.85],
    ],
    0.32,
    0.22,
    materials,
    track,
  );

  // 3 trailed baggage dollies
  const cartGeo = track(new THREE.BoxGeometry(1.55, 0.28, 2.45));
  const roofGeo = track(new THREE.BoxGeometry(1.58, 0.1, 2.48));
  const postGeo = track(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 6));
  const bagGeo = track(new THREE.BoxGeometry(0.55, 0.42, 0.72));
  const bagColors = [0x1d4ed8, 0xb91c1c, 0x334155, 0xd97706];

  for (let c = 1; c <= 3; c++) {
    const zOff = -c * 3.15;
    const cart = new THREE.Group();
    cart.position.set(0, 0, zOff);

    const bed = new THREE.Mesh(cartGeo, materials.steelTrussWhite);
    bed.position.y = 0.46;
    cart.add(bed);

    const canopy = new THREE.Mesh(roofGeo, materials.jetwayAccent);
    canopy.position.y = 1.66;
    cart.add(canopy);

    for (const px of [-0.7, 0.7]) {
      for (const pz of [-1.1, 1.1]) {
        const post = new THREE.Mesh(postGeo, materials.steelTrussWhite);
        post.position.set(px, 1.06, pz);
        cart.add(post);
      }
    }

    // Luggage stacks inside cart
    for (let b = 0; b < 3; b++) {
      const bMat = track(
        new THREE.MeshStandardMaterial({
          color: bagColors[(c + b) % bagColors.length],
          roughness: 0.6,
        }),
      );
      const bag = new THREE.Mesh(bagGeo, bMat);
      bag.position.set((b % 2 === 0 ? -0.32 : 0.32), 0.82, -0.55 + b * 0.55);
      cart.add(bag);
    }

    addWheelSet(
      cart,
      [
        [-0.72, -0.8],
        [0.72, -0.8],
        [-0.72, 0.8],
        [0.72, 0.8],
      ],
      0.26,
      0.18,
      materials,
      track,
    );
    baggageTrain.add(cart);
  }
  group.add(baggageTrain);

  // 2. China Aviation Oil (中国航油) Jet A-1 Fuel Tanker Truck
  const fuelTruck = new THREE.Group();
  const fuelTex = track(createFuelTankTexture(maxAnisotropy));
  const fuelTankMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: fuelTex,
      roughness: 0.25,
      metalness: 0.2,
      clearcoat: 0.7,
    }),
  );

  const tankGeo = track(new THREE.CylinderGeometry(1.15, 1.15, 5.6, 18));
  tankGeo.rotateX(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, [
    fuelTankMat,
    materials.steelTrussWhite,
    materials.steelTrussWhite,
  ]);
  tank.position.set(0, 1.95, -1.1);
  tank.castShadow = true;
  fuelTruck.add(tank);

  const fuelCab = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.25, 1.85, 2.0)),
    materials.steelTrussWhite,
  );
  fuelCab.position.set(0, 1.55, 2.8);
  fuelCab.castShadow = true;
  fuelTruck.add(fuelCab);

  const fuelGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.05, 0.75, 2.06)),
    materials.cockpitGlass,
  );
  fuelGlass.position.set(0, 1.92, 2.82);
  fuelTruck.add(fuelGlass);

  const fuelChassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 0.42, 7.6)),
    materials.jetwayAccent,
  );
  fuelChassis.position.set(0, 0.78, 0.1);
  fuelTruck.add(fuelChassis);

  addWheelSet(
    fuelTruck,
    [
      [-1.02, -2.5],
      [1.02, -2.5],
      [-1.02, -1.2],
      [1.02, -1.2],
      [-1.02, 2.6],
      [1.02, 2.6],
    ],
    0.48,
    0.3,
    materials,
    track,
  );

  const fuelShadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(4.2, 16)),
    materials.contactShadow,
  );
  fuelShadow.rotation.x = -Math.PI / 2;
  fuelShadow.scale.set(0.55, 1, 1.2);
  fuelShadow.position.y = 0.02;
  fuelTruck.add(fuelShadow);
  group.add(fuelTruck);

  // 3. Follow-Me / Apron Safety Operations Vehicle
  const followMeCar = new THREE.Group();
  const carBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.9, 0.78, 4.2)),
    materials.safetyYellow,
  );
  carBody.position.set(0, 0.74, 0);
  carBody.castShadow = true;
  followMeCar.add(carBody);

  const carCabin = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.7, 0.68, 2.1)),
    materials.cockpitGlass,
  );
  carCabin.position.set(0, 1.44, -0.2);
  followMeCar.add(carCabin);

  const lightbar = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.25, 0.18, 0.32)),
    materials.safetyRed,
  );
  lightbar.position.set(0, 1.88, -0.2);
  followMeCar.add(lightbar);

  addWheelSet(
    followMeCar,
    [
      [-0.9, -1.25],
      [0.9, -1.25],
      [-0.9, 1.25],
      [0.9, 1.25],
    ],
    0.36,
    0.22,
    materials,
    track,
  );
  group.add(followMeCar);

  // 4. ARFF Airport Crash Fire Tender (6x6 with roof water cannon)
  const fireTender = new THREE.Group();
  const fireBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.75, 1.85, 8.8)),
    materials.safetyRed,
  );
  fireBody.position.set(0, 1.48, 0);
  fireBody.castShadow = true;
  fireTender.add(fireBody);

  const fireStripe = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.79, 0.24, 8.84)),
    materials.safetyYellow,
  );
  fireStripe.position.set(0, 1.38, 0);
  fireTender.add(fireStripe);

  const fireGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.55, 0.85, 2.1)),
    materials.cockpitGlass,
  );
  fireGlass.position.set(0, 1.82, 3.2);
  fireTender.add(fireGlass);

  const turretBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.22, 0.28, 0.4, 10)),
    materials.chromeMetal,
  );
  turretBase.position.set(0, 2.58, 2.4);
  fireTender.add(turretBase);

  const turretNozzle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 8)),
    materials.chromeMetal,
  );
  turretNozzle.rotation.x = Math.PI / 2 - 0.18;
  turretNozzle.position.set(0, 2.82, 2.95);
  fireTender.add(turretNozzle);

  addWheelSet(
    fireTender,
    [
      [-1.25, -2.9],
      [1.25, -2.9],
      [-1.25, -1.1],
      [1.25, -1.1],
      [-1.25, 2.7],
      [1.25, 2.7],
    ],
    0.58,
    0.36,
    materials,
    track,
  );
  group.add(fireTender);

  // 5. Potable Water / Lavatory Service Truck
  const lavatoryTruck = new THREE.Group();
  const lavChassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.05, 0.42, 5.8)),
    materials.jetwayAccent,
  );
  lavChassis.position.set(0, 0.68, 0);
  lavatoryTruck.add(lavChassis);

  const lavCab = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.0, 1.55, 1.75)),
    materials.steelTrussWhite,
  );
  lavCab.position.set(0, 1.4, 1.95);
  lavatoryTruck.add(lavCab);

  const lavGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.88, 0.65, 1.8)),
    materials.cockpitGlass,
  );
  lavGlass.position.set(0, 1.72, 1.98);
  lavatoryTruck.add(lavGlass);

  const lavTankMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.2,
    }),
  );
  const lavTank = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.92, 1.25, 3.35)),
    lavTankMat,
  );
  lavTank.position.set(0, 1.5, -0.85);
  lavTank.castShadow = true;
  lavatoryTruck.add(lavTank);

  addWheelSet(
    lavatoryTruck,
    [
      [-0.96, -1.8],
      [0.96, -1.8],
      [-0.96, 1.9],
      [0.96, 1.9],
    ],
    0.42,
    0.26,
    materials,
    track,
  );
  group.add(lavatoryTruck);

  // 6. Instanced Safety Cones around Stand 301 & 303 wingtips/engines
  const coneGeo = track(new THREE.ConeGeometry(0.24, 0.72, 10));
  const coneCoords: Array<[number, number]> = [
    [-95, -4],
    [-61, -4],
    [-86, -15],
    [-70, -15],
    [-44, 4],
    [-8, 4],
    [10, -4],
    [42, -4],
    [60, 2],
    [96, 2],
  ];
  const cones = new THREE.InstancedMesh(coneGeo, materials.safetyRed, coneCoords.length);
  const dummy = new THREE.Object3D();
  coneCoords.forEach(([cx, cz], i) => {
    dummy.position.set(cx, 0.36, cz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cones.setMatrixAt(i, dummy.matrix);
  });
  cones.instanceMatrix.needsUpdate = true;
  cones.computeBoundingSphere();
  group.add(cones);

  const addVehicleProxy = (
    parent: THREE.Group,
    size: [number, number, number],
    id: string,
    title: string,
  ) => {
    const proxy = new THREE.Mesh(
      track(new THREE.BoxGeometry(...size)),
      track(new THREE.MeshBasicMaterial({ visible: false })),
    );
    proxy.position.y = size[1] / 2;
    proxy.layers.set(1);
    proxy.userData.interaction = {
      id,
      kind: 'gse_vehicle',
      title,
      actionLabel: 'Toggle Apron Ground Traffic',
      maxDistance: 24,
    };
    parent.add(proxy);
    interactiveProxies.push(proxy);
  };

  addVehicleProxy(baggageTrain, [2.2, 2.2, 11], 'gse_baggage', 'Baggage Tug & Dollies');
  addVehicleProxy(fuelTruck, [2.8, 3.2, 8.2], 'gse_fuel', 'China Aviation Oil · Jet A-1 Tanker');
  addVehicleProxy(followMeCar, [2.4, 2.2, 4.8], 'gse_follow', 'Apron Follow-Me Operations Vehicle');
  addVehicleProxy(fireTender, [3.0, 3.0, 9.2], 'gse_fire', 'ARFF 6x6 Crash Fire Tender');
  addVehicleProxy(lavatoryTruck, [2.4, 2.4, 6.2], 'gse_lav', 'Potable Water & Lavatory Service');

  return {
    group,
    baggageTrain,
    fuelTruck,
    followMeCar,
    fireTender,
    lavatoryTruck,
    interactiveProxies,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function buildDrivableBaggageTug(
  materials: AirportMaterialLibrary,
): DrivableBaggageTugHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // 1. Player-Drivable Electric Baggage Tractor (yaw = 0 faces +Z)
  const tractor = new THREE.Group();
  const bodyGroup = new THREE.Group();
  tractor.add(bodyGroup);

  const chassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.52, 0.42, 2.95)),
    materials.jetwayAccent,
  );
  chassis.position.set(0, 0.45, 0);
  chassis.castShadow = true;
  bodyGroup.add(chassis);

  const hoodBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.48, 0.62, 2.75)),
    materials.safetyYellow,
  );
  hoodBody.position.set(0, 0.92, -0.02);
  hoodBody.castShadow = true;
  bodyGroup.add(hoodBody);

  // Front black rubberized bumper + tow eye
  const bumperGeo = track(new THREE.BoxGeometry(1.58, 0.24, 0.18));
  const frontBumper = new THREE.Mesh(bumperGeo, materials.rubberTire);
  frontBumper.position.set(0, 0.46, 1.48);
  bodyGroup.add(frontBumper);

  const rearBumper = new THREE.Mesh(bumperGeo, materials.rubberTire);
  rearBumper.position.set(0, 0.46, -1.48);
  bodyGroup.add(rearBumper);

  // Cab roof pillars & tinted panoramic windshield
  const cabGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.32, 0.68, 1.32)),
    materials.cockpitGlass,
  );
  cabGlass.position.set(0, 1.54, 0.05);
  bodyGroup.add(cabGlass);

  const cabRoof = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.42, 0.1, 1.46)),
    materials.steelTrussWhite,
  );
  cabRoof.position.set(0, 1.92, 0.05);
  cabRoof.castShadow = true;
  bodyGroup.add(cabRoof);

  // Roof amber strobe beacon
  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );
  const beacon = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 10)),
    beaconMat,
  );
  beacon.position.set(0, 2.04, 0.05);
  bodyGroup.add(beacon);

  // Forward LED Headlights
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfffbeb),
      emissiveIntensity: 1.8,
      roughness: 0.15,
    }),
  );
  const lampGeo = track(new THREE.BoxGeometry(0.24, 0.14, 0.06));
  for (const lx of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(lampGeo, headlightMat);
    hl.position.set(lx, 0.88, 1.38);
    bodyGroup.add(hl);
  }

  // Rear Brake / Reverse Tail Lights
  const brakeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.55,
      roughness: 0.25,
    }),
  );
  for (const lx of [-0.54, 0.54]) {
    const tl = new THREE.Mesh(lampGeo, brakeMat);
    tl.position.set(lx, 0.88, -1.4);
    bodyGroup.add(tl);
  }

  // Rear steel tow pintle hitch (z = -1.55)
  const pintle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.2, 0.14, 0.28)),
    materials.chromeMetal,
  );
  pintle.position.set(0, 0.42, -1.55);
  bodyGroup.add(pintle);

  // Side rear-view mirrors & interior steering wheel
  const tugMirrorGeo = track(new THREE.BoxGeometry(0.14, 0.28, 0.08));
  for (const mx of [-0.78, 0.78]) {
    const m = new THREE.Mesh(tugMirrorGeo, materials.rubberTire);
    m.position.set(mx, 1.56, 0.66);
    bodyGroup.add(m);
  }
  const tugWheelRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.2, 0.032, 8, 16)),
    materials.rubberTire,
  );
  tugWheelRim.position.set(0, 1.38, 0.56);
  tugWheelRim.rotation.x = 0.58;
  bodyGroup.add(tugWheelRim);

  // White reverse lights & amber turn indicators
  const tugRevMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.08,
    }),
  );
  const tugIndLMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.05,
    }),
  );
  const tugIndRMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.05,
    }),
  );
  const indGeo = track(new THREE.BoxGeometry(0.14, 0.12, 0.06));
  for (const lx of [-0.34, 0.34]) {
    const rl = new THREE.Mesh(indGeo, tugRevMat);
    rl.position.set(lx, 0.88, -1.4);
    bodyGroup.add(rl);
  }
  for (const lx of [-0.66, 0.66]) {
    const il = new THREE.Mesh(indGeo, lx > 0 ? tugIndLMat : tugIndRMat);
    il.position.set(lx, 0.88, 1.38);
    bodyGroup.add(il);
    const ir = new THREE.Mesh(indGeo, lx > 0 ? tugIndLMat : tugIndRMat);
    ir.position.set(lx, 0.88, -1.4);
    bodyGroup.add(ir);
  }

  // Articulated Front Steering Wheels & Rear Drive Wheels
  const wheelRad = 0.32;
  const wheelGeo = track(new THREE.CylinderGeometry(wheelRad, wheelRad, 0.24, 16));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 12));
  rimGeo.rotateZ(Math.PI / 2);

  const makeWheelMesh = () => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, materials.rubberTire);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, materials.chromeMetal);
    w.add(tire, rim);
    return w;
  };

  const steerPivotFL = new THREE.Group();
  steerPivotFL.position.set(0.76, wheelRad, 0.98);
  const wheelFL = makeWheelMesh();
  steerPivotFL.add(wheelFL);
  tractor.add(steerPivotFL);

  const steerPivotFR = new THREE.Group();
  steerPivotFR.position.set(-0.76, wheelRad, 0.98);
  const wheelFR = makeWheelMesh();
  steerPivotFR.add(wheelFR);
  tractor.add(steerPivotFR);

  const wheelRL = makeWheelMesh();
  wheelRL.position.set(0.76, wheelRad, -0.98);
  tractor.add(wheelRL);

  const wheelRR = makeWheelMesh();
  wheelRR.position.set(-0.76, wheelRad, -0.98);
  tractor.add(wheelRR);

  const tugShadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(2.1, 16)),
    materials.contactShadow,
  );
  tugShadow.rotation.x = -Math.PI / 2;
  tugShadow.scale.set(0.72, 1, 1.2);
  tugShadow.position.y = 0.02;
  tractor.add(tugShadow);

  // Layer-1 interactive proxy so player can walk up in First-Person and board with [E]
  const interactiveProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 2.5, 3.6)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  interactiveProxy.position.set(0, 1.25, 0);
  interactiveProxy.layers.set(1);
  interactiveProxy.userData.interaction = {
    id: 'hero_baggage_tug',
    kind: 'drive_tug',
    title: 'Electric Baggage Tug · Stand 301',
    actionLabel: 'Dispatch Baggage Tug',
    maxDistance: 14,
  };
  tractor.add(interactiveProxy);
  group.add(tractor);

  // 2. Three Articulated Luggage Dolly Carts (independent world transforms)
  const cartBedGeo = track(new THREE.BoxGeometry(1.56, 0.24, 2.45));
  const cartRoofGeo = track(new THREE.BoxGeometry(1.6, 0.09, 2.48));
  const cartPostGeo = track(new THREE.CylinderGeometry(0.038, 0.038, 1.18, 6));
  const drawbarGeo = track(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8));
  drawbarGeo.rotateX(Math.PI / 2);
  const bagGeo = track(new THREE.BoxGeometry(0.56, 0.4, 0.72));
  const bagPalette = [0x1d4ed8, 0xb91c1c, 0x334155, 0xd97706, 0x0f766e];
  const cartWheelGeo = track(new THREE.CylinderGeometry(0.26, 0.26, 0.19, 14));
  cartWheelGeo.rotateZ(Math.PI / 2);
  const cartRimGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.21, 10));
  cartRimGeo.rotateZ(Math.PI / 2);

  const cartRecords: Array<{ root: THREE.Group; wheels: THREE.Group[] }> = [];

  for (let c = 0; c < 3; c++) {
    const cart = new THREE.Group();

    const bed = new THREE.Mesh(cartBedGeo, materials.steelTrussWhite);
    bed.position.y = 0.44;
    bed.castShadow = true;
    cart.add(bed);

    const canopy = new THREE.Mesh(cartRoofGeo, materials.jetwayAccent);
    canopy.position.y = 1.62;
    cart.add(canopy);

    // Forward towbar drawbar reaching toward leader's rear pintle
    const drawbar = new THREE.Mesh(drawbarGeo, materials.safetyYellow);
    drawbar.position.set(0, 0.42, 1.32);
    cart.add(drawbar);

    for (const px of [-0.72, 0.72]) {
      for (const pz of [-1.1, 1.1]) {
        const post = new THREE.Mesh(cartPostGeo, materials.steelTrussWhite);
        post.position.set(px, 1.03, pz);
        cart.add(post);
      }
    }

    // Stacked luggage items inside cart
    for (let b = 0; b < 4; b++) {
      const bMat = track(
        new THREE.MeshStandardMaterial({
          color: bagPalette[(c * 2 + b) % bagPalette.length],
          roughness: 0.58,
        }),
      );
      const bag = new THREE.Mesh(bagGeo, bMat);
      const col = b % 2 === 0 ? -0.34 : 0.34;
      const row = Math.floor(b / 2);
      bag.position.set(col, 0.76 + (b === 3 ? 0.34 : 0), -0.45 + row * 0.85);
      bag.rotation.y = (b % 3 - 1) * 0.08;
      cart.add(bag);
    }

    const cartWheels: THREE.Group[] = [];
    for (const [wx, wz] of [
      [-0.74, -0.82],
      [0.74, -0.82],
      [-0.74, 0.82],
      [0.74, 0.82],
    ] as Array<[number, number]>) {
      const wGroup = new THREE.Group();
      wGroup.position.set(wx, 0.26, wz);
      const tire = new THREE.Mesh(cartWheelGeo, materials.rubberTire);
      tire.castShadow = true;
      const rim = new THREE.Mesh(cartRimGeo, materials.chromeMetal);
      wGroup.add(tire, rim);
      cart.add(wGroup);
      cartWheels.push(wGroup);
    }

    const cartShadow = new THREE.Mesh(
      track(new THREE.CircleGeometry(1.7, 14)),
      materials.contactShadow,
    );
    cartShadow.rotation.x = -Math.PI / 2;
    cartShadow.scale.set(0.75, 1, 1.25);
    cartShadow.position.y = 0.018;
    cart.add(cartShadow);

    group.add(cart);
    cartRecords.push({ root: cart, wheels: cartWheels });
  }

  return {
    group,
    tractor,
    interactiveProxy,
    sync: (state: BaggageTugState, simTime: number) => {
      tractor.position.set(state.x, 0, state.z);
      tractor.rotation.y = state.yaw;

      bodyGroup.rotation.x = state.chassisPitch;
      bodyGroup.rotation.z = state.chassisRoll;

      steerPivotFL.rotation.y = state.steerAngle;
      steerPivotFR.rotation.y = state.steerAngle;
      wheelFL.rotation.x = state.wheelSpin;
      wheelFR.rotation.x = state.wheelSpin;
      wheelRL.rotation.x = state.wheelSpin;
      wheelRR.rotation.x = state.wheelSpin;

      const blink = Math.sin(simTime * 8.5) > 0;
      tugWheelRim.rotation.z = -state.steerAngle * 4.5;
      headlightMat.emissiveIntensity = state.headlightsOn ? 2.4 : 0.08;
      brakeMat.emissiveIntensity = state.braking || state.parkingBrake ? 3.5 : 0.45;
      tugRevMat.emissiveIntensity = state.gear === 'R' ? 3.2 : 0.05;
      tugIndLMat.emissiveIntensity =
        (state.indicator === 'left' || state.indicator === 'hazard') && blink ? 3.2 : 0.05;
      tugIndRMat.emissiveIntensity =
        (state.indicator === 'right' || state.indicator === 'hazard') && blink ? 3.2 : 0.05;
      beaconMat.emissiveIntensity =
        Math.abs(state.speed) > 0.2 ? (blink ? 3.2 : 0.4) : 1.0;

      for (let i = 0; i < cartRecords.length; i++) {
        const cState = state.trailers[i];
        const cRec = cartRecords[i];
        if (!cState || !cRec) continue;
        cRec.root.position.set(cState.x, 0, cState.z);
        cRec.root.rotation.y = cState.yaw;
        for (const w of cRec.wheels) {
          w.rotation.x = cState.wheelSpin;
        }
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function buildDrivableFuelBowser(
  materials: AirportMaterialLibrary,
  maxAnisotropy: number,
): DrivableSimpleVehicleHandle {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const fuelTex = track(createFuelTankTexture(maxAnisotropy));
  const fuelTankMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: fuelTex,
      roughness: 0.25,
      metalness: 0.2,
      clearcoat: 0.7,
    }),
  );

  const chassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 0.42, 7.6)),
    materials.jetwayAccent,
  );
  chassis.position.set(0, 0.78, 0.1);
  bodyGroup.add(chassis);

  const tankGeo = track(new THREE.CylinderGeometry(1.15, 1.15, 5.4, 18));
  tankGeo.rotateX(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, [
    fuelTankMat,
    materials.steelTrussWhite,
    materials.steelTrussWhite,
  ]);
  tank.position.set(0, 1.95, -1.1);
  tank.castShadow = true;
  bodyGroup.add(tank);

  // Rear red brake lights + hazard stripe bar & chrome valve hatch on bowser back
  const rearBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.15, 0.28, 0.14)),
    materials.safetyYellow,
  );
  rearBar.position.set(0, 0.82, -3.72);
  bodyGroup.add(rearBar);

  const fuelBrakeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
  );
  const fuelLampGeo = track(new THREE.BoxGeometry(0.32, 0.16, 0.08));
  for (const lx of [-0.76, 0.76]) {
    const tl = new THREE.Mesh(fuelLampGeo, fuelBrakeMat);
    tl.position.set(lx, 0.82, -3.8);
    bodyGroup.add(tl);
  }
  const rearValve = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.32, 0.34, 0.18, 12)),
    materials.chromeMetal,
  );
  rearValve.rotation.x = Math.PI / 2;
  rearValve.position.set(0, 1.92, -3.84);
  bodyGroup.add(rearValve);

  const cab = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.25, 1.85, 2.0)),
    materials.steelTrussWhite,
  );
  cab.position.set(0, 1.55, 2.7);
  cab.castShadow = true;
  bodyGroup.add(cab);

  const glass = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.08, 0.75, 2.06)),
    materials.cockpitGlass,
  );
  glass.position.set(0, 1.92, 2.72);
  bodyGroup.add(glass);

  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.5,
    }),
  );
  const beacon = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 10)),
    beaconMat,
  );
  beacon.position.set(0, 2.55, 2.7);
  bodyGroup.add(beacon);

  const fuelHeadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfffbeb),
      emissiveIntensity: 1.8,
      roughness: 0.15,
    }),
  );
  const fuelRevMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.05,
    }),
  );
  const fuelIndLMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.05,
    }),
  );
  const fuelIndRMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.05,
    }),
  );
  const fuelWheelRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.24, 0.038, 8, 16)),
    materials.rubberTire,
  );
  fuelWheelRim.position.set(-0.52, 1.72, 3.26);
  fuelWheelRim.rotation.x = 0.55;
  bodyGroup.add(fuelWheelRim);
  for (const mx of [-1.25, 1.25]) {
    const m = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.44, 0.1)), materials.rubberTire);
    m.position.set(mx, 1.98, 3.25);
    bodyGroup.add(m);
  }
  const fuelIndGeo = track(new THREE.BoxGeometry(0.18, 0.14, 0.08));
  for (const lx of [-0.74, 0.74]) {
    const hl = new THREE.Mesh(fuelLampGeo, fuelHeadMat);
    hl.position.set(lx, 1.02, 3.72);
    bodyGroup.add(hl);
    const rl = new THREE.Mesh(fuelIndGeo, fuelRevMat);
    rl.position.set(lx * 0.58, 0.82, -3.8);
    bodyGroup.add(rl);
    const il = new THREE.Mesh(fuelIndGeo, lx > 0 ? fuelIndLMat : fuelIndRMat);
    il.position.set(lx * 1.2, 1.02, 3.72);
    bodyGroup.add(il);
    const ir = new THREE.Mesh(fuelIndGeo, lx > 0 ? fuelIndLMat : fuelIndRMat);
    ir.position.set(lx * 1.2, 0.82, -3.8);
    bodyGroup.add(ir);
  }

  const wheelRad = 0.48;
  const wheelGeo = track(new THREE.CylinderGeometry(wheelRad, wheelRad, 0.3, 16));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.26, 0.26, 0.32, 12));
  rimGeo.rotateZ(Math.PI / 2);

  const makeWheel = () => {
    const w = new THREE.Group();
    const t = new THREE.Mesh(wheelGeo, materials.rubberTire);
    t.castShadow = true;
    const r = new THREE.Mesh(rimGeo, materials.chromeMetal);
    w.add(t, r);
    return w;
  };

  const pivotFL = new THREE.Group();
  pivotFL.position.set(1.04, wheelRad, 2.55);
  const wFL = makeWheel();
  pivotFL.add(wFL);
  group.add(pivotFL);

  const pivotFR = new THREE.Group();
  pivotFR.position.set(-1.04, wheelRad, 2.55);
  const wFR = makeWheel();
  pivotFR.add(wFR);
  group.add(pivotFR);

  const rearWheels: THREE.Group[] = [];
  for (const [wx, wz] of [
    [1.04, -1.25],
    [-1.04, -1.25],
    [1.04, -2.55],
    [-1.04, -2.55],
  ] as Array<[number, number]>) {
    const rw = makeWheel();
    rw.position.set(wx, wheelRad, wz);
    group.add(rw);
    rearWheels.push(rw);
  }

  const shadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(4.2, 16)),
    materials.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.55, 1, 1.2);
  shadow.position.y = 0.02;
  group.add(shadow);

  const interactiveProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.8, 3.2, 8.2)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  interactiveProxy.position.y = 1.6;
  interactiveProxy.layers.set(1);
  interactiveProxy.userData.interaction = {
    id: 'hero_fuel_bowser',
    kind: 'drive_fuel',
    title: 'China Aviation Oil · Jet A-1 Bowser',
    actionLabel: 'Dispatch Fuel Bowser',
    maxDistance: 16,
  };
  group.add(interactiveProxy);

  return {
    group,
    interactiveProxy,
    sync: (state: SimpleGroundVehicleState, simTime: number) => {
      group.position.set(state.x, 0, state.z);
      group.rotation.y = state.yaw;
      bodyGroup.rotation.x = state.chassisPitch;
      bodyGroup.rotation.z = state.chassisRoll;
      pivotFL.rotation.y = state.steerAngle;
      pivotFR.rotation.y = state.steerAngle;
      wFL.rotation.x = state.wheelSpin;
      wFR.rotation.x = state.wheelSpin;
      for (const rw of rearWheels) rw.rotation.x = state.wheelSpin;
      const blink = Math.sin(simTime * 8) > 0;
      fuelWheelRim.rotation.z = -state.steerAngle * 4.5;
      fuelHeadMat.emissiveIntensity = state.headlightsOn ? 2.4 : 0.08;
      fuelBrakeMat.emissiveIntensity =
        state.braking || state.parkingBrake ? 3.5 : 0.55;
      fuelRevMat.emissiveIntensity = state.gear === 'R' ? 3.2 : 0.05;
      fuelIndLMat.emissiveIntensity =
        (state.indicator === 'left' || state.indicator === 'hazard') && blink ? 3.2 : 0.05;
      fuelIndRMat.emissiveIntensity =
        (state.indicator === 'right' || state.indicator === 'hazard') && blink ? 3.2 : 0.05;
      beaconMat.emissiveIntensity =
        Math.abs(state.speed) > 0.2 ? (blink ? 3.2 : 0.4) : 1.0;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

export function buildDrivablePushbackTractor(
  materials: AirportMaterialLibrary,
): DrivableSimpleVehicleHandle {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const chassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.3, 0.72, 4.6)),
    materials.safetyYellow,
  );
  chassis.position.set(0, 0.74, 0);
  chassis.castShadow = true;
  bodyGroup.add(chassis);

  const cab = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.05, 0.85, 1.8)),
    materials.jetwayAccent,
  );
  cab.position.set(0, 1.5, 0.4);
  bodyGroup.add(cab);

  const glass = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.92, 0.56, 1.86)),
    materials.cockpitGlass,
  );
  glass.position.set(0, 1.52, 0.4);
  bodyGroup.add(glass);

  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.8,
    }),
  );
  const beacon = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 10)),
    beaconMat,
  );
  beacon.position.set(0, 2.04, 0.4);
  bodyGroup.add(beacon);

  const towbarGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8));
  towbarGeo.rotateX(Math.PI / 2);
  const towbar = new THREE.Mesh(towbarGeo, materials.safetyRed);
  towbar.position.set(0, 0.52, 3.4);
  bodyGroup.add(towbar);

  // Rear counterweight bumper stripe, brake lights & forward headlights
  const pbRearStripe = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.26, 0.22, 0.12)),
    materials.safetyRed,
  );
  pbRearStripe.position.set(0, 0.72, -2.32);
  bodyGroup.add(pbRearStripe);

  const pbBrakeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
  );
  const pbLampGeo = track(new THREE.BoxGeometry(0.32, 0.16, 0.08));
  for (const lx of [-0.78, 0.78]) {
    const tl = new THREE.Mesh(pbLampGeo, pbBrakeMat);
    tl.position.set(lx, 0.78, -2.36);
    bodyGroup.add(tl);
  }
  const pbHeadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfffbeb),
      emissiveIntensity: 1.8,
      roughness: 0.15,
    }),
  );
  for (const lx of [-0.78, 0.78]) {
    const hl = new THREE.Mesh(pbLampGeo, pbHeadMat);
    hl.position.set(lx, 0.78, 2.32);
    bodyGroup.add(hl);
  }
  const pbRevMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.05,
    }),
  );
  const pbIndLMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.05,
    }),
  );
  const pbIndRMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.05,
    }),
  );
  const pbWheelRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.22, 0.036, 8, 16)),
    materials.rubberTire,
  );
  pbWheelRim.position.set(0, 1.44, 0.88);
  pbWheelRim.rotation.x = 0.56;
  bodyGroup.add(pbWheelRim);
  const pbIndGeo = track(new THREE.BoxGeometry(0.18, 0.14, 0.08));
  for (const lx of [-0.52, 0.52]) {
    const rl = new THREE.Mesh(pbIndGeo, pbRevMat);
    rl.position.set(lx, 0.78, -2.36);
    bodyGroup.add(rl);
  }
  for (const lx of [-0.96, 0.96]) {
    const il = new THREE.Mesh(pbIndGeo, lx > 0 ? pbIndLMat : pbIndRMat);
    il.position.set(lx, 0.78, 2.32);
    bodyGroup.add(il);
    const ir = new THREE.Mesh(pbIndGeo, lx > 0 ? pbIndLMat : pbIndRMat);
    ir.position.set(lx, 0.78, -2.36);
    bodyGroup.add(ir);
  }

  const wheelRad = 0.46;
  const wheelGeo = track(new THREE.CylinderGeometry(wheelRad, wheelRad, 0.34, 16));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.25, 0.25, 0.36, 12));
  rimGeo.rotateZ(Math.PI / 2);

  const makeWheel = () => {
    const w = new THREE.Group();
    const t = new THREE.Mesh(wheelGeo, materials.rubberTire);
    t.castShadow = true;
    const r = new THREE.Mesh(rimGeo, materials.chromeMetal);
    w.add(t, r);
    return w;
  };

  const pivotFL = new THREE.Group();
  pivotFL.position.set(1.08, wheelRad, 1.45);
  const wFL = makeWheel();
  pivotFL.add(wFL);
  group.add(pivotFL);

  const pivotFR = new THREE.Group();
  pivotFR.position.set(-1.08, wheelRad, 1.45);
  const wFR = makeWheel();
  pivotFR.add(wFR);
  group.add(pivotFR);

  const wRL = makeWheel();
  wRL.position.set(1.08, wheelRad, -1.45);
  group.add(wRL);

  const wRR = makeWheel();
  wRR.position.set(-1.08, wheelRad, -1.45);
  group.add(wRR);

  const shadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(2.8, 16)),
    materials.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.7, 1, 1.3);
  shadow.position.y = 0.02;
  group.add(shadow);

  const interactiveProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.6, 2.5, 5.4)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  interactiveProxy.position.y = 1.25;
  interactiveProxy.layers.set(1);
  interactiveProxy.userData.interaction = {
    id: 'hero_pushback_tractor',
    kind: 'drive_pushback',
    title: 'Heavy Pushback Tractor · Stand 301',
    actionLabel: 'Dispatch Pushback Tractor',
    maxDistance: 16,
  };
  group.add(interactiveProxy);

  return {
    group,
    interactiveProxy,
    sync: (state: SimpleGroundVehicleState, simTime: number) => {
      group.position.set(state.x, 0, state.z);
      group.rotation.y = state.yaw;
      bodyGroup.rotation.x = state.chassisPitch;
      bodyGroup.rotation.z = state.chassisRoll;
      pivotFL.rotation.y = state.steerAngle;
      pivotFR.rotation.y = state.steerAngle;
      wFL.rotation.x = state.wheelSpin;
      wFR.rotation.x = state.wheelSpin;
      wRL.rotation.x = state.wheelSpin;
      wRR.rotation.x = state.wheelSpin;
      const blink = Math.sin(simTime * 8.5) > 0;
      pbWheelRim.rotation.z = -state.steerAngle * 4.5;
      pbHeadMat.emissiveIntensity = state.headlightsOn ? 2.4 : 0.08;
      pbBrakeMat.emissiveIntensity =
        state.braking || state.parkingBrake ? 3.5 : 0.55;
      pbRevMat.emissiveIntensity = state.gear === 'R' ? 3.2 : 0.05;
      pbIndLMat.emissiveIntensity =
        (state.indicator === 'left' || state.indicator === 'hazard') && blink ? 3.2 : 0.05;
      pbIndRMat.emissiveIntensity =
        (state.indicator === 'right' || state.indicator === 'hazard') && blink ? 3.2 : 0.05;
      beaconMat.emissiveIntensity =
        Math.abs(state.speed) > 0.2 ? (blink ? 3.2 : 0.4) : 1.0;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}


