import * as THREE from 'three';
import { StandState } from '../../sim/apronSimulation';
import { AirportMaterialLibrary } from '../materials';

export interface StandServiceRigHandle {
  group: THREE.Group;
  interactiveProxies: THREE.Mesh[];
  sync: (stand: StandState, simTime: number, isMissionTarget: boolean) => void;
  dispose: () => void;
}

export function buildStandServiceRig(
  stand: StandState,
  materials: AirportMaterialLibrary,
): StandServiceRigHandle {
  const group = new THREE.Group();
  const interactiveProxies: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const isWide =
    stand.aircraftType === 'B777' ||
    stand.aircraftType === 'B787' ||
    stand.aircraftType === 'A350';
  const doorHeight = isWide ? 4.7 : 3.55;
  const cargoHeight = isWide ? 2.65 : 1.95;

  // 1. Ground Power Unit (GPU) + Coiled Orange Umbilical Cable
  const gpuGroup = new THREE.Group();
  gpuGroup.position.set(stand.x + 3.8, 0, stand.noseStopZ + 2.2);
  gpuGroup.rotation.y = -0.35;

  const gpuChassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.35, 0.95, 2.2)),
    materials.safetyYellow,
  );
  gpuChassis.position.y = 0.65;
  gpuChassis.castShadow = true;
  gpuGroup.add(gpuChassis);

  const gpuVents = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.38, 0.48, 1.3)),
    materials.jetwayAccent,
  );
  gpuVents.position.set(0, 0.72, 0.15);
  gpuGroup.add(gpuVents);

  const gpuBeaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.2,
      roughness: 0.2,
    }),
  );
  const gpuBeacon = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.1, 0.12, 0.18, 10)),
    gpuBeaconMat,
  );
  gpuBeacon.position.set(0, 1.22, -0.7);
  gpuGroup.add(gpuBeacon);

  const wheelGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12));
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.68, -0.7],
    [0.68, -0.7],
    [-0.68, 0.7],
    [0.68, 0.7],
  ] as Array<[number, number]>) {
    const w = new THREE.Mesh(wheelGeo, materials.rubberTire);
    w.position.set(wx, 0.24, wz);
    gpuGroup.add(w);
  }

  // Curved umbilical cable extending toward aircraft nose receptacle
  const gpuCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.3, 0.75, -1.05),
    new THREE.Vector3(-1.35, 0.18, -1.8),
    new THREE.Vector3(-2.5, 0.8, -1.9),
    new THREE.Vector3(-3.3, isWide ? 2.5 : 2.1, -1.2),
  ]);
  const gpuCableMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.55,
    }),
  );
  const gpuCable = new THREE.Mesh(
    track(new THREE.TubeGeometry(gpuCurve, 18, 0.055, 8, false)),
    gpuCableMat,
  );
  gpuGroup.add(gpuCable);

  const gpuProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 2.2, 3.2)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  gpuProxy.position.y = 1.1;
  gpuProxy.layers.set(1);
  gpuProxy.userData.interaction = {
    id: `gpu_${stand.standId}`,
    kind: 'gpu_unit',
    standId: stand.standId,
    title: `Stand ${stand.standId} · 400Hz GPU Cart`,
    actionLabel: 'Toggle 400Hz Ground Power',
    maxDistance: 16,
  };
  gpuGroup.add(gpuProxy);
  interactiveProxies.push(gpuProxy);
  group.add(gpuGroup);

  // 2. Mobile Baggage Belt Loader + Animated Conveyor Bags
  const beltGroup = new THREE.Group();
  beltGroup.position.set(stand.x + (isWide ? 6.0 : 4.6), 0, stand.noseStopZ + (isWide ? 31 : 21));
  beltGroup.rotation.y = Math.PI / 2 - 0.18;

  const beltBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.65, 0.68, 5.2)),
    materials.safetyYellow,
  );
  beltBase.position.set(0, 0.64, 0);
  beltBase.castShadow = true;
  beltGroup.add(beltBase);

  const beltCab = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.3, 0.85, 1.35)),
    materials.cockpitGlass,
  );
  beltCab.position.set(0, 1.35, -1.65);
  beltGroup.add(beltCab);

  for (const [wx, wz] of [
    [-0.84, -1.7],
    [0.84, -1.7],
    [-0.84, 1.7],
    [0.84, 1.7],
  ] as Array<[number, number]>) {
    const w = new THREE.Mesh(wheelGeo, materials.rubberTire);
    w.position.set(wx, 0.28, wz);
    w.scale.setScalar(1.2);
    beltGroup.add(w);
  }

  // Tilted Conveyor Boom reaching aircraft starboard belly cargo hatch
  const boomPivot = new THREE.Group();
  boomPivot.position.set(0, 1.05, 0.4);
  boomPivot.rotation.x = -0.26;

  const boomFrame = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 0.2, 6.4)),
    materials.steelTrussWhite,
  );
  boomFrame.position.z = 1.1;
  boomPivot.add(boomFrame);

  const boomBelt = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.76, 0.24, 6.2)),
    materials.rubberTire,
  );
  boomBelt.position.z = 1.1;
  boomPivot.add(boomBelt);

  const bagColors = [0x1d4ed8, 0xdc2626, 0xd97706, 0x0f766e];
  const bagGeo = track(new THREE.BoxGeometry(0.48, 0.34, 0.62));
  const conveyorBags: THREE.Mesh[] = [];
  for (let b = 0; b < 4; b++) {
    const bagMat = track(
      new THREE.MeshStandardMaterial({
        color: bagColors[b % bagColors.length],
        roughness: 0.6,
      }),
    );
    const bag = new THREE.Mesh(bagGeo, bagMat);
    bag.position.set(0, 0.28, -1.6 + b * 1.5);
    boomPivot.add(bag);
    conveyorBags.push(bag);
  }
  beltGroup.add(boomPivot);

  const beltProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.8, 2.8, 7.2)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  beltProxy.position.y = 1.4;
  beltProxy.layers.set(1);
  beltProxy.userData.interaction = {
    id: `belt_${stand.standId}`,
    kind: 'belt_loader',
    standId: stand.standId,
    title: `Stand ${stand.standId} · Baggage Belt Loader`,
    actionLabel: 'Load / Unload Belly Baggage',
    maxDistance: 18,
  };
  beltGroup.add(beltProxy);
  interactiveProxies.push(beltProxy);
  group.add(beltGroup);

  // 3. Port-Side Wing Hydrant Fuel Pit & Refuelling Hose
  const fuelPanelGroup = new THREE.Group();
  fuelPanelGroup.position.set(
    stand.x - (isWide ? 9.5 : 7.0),
    0,
    stand.noseStopZ + (isWide ? 24 : 16),
  );

  const hydrantBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 0.72, 1.35)),
    materials.safetyYellow,
  );
  hydrantBox.position.y = 0.36;
  fuelPanelGroup.add(hydrantBox);

  const fuelLampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.4,
      roughness: 0.2,
    }),
  );
  const fuelLamp = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 10)),
    fuelLampMat,
  );
  fuelLamp.position.set(0, 0.8, 0);
  fuelPanelGroup.add(fuelLamp);

  const hoseCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.4, 0.55, 0),
    new THREE.Vector3(1.4, 0.2, 0.4),
    new THREE.Vector3(2.4, 1.4, 0.2),
    new THREE.Vector3(2.8, cargoHeight + 0.65, -0.4),
  ]);
  const fuelHose = new THREE.Mesh(
    track(new THREE.TubeGeometry(hoseCurve, 18, 0.06, 8, false)),
    materials.rubberTire,
  );
  fuelPanelGroup.add(fuelHose);

  const fuelProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 2.5, 3.2)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  fuelProxy.position.y = 1.2;
  fuelProxy.layers.set(1);
  fuelProxy.userData.interaction = {
    id: `fuel_panel_${stand.standId}`,
    kind: 'fuel_panel',
    standId: stand.standId,
    title: `Stand ${stand.standId} · Jet A-1 Hydrant Panel`,
    actionLabel: 'Pump Jet A-1 Fuel',
    maxDistance: 18,
  };
  fuelPanelGroup.add(fuelProxy);
  interactiveProxies.push(fuelProxy);
  group.add(fuelPanelGroup);

  // 4. Starboard Animated High-Lift Catering Truck
  const cateringGroup = new THREE.Group();
  cateringGroup.position.set(
    stand.x + (isWide ? 5.6 : 4.2),
    0,
    stand.noseStopZ + (isWide ? 11.5 : 8.0),
  );

  const catChassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.2, 0.48, 6.8)),
    materials.jetwayAccent,
  );
  catChassis.position.set(0, 0.72, 0);
  cateringGroup.add(catChassis);

  const catCab = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 1.75, 1.8)),
    materials.steelTrussWhite,
  );
  catCab.position.set(0, 1.45, -2.35);
  cateringGroup.add(catCab);

  const catGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.95, 0.72, 1.84)),
    materials.cockpitGlass,
  );
  catGlass.position.set(0, 1.78, -2.36);
  cateringGroup.add(catGlass);

  // Animated Scissor Mechanism + Elevating Insulated Galley Box
  const scissorBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.2, 1.0, 2.2)),
    materials.safetyYellow,
  );
  scissorBase.position.set(0, 1.45, 0.7);
  cateringGroup.add(scissorBase);

  const catBoxGroup = new THREE.Group();
  catBoxGroup.position.set(0, 2.05, 0.75);
  const catBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.3, 2.2, 4.9)),
    materials.steelTrussWhite,
  );
  catBox.castShadow = true;
  catBoxGroup.add(catBox);

  const catStripe = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.34, 0.28, 4.92)),
    materials.safetyYellow,
  );
  catStripe.position.y = -0.35;
  catBoxGroup.add(catStripe);

  const catRamp = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.4, 0.14, 1.6)),
    materials.jetwayAccent,
  );
  catRamp.position.set(-1.35, -0.85, -1.6);
  catRamp.rotation.y = Math.PI / 2;
  catBoxGroup.add(catRamp);
  cateringGroup.add(catBoxGroup);

  for (const [wx, wz] of [
    [-1.04, -2.3],
    [1.04, -2.3],
    [-1.04, 1.7],
    [1.04, 1.7],
  ] as Array<[number, number]>) {
    const w = new THREE.Mesh(wheelGeo, materials.rubberTire);
    w.position.set(wx, 0.44, wz);
    w.scale.setScalar(1.8);
    cateringGroup.add(w);
  }

  const catProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 4.2, 7.6)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  catProxy.position.y = 2.1;
  catProxy.layers.set(1);
  catProxy.userData.interaction = {
    id: `catering_${stand.standId}`,
    kind: 'catering_lift',
    standId: stand.standId,
    title: `Stand ${stand.standId} · Catering High-Lift`,
    actionLabel: 'Service Cabin Catering',
    maxDistance: 18,
  };
  cateringGroup.add(catProxy);
  interactiveProxies.push(catProxy);
  group.add(cateringGroup);

  // 5. Active Mission Ground Zone Beacon Ring (highlights active stand service area)
  const zoneRingGeo = track(new THREE.RingGeometry(4.2, 4.75, 28));
  zoneRingGeo.rotateX(-Math.PI / 2);
  const zoneRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const zoneRing = new THREE.Mesh(zoneRingGeo, zoneRingMat);
  zoneRing.position.set(stand.x + (isWide ? 7.5 : 5.8), 0.04, stand.noseStopZ + (isWide ? 33 : 23));
  zoneRing.visible = false;
  group.add(zoneRing);

  return {
    group,
    interactiveProxies,
    sync: (st: StandState, simTime: number, isMissionTarget: boolean) => {
      const docked = st.phase === 'DOCKED_SERVICING' || st.phase === 'BOARDING';
      const ops = st.serviceOps;

      gpuGroup.visible = docked;
      gpuCable.visible = docked && ops.gpuConnected;
      gpuBeaconMat.emissiveIntensity = ops.gpuConnected ? 2.6 : 0.2;

      beltGroup.visible = docked;
      for (let i = 0; i < conveyorBags.length; i++) {
        const bag = conveyorBags[i];
        bag.visible = ops.baggageActive || ops.baggageProgress < 1;
        if (ops.baggageActive) {
          const t = ((simTime * 0.45 + i * 0.25) % 1);
          bag.position.z = -1.6 + t * 5.2;
        } else {
          bag.position.z = -1.4 + i * 1.1;
        }
      }

      fuelPanelGroup.visible = docked;
      fuelHose.visible = docked && (ops.fuelActive || ops.fuelProgress > 0.01);
      fuelLampMat.emissiveIntensity = ops.fuelActive
        ? 2.8 + Math.sin(simTime * 6) * 0.8
        : ops.fuelProgress >= 1
          ? 2.0
          : 0.35;

      cateringGroup.visible = docked;
      const liftY = 2.05 + ops.cateringLift * (doorHeight - 1.35);
      catBoxGroup.position.y = liftY;
      scissorBase.scale.y = 1 + ops.cateringLift * 1.75;
      scissorBase.position.y = 0.95 + scissorBase.scale.y * 0.5;
      catRamp.visible = ops.cateringLift > 0.72;

      if (isMissionTarget && docked) {
        zoneRing.visible = true;
        if (ops.baggageProgress < 1) {
          zoneRing.position.set(st.x + (isWide ? 7.5 : 5.8), 0.04, st.noseStopZ + (isWide ? 33 : 23));
          zoneRingMat.color.setHex(0xfacc15);
        } else if (ops.fuelProgress < 1) {
          zoneRing.position.set(st.x - (isWide ? 11.5 : 8.5), 0.04, st.noseStopZ + (isWide ? 24 : 16));
          zoneRingMat.color.setHex(0x38bdf8);
        } else {
          zoneRing.position.set(st.x, 0.04, st.noseStopZ - 3.5);
          zoneRingMat.color.setHex(0x4ade80);
        }
        zoneRingMat.opacity = 0.36 + Math.sin(simTime * 4) * 0.14;
      } else {
        zoneRing.visible = false;
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
