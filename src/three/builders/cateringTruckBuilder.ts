import * as THREE from 'three';
import { SimpleGroundVehicleState } from '../../sim/baggageTugPhysics';
import { AirportMaterialLibrary } from '../materials';

export interface DrivableCateringTruckHandle {
  group: THREE.Group;
  interactiveProxy: THREE.Mesh;
  sync: (state: SimpleGroundVehicleState, simTime: number, liftRatio?: number) => void;
  dispose: () => void;
}

export function buildDrivableCateringTruck(
  materials: AirportMaterialLibrary,
): DrivableCateringTruckHandle {
  const group = new THREE.Group();
  const bodyTilt = new THREE.Group();
  group.add(bodyTilt);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const darkSteel = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.55 }),
  );
  const vanWhite = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.45,
    }),
  );
  const stripeTeal = track(
    new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.42, metalness: 0.2 }),
  );
  const headlightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: new THREE.Color(0xfffbeb),
      emissiveIntensity: 1.8,
      roughness: 0.15,
    }),
  );
  const brakeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 0.45,
      roughness: 0.25,
    }),
  );
  const reverseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.1,
      roughness: 0.2,
    }),
  );
  const indLeftMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.05,
    }),
  );
  const indRightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 0.05,
    }),
  );
  const beaconMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.4,
    }),
  );

  // Heavy Chassis Frame
  const chassis = new THREE.Mesh(track(new THREE.BoxGeometry(2.32, 0.52, 6.7)), darkSteel);
  chassis.position.set(0, 0.72, 0);
  chassis.castShadow = true;
  bodyTilt.add(chassis);

  // Low-set Catering Cab with Windshield, Mirrors & Animated Steering Wheel
  const cab = new THREE.Mesh(track(new THREE.BoxGeometry(2.22, 1.72, 2.05)), vanWhite);
  cab.position.set(0, 1.66, 2.3);
  cab.castShadow = true;
  bodyTilt.add(cab);

  const glass = new THREE.Mesh(track(new THREE.BoxGeometry(2.04, 0.72, 2.1)), materials.cockpitGlass);
  glass.position.set(0, 2.02, 2.32);
  bodyTilt.add(glass);

  // Side Rear-View Mirrors
  const mirrorGeo = track(new THREE.BoxGeometry(0.18, 0.42, 0.1));
  for (const mx of [-1.26, 1.26]) {
    const m = new THREE.Mesh(mirrorGeo, darkSteel);
    m.position.set(mx, 2.04, 2.86);
    bodyTilt.add(m);
  }

  // Animated Steering Wheel inside Cab
  const wheelRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.24, 0.04, 8, 16)), darkSteel);
  wheelRim.position.set(-0.55, 1.68, 2.85);
  wheelRim.rotation.x = 0.52;
  bodyTilt.add(wheelRim);

  // Scissor-Lift Struts & Elevating Insulated Galley Box
  const liftGroup = new THREE.Group();
  const strutGeo = track(new THREE.BoxGeometry(0.14, 0.22, 3.8));
  for (const sx of [-0.72, 0.72]) {
    const s1 = new THREE.Mesh(strutGeo, darkSteel);
    s1.position.set(sx, 1.18, -1.05);
    s1.rotation.x = 0.14;
    bodyTilt.add(s1);
    const s2 = new THREE.Mesh(strutGeo, darkSteel);
    s2.position.set(sx, 1.18, -1.05);
    s2.rotation.x = -0.14;
    bodyTilt.add(s2);
  }
  const galleyBox = new THREE.Mesh(track(new THREE.BoxGeometry(2.38, 2.25, 4.45)), vanWhite);
  galleyBox.position.set(0, 2.48, -1.08);
  galleyBox.castShadow = true;
  liftGroup.add(galleyBox);

  const stripe = new THREE.Mesh(track(new THREE.BoxGeometry(2.42, 0.34, 4.49)), stripeTeal);
  stripe.position.set(0, 2.1, -1.08);
  liftGroup.add(stripe);

  // Rear roll-up galley shutter door, handle bar, vertical trims & roof refrigeration unit
  const shutterFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 1.85, 0.06)), darkSteel);
  shutterFrame.position.set(0, 2.42, -3.32);
  liftGroup.add(shutterFrame);

  const shutterMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.55 }),
  );
  const shutterPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.62, 1.7, 0.07)), shutterMat);
  shutterPanel.position.set(0, 2.42, -3.33);
  liftGroup.add(shutterPanel);

  const slatGeo = track(new THREE.BoxGeometry(1.64, 0.04, 0.08));
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(slatGeo, darkSteel);
    slat.position.set(0, 1.72 + i * 0.27, -3.335);
    liftGroup.add(slat);
  }
  const shutterHandle = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.06, 0.1)), materials.chromeMetal);
  shutterHandle.position.set(0, 1.68, -3.36);
  liftGroup.add(shutterHandle);

  // Upper rear amber clearance markers + rear-view parking camera dome
  const markerGeo = track(new THREE.BoxGeometry(0.16, 0.08, 0.06));
  const amberMarkerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: new THREE.Color(0xf59e0b),
      emissiveIntensity: 1.6,
    }),
  );
  for (const mx of [-0.98, 0.98]) {
    const m = new THREE.Mesh(markerGeo, amberMarkerMat);
    m.position.set(mx, 3.48, -3.32);
    liftGroup.add(m);
  }
  const camHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.14, 0.16)), darkSteel);
  camHousing.position.set(0, 3.48, -3.36);
  liftGroup.add(camHousing);

  // Roof-mounted galley refrigeration unit
  const reefer = new THREE.Mesh(track(new THREE.BoxGeometry(1.26, 0.36, 0.95)), darkSteel);
  reefer.position.set(0, 3.76, 0.45);
  liftGroup.add(reefer);

  // Rear rubber corner bumpers & reflective chevron strip on chassis tailboard
  const chevronMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.1 }),
  );
  const tailStrip = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.1, 0.05)), chevronMat);
  tailStrip.position.set(0, 0.72, -3.36);
  bodyTilt.add(tailStrip);
  const bumperGeo = track(new THREE.BoxGeometry(0.16, 0.32, 0.14));
  for (const bx of [-1.05, 1.05]) {
    const b = new THREE.Mesh(bumperGeo, materials.rubberTire);
    b.position.set(bx, 1.54, -3.34);
    liftGroup.add(b);
  }

  // Forward extendable aircraft galley boarding bridge apron
  const bridge = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.18, 1.45)), darkSteel);
  bridge.position.set(0, 2.55, 1.55);
  liftGroup.add(bridge);
  bodyTilt.add(liftGroup);

  // Headlights, Indicators, Brake & Reverse Lights
  const lampGeo = track(new THREE.BoxGeometry(0.32, 0.16, 0.08));
  const indGeo = track(new THREE.BoxGeometry(0.18, 0.14, 0.08));
  for (const lx of [-0.74, 0.74]) {
    const hl = new THREE.Mesh(lampGeo, headlightMat);
    hl.position.set(lx, 1.08, 3.34);
    bodyTilt.add(hl);
    const bl = new THREE.Mesh(lampGeo, brakeMat);
    bl.position.set(lx, 1.06, -3.36);
    bodyTilt.add(bl);
    const rl = new THREE.Mesh(indGeo, reverseMat);
    rl.position.set(lx * 0.6, 1.06, -3.36);
    bodyTilt.add(rl);
    const il = new THREE.Mesh(indGeo, lx > 0 ? indLeftMat : indRightMat);
    il.position.set(lx * 1.18, 1.08, 3.34);
    bodyTilt.add(il);
    const ir = new THREE.Mesh(indGeo, lx > 0 ? indLeftMat : indRightMat);
    ir.position.set(lx * 1.18, 1.06, -3.36);
    bodyTilt.add(ir);
  }

  const beacon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 10)), beaconMat);
  beacon.position.set(0, 2.66, 2.3);
  bodyTilt.add(beacon);

  // Steerable Front & Rear Wheels
  const wheelRad = 0.44;
  const wheelGeo = track(new THREE.CylinderGeometry(wheelRad, wheelRad, 0.28, 16));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.3, 12));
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
  pivotFL.position.set(1.06, wheelRad, 2.25);
  const wFL = makeWheel();
  pivotFL.add(wFL);
  group.add(pivotFL);
  const pivotFR = new THREE.Group();
  pivotFR.position.set(-1.06, wheelRad, 2.25);
  const wFR = makeWheel();
  pivotFR.add(wFR);
  group.add(pivotFR);
  const wRL = makeWheel();
  wRL.position.set(1.06, wheelRad, -1.75);
  group.add(wRL);
  const wRR = makeWheel();
  wRR.position.set(-1.06, wheelRad, -1.75);
  group.add(wRR);

  const shadow = new THREE.Mesh(
    track(new THREE.CircleGeometry(3.8, 16)),
    materials.contactShadow,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.6, 1, 1.25);
  shadow.position.y = 0.02;
  group.add(shadow);

  const interactiveProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.8, 3.8, 7.6)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  interactiveProxy.position.y = 1.9;
  interactiveProxy.layers.set(1);
  interactiveProxy.userData.interaction = {
    id: 'hero_catering_truck',
    kind: 'drive_catering',
    title: 'High-Lift Catering Truck · CL-04',
    actionLabel: 'Dispatch Catering Truck',
    maxDistance: 16,
  };
  group.add(interactiveProxy);

  return {
    group,
    interactiveProxy,
    sync: (state: SimpleGroundVehicleState, simTime: number, liftRatio = 0) => {
      group.position.set(state.x, 0, state.z);
      group.rotation.y = state.yaw;
      bodyTilt.rotation.x = state.chassisPitch;
      bodyTilt.rotation.z = state.chassisRoll;
      pivotFL.rotation.y = state.steerAngle;
      pivotFR.rotation.y = state.steerAngle;
      wFL.rotation.x = state.wheelSpin;
      wFR.rotation.x = state.wheelSpin;
      wRL.rotation.x = state.wheelSpin;
      wRR.rotation.x = state.wheelSpin;
      wheelRim.rotation.z = -state.steerAngle * 4.5;
      liftGroup.position.y = liftRatio * 1.45;
      headlightMat.emissiveIntensity = state.headlightsOn ? 2.4 : 0.08;
      brakeMat.emissiveIntensity = state.braking || state.parkingBrake ? 3.5 : 0.45;
      reverseMat.emissiveIntensity = state.gear === 'R' ? 3.2 : 0.05;
      const blink = Math.sin(simTime * 8.5) > 0;
      indLeftMat.emissiveIntensity =
        (state.indicator === 'left' || state.indicator === 'hazard') && blink ? 3.2 : 0.05;
      indRightMat.emissiveIntensity =
        (state.indicator === 'right' || state.indicator === 'hazard') && blink ? 3.2 : 0.05;
      beaconMat.emissiveIntensity =
        Math.abs(state.speed) > 0.2 ? (blink ? 3.2 : 0.4) : 1.0;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
