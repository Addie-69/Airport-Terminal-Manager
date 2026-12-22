import * as THREE from 'three';
import { StandState } from '../../sim/apronSimulation';
import {
  RUNWAY_EXIT_EAST_X,
  RUNWAY_HOLD_SHORT_X,
  RUNWAY_Z,
  TAXIWAY_IN_Z,
  TAXIWAY_OUT_Z,
} from '../../sim/aircraftTrafficController';
import { AirportMaterialLibrary } from '../materials';
import { createGroundStandNumberTexture } from '../textures';
import { isSafeVegetationSpot } from '../../sim/sceneryClearance';
import { AirportArchitecturePalette } from '../../sim/worldAirports';

export interface ApronEnvironmentHandle {
  group: THREE.Group;
  floodSpotLights: THREE.SpotLight[];
  towerBeaconMat: THREE.MeshStandardMaterial;
  interactiveProxies: THREE.Mesh[];
  applyAirportPalette: (palette: AirportArchitecturePalette) => void;
  applySnowFoliage: (snowAccumulation: number) => void;
  setNightGlowIntensity: (intensity: number, beaconPulse?: number) => void;
  dispose: () => void;
}

export function buildTowerAndApronEnvironment(
  stands: StandState[],
  materials: AirportMaterialLibrary,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): ApronEnvironmentHandle {
  const group = new THREE.Group();
  const interactiveProxies: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // 1. Extended Airfield Ground Plane (rich manicured grass/earth meeting 360° foothills)
  const earthGeo = track(new THREE.PlaneGeometry(3200, 3200));
  earthGeo.rotateX(-Math.PI / 2);
  const earthMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b4d38,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );
  const earth = new THREE.Mesh(earthGeo, earthMat);
  earth.position.y = -0.06;
  earth.receiveShadow = true;
  group.add(earth);

  // 2. Main Concrete Apron Slab (X: -180..180, Z: -75..58)
  const apronGeo = track(new THREE.PlaneGeometry(360, 134));
  apronGeo.rotateX(-Math.PI / 2);
  const apron = new THREE.Mesh(apronGeo, materials.apronConcrete);
  apron.position.set(0, 0, -9);
  apron.receiveShadow = true;
  group.add(apron);

  // Concrete apron expansion curb separating apron concrete from grass flanks
  const flankCurbGeo = track(new THREE.BoxGeometry(0.9, 0.22, 134));
  for (const fx of [-180.4, 180.4]) {
    const fc = new THREE.Mesh(flankCurbGeo, materials.towerConcrete);
    fc.position.set(fx, 0.1, -9);
    group.add(fc);
  }

  // 3. Separated Dual Asphalt Taxiways (A1-IN z=72, A2-OUT z=128), Landscaped Grass Median & Runway (z=190)
  const taxiLaneGeo = track(new THREE.PlaneGeometry(780, 30));
  taxiLaneGeo.rotateX(-Math.PI / 2);
  const taxiIn = new THREE.Mesh(taxiLaneGeo, materials.asphalt);
  taxiIn.position.set(0, 0.016, TAXIWAY_IN_Z);
  taxiIn.receiveShadow = true;
  group.add(taxiIn);

  const taxiOut = new THREE.Mesh(taxiLaneGeo, materials.asphalt);
  taxiOut.position.set(0, 0.016, TAXIWAY_OUT_Z);
  taxiOut.receiveShadow = true;
  group.add(taxiOut);

  // Landscaped Grass Safety Median Strip between A1-IN and A2-OUT with Concrete Curbs
  const medianMat = track(
    new THREE.MeshStandardMaterial({ color: 0x426140, roughness: 0.96, metalness: 0.0 }),
  );
  const medianGeo = track(new THREE.PlaneGeometry(340, 24));
  medianGeo.rotateX(-Math.PI / 2);
  const median = new THREE.Mesh(medianGeo, medianMat);
  median.position.set(-5, 0.018, (TAXIWAY_IN_Z + TAXIWAY_OUT_Z) * 0.5);
  median.receiveShadow = true;
  group.add(median);

  const medianCurbGeo = track(new THREE.BoxGeometry(340, 0.22, 0.55));
  for (const cz of [TAXIWAY_IN_Z + 15.2, TAXIWAY_OUT_Z - 15.2]) {
    const curb = new THREE.Mesh(medianCurbGeo, materials.towerConcrete);
    curb.position.set(-5, 0.11, cz);
    curb.receiveShadow = true;
    group.add(curb);
  }

  // East Exit & West Hold-Short Connector Taxiways linking Runway <-> A1-IN / A2-OUT
  const connGeo = track(new THREE.PlaneGeometry(38, 128));
  connGeo.rotateX(-Math.PI / 2);
  for (const cx of [RUNWAY_HOLD_SHORT_X, RUNWAY_EXIT_EAST_X]) {
    const conn = new THREE.Mesh(connGeo, materials.asphalt);
    conn.position.set(cx, 0.013, 131);
    conn.receiveShadow = true;
    group.add(conn);
  }

  // Main Runway 36R/18L (Z = 166..214, center Z = 190)
  const runwayGeo = track(new THREE.PlaneGeometry(960, 48));
  runwayGeo.rotateX(-Math.PI / 2);
  const runway = new THREE.Mesh(runwayGeo, materials.asphalt);
  runway.position.set(0, 0.01, RUNWAY_Z);
  runway.receiveShadow = true;
  group.add(runway);

  // Runway dashed centerline stripes (InstancedMesh)
  const rwStripeGeo = track(new THREE.PlaneGeometry(18, 0.85));
  rwStripeGeo.rotateX(-Math.PI / 2);
  const rwStripes = new THREE.InstancedMesh(rwStripeGeo, materials.markingWhite, 22);
  for (let i = 0; i < 22; i++) {
    dummy.position.set(-400 + i * 38, 0.03, RUNWAY_Z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rwStripes.setMatrixAt(i, dummy.matrix);
  }
  rwStripes.instanceMatrix.needsUpdate = true;
  rwStripes.computeBoundingSphere();
  group.add(rwStripes);

  // Runway Threshold Piano Keys (East & West ends) + Touchdown Rubber Tire Marks
  const keyGeo = track(new THREE.PlaneGeometry(24, 2.2));
  keyGeo.rotateX(-Math.PI / 2);
  const keys = new THREE.InstancedMesh(keyGeo, materials.markingWhite, 16);
  let kIdx = 0;
  for (const endX of [-435, 435]) {
    for (let j = 0; j < 8; j++) {
      dummy.position.set(endX, 0.031, RUNWAY_Z - 18.5 + j * 5.2);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      keys.setMatrixAt(kIdx++, dummy.matrix);
    }
  }
  keys.instanceMatrix.needsUpdate = true;
  keys.computeBoundingSphere();
  group.add(keys);

  const skidMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.94,
      transparent: true,
      opacity: 0.44,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const skidGeo = track(new THREE.PlaneGeometry(92, 3.4));
  skidGeo.rotateX(-Math.PI / 2);
  for (const sz of [RUNWAY_Z - 7, RUNWAY_Z + 7]) {
    const skid = new THREE.Mesh(skidGeo, skidMat);
    skid.position.set(-140, 0.028, sz);
    group.add(skid);
  }

  // Runway Edge White Lighting Bars (InstancedMesh)
  const edgeBulbGeo = track(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 8));
  const rwLights = new THREE.InstancedMesh(edgeBulbGeo, materials.strobeWhiteBulb, 52);
  let rwlIdx = 0;
  for (let i = 0; i < 26; i++) {
    const x = -400 + i * 32;
    dummy.position.set(x, 0.18, RUNWAY_Z - 23.5);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rwLights.setMatrixAt(rwlIdx++, dummy.matrix);
    dummy.position.set(x, 0.18, RUNWAY_Z + 23.5);
    dummy.updateMatrix();
    rwLights.setMatrixAt(rwlIdx++, dummy.matrix);
  }
  rwLights.instanceMatrix.needsUpdate = true;
  rwLights.computeBoundingSphere();
  group.add(rwLights);

  // 4. Dual Separated Taxiway Centerlines & Hold-Short Bars
  const taxiCenterGeo = track(new THREE.PlaneGeometry(760, 0.38));
  taxiCenterGeo.rotateX(-Math.PI / 2);
  for (const tz of [TAXIWAY_IN_Z, TAXIWAY_OUT_Z]) {
    const taxiCenter = new THREE.Mesh(taxiCenterGeo, materials.markingYellow);
    taxiCenter.position.set(0, 0.035, tz);
    group.add(taxiCenter);
  }
  const holdBarGeo = track(new THREE.PlaneGeometry(0.45, 28));
  holdBarGeo.rotateX(-Math.PI / 2);
  for (const hx of [RUNWAY_HOLD_SHORT_X, RUNWAY_EXIT_EAST_X]) {
    const hb1 = new THREE.Mesh(holdBarGeo, materials.markingYellow);
    hb1.position.set(hx - 0.65, 0.036, 152);
    hb1.rotation.y = Math.PI / 2;
    const hb2 = new THREE.Mesh(holdBarGeo, materials.markingYellow);
    hb2.position.set(hx + 0.65, 0.036, 152);
    hb2.rotation.y = Math.PI / 2;
    group.add(hb1, hb2);
  }

  // Yellow/Black Illuminated Airfield Guidance Signage along Grass Median
  const makeSignTexture = (label: string, bg: string, fg: string) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 80;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = fg;
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
      ctx.fillStyle = fg;
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, c.width / 2, c.height / 2 + 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    return track(tex);
  };
  const signDefs: Array<{ x: number; z: number; label: string; bg: string; fg: string }> = [
    { x: -162, z: 91, label: '← A2-OUT · RWY', bg: '#eab308', fg: '#0f172a' },
    { x: 162, z: 91, label: 'A1-IN · GATE →', bg: '#eab308', fg: '#0f172a' },
    { x: -176, z: 152, label: '36R-18L HOLD', bg: '#dc2626', fg: '#ffffff' },
    { x: 168, z: 152, label: 'EXIT A1-IN', bg: '#eab308', fg: '#0f172a' },
    { x: 0, z: 91, label: 'STANDS 301–304', bg: '#eab308', fg: '#0f172a' },
  ];
  const signBoxGeo = track(new THREE.BoxGeometry(5.6, 1.35, 0.32));
  const signPostGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 1.0, 6));
  for (const s of signDefs) {
    const tex = makeSignTexture(s.label, s.bg, s.fg);
    const faceMat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.42,
        roughness: 0.42,
      }),
    );
    const board = new THREE.Mesh(signBoxGeo, faceMat);
    board.position.set(s.x, 1.3, s.z);
    const p1 = new THREE.Mesh(signPostGeo, materials.jetwayAccent);
    p1.position.set(s.x - 1.8, 0.5, s.z);
    const p2 = new THREE.Mesh(signPostGeo, materials.jetwayAccent);
    p2.position.set(s.x + 1.8, 0.5, s.z);
    group.add(board, p1, p2);
  }

  // Autonomous Remote Gate Apron Boxes (R2 West @ x=-140, R1 East @ x=140, z=12)
  const remoteGeo = track(new THREE.PlaneGeometry(34, 0.28));
  remoteGeo.rotateX(-Math.PI / 2);
  const remoteSideGeo = track(new THREE.PlaneGeometry(0.28, 46));
  remoteSideGeo.rotateX(-Math.PI / 2);
  for (const rx of [-140, 140]) {
    const rF = new THREE.Mesh(remoteGeo, materials.markingYellow);
    rF.position.set(rx, 0.031, -11);
    const rB = new THREE.Mesh(remoteGeo, materials.markingYellow);
    rB.position.set(rx, 0.031, 35);
    const rL = new THREE.Mesh(remoteSideGeo, materials.markingYellow);
    rL.position.set(rx - 17, 0.031, 12);
    const rR = new THREE.Mesh(remoteSideGeo, materials.markingYellow);
    rR.position.set(rx + 17, 0.031, 12);
    group.add(rF, rB, rL, rR);
  }

  // Drainage Grate Strip along Airside Apron Edge (z = -34.2)
  const grateGeo = track(new THREE.PlaneGeometry(2.6, 0.52));
  grateGeo.rotateX(-Math.PI / 2);
  const grateInst = new THREE.InstancedMesh(grateGeo, materials.jetwayAccent, 40);
  for (let i = 0; i < 40; i++) {
    dummy.position.set(-148 + i * 7.6, 0.024, -34.2);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    grateInst.setMatrixAt(i, dummy.matrix);
  }
  grateInst.instanceMatrix.needsUpdate = true;
  grateInst.computeBoundingSphere();
  group.add(grateInst);

  // Service Road double white borders at Z = -33.5/-28.5 and Z = 49.5/54.5
  const roadEdgeGeo = track(new THREE.PlaneGeometry(290, 0.24));
  roadEdgeGeo.rotateX(-Math.PI / 2);
  for (const rz of [-33.5, -28.5, 49.5, 54.5]) {
    const line = new THREE.Mesh(roadEdgeGeo, materials.markingWhite);
    line.position.set(0, 0.03, rz);
    group.add(line);
  }

  // Service road dashed centerlines (InstancedMesh)
  const dashGeo = track(new THREE.PlaneGeometry(3.8, 0.2));
  dashGeo.rotateX(-Math.PI / 2);
  const dashInst = new THREE.InstancedMesh(dashGeo, materials.markingWhite, 70);
  let dIdx = 0;
  for (const rz of [-31, 52]) {
    for (let i = 0; i < 35; i++) {
      dummy.position.set(-132 + i * 7.8, 0.032, rz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      dashInst.setMatrixAt(dIdx++, dummy.matrix);
    }
  }
  dashInst.instanceMatrix.needsUpdate = true;
  dashInst.computeBoundingSphere();
  group.add(dashInst);

  // 5. Stand Markings (Centerlines, ERA Red Safety Boxes, Stop Bars, Oil Wear Decals, Stand Number Boxes)
  const standLineGeo = track(new THREE.PlaneGeometry(0.42, 92));
  standLineGeo.rotateX(-Math.PI / 2);
  const stopLabelGeo = track(new THREE.PlaneGeometry(11, 11));
  stopLabelGeo.rotateX(-Math.PI / 2);
  const eraEdgeZGeo = track(new THREE.PlaneGeometry(0.28, 66));
  eraEdgeZGeo.rotateX(-Math.PI / 2);
  const eraEdgeXGeo = track(new THREE.PlaneGeometry(42, 0.28));
  eraEdgeXGeo.rotateX(-Math.PI / 2);
  const numBoxGeo = track(new THREE.PlaneGeometry(5.8, 2.9));
  numBoxGeo.rotateX(-Math.PI / 2);
  const stainGeo = track(new THREE.CircleGeometry(5.0, 14));
  stainGeo.rotateX(-Math.PI / 2);
  const stainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      roughness: 0.96,
      transparent: true,
      opacity: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );

  for (const stand of stands) {
    const leadLine = new THREE.Mesh(standLineGeo, materials.markingYellow);
    leadLine.position.set(stand.x, 0.032, 22);
    group.add(leadLine);

    const stopDecal = new THREE.Mesh(stopLabelGeo, materials.stopBarLabel);
    stopDecal.position.set(stand.x, 0.036, -21);
    group.add(stopDecal);

    const stain = new THREE.Mesh(stainGeo, stainMat);
    stain.position.set(stand.x, 0.025, 4);
    stain.scale.set(1.15, 1, 2.2);
    group.add(stain);

    const eraLeft = new THREE.Mesh(eraEdgeZGeo, materials.markingRed);
    eraLeft.position.set(stand.x - 21, 0.03, 5);
    const eraRight = new THREE.Mesh(eraEdgeZGeo, materials.markingRed);
    eraRight.position.set(stand.x + 21, 0.03, 5);
    const eraFront = new THREE.Mesh(eraEdgeXGeo, materials.markingRed);
    eraFront.position.set(stand.x, 0.03, -28);
    const eraBack = new THREE.Mesh(eraEdgeXGeo, materials.markingRed);
    eraBack.position.set(stand.x, 0.03, 38);
    group.add(eraLeft, eraRight, eraFront, eraBack);

    const numTex = track(createGroundStandNumberTexture(stand.standId, maxAnisotropy));
    const numMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: numTex,
        roughness: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const numMesh = new THREE.Mesh(numBoxGeo, numMat);
    numMesh.position.set(stand.x + 6.5, 0.034, 41);
    group.add(numMesh);
  }

  // 6. Instanced Taxiway Blue Edge Lights & Green Centerline Lights (aligned to A1-IN & A2-OUT)
  const lightCapGeo = track(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 8));
  const blueLights = new THREE.InstancedMesh(lightCapGeo, materials.taxiBlueBulb, 128);
  let bIdx = 0;
  for (let i = 0; i < 32; i++) {
    const x = -230 + i * 15;
    for (const lz of [TAXIWAY_IN_Z - 14.5, TAXIWAY_IN_Z + 14.5, TAXIWAY_OUT_Z - 14.5, TAXIWAY_OUT_Z + 14.5]) {
      dummy.position.set(x, 0.17, lz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      blueLights.setMatrixAt(bIdx++, dummy.matrix);
    }
  }
  blueLights.instanceMatrix.needsUpdate = true;
  blueLights.computeBoundingSphere();
  group.add(blueLights);

  const greenBulbGeo = track(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 8));
  const greenLights = new THREE.InstancedMesh(greenBulbGeo, materials.taxiGreenBulb, 72);
  let gIdx = 0;
  for (let i = 0; i < 36; i++) {
    const x = -255 + i * 14.5;
    for (const gz of [TAXIWAY_IN_Z, TAXIWAY_OUT_Z]) {
      dummy.position.set(x, 0.06, gz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      greenLights.setMatrixAt(gIdx++, dummy.matrix);
    }
  }
  greenLights.instanceMatrix.needsUpdate = true;
  greenLights.computeBoundingSphere();
  group.add(greenLights);

  // 7. Iconic Sculptural ATC Tower at (135, 0, -68), 76m tall
  const towerGroup = new THREE.Group();
  towerGroup.position.set(135, 0, -68);

  const shaftPts = [
    new THREE.Vector2(8.2, 0),
    new THREE.Vector2(6.4, 8),
    new THREE.Vector2(4.6, 26),
    new THREE.Vector2(4.1, 48),
    new THREE.Vector2(5.4, 57),
    new THREE.Vector2(8.8, 61),
    new THREE.Vector2(9.2, 62.5),
    new THREE.Vector2(0.1, 62.5),
  ];
  const shaftGeo = track(new THREE.LatheGeometry(shaftPts, 24));
  const shaft = new THREE.Mesh(shaftGeo, materials.towerConcrete);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  towerGroup.add(shaft);

  const cabGeo = track(new THREE.CylinderGeometry(10.6, 8.6, 6.2, 20));
  const cab = new THREE.Mesh(cabGeo, materials.towerGlass);
  cab.position.y = 65.5;
  towerGroup.add(cab);

  const cabCoreGeo = track(new THREE.CylinderGeometry(7.2, 6.5, 4.2, 16));
  const cabCore = new THREE.Mesh(cabCoreGeo, materials.terminalInteriorGlow);
  cabCore.position.y = 65.2;
  towerGroup.add(cabCore);

  const tRoofGeo = track(new THREE.CylinderGeometry(4.2, 11.4, 2.8, 20));
  const tRoof = new THREE.Mesh(tRoofGeo, materials.roofCladding);
  tRoof.position.y = 70.0;
  towerGroup.add(tRoof);

  const mastGeo = track(new THREE.CylinderGeometry(0.28, 0.48, 6.5, 8));
  const mast = new THREE.Mesh(mastGeo, materials.steelTrussWhite);
  mast.position.y = 74.2;
  towerGroup.add(mast);

  const radomeGeo = track(new THREE.SphereGeometry(2.1, 16, 12));
  const radome = new THREE.Mesh(radomeGeo, materials.steelTrussWhite);
  radome.position.y = 72.2;
  towerGroup.add(radome);

  const towerBeaconMat = materials.beaconRedBulb.clone();
  track(towerBeaconMat);
  const beaconGeo = track(new THREE.SphereGeometry(0.45, 10, 10));
  const towerBeacon = new THREE.Mesh(beaconGeo, towerBeaconMat);
  towerBeacon.position.y = 77.6;
  towerGroup.add(towerBeacon);

  // Soft radial glow sprite texture (shared zero-post-processing night halo)
  const makeGlowTexture = (inner: string, mid: string) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.32, mid);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    track(tex);
    return tex;
  };
  const floodHaloTex = makeGlowTexture('rgba(255,248,220,0.95)', 'rgba(255,215,140,0.36)');
  const beaconHaloTex = makeGlowTexture('rgba(255,90,90,0.95)', 'rgba(239,68,68,0.32)');

  const towerBeaconHaloMat = track(
    new THREE.SpriteMaterial({
      map: beaconHaloTex,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const towerBeaconHalo = new THREE.Sprite(towerBeaconHaloMat);
  towerBeaconHalo.position.y = 77.6;
  towerBeaconHalo.scale.set(9, 9, 1);
  towerGroup.add(towerBeaconHalo);

  group.add(towerGroup);

  // 8. High-Mast Apron Floodlight Towers along Z = -36 & Remote Gates R1/R2
  const floodSpotLights: THREE.SpotLight[] = [];
  const floodHaloMat = track(
    new THREE.SpriteMaterial({
      map: floodHaloTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const floodHaloSprites: THREE.Sprite[] = [];
  const poleGeo = track(new THREE.CylinderGeometry(0.26, 0.48, 24, 10));
  const headFrameGeo = track(new THREE.BoxGeometry(4.8, 1.3, 0.8));
  const bulbBankGeo = track(new THREE.PlaneGeometry(4.4, 0.95));
  const poolGeo = track(new THREE.PlaneGeometry(62, 74));
  poolGeo.rotateX(-Math.PI / 2);

  const floodXs = [-142, -104, -52, 0, 52, 104, 142];
  for (let i = 0; i < floodXs.length; i++) {
    const fx = floodXs[i];
    const mastGroup = new THREE.Group();
    mastGroup.position.set(fx, 0, -35.8);

    const pole = new THREE.Mesh(poleGeo, materials.steelTrussWhite);
    pole.position.y = 12;
    pole.castShadow = true;
    mastGroup.add(pole);

    const head = new THREE.Mesh(headFrameGeo, materials.jetwayAccent);
    head.position.set(0, 24.2, 0.4);
    head.rotation.x = 0.35;
    mastGroup.add(head);

    const bulbs = new THREE.Mesh(bulbBankGeo, materials.floodLightBulb);
    bulbs.position.set(0, 24.05, 0.84);
    bulbs.rotation.x = 0.35;
    mastGroup.add(bulbs);

    const halo = new THREE.Sprite(floodHaloMat);
    halo.position.set(0, 23.9, 1.2);
    halo.scale.set(22, 16, 1);
    halo.visible = false;
    mastGroup.add(halo);
    floodHaloSprites.push(halo);

    group.add(mastGroup);

    const pool = new THREE.Mesh(poolGeo, materials.floodPool);
    pool.position.set(fx, 0.045, 2);
    group.add(pool);

    if (!isSoftwareGl && i === 3) {
      const spot = new THREE.SpotLight(0xfff1d6, 0, 140, Math.PI / 2.6, 0.65, 1.0);
      spot.position.set(fx, 23.5, -34.5);
      spot.target.position.set(fx, 0, 14);
      group.add(spot);
      group.add(spot.target);
      floodSpotLights.push(spot);
    }
  }

  // Interactive Apron Lighting Control Cabinet at base of Central Mast (x = 0)
  const lightBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 1.55, 0.7)),
    materials.steelTrussWhite,
  );
  lightBox.position.set(0, 0.775, -34.9);
  lightBox.castShadow = true;
  group.add(lightBox);

  const lightIndicator = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.45, 0.25, 0.1)),
    materials.safetyYellow,
  );
  lightIndicator.position.set(0, 1.28, -34.52);
  group.add(lightIndicator);

  const lightProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.8, 2.2, 1.5)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  lightProxy.position.set(0, 1.1, -34.9);
  lightProxy.layers.set(1);
  lightProxy.userData.interaction = {
    id: 'floodlight_master',
    kind: 'floodlight_panel',
    title: 'Apron High-Mast Lighting Panel',
    actionLabel: 'Cycle Time of Day & Floodlights',
    maxDistance: 16,
  };
  group.add(lightProxy);
  interactiveProxies.push(lightProxy);

  // 9. West Flank Cargo Hangar, Secondary Maintenance Hangar B & Fire Station
  const hangar = new THREE.Group();
  hangar.position.set(-196, 0, -32);
  const hangarBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(58, 16, 42)),
    materials.steelTrussWhite,
  );
  hangarBody.position.y = 8;
  hangarBody.castShadow = true;
  hangar.add(hangarBody);

  const hangarRoof = new THREE.Mesh(
    track(new THREE.CylinderGeometry(24, 24, 58, 16, 1, false, 0, Math.PI)),
    materials.roofCladding,
  );
  hangarRoof.rotation.z = Math.PI / 2;
  hangarRoof.scale.set(0.32, 1, 0.9);
  hangarRoof.position.y = 16;
  hangar.add(hangarRoof);

  const hangarDoor = new THREE.Mesh(
    track(new THREE.BoxGeometry(44, 12, 1.2)),
    materials.jetwayAccent,
  );
  hangarDoor.position.set(0, 6, 21.1);
  hangar.add(hangarDoor);
  group.add(hangar);

  const hangarB = new THREE.Group();
  hangarB.position.set(-260, 0, -26);
  const hbBody = new THREE.Mesh(track(new THREE.BoxGeometry(52, 14, 36)), materials.towerConcrete);
  hbBody.position.y = 7;
  hbBody.castShadow = true;
  const hbStripe = new THREE.Mesh(track(new THREE.BoxGeometry(52.4, 1.5, 36.4)), materials.safetyYellow);
  hbStripe.position.y = 12.2;
  const hbDoor = new THREE.Mesh(track(new THREE.BoxGeometry(38, 10, 1.0)), materials.jetwayAccent);
  hbDoor.position.set(0, 5, 18.1);
  hangarB.add(hbBody, hbStripe, hbDoor);
  group.add(hangarB);

  // East Flank Ground Ops Office & Vehicle Garage
  const opsComplex = new THREE.Group();
  opsComplex.position.set(192, 0, -28);
  const opsBody = new THREE.Mesh(track(new THREE.BoxGeometry(36, 9.5, 24)), materials.steelTrussWhite);
  opsBody.position.y = 4.75;
  opsBody.castShadow = true;
  opsComplex.add(opsBody);
  const opsBand = new THREE.Mesh(track(new THREE.BoxGeometry(36.4, 2.8, 24.4)), materials.towerGlass);
  opsBand.position.y = 6.8;
  opsComplex.add(opsBand);
  const opsRoof = new THREE.Mesh(track(new THREE.BoxGeometry(38, 0.8, 26)), materials.roofCladding);
  opsRoof.position.y = 9.9;
  opsComplex.add(opsRoof);
  const bayGeo = track(new THREE.BoxGeometry(6.5, 4.4, 0.6));
  for (const bx of [-10, 0, 10]) {
    const bay = new THREE.Mesh(bayGeo, materials.jetwayAccent);
    bay.position.set(bx, 2.2, 12.1);
    opsComplex.add(bay);
  }
  group.add(opsComplex);

  // Jet A-1 Fuel Depot Farm (East Flank)
  const fuelFarm = new THREE.Group();
  fuelFarm.position.set(244, 0, -13);
  const berm = new THREE.Mesh(track(new THREE.BoxGeometry(46, 1.6, 38)), materials.towerConcrete);
  berm.position.y = 0.8;
  fuelFarm.add(berm);
  const tankGeo = track(new THREE.CylinderGeometry(6.4, 6.4, 9.8, 18));
  const tankBandGeo = track(new THREE.CylinderGeometry(6.5, 6.5, 1.1, 18));
  for (const [tx, tz] of [[-11, -9], [11, -9], [-11, 9], [11, 9]]) {
    const tank = new THREE.Mesh(tankGeo, materials.steelTrussWhite);
    tank.position.set(tx, 6.5, tz);
    tank.castShadow = true;
    const band = new THREE.Mesh(tankBandGeo, materials.safetyYellow);
    band.position.set(tx, 8.8, tz);
    fuelFarm.add(tank, band);
  }
  group.add(fuelFarm);

  // West Flank Fire Station / Emergency Vehicle Garage
  const fireStation = new THREE.Group();
  fireStation.position.set(-192, 0, 26);
  const fsBody = new THREE.Mesh(track(new THREE.BoxGeometry(28, 8.2, 18)), materials.towerConcrete);
  fsBody.position.y = 4.1;
  fsBody.castShadow = true;
  fireStation.add(fsBody);
  const fsStripe = new THREE.Mesh(track(new THREE.BoxGeometry(28.4, 1.3, 18.4)), materials.safetyRed);
  fsStripe.position.y = 6.6;
  fireStation.add(fsStripe);
  for (const bx of [-7, 7]) {
    const bay = new THREE.Mesh(bayGeo, materials.jetwayAccent);
    bay.position.set(bx, 2.2, 9.1);
    fireStation.add(bay);
  }
  group.add(fireStation);

  // Staged GSE Equipment & Baggage Carts Parking Bays (East & West flanks of apron)
  const cartBodyGeo = track(new THREE.BoxGeometry(2.6, 1.1, 1.8));
  const parkedCarts = new THREE.InstancedMesh(cartBodyGeo, materials.steelTrussWhite, 16);
  const coneGeo = track(new THREE.ConeGeometry(0.22, 0.68, 6));
  const parkedCones = new THREE.InstancedMesh(coneGeo, materials.safetyRed, 28);
  let cIdx = 0;
  for (const bx of [-114, 114]) {
    for (let j = 0; j < 8; j++) {
      dummy.position.set(bx + (j % 2 === 0 ? -2.2 : 2.2), 0.72, -16 + Math.floor(j / 2) * 3.8);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      parkedCarts.setMatrixAt(cIdx++, dummy.matrix);
    }
  }
  for (let i = 0; i < 28; i++) {
    const cx = -110 + (i % 7) * 3.0 + (i >= 14 ? 202 : 0);
    const cz = -24 + Math.floor((i % 14) / 7) * 18;
    dummy.position.set(cx, 0.34, cz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    parkedCones.setMatrixAt(i, dummy.matrix);
  }
  parkedCarts.instanceMatrix.needsUpdate = true;
  parkedCones.instanceMatrix.needsUpdate = true;
  group.add(parkedCarts, parkedCones);

  // Landside Employee & Passenger Parking Lot behind Terminal (Z = -118) with Instanced Parked Cars
  const lotGeo = track(new THREE.PlaneGeometry(180, 38));
  lotGeo.rotateX(-Math.PI / 2);
  const lot = new THREE.Mesh(lotGeo, materials.asphalt);
  lot.position.set(-10, 0.015, -118);
  lot.receiveShadow = true;
  group.add(lot);
  const carGeo = track(new THREE.BoxGeometry(2.0, 1.35, 4.2));
  const carMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.3 }));
  const cars = new THREE.InstancedMesh(carGeo, carMat, 36);
  const carPalette = [0xe2e8f0, 0x334155, 0x1d4ed8, 0xb91c1c, 0x475569, 0x0f766e, 0xd97706];
  for (let i = 0; i < 36; i++) {
    const row = Math.floor(i / 18);
    const col = i % 18;
    dummy.position.set(-86 + col * 8.6, 0.68, -126 + row * 16);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    cars.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(carPalette[(i * 3) % carPalette.length]);
    cars.setColorAt(i, colorTmp);
  }
  cars.instanceMatrix.needsUpdate = true;
  if (cars.instanceColor) cars.instanceColor.needsUpdate = true;
  group.add(cars);

  // Instanced Perimeter Security Fence Posts (West & East Flanks)
  const postGeo = track(new THREE.BoxGeometry(0.18, 2.6, 0.18));
  const fencePosts = new THREE.InstancedMesh(postGeo, materials.jetwayAccent, 48);
  let fpIdx = 0;
  for (let i = 0; i < 24; i++) {
    const fz = -104 + i * 9;
    dummy.position.set(-164, 1.3, fz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fencePosts.setMatrixAt(fpIdx++, dummy.matrix);
    dummy.position.set(164, 1.3, fz);
    dummy.updateMatrix();
    fencePosts.setMatrixAt(fpIdx++, dummy.matrix);
  }
  fencePosts.instanceMatrix.needsUpdate = true;
  fencePosts.computeBoundingSphere();
  group.add(fencePosts);

  // 10. 360° layered alpine mountain range is built by distantMountainsBuilder.ts.

  // (Distant horizon city is now built by lowPolyCityBuilder.ts with matched static colliders.)

  // Lush Landscaped Grass Lawns flanking terminal, apron edges, taxiways & expressway borders
  const lawnMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b6e3c,
      roughness: 0.94,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const lawnZones: Array<[number, number, number, number]> = [
    [0, -138, 620, 48], // North expressway greenbelt
    [-218, -10, 68, 128], // West apron flank lawn
    [218, -10, 68, 128], // East apron flank lawn
    [-190, 98, 220, 34], // West taxiway island grass
    [190, 98, 220, 34], // East taxiway island grass
    [0, 158, 760, 26], // Taxiway-to-runway grass buffer
    [0, 232, 820, 44], // South runway perimeter lawn
    [-162, -78, 70, 36], // West terminal park lawn
    [162, -78, 70, 36], // East terminal park lawn
  ];
  for (const [lx, lz, lw, ld] of lawnZones) {
    const lGeo = track(new THREE.PlaneGeometry(lw, ld));
    lGeo.rotateX(-Math.PI / 2);
    const lawn = new THREE.Mesh(lGeo, lawnMat);
    lawn.position.set(lx, 0.012, lz);
    lawn.receiveShadow = true;
    group.add(lawn);
  }

  // Composite Multi-Part Instanced Perimeter Trees & Shrubs (enriched airport landscaping)
  const trunkGeo = track(new THREE.CylinderGeometry(0.32, 0.45, 2.8, 7));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.94 }));
  const treeCrownGeo = track(new THREE.ConeGeometry(2.6, 6.8, 7));
  const treeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b5241,
      roughness: 0.9,
      metalness: 0,
    }),
  );
  const shrubGeo = track(new THREE.DodecahedronGeometry(1.35, 0));
  const shrubMat = track(new THREE.MeshStandardMaterial({ color: 0x425e43, roughness: 0.92 }));

  const treeCount = 212;
  const shrubCount = 124;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const trees = new THREE.InstancedMesh(treeCrownGeo, treeMat, treeCount);
  const upperCrowns = new THREE.InstancedMesh(treeCrownGeo, treeMat, treeCount);
  const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);

  for (let i = 0; i < treeCount; i++) {
    let tx = 0;
    let tz = 0;
    if (i < 58) {
      // North boulevard double treeline
      tx = -290 + i * 10.2;
      tz = -148 - (i % 3) * 10;
    } else if (i < 96) {
      // West & East apron perimeter forest framing
      const k = i - 58;
      tx = (k % 2 === 0 ? -246 : 244) + ((k * 7) % 18) * (k % 2 === 0 ? -1 : 1);
      tz = -112 + Math.floor(k / 2) * 11.5;
    } else if (i < 130) {
      // Landside park clusters flanking Terminal 3
      const k = i - 96;
      tx = (k % 2 === 0 ? -185 : 138) + ((k * 13) % 52);
      tz = -102 + (k % 4) * 10;
    } else if (i < 168) {
      // South runway distant evergreen line
      const k = i - 130;
      tx = -340 + k * 18.2;
      tz = 236 + (k % 3) * 9;
    } else if (i < 194) {
      // East/West outer taxiway grove borders (clear of wingspans)
      const k = i - 168;
      tx = (k % 2 === 0 ? -255 : 255) + ((k * 5) % 24) * (k % 2 === 0 ? -1 : 1);
      tz = 48 + Math.floor(k / 2) * 13;
    } else {
      const k = i - 194;
      tx = -165 + k * 19.5;
      tz = -142 + (k % 2) * 8;
    }
    const s = 0.85 + ((i * 37) % 12) * 0.04;
    if (!isSafeVegetationSpot(tx, tz, 4)) {
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      trees.setMatrixAt(i, dummy.matrix);
      upperCrowns.setMatrixAt(i, dummy.matrix);
      continue;
    }

    dummy.position.set(tx, 1.4 * s, tz);
    dummy.rotation.set(0, i * 0.7, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.9 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 7.6 * s, tz);
    dummy.scale.set(s * 0.72, s * 0.72, s * 0.72);
    dummy.updateMatrix();
    upperCrowns.setMatrixAt(i, dummy.matrix);

    colorTmp.setHSL(0.31 + (i % 5) * 0.014, 0.34, 0.27 + (i % 3) * 0.045);
    trees.setColorAt(i, colorTmp);
    upperCrowns.setColorAt(i, colorTmp);
  }
  for (let i = 0; i < shrubCount; i++) {
    let sx = 0;
    let sz = 0;
    if (i < 44) {
      sx = -240 + i * 11.2;
      sz = -142 - (i % 2) * 4.5;
    } else if (i < 80) {
      // Landscaped south meadow hedge line safely past Runway 01 (z >= 254)
      const k = i - 44;
      sx = -280 + k * 16.0;
      sz = 256 + (k % 2) * 4.5;
    } else {
      const k = i - 80;
      sx = (k % 2 === 0 ? -328 : 328) + ((k * 7) % 16) * (k % 2 === 0 ? -1 : 1);
      sz = -70 + Math.floor(k / 2) * 7.5;
    }
    if (!isSafeVegetationSpot(sx, sz, 4)) {
      dummy.position.set(0, -100, 0);
      dummy.scale.set(0.001, 0.001, 0.001);
      dummy.updateMatrix();
      shrubs.setMatrixAt(i, dummy.matrix);
      continue;
    }
    const ss = 0.75 + (i % 4) * 0.16;
    dummy.position.set(sx, 0.7 * ss, sz);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.scale.set(ss * 1.35, ss * 0.72, ss);
    dummy.updateMatrix();
    shrubs.setMatrixAt(i, dummy.matrix);
    colorTmp.setHSL(0.33 + (i % 3) * 0.02, 0.36, 0.28 + (i % 2) * 0.04);
    shrubs.setColorAt(i, colorTmp);
  }
  for (const inst of [trunks, trees, upperCrowns, shrubs]) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  const baseLawnColor = new THREE.Color(0x3b6e3c);
  const snowTintColor = new THREE.Color(0xdce8f4);
  const applySnowFoliage = (snowAccumulation: number) => {
    const s = Math.max(0, Math.min(1, snowAccumulation));
    lawnMat.color.copy(baseLawnColor).lerp(snowTintColor, s * 0.42);
    treeMat.color.setHex(0xffffff).lerp(snowTintColor, s * 0.55);
    shrubMat.color.setHex(0xffffff).lerp(snowTintColor, s * 0.48);
  };

  const applyAirportPalette = (palette: AirportArchitecturePalette) => {
    earthMat.color.setHex(palette.earthColor);
    medianMat.color.setHex(palette.earthColor).lerp(new THREE.Color(0x476b43), 0.55);
    baseLawnColor.setHex(palette.earthColor).lerp(new THREE.Color(0x347436), 0.72);
    lawnMat.color.copy(baseLawnColor);
    materials.distantHill.color.setHex(palette.hillColor);
    materials.roofCladding.color.setHex(palette.roofColor);
    materials.towerConcrete.color.setHex(palette.towerTint);
  };

  const setNightGlowIntensity = (intensity: number, beaconPulse = 1) => {
    const clamped = Math.max(0, Math.min(1, intensity));
    floodHaloMat.opacity = clamped * 0.72;
    const showHalos = clamped > 0.03;
    for (let i = 0; i < floodHaloSprites.length; i++) {
      floodHaloSprites[i].visible = showHalos;
    }
    const beaconStrength = Math.max(0.15, clamped) * Math.max(0.15, beaconPulse);
    towerBeaconHaloMat.opacity = Math.min(1, beaconStrength * 0.92);
    const s = 6 + beaconStrength * 7;
    towerBeaconHalo.scale.set(s, s, 1);
  };

  return {
    group,
    floodSpotLights,
    towerBeaconMat,
    interactiveProxies,
    applyAirportPalette,
    applySnowFoliage,
    setNightGlowIntensity,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
