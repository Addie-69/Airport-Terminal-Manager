import * as THREE from 'three';
import { AircraftTypeId } from '../../sim/apronSimulation';
import { AirportMaterialLibrary } from '../materials';
import { createFuselageLiveryTexture, createTailLiveryTexture } from '../textures';

export interface AircraftBuildConfig {
  type: AircraftTypeId;
  airlineZh: string;
  airlineEn: string;
  registration: string;
  accentColor: string;
  secondaryColor?: string;
  liveryPattern?: string;
  logoMotif?: string;
  standId?: string;
}

export interface AircraftFlightKinematics {
  steerAngle?: number; // front nosewheel steer rad
  gearDeploy?: number; // 0 retracted .. 1 deployed
  wheelSpin?: number; // cumulative rolling rad
  vibration?: number; // subtle engine rumble amplitude
  airborne?: boolean;
}

export interface AircraftController {
  group: THREE.Group;
  hitProxy: THREE.Mesh;
  doorL1Local: THREE.Vector3;
  setBeacons: (simTime: number, active: boolean, dt?: number, isDocked?: boolean) => void;
  setFlightKinematics?: (kinematics: AircraftFlightKinematics) => void;
  setSnowCover?: (amount: number) => void;
  setOpacity?: (opacity: number) => void;
  dispose: () => void;
}

interface AircraftSpec {
  length: number;
  radius: number;
  wingspan: number;
  gearHeight: number;
  engineScale: number;
  isWidebody: boolean;
  rearEngines?: boolean;
  tTail?: boolean;
}

const AIRCRAFT_SPECS: Record<AircraftTypeId, AircraftSpec> = {
  C919: {
    length: 38.9,
    radius: 1.95,
    wingspan: 35.8,
    gearHeight: 2.1,
    engineScale: 1.0,
    isWidebody: false,
  },
  A320: {
    length: 37.6,
    radius: 1.98,
    wingspan: 35.8,
    gearHeight: 2.05,
    engineScale: 0.98,
    isWidebody: false,
  },
  ARJ21: {
    length: 33.5,
    radius: 1.68,
    wingspan: 27.3,
    gearHeight: 1.78,
    engineScale: 0.78,
    isWidebody: false,
    rearEngines: true,
    tTail: true,
  },
  B777: {
    length: 62.0,
    radius: 3.1,
    wingspan: 60.0,
    gearHeight: 3.05,
    engineScale: 1.68,
    isWidebody: true,
  },
  B787: {
    length: 56.0,
    radius: 2.88,
    wingspan: 56.0,
    gearHeight: 2.85,
    engineScale: 1.52,
    isWidebody: true,
  },
  A350: {
    length: 66.8,
    radius: 2.98,
    wingspan: 64.7,
    gearHeight: 3.12,
    engineScale: 1.72,
    isWidebody: true,
  },
  G650: {
    length: 30.4,
    radius: 1.38,
    wingspan: 30.3,
    gearHeight: 1.62,
    engineScale: 0.72,
    isWidebody: false,
    rearEngines: true,
    tTail: true,
  },
  GLOBAL7500: {
    length: 33.8,
    radius: 1.48,
    wingspan: 31.7,
    gearHeight: 1.72,
    engineScale: 0.78,
    isWidebody: false,
    rearEngines: true,
    tTail: true,
  },
};

function createFuselageGeometry(length: number, radius: number): THREE.LatheGeometry {
  const half = length / 2;
  const pts: THREE.Vector2[] = [];
  const noseLen = radius * 3.1;
  const tailLen = radius * 4.4;

  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const y = -half + t * noseLen;
    const r = radius * Math.pow(Math.sin((t * Math.PI) / 2), 0.72);
    pts.push(new THREE.Vector2(Math.max(0.01, r), y));
  }
  pts.push(new THREE.Vector2(radius, -half + noseLen + 0.5));
  pts.push(new THREE.Vector2(radius, half - tailLen));

  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const y = half - tailLen + t * tailLen;
    const r = radius * Math.max(0.06, 1 - Math.pow(t, 1.35) * 0.92);
    pts.push(new THREE.Vector2(r, y));
  }

  const geo = new THREE.LatheGeometry(pts, 32);
  geo.rotateX(Math.PI / 2);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);

    if (z > half - tailLen) {
      const t = (z - (half - tailLen)) / tailLen;
      y += t * t * radius * 0.62;
      pos.setY(i, y);
    }

    const u = (z + half) / length;
    const angle = Math.atan2(y, Math.abs(x));
    const v = 0.5 + (angle / Math.PI) * 0.92;
    uv.setXY(i, x <= 0 ? u : 1 - u, v);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSweptWingGeometry(
  spanHalf: number,
  rootChord: number,
  tipChord: number,
  sweepX: number,
  thickness: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -rootChord * 0.48);
  shape.lineTo(spanHalf, sweepX - tipChord * 0.48);
  shape.lineTo(spanHalf, sweepX + tipChord * 0.52);
  shape.lineTo(0, rootChord * 0.52);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.35,
    bevelSize: 0.18,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function createTailFinGeometry(height: number, rootChord: number, tipChord: number, sweep: number) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(rootChord, 0);
  shape.lineTo(rootChord + sweep * 0.45, height);
  shape.lineTo(sweep, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  // Normalize UVs across [0..1] so tail logo motifs sit centered on both sides of the fin
  const uv = geo.attributes.uv;
  const maxX = Math.max(rootChord, rootChord + sweep * 0.45);
  const maxY = Math.max(0.1, height);
  for (let i = 0; i < uv.count; i++) {
    const ux = uv.getX(i);
    const uy = uv.getY(i);
    uv.setXY(i, ux / maxX, uy / maxY);
  }
  uv.needsUpdate = true;
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.12, 0, -rootChord * 0.5);
  return geo;
}

function createNacelleGroup(
  scale: number,
  materials: AirportMaterialLibrary,
  track: <T extends { dispose: () => void }>(d: T) => T,
): { nacelle: THREE.Group; fanRotor: THREE.Group } {
  const nacelle = new THREE.Group();
  const len = 3.95 * scale;
  const rad = 1.06 * scale;

  const cowlPts = [
    new THREE.Vector2(rad * 0.78, -len * 0.5),
    new THREE.Vector2(rad * 0.96, -len * 0.38),
    new THREE.Vector2(rad, 0),
    new THREE.Vector2(rad * 0.88, len * 0.42),
    new THREE.Vector2(rad * 0.68, len * 0.5),
  ];
  const cowlGeo = track(new THREE.LatheGeometry(cowlPts, 24));
  cowlGeo.rotateX(Math.PI / 2);
  const cowl = new THREE.Mesh(cowlGeo, materials.engineCowling);
  cowl.castShadow = true;
  nacelle.add(cowl);

  // Polished chrome anti-ice intake lip ring
  const lipGeo = track(new THREE.TorusGeometry(rad * 0.82, 0.08 * scale, 10, 24));
  const lip = new THREE.Mesh(lipGeo, materials.chromeMetal);
  lip.position.z = -len * 0.46;
  nacelle.add(lip);

  // Dark acoustic intake liner barrel
  const linerGeo = track(
    new THREE.CylinderGeometry(rad * 0.76, rad * 0.76, len * 0.32, 20, 1, true),
  );
  linerGeo.rotateX(Math.PI / 2);
  const liner = new THREE.Mesh(linerGeo, materials.jetwayAccent);
  liner.position.z = -len * 0.32;
  nacelle.add(liner);

  // Animated 18-blade titanium turbofan rotor + central spiral spinner cone
  const fanRotor = new THREE.Group();
  fanRotor.position.z = -len * 0.28;

  const backplateGeo = track(new THREE.CircleGeometry(rad * 0.74, 20));
  backplateGeo.rotateY(Math.PI);
  const backplate = new THREE.Mesh(backplateGeo, materials.jetwayAccent);
  backplate.position.z = 0.06 * scale;
  fanRotor.add(backplate);

  const bladeGeo = track(new THREE.BoxGeometry(0.11 * scale, rad * 0.58, 0.025 * scale));
  const bladeCount = 18;
  for (let b = 0; b < bladeCount; b++) {
    const theta = (b / bladeCount) * Math.PI * 2;
    const holder = new THREE.Group();
    holder.rotation.z = theta;
    const blade = new THREE.Mesh(bladeGeo, materials.titaniumMetal);
    blade.position.y = rad * 0.44;
    blade.rotation.y = 0.38; // aerodynamic blade twist
    holder.add(blade);
    fanRotor.add(holder);
  }

  const spinnerGeo = track(new THREE.ConeGeometry(rad * 0.24, 0.58 * scale, 16));
  spinnerGeo.rotateX(-Math.PI / 2);
  const spinner = new THREE.Mesh(spinnerGeo, materials.chromeMetal);
  spinner.position.z = -0.14 * scale;
  fanRotor.add(spinner);

  nacelle.add(fanRotor);

  // Rear exhaust core nozzle cone & hot-section sleeve
  const nozzleGeo = track(new THREE.CylinderGeometry(rad * 0.62, rad * 0.52, len * 0.22, 18));
  nozzleGeo.rotateX(Math.PI / 2);
  const nozzle = new THREE.Mesh(nozzleGeo, materials.titaniumMetal);
  nozzle.position.z = len * 0.48;
  nacelle.add(nozzle);

  const exhaustGeo = track(new THREE.ConeGeometry(rad * 0.42, 1.1 * scale, 16));
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaust = new THREE.Mesh(exhaustGeo, materials.jetwayAccent);
  exhaust.position.z = len * 0.62;
  nacelle.add(exhaust);

  // Aerodynamic wing-to-nacelle pylon
  const pylonGeo = track(new THREE.BoxGeometry(0.28 * scale, 0.98 * scale, len * 0.72));
  const pylon = new THREE.Mesh(pylonGeo, materials.aircraftWing);
  pylon.position.set(0, rad * 0.96, 0.14 * scale);
  nacelle.add(pylon);

  return { nacelle, fanRotor };
}

export function buildAircraft(
  config: AircraftBuildConfig,
  materials: AirportMaterialLibrary,
  maxAnisotropy: number,
): AircraftController {
  const spec = AIRCRAFT_SPECS[config.type];
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const fuselageY = spec.gearHeight + spec.radius;

  // 1. Sculpted Fuselage with High-Res Custom Airline Livery
  const liveryTex = track(
    createFuselageLiveryTexture(
      config.airlineZh,
      config.airlineEn,
      config.registration,
      config.accentColor,
      maxAnisotropy,
      config.secondaryColor ?? '#d4af37',
      config.liveryPattern ?? 'classic_cheatline',
      config.logoMotif ?? 'crescent_wings',
    ),
  );
  const fuselageMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: liveryTex,
      roughness: 0.26,
      metalness: 0.14,
      clearcoat: 0.78,
      clearcoatRoughness: 0.14,
    }),
  );

  const fuselageGeo = track(createFuselageGeometry(spec.length, spec.radius));
  const fuselage = new THREE.Mesh(fuselageGeo, fuselageMat);
  fuselage.position.y = fuselageY;
  fuselage.castShadow = true;
  fuselage.receiveShadow = true;
  group.add(fuselage);

  // Flush nose radome dielectric collar + dual pitot-static nose probes
  const radomeRingGeo = track(new THREE.TorusGeometry(spec.radius * 0.52, 0.025, 8, 24));
  const radomeRing = new THREE.Mesh(radomeRingGeo, materials.jetwayAccent);
  radomeRing.position.set(0, fuselageY - spec.radius * 0.04, -spec.length / 2 + spec.radius * 1.12);
  group.add(radomeRing);

  const pitotGeo = track(new THREE.CylinderGeometry(0.015, 0.02, 0.36, 6));
  pitotGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const pitot = new THREE.Mesh(pitotGeo, materials.chromeMetal);
    pitot.position.set(
      side * spec.radius * 0.54,
      fuselageY - spec.radius * 0.18,
      -spec.length / 2 + spec.radius * 1.35,
    );
    group.add(pitot);
  }

  // Belly Wing-Box Fairing + Dorsal Satcom Ka-band Radome + VHF Antennas
  const fairingGeo = track(
    new THREE.BoxGeometry(spec.radius * 1.68, spec.radius * 0.68, spec.length * 0.3),
  );
  const fairing = new THREE.Mesh(fairingGeo, materials.aircraftWing);
  fairing.position.set(0, fuselageY - spec.radius * 0.78, 0.8);
  group.add(fairing);

  const satcomGeo = track(new THREE.SphereGeometry(spec.radius * 0.38, 16, 12));
  const satcom = new THREE.Mesh(satcomGeo, materials.aircraftWing);
  satcom.scale.set(0.68, 0.42, 1.85);
  satcom.position.set(0, fuselageY + spec.radius * 0.96, 1.6);
  group.add(satcom);

  const antennaGeo = track(new THREE.BoxGeometry(0.04, 0.34, 0.24));
  for (const az of [-spec.length * 0.22, spec.length * 0.24]) {
    const vhf = new THREE.Mesh(antennaGeo, materials.aircraftWing);
    vhf.position.set(0, fuselageY + spec.radius + 0.14, az);
    vhf.rotation.x = 0.24;
    group.add(vhf);
  }

  // APU Tail Exhaust Pipe
  const apuGeo = track(new THREE.CylinderGeometry(0.18, 0.24, 0.65, 12));
  apuGeo.rotateX(Math.PI / 2);
  const apu = new THREE.Mesh(apuGeo, materials.titaniumMetal);
  apu.position.set(0, fuselageY + spec.radius * 0.56, spec.length / 2 + 0.1);
  group.add(apu);

  // 2. Swept Main Wings + Swept Wingtip Sharklets + Flap Track Fairings + Wing Nav Lights
  const halfSpan = spec.wingspan / 2 - spec.radius * 0.65;
  const rootChord = spec.isWidebody ? 9.8 : 5.8;
  const tipChord = spec.isWidebody ? 2.4 : 1.5;
  const wingSweep = spec.isWidebody ? 11.2 : 6.4;
  const wingThick = spec.isWidebody ? 0.56 : 0.34;

  const wingGeoR = track(
    createSweptWingGeometry(halfSpan, rootChord, tipChord, wingSweep, wingThick),
  );
  const wingR = new THREE.Mesh(wingGeoR, materials.aircraftWing);
  wingR.position.set(spec.radius * 0.6, fuselageY - spec.radius * 0.42, -1.2);
  wingR.rotation.z = 0.065;
  wingR.castShadow = true;
  wingR.receiveShadow = true;
  group.add(wingR);

  const wingL = wingR.clone();
  wingL.scale.x = -1;
  wingL.position.x = -spec.radius * 0.6;
  wingL.rotation.z = -0.065;
  group.add(wingL);

  // Lightweight snow accumulation blankets on top of wings & dorsal fuselage (visible during winter snow)
  const snowBlanketMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f7fd,
      roughness: 0.92,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const aircraftSnowGroup = new THREE.Group();
  aircraftSnowGroup.visible = false;
  const wingSnowGeo = track(new THREE.BoxGeometry(halfSpan * 0.86, 0.14, rootChord * 0.42));
  const wingSnowR = new THREE.Mesh(wingSnowGeo, snowBlanketMat);
  wingSnowR.position.set(
    spec.radius * 0.6 + halfSpan * 0.48,
    fuselageY - spec.radius * 0.42 + Math.sin(0.065) * halfSpan * 0.48 + wingThick * 0.56,
    -1.2 + wingSweep * 0.46,
  );
  wingSnowR.rotation.set(0, -Math.atan2(wingSweep, halfSpan) * 0.58, 0.065);
  aircraftSnowGroup.add(wingSnowR);

  const wingSnowL = wingSnowR.clone();
  wingSnowL.position.x = -wingSnowR.position.x;
  wingSnowL.rotation.y = -wingSnowR.rotation.y;
  wingSnowL.rotation.z = -0.065;
  aircraftSnowGroup.add(wingSnowL);

  const dorsalSnowGeo = track(
    new THREE.CylinderGeometry(spec.radius * 0.48, spec.radius * 0.48, spec.length * 0.56, 10),
  );
  dorsalSnowGeo.rotateX(Math.PI / 2);
  const dorsalSnow = new THREE.Mesh(dorsalSnowGeo, snowBlanketMat);
  dorsalSnow.scale.set(1.0, 0.22, 1.0);
  dorsalSnow.position.set(0, fuselageY + spec.radius * 0.94, 0.6);
  aircraftSnowGroup.add(dorsalSnow);
  group.add(aircraftSnowGroup);

  // Wing-root Landing Light Optics
  const landLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfffbeb),
      emissiveIntensity: 1.6,
      roughness: 0.15,
    }),
  );
  const landLightGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10));
  landLightGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const ll = new THREE.Mesh(landLightGeo, landLightMat);
    ll.position.set(side * (spec.radius * 1.15), fuselageY - spec.radius * 0.44, -1.2 - rootChord * 0.48);
    group.add(ll);
  }

  // Swept Trapezoid Wingtip Sharklets (ExtrudeGeometry)
  const wHeight = spec.isWidebody ? 2.1 : 1.45;
  const wShape = new THREE.Shape();
  wShape.moveTo(0, 0);
  wShape.lineTo(tipChord * 0.88, 0);
  wShape.lineTo(tipChord * 1.15, wHeight);
  wShape.lineTo(tipChord * 0.55, wHeight);
  wShape.closePath();
  const sharkletGeo = track(
    new THREE.ExtrudeGeometry(wShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.03,
      bevelSegments: 2,
    }),
  );
  sharkletGeo.rotateY(-Math.PI / 2);
  sharkletGeo.translate(0.06, 0, -tipChord * 0.42);

  const sharkMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.accentColor),
      roughness: 0.32,
      metalness: 0.2,
    }),
  );

  const tipY = fuselageY - spec.radius * 0.42 + Math.sin(0.065) * halfSpan - 0.08;
  const tipX = spec.radius * 0.6 + halfSpan;
  const tipZ = -1.2 + wingSweep;

  const sharkR = new THREE.Mesh(sharkletGeo, sharkMat);
  sharkR.position.set(tipX, tipY, tipZ);
  sharkR.rotation.z = -0.24;
  group.add(sharkR);

  const sharkL = new THREE.Mesh(sharkletGeo, sharkMat);
  sharkL.position.set(-tipX, tipY, tipZ);
  sharkL.rotation.z = 0.24;
  group.add(sharkL);

  // Port (Red) & Starboard (Green) Wingtip Navigation Lights
  const navLightGeo = track(new THREE.SphereGeometry(0.11, 8, 8));
  const navRedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xef4444),
      emissiveIntensity: 2.2,
    }),
  );
  const navGreenMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 2.2,
    }),
  );
  const navL = new THREE.Mesh(navLightGeo, navRedMat);
  navL.position.set(-tipX - 0.12, tipY + 0.08, tipZ - tipChord * 0.38);
  group.add(navL);

  const navR = new THREE.Mesh(navLightGeo, navGreenMat);
  navR.position.set(tipX + 0.12, tipY + 0.08, tipZ - tipChord * 0.38);
  group.add(navR);

  // Underwing Flap Track Fairings (4 per wing)
  const flapGeo = track(
    new THREE.ConeGeometry(spec.isWidebody ? 0.24 : 0.16, spec.isWidebody ? 3.2 : 2.1, 8),
  );
  flapGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const frac of [0.22, 0.42, 0.62, 0.8]) {
      const fx = side * (spec.radius * 0.6 + halfSpan * frac);
      const fy = fuselageY - spec.radius * 0.42 + Math.sin(0.065) * halfSpan * frac - 0.32;
      const fz = -1.2 + wingSweep * frac + (rootChord * (1 - frac) + tipChord * frac) * 0.36;
      const pod = new THREE.Mesh(flapGeo, materials.aircraftWing);
      pod.position.set(fx, fy, fz);
      group.add(pod);
    }
  }

  // Turbofan Engines (2x underwing or rear fuselage-mounted for ARJ21)
  const engOffsetX = spec.rearEngines
    ? spec.radius + 1.02 * spec.engineScale
    : spec.radius * 0.6 + halfSpan * 0.34;
  const engOffsetY = spec.rearEngines
    ? fuselageY + spec.radius * 0.35
    : fuselageY - spec.radius * 0.42 - 0.95 * spec.engineScale;
  const engOffsetZ = spec.rearEngines
    ? spec.length * 0.27
    : -1.2 + wingSweep * 0.12 - 0.9;

  const { nacelle: engR, fanRotor: fanR } = createNacelleGroup(spec.engineScale, materials, track);
  engR.position.set(engOffsetX, engOffsetY, engOffsetZ);
  if (spec.rearEngines) engR.rotation.z = Math.PI / 2;
  group.add(engR);

  const { nacelle: engL, fanRotor: fanL } = createNacelleGroup(spec.engineScale, materials, track);
  engL.position.set(-engOffsetX, engOffsetY, engOffsetZ);
  if (spec.rearEngines) engL.rotation.z = -Math.PI / 2;
  group.add(engL);

  // 3. Vertical & Horizontal Stabilizers (T-tail on ARJ21, conventional tail on others)
  const tailFinHeight = spec.isWidebody ? 9.6 : spec.tTail ? 5.2 : 6.1;
  const tailFinGeo = track(
    createTailFinGeometry(
      tailFinHeight,
      spec.isWidebody ? 7.6 : 4.8,
      spec.isWidebody ? 2.6 : 1.7,
      spec.isWidebody ? 4.4 : 2.8,
    ),
  );
  const tailTex = track(
    createTailLiveryTexture(
      config.accentColor,
      config.secondaryColor ?? '#d4af37',
      config.liveryPattern ?? 'classic_cheatline',
      config.logoMotif ?? 'crescent_wings',
      maxAnisotropy,
    ),
  );
  const tailMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: tailTex,
      roughness: 0.28,
      metalness: 0.14,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    }),
  );
  const tailFin = new THREE.Mesh(tailFinGeo, tailMat);
  tailFin.position.set(0, fuselageY + spec.radius * 0.8, spec.length / 2 - (spec.isWidebody ? 5.6 : 3.6));
  tailFin.castShadow = true;
  group.add(tailFin);

  const hStabSpan = spec.isWidebody ? 10.6 : spec.tTail ? 4.9 : 6.4;
  const hStabGeo = track(
    createSweptWingGeometry(
      hStabSpan,
      spec.isWidebody ? 4.2 : 2.7,
      spec.isWidebody ? 1.5 : 1.0,
      spec.isWidebody ? 3.2 : 2.0,
      0.22,
    ),
  );
  const hStabY = spec.tTail
    ? fuselageY + spec.radius * 0.8 + tailFinHeight - 0.15
    : fuselageY + spec.radius * 0.45;
  const hStabZ = spec.tTail
    ? spec.length / 2 - 1.6
    : spec.length / 2 - (spec.isWidebody ? 4.2 : 2.8);

  const hStabR = new THREE.Mesh(hStabGeo, materials.aircraftWing);
  hStabR.position.set(spec.tTail ? 0.15 : 0.4, hStabY, hStabZ);
  hStabR.rotation.z = spec.tTail ? -0.02 : 0.08;
  group.add(hStabR);

  const hStabL = hStabR.clone();
  hStabL.scale.x = -1;
  hStabL.position.x = spec.tTail ? -0.15 : -0.4;
  hStabL.rotation.z = spec.tTail ? 0.02 : -0.08;
  group.add(hStabL);

  // 4. Detailed Tricycle Landing Gear (oleo struts, scissor torque links, alloy hubs & nose chocks)
  const wheelRad = spec.isWidebody ? 0.62 : 0.46;
  const wheelWidth = spec.isWidebody ? 0.34 : 0.25;
  const strutGeo = track(new THREE.CylinderGeometry(0.14, 0.16, spec.gearHeight + 0.5, 10));
  const oleoGeo = track(new THREE.CylinderGeometry(0.1, 0.1, spec.gearHeight * 0.55, 10));
  const scissorGeo = track(new THREE.BoxGeometry(0.06, 0.45, 0.32));
  const wheelGeo = track(new THREE.CylinderGeometry(wheelRad, wheelRad, wheelWidth, 18));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(wheelRad * 0.54, wheelRad * 0.54, wheelWidth + 0.03, 14));
  rimGeo.rotateZ(Math.PI / 2);

  // Nose landing gear (steerable pivot + retractable group + spinning wheels + chocks)
  const noseGearZ = -spec.length / 2 + spec.radius * 2.55;
  const gearSystemGroup = new THREE.Group();
  group.add(gearSystemGroup);

  const noseGearPivot = new THREE.Group();
  noseGearPivot.position.set(0, 0, noseGearZ);
  gearSystemGroup.add(noseGearPivot);

  const noseStrut = new THREE.Mesh(strutGeo, materials.aircraftWing);
  noseStrut.position.set(0, spec.gearHeight / 2 + 0.35, 0);
  noseGearPivot.add(noseStrut);

  const noseOleo = new THREE.Mesh(oleoGeo, materials.chromeMetal);
  noseOleo.position.set(0, wheelRad + spec.gearHeight * 0.24, 0);
  noseGearPivot.add(noseOleo);

  const taxiLamp = new THREE.Mesh(landLightGeo, landLightMat);
  taxiLamp.scale.setScalar(0.8);
  taxiLamp.position.set(0, spec.gearHeight * 0.58, -0.18);
  noseGearPivot.add(taxiLamp);

  const rotatingWheels: THREE.Object3D[] = [];
  for (const sx of [-0.28, 0.28]) {
    const wHolder = new THREE.Group();
    wHolder.position.set(sx, wheelRad, 0);
    const w = new THREE.Mesh(wheelGeo, materials.rubberTire);
    w.scale.setScalar(0.78);
    const rim = new THREE.Mesh(rimGeo, materials.chromeMetal);
    rim.scale.setScalar(0.78);
    wHolder.add(w, rim);
    noseGearPivot.add(wHolder);
    rotatingWheels.push(wHolder);
  }

  // Yellow wheel chocks around nosewheels when docked
  const chockGeo = track(new THREE.BoxGeometry(0.9, 0.16, 0.22));
  const chocksGroup = new THREE.Group();
  for (const cz of [-0.46, 0.46]) {
    const chock = new THREE.Mesh(chockGeo, materials.safetyYellow);
    chock.position.set(0, 0.08, noseGearZ + cz);
    chocksGroup.add(chock);
  }
  group.add(chocksGroup);

  // Main landing gear bogies (left & right, retractable with rotating wheels)
  const mainGearX = spec.isWidebody ? 5.2 : 3.6;
  const mainGearZ = 1.6;
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(strutGeo, materials.aircraftWing);
    strut.position.set(side * mainGearX, spec.gearHeight / 2 + 0.35, mainGearZ);
    gearSystemGroup.add(strut);

    const oleo = new THREE.Mesh(oleoGeo, materials.chromeMetal);
    oleo.position.set(side * mainGearX, wheelRad + spec.gearHeight * 0.24, mainGearZ);
    gearSystemGroup.add(oleo);

    const scissor = new THREE.Mesh(scissorGeo, materials.chromeMetal);
    scissor.position.set(side * mainGearX, wheelRad + 0.55, mainGearZ + 0.22);
    scissor.rotation.x = 0.45;
    gearSystemGroup.add(scissor);

    const zRows = spec.isWidebody ? [-0.85, 0, 0.85] : [0];
    for (const rz of zRows) {
      for (const rx of [-0.36, 0.36]) {
        const wHolder = new THREE.Group();
        wHolder.position.set(side * mainGearX + rx, wheelRad, mainGearZ + rz);
        const w = new THREE.Mesh(wheelGeo, materials.rubberTire);
        const rim = new THREE.Mesh(rimGeo, materials.chromeMetal);
        wHolder.add(w, rim);
        gearSystemGroup.add(wHolder);
        rotatingWheels.push(wHolder);
      }
    }
  }

  // 5. Contact Shadow Discs (prevent floating illusion even without shadow maps)
  const bodyShadowGeo = track(new THREE.CircleGeometry(spec.length * 0.42, 24));
  bodyShadowGeo.rotateX(-Math.PI / 2);
  const bodyShadow = new THREE.Mesh(bodyShadowGeo, materials.contactShadow);
  bodyShadow.scale.set(0.55, 1, 1.15);
  bodyShadow.position.set(0, 0.025, 0);
  group.add(bodyShadow);

  // 6. Anti-Collision Beacon (Dorsal Red) & Wingtip Strobes
  const beaconGeo = track(new THREE.SphereGeometry(0.12, 10, 10));
  const beaconMat = materials.beaconRedBulb.clone();
  track(beaconMat);
  const dorsalBeacon = new THREE.Mesh(beaconGeo, beaconMat);
  dorsalBeacon.position.set(0, fuselageY + spec.radius + 0.06, -1.5);
  group.add(dorsalBeacon);

  const strobeMat = materials.strobeWhiteBulb.clone();
  track(strobeMat);
  const strobeGeo = track(new THREE.SphereGeometry(0.11, 10, 10));
  const strobeR = new THREE.Mesh(strobeGeo, strobeMat);
  strobeR.position.set(0, wHeight * 0.98, tipChord * 0.7);
  sharkR.add(strobeR);

  const strobeL = new THREE.Mesh(strobeGeo, strobeMat);
  strobeL.position.set(0, wHeight * 0.98, tipChord * 0.7);
  sharkL.add(strobeL);

  // Subtle zero-post-processing additive light sprites for dorsal red beacon & wingtip white strobes
  const makeNavGlow = (inner: string, outer: string) => {
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(24, 24, 1, 24, 24, 24);
    g.addColorStop(0, inner);
    g.addColorStop(0.35, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 48, 48);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    track(tex);
    return tex;
  };
  const beaconGlowMat = track(
    new THREE.SpriteMaterial({
      map: makeNavGlow('rgba(255,95,95,1)', 'rgba(239,68,68,0.4)'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const dorsalGlow = new THREE.Sprite(beaconGlowMat);
  dorsalGlow.position.copy(dorsalBeacon.position);
  dorsalGlow.scale.set(2.8, 2.8, 1);
  group.add(dorsalGlow);

  const strobeGlowMat = track(
    new THREE.SpriteMaterial({
      map: makeNavGlow('rgba(255,255,255,1)', 'rgba(186,230,253,0.42)'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const strobeGlowR = new THREE.Sprite(strobeGlowMat);
  strobeGlowR.position.copy(strobeR.position);
  strobeGlowR.scale.set(3.2, 3.2, 1);
  sharkR.add(strobeGlowR);
  const strobeGlowL = new THREE.Sprite(strobeGlowMat);
  strobeGlowL.position.copy(strobeL.position);
  strobeGlowL.scale.set(3.2, 3.2, 1);
  sharkL.add(strobeGlowL);

  let currentFanSpeed = 0.95;

  // 7. Simplified Click-Proxy Box for High-Speed Raycasting
  const proxyGeo = track(new THREE.BoxGeometry(spec.wingspan * 0.9, fuselageY + spec.radius * 2, spec.length));
  const proxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const hitProxy = new THREE.Mesh(proxyGeo, proxyMat);
  hitProxy.position.set(0, (fuselageY + spec.radius) / 2, 0);
  hitProxy.userData.standId = config.standId;
  if (config.standId) {
    hitProxy.userData.interaction = {
      id: `aircraft_${config.standId}`,
      kind: 'aircraft_pushback',
      standId: config.standId,
      title: `Stand ${config.standId} · ${config.type} (${config.registration})`,
      actionLabel: `Dispatch ${config.airlineEn} Pushback`,
      maxDistance: 56,
    };
  }
  hitProxy.layers.set(1);
  group.add(hitProxy);

  const doorL1Local = new THREE.Vector3(
    -spec.radius * 0.95,
    fuselageY,
    -spec.length / 2 + spec.radius * 3.5,
  );

  return {
    group,
    hitProxy,
    doorL1Local,
    setBeacons: (simTime: number, active: boolean, dt = 0.016, isDocked = true) => {
      // Realistic airliner rotating/pulsing red anti-collision beacon
      const beaconCycle = (simTime * 0.85) % 1;
      const beaconOn = active && beaconCycle < 0.14;
      const beaconEase = beaconOn ? Math.sin((beaconCycle / 0.14) * Math.PI) : 0;
      beaconMat.emissiveIntensity = 0.2 + beaconEase * 4.4;
      beaconGlowMat.opacity = beaconEase * 0.9;

      // Double-flash white wingtip strobes (two crisp pops every ~1.25s)
      const strobeCycle = (simTime * 0.8) % 1;
      const flash1 = strobeCycle > 0.0 && strobeCycle < 0.055;
      const flash2 = strobeCycle > 0.11 && strobeCycle < 0.165;
      const strobeOn = active && (flash1 || flash2);
      strobeMat.emissiveIntensity = strobeOn ? 4.8 : 0.15;
      strobeGlowMat.opacity = strobeOn ? 0.95 : 0;

      landLightMat.emissiveIntensity = active ? 2.8 : 0.65;
      chocksGroup.visible = isDocked;

      // Smooth spool-up / spool-down turbofan inertia
      const targetFanSpeed = active ? 15.0 : 0.95;
      currentFanSpeed += (targetFanSpeed - currentFanSpeed) * Math.min(1, dt * 1.4);
      fanR.rotation.z += currentFanSpeed * dt;
      fanL.rotation.z += currentFanSpeed * dt;
    },
    setFlightKinematics: ({ steerAngle = 0, gearDeploy = 1, wheelSpin = 0, vibration = 0, airborne = false }) => {
      noseGearPivot.rotation.y = steerAngle;
      const g = Math.max(0, Math.min(1, gearDeploy));
      gearSystemGroup.visible = g > 0.08;
      gearSystemGroup.scale.y = Math.max(0.05, g);
      gearSystemGroup.position.y = (1 - g) * (spec.gearHeight * 0.78);
      for (let i = 0; i < rotatingWheels.length; i++) {
        rotatingWheels[i].rotation.x = wheelSpin;
      }
      bodyShadow.visible = !airborne;
      fuselage.position.y = fuselageY + (vibration > 0 ? Math.sin(wheelSpin * 3.1 + performance.now() * 0.025) * vibration : 0);
    },
    setSnowCover: (amount: number) => {
      const s = Math.max(0, Math.min(1, amount));
      aircraftSnowGroup.visible = s > 0.08;
      snowBlanketMat.opacity = Math.min(0.92, s * 0.94);
    },
    setOpacity: (() => {
      let cachedMats: Array<{ mat: THREE.Material; baseTransparent: boolean; baseOpacity: number }> | null = null;
      let lastApplied = 1;
      return (rawOpacity: number) => {
        const op = Math.max(0, Math.min(1, rawOpacity));
        if (Math.abs(op - lastApplied) < 0.015 && op > 0.01 && op < 0.99) return;
        lastApplied = op;
        if (!cachedMats) {
          const seen = new Set<THREE.Material>();
          cachedMats = [];
          const clonedMap = new Map<THREE.Material, THREE.Material>();
          group.traverse((child) => {
            if (child instanceof THREE.Mesh && child !== hitProxy && child !== bodyShadow) {
              if (Array.isArray(child.material)) return;
              const orig = child.material as THREE.Material;
              if (!clonedMap.has(orig)) {
                const clone = orig.clone();
                track(clone);
                clonedMap.set(orig, clone);
                if (!seen.has(clone)) {
                  seen.add(clone);
                  cachedMats!.push({
                    mat: clone,
                    baseTransparent: clone.transparent,
                    baseOpacity: clone.opacity,
                  });
                }
              }
              child.material = clonedMap.get(orig)!;
            }
          });
        }
        const fading = op < 0.985;
        for (const entry of cachedMats) {
          entry.mat.transparent = fading || entry.baseTransparent;
          entry.mat.opacity = entry.baseOpacity * op;
          entry.mat.depthWrite = !fading && !entry.baseTransparent;
        }
        bodyShadow.visible = op > 0.55;
      };
    })(),
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
