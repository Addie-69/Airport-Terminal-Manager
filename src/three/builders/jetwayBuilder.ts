import * as THREE from 'three';
import { AirportMaterialLibrary } from '../materials';

export interface JetwayController {
  group: THREE.Group;
  setExtension: (extension: number) => void;
  dispose: () => void;
}

export interface JetwayOptions {
  standX: number;
  pierZ: number;
  doorOffsetX: number;
  doorZ: number;
  doorHeight: number;
  hasDualArm: boolean;
}

function buildSingleBridgeArm(
  anchorX: number,
  anchorZ: number,
  targetX: number,
  targetZ: number,
  doorHeight: number,
  materials: AirportMaterialLibrary,
  track: <T extends { dispose: () => void }>(d: T) => T,
): { armGroup: THREE.Group; updateExtension: (ext: number) => void } {
  const armGroup = new THREE.Group();
  armGroup.position.set(anchorX, 0, anchorZ);

  const dx = targetX - anchorX;
  const dz = targetZ - anchorZ;
  const fullLength = Math.hypot(dx, dz);
  const baseYaw = Math.atan2(dx, dz);

  // 1. Terminal Rotunda Turret (fixed cylinder on pier)
  const rotundaGeo = track(new THREE.CylinderGeometry(1.75, 1.75, 3.2, 18));
  const rotunda = new THREE.Mesh(rotundaGeo, materials.jetwayBody);
  rotunda.position.set(0, 4.9, 0);
  rotunda.castShadow = true;
  armGroup.add(rotunda);

  const rotundaPedestalGeo = track(new THREE.CylinderGeometry(0.65, 0.85, 3.4, 12));
  const pedestal = new THREE.Mesh(rotundaPedestalGeo, materials.jetwayAccent);
  pedestal.position.set(0, 1.7, 0);
  armGroup.add(pedestal);

  // Rotating pivot at rotunda center
  const pivot = new THREE.Group();
  pivot.position.set(0, 4.9, 0);
  pivot.rotation.y = baseYaw;
  armGroup.add(pivot);

  // 2. Inner Tunnel Section (anchored to rotunda)
  const innerLen = Math.max(4, fullLength * 0.56);
  const innerTunnelGeo = track(new THREE.BoxGeometry(2.15, 2.55, innerLen));
  const innerTunnel = new THREE.Mesh(innerTunnelGeo, materials.jetwayBody);
  innerTunnel.position.set(0, 0, innerLen / 2);
  innerTunnel.castShadow = true;
  innerTunnel.receiveShadow = true;
  pivot.add(innerTunnel);

  // Window band along inner tunnel
  const innerWinGeo = track(new THREE.BoxGeometry(2.22, 0.72, innerLen * 0.82));
  const innerWin = new THREE.Mesh(innerWinGeo, materials.cockpitGlass);
  innerWin.position.set(0, 0.25, innerLen / 2);
  pivot.add(innerWin);

  // 3. Telescoping Outer Tunnel + Bogie Drive Column + Docking Cab
  const outerGroup = new THREE.Group();
  pivot.add(outerGroup);

  const outerLen = Math.max(4, fullLength * 0.58);
  const outerTunnelGeo = track(new THREE.BoxGeometry(2.42, 2.75, outerLen));
  const outerTunnel = new THREE.Mesh(outerTunnelGeo, materials.jetwayBody);
  outerTunnel.position.set(0, 0, outerLen / 2);
  outerTunnel.castShadow = true;
  outerTunnel.receiveShadow = true;
  outerGroup.add(outerTunnel);

  // Roof HVAC & safety yellow trim stripe
  const hvacGeo = track(new THREE.BoxGeometry(1.5, 0.45, 2.4));
  const hvac = new THREE.Mesh(hvacGeo, materials.jetwayAccent);
  hvac.position.set(0, 1.58, outerLen * 0.45);
  outerGroup.add(hvac);

  const stripeGeo = track(new THREE.BoxGeometry(2.48, 0.22, outerLen));
  const stripe = new THREE.Mesh(stripeGeo, materials.safetyYellow);
  stripe.position.set(0, -1.08, outerLen / 2);
  outerGroup.add(stripe);

  // Bogie hydraulic lift column & wheeled drive carriage grounded at y = 0
  const bogieX = 0;
  const bogieZ = outerLen - 2.2;
  const legHeight = 4.9 - 1.3; // down to wheel axle
  const legGeo = track(new THREE.CylinderGeometry(0.28, 0.34, legHeight, 10));
  const legL = new THREE.Mesh(legGeo, materials.steelTrussWhite);
  legL.position.set(bogieX - 0.85, -1.3 - legHeight / 2 + 0.55, bogieZ);
  outerGroup.add(legL);

  const legR = new THREE.Mesh(legGeo, materials.steelTrussWhite);
  legR.position.set(bogieX + 0.85, -1.3 - legHeight / 2 + 0.55, bogieZ);
  outerGroup.add(legR);

  // Crossbeam & Bogie Axle at y = -4.9 + 0.55
  const axleY = -4.9 + 0.55;
  const beamGeo = track(new THREE.BoxGeometry(2.3, 0.38, 1.25));
  const beam = new THREE.Mesh(beamGeo, materials.safetyYellow);
  beam.position.set(0, axleY + 0.25, bogieZ);
  outerGroup.add(beam);

  const wheelGeo = track(new THREE.CylinderGeometry(0.55, 0.55, 0.42, 16));
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelL = new THREE.Mesh(wheelGeo, materials.rubberTire);
  wheelL.position.set(-1.15, axleY, bogieZ);
  wheelL.castShadow = true;
  outerGroup.add(wheelL);

  const wheelR = new THREE.Mesh(wheelGeo, materials.rubberTire);
  wheelR.position.set(1.15, axleY, bogieZ);
  wheelR.castShadow = true;
  outerGroup.add(wheelR);

  // Contact shadow disc directly beneath bogie wheels (y = 0.02 in world)
  const bogieShadowGeo = track(new THREE.CircleGeometry(2.1, 20));
  bogieShadowGeo.rotateX(-Math.PI / 2);
  const bogieShadow = new THREE.Mesh(bogieShadowGeo, materials.contactShadow);
  bogieShadow.position.set(0, -4.88, bogieZ);
  outerGroup.add(bogieShadow);

  // Accordion docking cab & canopy boot
  const cabGeo = track(new THREE.BoxGeometry(2.6, 2.85, 2.1));
  const cab = new THREE.Mesh(cabGeo, materials.jetwayAccent);
  cab.position.set(0, 0, outerLen + 0.75);
  outerGroup.add(cab);

  const bootGeo = track(new THREE.BoxGeometry(2.25, 2.45, 0.9));
  const boot = new THREE.Mesh(bootGeo, materials.rubberTire);
  boot.position.set(0, 0, outerLen + 1.9);
  outerGroup.add(boot);

  const dockedOffset = Math.max(1.5, fullLength - outerLen - 1.6);
  const retractedOffset = Math.max(0.2, dockedOffset - 6.2);

  const updateExtension = (ext: number) => {
    const t = Math.max(0, Math.min(1, ext));
    const slide = retractedOffset + (dockedOffset - retractedOffset) * t;
    outerGroup.position.z = slide;
    // Slight yaw pull-back when retracted for realistic clearance
    pivot.rotation.y = baseYaw + (1 - t) * 0.24;
    // Gentle slope match to aircraft door height
    const pitch = Math.atan2(4.9 - doorHeight, fullLength) * t;
    pivot.rotation.x = pitch;
  };

  updateExtension(1);
  return { armGroup, updateExtension };
}

export function buildJetway(
  opts: JetwayOptions,
  materials: AirportMaterialLibrary,
): JetwayController {
  const group = new THREE.Group();
  const localDisposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    localDisposables.push(d);
    return d;
  };

  const primary = buildSingleBridgeArm(
    opts.standX - 5.2,
    opts.pierZ + 2.8,
    opts.standX + opts.doorOffsetX,
    opts.doorZ,
    opts.doorHeight,
    materials,
    track,
  );
  group.add(primary.armGroup);

  let secondary: ReturnType<typeof buildSingleBridgeArm> | null = null;
  if (opts.hasDualArm) {
    secondary = buildSingleBridgeArm(
      opts.standX - 9.4,
      opts.pierZ + 2.8,
      opts.standX + opts.doorOffsetX - 0.35,
      opts.doorZ + 8.5,
      opts.doorHeight,
      materials,
      track,
    );
    group.add(secondary.armGroup);
  }

  return {
    group,
    setExtension: (ext: number) => {
      primary.updateExtension(ext);
      if (secondary) secondary.updateExtension(ext);
    },
    dispose: () => {
      for (const d of localDisposables) d.dispose();
    },
  };
}
