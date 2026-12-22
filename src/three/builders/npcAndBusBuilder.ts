import * as THREE from 'three';
import { AirportShuttleBusState, GroundCrewWorkerState } from '../../sim/npcTraffic';
import { AirportMaterialLibrary } from '../materials';

export interface NpcAndBusHandle {
  group: THREE.Group;
  sync: (workers: GroundCrewWorkerState[], buses: AirportShuttleBusState[]) => void;
  syncDeplaningPassengers: (stands: Array<{ x: number; noseStopZ: number; phase: string; phaseProgress: number; deplaningProgress?: number }>, simTime: number) => void;
  dispose: () => void;
}

interface WorkerRig {
  id: string;
  root: THREE.Group;
  body: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

interface BusRig {
  id: string;
  root: THREE.Group;
  wheels: THREE.Mesh[];
  brakeMat: THREE.MeshStandardMaterial;
}

export function buildNpcAndShuttleFleet(
  initialWorkers: GroundCrewWorkerState[],
  initialBuses: AirportShuttleBusState[],
  materials: AirportMaterialLibrary,
): NpcAndBusHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Shared stylized articulated human geometries (smooth, rounded — zero blocky cubes!)
  const skinPalette = [0xf1c7a6, 0xe0ac82, 0xc6865c, 0x8d5524];
  const hairPalette = [0x1c1917, 0x3b2314, 0x4b5563, 0x0f172a];
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 }));
  const shoeMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7 }));
  const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: new THREE.Color(0xfacc15), emissiveIntensity: 0.35, roughness: 0.4 }));
  const helmetMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32 }));

  const torsoGeo = track(new THREE.CapsuleGeometry(0.19, 0.34, 6, 10));
  const neckGeo = track(new THREE.CylinderGeometry(0.065, 0.08, 0.14, 8));
  const headGeo = track(new THREE.SphereGeometry(0.16, 12, 10));
  const hairCapGeo = track(new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54));
  const helmetGeo = track(new THREE.SphereGeometry(0.185, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const armGeo = track(new THREE.CapsuleGeometry(0.062, 0.36, 5, 8));
  const legGeo = track(new THREE.CapsuleGeometry(0.072, 0.40, 5, 8));
  const shoeGeo = track(new THREE.BoxGeometry(0.12, 0.08, 0.22));
  const vestStripeGeo = track(new THREE.TorusGeometry(0.195, 0.018, 6, 14));
  vestStripeGeo.rotateX(Math.PI / 2);

  const workerRigs: WorkerRig[] = [];
  for (let wi = 0; wi < initialWorkers.length; wi++) {
    const w = initialWorkers[wi];
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const vestMat = track(
      new THREE.MeshStandardMaterial({ color: w.vestColor, roughness: 0.5, metalness: 0.06 }),
    );
    const skinMat = track(new THREE.MeshStandardMaterial({ color: skinPalette[wi % skinPalette.length], roughness: 0.68 }));

    const torso = new THREE.Mesh(torsoGeo, vestMat);
    torso.scale.set(1.12, 1.0, 0.78);
    torso.position.y = 1.09;
    torso.castShadow = true;
    body.add(torso);

    const stripeLow = new THREE.Mesh(vestStripeGeo, stripeMat);
    stripeLow.scale.set(1.12, 0.78, 1.0);
    stripeLow.position.y = 0.96;
    body.add(stripeLow);

    const stripeHigh = new THREE.Mesh(vestStripeGeo, stripeMat);
    stripeHigh.scale.set(1.12, 0.78, 1.0);
    stripeHigh.position.y = 1.15;
    body.add(stripeHigh);

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 1.42;
    body.add(neck);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.56;
    body.add(head);

    const helmet = new THREE.Mesh(helmetGeo, helmetMat);
    helmet.position.y = 1.59;
    body.add(helmet);

    // Hip-pivoted legs (y = 0.76 hip joint so stride swings cleanly from socket)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.11, 0.76, 0);
    const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
    lLegMesh.position.y = -0.28;
    const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
    lShoe.position.set(0, -0.53, 0.04);
    leftLeg.add(lLegMesh, lShoe);
    root.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.11, 0.76, 0);
    const rLegMesh = new THREE.Mesh(legGeo, pantsMat);
    rLegMesh.position.y = -0.28;
    const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rShoe.position.set(0, -0.53, 0.04);
    rightLeg.add(rLegMesh, rShoe);
    root.add(rightLeg);

    // Shoulder-pivoted arms (y = 1.30 shoulder joint)
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.27, 1.3, 0);
    const lArmMesh = new THREE.Mesh(armGeo, vestMat);
    lArmMesh.position.y = -0.21;
    leftArm.add(lArmMesh);
    body.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.27, 1.3, 0);
    const rArmMesh = new THREE.Mesh(armGeo, vestMat);
    rArmMesh.position.y = -0.21;
    rightArm.add(rArmMesh);
    body.add(rightArm);

    group.add(root);
    workerRigs.push({ id: w.id, root, body, leftLeg, rightLeg, leftArm, rightArm });
  }

  // Airport low-floor apron shuttle buses
  const busBodyMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, metalness: 0.18 }));
  const busBandMat = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.36, metalness: 0.2 }));
  const busLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.6,
    }),
  );
  const wheelMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }));
  const busWheelGeo = track(new THREE.CylinderGeometry(0.45, 0.45, 0.34, 12));
  busWheelGeo.rotateZ(Math.PI / 2);

  const busRigs: BusRig[] = [];
  for (const bus of initialBuses) {
    const root = new THREE.Group();
    const brakeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x991b1b,
        emissive: new THREE.Color(0xef4444),
        emissiveIntensity: 0.35,
      }),
    );

    const body = new THREE.Mesh(track(new THREE.BoxGeometry(2.85, 2.7, 10.6)), busBodyMat);
    body.position.set(0, 1.72, 0);
    body.castShadow = true;
    root.add(body);

    const lowerBand = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 0.65, 10.64)), busBandMat);
    lowerBand.position.set(0, 0.72, 0);
    root.add(lowerBand);

    const glassBand = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.91, 1.15, 9.8)),
      materials.towerGlass,
    );
    glassBand.position.set(0, 2.02, 0.05);
    root.add(glassBand);

    const ledBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.24, 0.12)), busLedMat);
    ledBar.position.set(0, 2.76, 5.32);
    root.add(ledBar);

    const brakeL = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.2, 0.1)), brakeMat);
    brakeL.position.set(-0.95, 0.95, -5.32);
    root.add(brakeL);
    const brakeR = brakeL.clone();
    brakeR.position.x = 0.95;
    root.add(brakeR);

    const wheels: THREE.Mesh[] = [];
    for (const [wx, wz] of [
      [-1.38, 3.2],
      [1.38, 3.2],
      [-1.38, -3.1],
      [1.38, -3.1],
    ]) {
      const w = new THREE.Mesh(busWheelGeo, wheelMat);
      w.position.set(wx, 0.45, wz);
      root.add(w);
      wheels.push(w);
    }

    group.add(root);
    busRigs.push({ id: bus.id, root, wheels, brakeMat });
  }

  const sync = (workers: GroundCrewWorkerState[], buses: AirportShuttleBusState[]) => {
    for (let i = 0; i < workerRigs.length; i++) {
      const rig = workerRigs[i];
      const w = workers.find((item) => item.id === rig.id);
      if (!w) continue;
      rig.root.visible = w.active;
      if (!w.active) continue;
      rig.root.position.set(w.x, 0, w.z);
      rig.root.rotation.y = w.yaw;
      const swing = Math.sin(w.walkPhase) * 0.52;
      const bob = Math.abs(Math.sin(w.walkPhase)) * 0.048;
      rig.body.position.y = bob;
      rig.body.rotation.y = Math.sin(w.walkPhase) * 0.065;
      rig.body.rotation.z = Math.sin(w.walkPhase) * 0.025;
      rig.leftLeg.rotation.x = swing;
      rig.rightLeg.rotation.x = -swing;
      rig.leftArm.rotation.x = -swing * 0.78;
      rig.rightArm.rotation.x = swing * 0.78;
    }

    for (let i = 0; i < busRigs.length; i++) {
      const rig = busRigs[i];
      const b = buses.find((item) => item.id === rig.id);
      rig.root.visible = Boolean(b);
      if (!b) continue;
      rig.root.position.set(b.x, 0, b.z);
      rig.root.rotation.y = b.yaw;
      const wheelRot = b.progress * Math.PI * 180;
      for (const w of rig.wheels) {
        w.rotation.x = wheelRot;
      }
      rig.brakeMat.emissiveIntensity = b.stoppedAtGate ? 2.8 : 0.35;
    }
  };

  // Deplaning passenger pool (stylized articulated travelers walking from docked plane into terminal)
  const paxColors = [0x2563eb, 0xdc2626, 0x059669, 0x7c3aed, 0xd97706, 0xdb2777, 0x0d9488, 0x475569];
  const bagGeo = track(new THREE.BoxGeometry(0.32, 0.46, 0.2));
  const bagHandleGeo = track(new THREE.CylinderGeometry(0.015, 0.015, 0.44, 6));
  const bagColors = [0x1e293b, 0x991b1b, 0x0369a1, 0x3f6212];
  const paxRigs: Array<{
    root: THREE.Group;
    body: THREE.Group;
    leftLeg: THREE.Group;
    rightLeg: THREE.Group;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
  }> = [];
  for (let i = 0; i < 12; i++) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);
    const jacketMat = track(new THREE.MeshStandardMaterial({ color: paxColors[i % paxColors.length], roughness: 0.62 }));
    const skinMat = track(new THREE.MeshStandardMaterial({ color: skinPalette[i % skinPalette.length], roughness: 0.68 }));
    const hairMat = track(new THREE.MeshStandardMaterial({ color: hairPalette[i % hairPalette.length], roughness: 0.76 }));

    const torso = new THREE.Mesh(torsoGeo, jacketMat);
    torso.scale.set(1.06, 0.96, 0.75);
    torso.position.y = 1.07;
    body.add(torso);

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 1.39;
    body.add(neck);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.53;
    body.add(head);

    const hair = new THREE.Mesh(hairCapGeo, i % 5 === 0 ? jacketMat : hairMat);
    hair.position.y = 1.56;
    body.add(hair);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.105, 0.74, 0);
    const lLeg = new THREE.Mesh(legGeo, pantsMat);
    lLeg.position.y = -0.28;
    const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
    lShoe.position.set(0, -0.52, 0.04);
    leftLeg.add(lLeg, lShoe);
    root.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.105, 0.74, 0);
    const rLeg = new THREE.Mesh(legGeo, pantsMat);
    rLeg.position.y = -0.28;
    const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rShoe.position.set(0, -0.52, 0.04);
    rightLeg.add(rLeg, rShoe);
    root.add(rightLeg);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.25, 1.28, 0);
    const lArm = new THREE.Mesh(armGeo, jacketMat);
    lArm.position.y = -0.2;
    leftArm.add(lArm);
    body.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.25, 1.28, 0);
    const rArm = new THREE.Mesh(armGeo, jacketMat);
    rArm.position.y = -0.2;
    rightArm.add(rArm);
    body.add(rightArm);

    // Rolling suitcase beside passenger
    if (i % 2 === 0) {
      const bMat = track(new THREE.MeshStandardMaterial({ color: bagColors[i % bagColors.length], roughness: 0.45 }));
      const bag = new THREE.Mesh(bagGeo, bMat);
      bag.position.set(0.36, 0.25, -0.2);
      root.add(bag);
      const handle = new THREE.Mesh(bagHandleGeo, helmetMat);
      handle.position.set(0.36, 0.66, -0.2);
      root.add(handle);
    }
    root.visible = false;
    group.add(root);
    paxRigs.push({ root, body, leftLeg, rightLeg, leftArm, rightArm });
  }

  const syncDeplaningPassengers = (
    stands: Array<{ x: number; noseStopZ: number; phase: string; phaseProgress: number; deplaningProgress?: number }>,
    simTime: number,
  ) => {
    const deplaning = stands.find((s) => s.phase === 'RETURNING' && s.phaseProgress >= 0.88);
    if (!deplaning) {
      for (const p of paxRigs) p.root.visible = false;
      return;
    }
    const baseProg = Math.max(0, Math.min(1, deplaning.deplaningProgress ?? (deplaning.phaseProgress - 0.88) / 0.12));
    const startX = deplaning.x - 4.2;
    const startZ = deplaning.noseStopZ + 6.5;
    const endX = deplaning.x - 2.0;
    const endZ = -34.5; // right into the terminal gate / open entrance walkway

    for (let i = 0; i < paxRigs.length; i++) {
      const p = paxRigs[i];
      const stagger = i * 0.075;
      const t = (baseProg - stagger) / (1 - stagger * 0.52);
      if (t <= 0 || t >= 1) {
        p.root.visible = false;
        continue;
      }
      p.root.visible = true;
      const laneOffset = ((i % 3) - 1) * 0.72;
      const px = startX + (endX - startX) * t + laneOffset;
      const pz = startZ + (endZ - startZ) * t;
      const yaw = Math.atan2(endX - startX, endZ - startZ);
      p.root.position.set(px, 0, pz);
      p.root.rotation.y = yaw;
      const phase = simTime * 6.4 + i * 1.1;
      const swing = Math.sin(phase) * 0.46;
      p.body.position.y = Math.abs(Math.sin(phase)) * 0.042;
      p.body.rotation.y = Math.sin(phase) * 0.055;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
      p.leftArm.rotation.x = -swing * 0.68;
      p.rightArm.rotation.x = i % 2 === 0 ? -0.28 : swing * 0.68;
    }
  };

  return {
    group,
    sync,
    syncDeplaningPassengers,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
