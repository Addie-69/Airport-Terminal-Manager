import * as THREE from 'three';
import { RUNWAY_Z } from '../../sim/aircraftTrafficController';
import {
  getHighwayCarPose,
  HIGHWAY_CAR_COUNT,
  HIGHWAY_HALF_LENGTH,
  HIGHWAY_Z_EASTBOUND,
  HIGHWAY_Z_WESTBOUND,
  LOW_POLY_CITY_BUILDINGS,
} from '../../sim/worldColliders';
import { AirportMaterialLibrary } from '../materials';

export interface LowPolyCityHandle {
  group: THREE.Group;
  update: (simTime: number, weatherWindStrength?: number) => void;
  dispose: () => void;
}

/**
 * Ultra-low-draw-call surrounding low-poly city, expressway with moving commuter cars,
 * and high-impact airport upgrades (rotating ATC radar, PAPI & ALS approach lights,
 * animated windsock, jet-blast deflectors, West Cargo ULD hub, terminal drop-off arch & flagpoles).
 */
export function buildLowPolyCityAndAirportUpgrades(
  materials: AirportMaterialLibrary,
): LowPolyCityHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // 1. Airport Expressway Highway + Terminal Access Road + City Grid Avenues (very few meshes)
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2f3640,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const laneMarkMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf1f5f9 }),
  );
  const cityGroundGeo = track(new THREE.PlaneGeometry(1080, 320));
  cityGroundGeo.rotateX(-Math.PI / 2);
  const cityGroundMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.95 }),
  );
  const cityPad = new THREE.Mesh(cityGroundGeo, cityGroundMat);
  cityPad.position.set(0, -0.025, -268);
  group.add(cityPad);

  // Main East-West Airport Expressway (z = -153)
  const hwyGeo = track(new THREE.PlaneGeometry(HIGHWAY_HALF_LENGTH * 2.1, 22));
  hwyGeo.rotateX(-Math.PI / 2);
  const hwy = new THREE.Mesh(hwyGeo, roadMat);
  hwy.position.set(0, 0.02, (HIGHWAY_Z_EASTBOUND + HIGHWAY_Z_WESTBOUND) * 0.5);
  group.add(hwy);

  // Central arterial avenue going north into the city
  const avenueGeo = track(new THREE.PlaneGeometry(24, 240));
  avenueGeo.rotateX(-Math.PI / 2);
  const avenue = new THREE.Mesh(avenueGeo, roadMat);
  avenue.position.set(0, 0.025, -255);
  group.add(avenue);

  // Side connector loop roads framing the city blocks
  const sideRoadGeo = track(new THREE.PlaneGeometry(14, 220));
  sideRoadGeo.rotateX(-Math.PI / 2);
  for (const sx of [-196, 196]) {
    const sr = new THREE.Mesh(sideRoadGeo, roadMat);
    sr.position.set(sx, 0.022, -260);
    group.add(sr);
  }
  const crossRoadGeo = track(new THREE.PlaneGeometry(880, 14));
  crossRoadGeo.rotateX(-Math.PI / 2);
  for (const cz of [-214, -264, -314]) {
    const cr = new THREE.Mesh(crossRoadGeo, roadMat);
    cr.position.set(0, 0.022, cz);
    group.add(cr);
  }

  // Instanced dashed highway lane markings
  const dashGeo = track(new THREE.PlaneGeometry(7.5, 0.35));
  dashGeo.rotateX(-Math.PI / 2);
  const dashCount = 46;
  const dashes = new THREE.InstancedMesh(dashGeo, laneMarkMat, dashCount);
  for (let i = 0; i < dashCount; i++) {
    dummy.position.set(-440 + i * 19.6, 0.04, (HIGHWAY_Z_EASTBOUND + HIGHWAY_Z_WESTBOUND) * 0.5);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  }
  dashes.instanceMatrix.needsUpdate = true;
  group.add(dashes);

  // 2. Low-Poly City Buildings (Single InstancedMesh for Bodies + Roof Trim + Window Bands)
  const bldgCount = LOW_POLY_CITY_BUILDINGS.length;
  const bodyGeo = track(new THREE.BoxGeometry(1, 1, 1));
  const bodyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.08,
    }),
  );
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, bldgCount);

  const roofCapGeo = track(new THREE.BoxGeometry(1.03, 0.65, 1.03));
  const roofCapMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.14,
    }),
  );
  const roofs = new THREE.InstancedMesh(roofCapGeo, roofCapMat, bldgCount);

  // Window bands (crisp thin reflective glass strips across 3 stories per taller building)
  const bandedSpecs = LOW_POLY_CITY_BUILDINGS.filter((b) => b.hasWindowBand);
  const winCount = bandedSpecs.length * 3;
  const winGeo = track(new THREE.BoxGeometry(1.015, 1, 1.015));
  const winMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      emissive: new THREE.Color(0xfcd38d),
      emissiveIntensity: 0.16,
      roughness: 0.2,
      metalness: 0.6,
    }),
  );
  const winBands = new THREE.InstancedMesh(winGeo, winMat, Math.max(1, winCount));

  for (let i = 0; i < bldgCount; i++) {
    const b = LOW_POLY_CITY_BUILDINGS[i];
    dummy.position.set(b.x, b.height * 0.5, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b.width, b.height, b.depth);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(b.colorHex);
    bodies.setColorAt(i, colorTmp);

    dummy.position.set(b.x, b.height + 0.3, b.z);
    dummy.scale.set(b.width, 1, b.depth);
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);
    colorTmp.setHex(b.roofHex);
    roofs.setColorAt(i, colorTmp);
  }
  let wi = 0;
  for (const b of bandedSpecs) {
    const bandH = Math.max(0.8, Math.min(2.2, b.height * 0.085));
    for (const frac of [0.28, 0.54, 0.8]) {
      dummy.position.set(b.x, b.height * frac, b.z);
      dummy.scale.set(b.width, bandH, b.depth);
      dummy.updateMatrix();
      winBands.setMatrixAt(wi++, dummy.matrix);
    }
  }
  for (const mesh of [bodies, roofs, winBands]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }

  // City Highway Streetlight Poles + Bulbs (InstancedMesh)
  const slPoleGeo = track(new THREE.CylinderGeometry(0.14, 0.2, 8.2, 6));
  const slBulbGeo = track(new THREE.BoxGeometry(1.1, 0.25, 0.45));
  const slBulbMat = track(
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
  );
  const slCount = 30;
  const slPoles = new THREE.InstancedMesh(slPoleGeo, materials.jetwayAccent, slCount);
  const slBulbs = new THREE.InstancedMesh(slBulbGeo, slBulbMat, slCount);
  for (let i = 0; i < slCount; i++) {
    const sx = -360 + i * 25;
    const sz = i % 2 === 0 ? -138 : -168;
    dummy.position.set(sx, 4.1, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slPoles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(sx, 8.3, sz + (i % 2 === 0 ? -0.6 : 0.6));
    dummy.updateMatrix();
    slBulbs.setMatrixAt(i, dummy.matrix);
  }
  slPoles.instanceMatrix.needsUpdate = true;
  slBulbs.instanceMatrix.needsUpdate = true;
  group.add(slPoles, slBulbs);

  // 3. Low-Poly Animated Commuter Cars on Expressway (2 InstancedMeshes: bodies + cabins)
  const hCarBodyGeo = track(new THREE.BoxGeometry(2.05, 0.9, 4.4));
  const hCarCabinGeo = track(new THREE.BoxGeometry(1.75, 0.62, 2.2));
  const hCarMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.25 }),
  );
  const hCarCabinMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.45 }),
  );
  const hCarBodies = new THREE.InstancedMesh(hCarBodyGeo, hCarMat, HIGHWAY_CAR_COUNT);
  const hCarCabins = new THREE.InstancedMesh(hCarCabinGeo, hCarCabinMat, HIGHWAY_CAR_COUNT);
  const carPalette = [0xf8fafc, 0x334155, 0x2563eb, 0xdc2626, 0x0d9488, 0xd97706, 0x64748b, 0x4f46e5];
  for (let i = 0; i < HIGHWAY_CAR_COUNT; i++) {
    colorTmp.setHex(carPalette[i % carPalette.length]);
    hCarBodies.setColorAt(i, colorTmp);
  }
  if (hCarBodies.instanceColor) hCarBodies.instanceColor.needsUpdate = true;
  hCarBodies.frustumCulled = false;
  hCarCabins.frustumCulled = false;
  group.add(hCarBodies, hCarCabins);

  // 4. High-Impact Airport Upgrades (Low-Poly, Zero-Lag Instanced)
  // 4a. Rotating ATC Tower Secondary Radar Dish
  const radarPivot = new THREE.Group();
  radarPivot.position.set(135, 76.5, -68);
  const radarMast = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.42, 0.56, 3.6, 8)),
    materials.steelTrussWhite,
  );
  radarMast.position.y = 1.8;
  const radarBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.8, 1.45, 0.9)),
    materials.steelTrussWhite,
  );
  radarBar.position.y = 3.8;
  const radarStripe = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.9, 0.38, 0.98)),
    materials.safetyRed,
  );
  radarStripe.position.y = 4.2;
  radarPivot.add(radarMast, radarBar, radarStripe);
  group.add(radarPivot);

  // 4b. Animated Runway Windsock near West Threshold
  const sockGroup = new THREE.Group();
  sockGroup.position.set(-228, 0, RUNWAY_Z - 26);
  const sockPole = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.14, 0.22, 8.5, 6)),
    materials.safetyYellow,
  );
  sockPole.position.y = 4.25;
  sockGroup.add(sockPole);
  const sockPivot = new THREE.Group();
  sockPivot.position.y = 8.4;
  const sockCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.68, 3.6, 8, 1, true)),
    materials.safetyRed,
  );
  sockCone.rotation.z = -Math.PI / 2;
  sockCone.position.x = 1.9;
  const sockBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.44, 0.56, 0.9, 8, 1, true)),
    materials.steelTrussWhite,
  );
  sockBand.rotation.z = Math.PI / 2;
  sockBand.position.x = 1.65;
  sockPivot.add(sockCone, sockBand);
  sockGroup.add(sockPivot);
  group.add(sockGroup);

  // 4c. Runway PAPI Approach Light Bars (4 lamps per side) & ALS Stanchion Bars
  const papiMatRed = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const papiMatWhite = track(new THREE.MeshBasicMaterial({ color: 0xfefce8 }));
  const papiGeo = track(new THREE.BoxGeometry(1.15, 0.72, 1.15));
  for (const [endX, sideZ] of [[-216, RUNWAY_Z - 20], [216, RUNWAY_Z - 20]]) {
    for (let i = 0; i < 4; i++) {
      const lamp = new THREE.Mesh(papiGeo, i < 2 ? papiMatRed : papiMatWhite);
      lamp.position.set(endX, 0.55, sideZ - i * 3.2);
      group.add(lamp);
    }
  }
  const alsPostGeo = track(new THREE.BoxGeometry(0.6, 1.8, 10));
  const alsBar = new THREE.InstancedMesh(alsPostGeo, papiMatWhite, 12);
  let aIdx = 0;
  for (const dir of [-1, 1]) {
    for (let k = 1; k <= 6; k++) {
      dummy.position.set(dir * (255 + k * 14), 0.9, RUNWAY_Z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, k === 1 ? 1.5 : 0.9);
      dummy.updateMatrix();
      alsBar.setMatrixAt(aIdx++, dummy.matrix);
    }
  }
  alsBar.instanceMatrix.needsUpdate = true;
  group.add(alsBar);

  // 4d. Jet Blast Deflector Fences at both runway ends
  const blastGeo = track(new THREE.BoxGeometry(1.4, 3.6, 36));
  for (const bx of [-256, 256]) {
    const deflector = new THREE.Mesh(blastGeo, materials.towerConcrete);
    deflector.position.set(bx, 1.8, RUNWAY_Z);
    deflector.rotation.z = bx < 0 ? -0.35 : 0.35;
    group.add(deflector);
  }

  // 4e. West Cargo Hub ULD Air-Cargo Containers (InstancedMesh matching cargo_hub_ulds collider)
  const uldGeo = track(new THREE.BoxGeometry(3.1, 2.2, 2.4));
  const uldMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.48, metalness: 0.35 }),
  );
  const ulds = new THREE.InstancedMesh(uldGeo, uldMat, 18);
  const uldColors = [0xcbd5e1, 0x3b82f6, 0x94a3b8, 0xd97706];
  let ui = 0;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      dummy.position.set(-252 + col * 4.2, 1.1 + (row === 2 ? 2.25 : 0), 12 + (row % 2) * 5.2);
      dummy.rotation.set(0, (col % 3) * 0.04, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ulds.setMatrixAt(ui, dummy.matrix);
      colorTmp.setHex(uldColors[(ui * 3) % uldColors.length]);
      ulds.setColorAt(ui, colorTmp);
      ui++;
    }
  }
  ulds.instanceMatrix.needsUpdate = true;
  if (ulds.instanceColor) ulds.instanceColor.needsUpdate = true;
  group.add(ulds);

  // 4f. Landside Airport Welcome Arch & Flagpoles
  const archX = 0;
  const archZ = -139;
  const pillarGeo = track(new THREE.BoxGeometry(1.4, 9.5, 1.4));
  const leftP = new THREE.Mesh(pillarGeo, materials.steelTrussWhite);
  leftP.position.set(archX - 16, 4.75, archZ);
  const rightP = new THREE.Mesh(pillarGeo, materials.steelTrussWhite);
  rightP.position.set(archX + 16, 4.75, archZ);
  const archBeam = new THREE.Mesh(
    track(new THREE.BoxGeometry(36, 2.2, 1.8)),
    materials.jetwayAccent,
  );
  archBeam.position.set(archX, 9.2, archZ);
  const archTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(36.2, 0.45, 2.0)),
    materials.safetyYellow,
  );
  archTrim.position.set(archX, 10.35, archZ);
  group.add(leftP, rightP, archBeam, archTrim);

  // 3 Flagpoles flanking terminal drop-off
  const fpPoleGeo = track(new THREE.CylinderGeometry(0.08, 0.14, 11, 6));
  const flagGeo = track(new THREE.PlaneGeometry(2.8, 1.6));
  const flagColors = [0xdc2626, 0x0284c7, 0xf59e0b];
  const flags: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const fx = -28 + i * 6;
    const fz = -96;
    const fp = new THREE.Mesh(fpPoleGeo, materials.steelTrussWhite);
    fp.position.set(fx, 5.5, fz);
    const fm = track(
      new THREE.MeshBasicMaterial({ color: flagColors[i], side: THREE.DoubleSide }),
    );
    const fl = new THREE.Mesh(flagGeo, fm);
    fl.position.set(fx + 1.4, 9.9, fz);
    group.add(fp, fl);
    flags.push(fl);
  }

  // Initial commuter car matrix placement
  const update = (simTime: number, windStrength = 1.0) => {
    radarPivot.rotation.y = simTime * 1.15;
    sockPivot.rotation.y = 0.25 + Math.sin(simTime * 0.9) * 0.18 * windStrength;
    sockPivot.rotation.z = -0.06 - Math.min(0.28, 0.08 * windStrength) + Math.sin(simTime * 2.4) * 0.05;

    for (let i = 0; i < flags.length; i++) {
      flags[i].rotation.y = Math.sin(simTime * 2.1 + i * 1.3) * 0.14;
    }

    for (let i = 0; i < HIGHWAY_CAR_COUNT; i++) {
      const pose = getHighwayCarPose(i, simTime);
      dummy.position.set(pose.x, 0.62, pose.z);
      dummy.rotation.set(0, pose.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hCarBodies.setMatrixAt(i, dummy.matrix);

      dummy.position.set(pose.x - Math.sin(pose.yaw) * 0.2, 1.32, pose.z - Math.cos(pose.yaw) * 0.2);
      dummy.updateMatrix();
      hCarCabins.setMatrixAt(i, dummy.matrix);
    }
    hCarBodies.instanceMatrix.needsUpdate = true;
    hCarCabins.instanceMatrix.needsUpdate = true;
  };

  update(0, 1.0);

  return {
    group,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
