import * as THREE from 'three';
import { isSafeVegetationSpot } from '../../sim/sceneryClearance';
import { AirportMaterialLibrary } from '../materials';

export interface AirportRichSceneryHandle {
  group: THREE.Group;
  setSnowCover: (snowAmount: number) => void;
  update: (simTime: number) => void;
  dispose: () => void;
}

// Deterministic pseudo-random helper so foliage/props never jitter across reloads
function seeded(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Rich, zero-lag instanced airport ground details & surrounding 360° scenery:
 * - Manicured grass lawns bordering runway, terminal, parking & perimeter (adapts to snow)
 * - 360+ instanced pine/broadleaf trees around airport parkways & foothill slopes
 * - Airside stand & depot details (GPU carts, towbar racks, safety bollards, FOD bins,
 *   fuel hydrant pits, floodlight poles, crew briefing shelter, security guard booths)
 * - Perimeter fence, solar farm, water tower, radome tower, cargo pallets & aligned static taxis
 */
export function buildAirportRichScenery(
  materials: AirportMaterialLibrary,
): AirportRichSceneryHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();

  // 1. Lush Manicured Grass Lawns & Perimeter Verges (react smoothly to winter snow)
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b7a3e,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const darkerGrassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2f6835,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );

  const grassStrips: Array<[number, number, number, number, boolean]> = [
    // [x, z, width, depth, darker]
    [0, -112, 420, 48, false],      // Terminal north landscaped parkway
    [0, 155, 760, 72, false],       // South of runway greenfield
    [-310, 45, 190, 310, true],     // West outer meadow
    [310, 45, 190, 310, true],      // East outer meadow
    [-210, 74, 150, 26, false],     // West taxiway grass island
    [210, 74, 150, 26, false],      // East taxiway grass island
    [-198, -28, 86, 54, true],      // West cargo flank lawn
    [215, -24, 96, 62, true],       // East tower park lawn
    [0, 232, 920, 95, true],        // Far south approach meadow
  ];
  for (const [gx, gz, gw, gd, isDark] of grassStrips) {
    const geo = track(new THREE.PlaneGeometry(gw, gd));
    geo.rotateX(-Math.PI / 2);
    const patch = new THREE.Mesh(geo, isDark ? darkerGrassMat : grassMat);
    patch.position.set(gx, -0.015, gz);
    patch.receiveShadow = true;
    group.add(patch);
  }

  // 2. Dense Instanced Pine & Broadleaf Trees (380 trees, 3 draw calls total!)
  const treePositions: Array<{ x: number; z: number; scale: number; isPine: boolean }> = [];
  const pushCluster = (cx: number, cz: number, count: number, rx: number, rz: number, pineChance: number, seedBase: number) => {
    for (let i = 0; i < count; i++) {
      const a = seeded(seedBase + i * 3.1) * Math.PI * 2;
      const r = Math.sqrt(seeded(seedBase + i * 7.7));
      const x = cx + Math.cos(a) * rx * r;
      const z = cz + Math.sin(a) * rz * r;
      // Strictly exclude runways, approaches, taxiways, connectors, stands, depots, and roads
      if (!isSafeVegetationSpot(x, z, 6)) continue;
      treePositions.push({
        x,
        z,
        scale: 0.78 + seeded(seedBase + i * 11.3) * 0.92,
        isPine: seeded(seedBase + i * 5.9) < pineChance,
      });
    }
  };

  // Terminal north landscaped boulevard parkways (strictly outside entrance avenue & ring road)
  for (let i = 0; i < 16; i++) {
    const bx = -210 + i * 28.0;
    if (isSafeVegetationSpot(bx, -148, 4)) {
      treePositions.push({ x: bx, z: -148, scale: 0.95 + seeded(i * 4.2) * 0.35, isPine: i % 2 === 0 });
    }
    if (isSafeVegetationSpot(bx, -162, 4)) {
      treePositions.push({ x: bx, z: -162, scale: 0.8 + seeded(i * 9.1) * 0.3, isPine: false });
    }
  }
  pushCluster(-340, -65, 42, 65, 58, 0.65, 100);
  pushCluster(-355, 35, 46, 68, 72, 0.72, 200);
  pushCluster(340, -60, 42, 65, 56, 0.62, 300);
  pushCluster(355, 30, 48, 68, 74, 0.74, 400);
  // South buffer groves safely PAST Runway 01 safety strip (z >= 256)
  pushCluster(-260, 278, 42, 95, 32, 0.8, 500);
  pushCluster(0, 286, 48, 145, 28, 0.78, 600);
  pushCluster(260, 278, 42, 95, 32, 0.8, 700);
  pushCluster(-395, 270, 32, 60, 48, 0.82, 800);
  pushCluster(395, 270, 32, 60, 48, 0.82, 900);

  const trunkGeo = track(new THREE.CylinderGeometry(0.28, 0.42, 2.8, 6));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 }));
  const pineGeo = track(new THREE.ConeGeometry(2.4, 7.6, 7));
  const leafGeo = track(new THREE.DodecahedronGeometry(2.6, 0));
  const pineMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }));
  const leafMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }));

  const pines = treePositions.filter((t) => t.isPine);
  const broadleaf = treePositions.filter((t) => !t.isPine);

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const pineMesh = new THREE.InstancedMesh(pineGeo, pineMat, Math.max(1, pines.length));
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, Math.max(1, broadleaf.length));

  const pinePalette = [0x1f4d36, 0x265c3e, 0x2e6a46, 0x1a422f];
  const leafPalette = [0x3d7c3f, 0x4b8d45, 0x58984c, 0x2f6b36];

  let ti = 0;
  let pi = 0;
  let li = 0;
  for (const t of treePositions) {
    dummy.position.set(t.x, 1.4 * t.scale, t.z);
    dummy.rotation.set(0, seeded(ti * 13.7) * Math.PI * 2, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(ti++, dummy.matrix);

    if (t.isPine) {
      dummy.position.set(t.x, 5.1 * t.scale, t.z);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      pineMesh.setMatrixAt(pi, dummy.matrix);
      colorTmp.setHex(pinePalette[pi % pinePalette.length]);
      pineMesh.setColorAt(pi, colorTmp);
      pi++;
    } else {
      dummy.position.set(t.x, 4.1 * t.scale, t.z);
      dummy.scale.set(t.scale * 1.12, t.scale * 0.92, t.scale * 1.05);
      dummy.updateMatrix();
      leafMesh.setMatrixAt(li, dummy.matrix);
      colorTmp.setHex(leafPalette[li % leafPalette.length]);
      leafMesh.setColorAt(li, colorTmp);
      li++;
    }
  }
  for (const m of [trunkMesh, pineMesh, leafMesh]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    group.add(m);
  }

  // 3. Airside Mandatory Ground Details at Stands 301–304 & Crew Depots
  const bollardGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 1.15, 8));
  const bollardCapGeo = track(new THREE.CylinderGeometry(0.145, 0.145, 0.25, 8));
  const standXs = [-78, -26, 26, 78];
  const bollardCoords: Array<[number, number]> = [];
  for (const sx of standXs) {
    // Safety bollards framing jetway pier & equipment zone
    bollardCoords.push([sx - 11.5, -34], [sx + 11.5, -34], [sx - 13.5, -24], [sx + 13.5, -24]);
  }
  // Depot lane bollards
  for (let i = 0; i < 12; i++) {
    bollardCoords.push([-94 + i * 5.8, 36.5]);
  }
  const bollards = new THREE.InstancedMesh(bollardGeo, materials.safetyYellow, bollardCoords.length);
  const bollardCaps = new THREE.InstancedMesh(bollardCapGeo, materials.asphalt, bollardCoords.length);
  bollardCoords.forEach(([bx, bz], idx) => {
    dummy.position.set(bx, 0.58, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollards.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(bx, 0.96, bz);
    dummy.updateMatrix();
    bollardCaps.setMatrixAt(idx, dummy.matrix);
  });
  bollards.instanceMatrix.needsUpdate = true;
  bollardCaps.instanceMatrix.needsUpdate = true;
  group.add(bollards, bollardCaps);

  // Fuel hydrant pit covers & FOD bins & fire extinguisher posts at every stand
  const hydrantGeo = track(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 12));
  const fodBinGeo = track(new THREE.BoxGeometry(0.9, 1.25, 0.72));
  const extPostGeo = track(new THREE.CylinderGeometry(0.18, 0.2, 1.15, 8));
  const hydrants = new THREE.InstancedMesh(hydrantGeo, materials.safetyYellow, standXs.length * 2);
  const fodBins = new THREE.InstancedMesh(fodBinGeo, materials.steelTrussWhite, standXs.length);
  const extPosts = new THREE.InstancedMesh(extPostGeo, materials.safetyRed, standXs.length * 2);
  standXs.forEach((sx, idx) => {
    dummy.position.set(sx - 9, 0.04, -10);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    hydrants.setMatrixAt(idx * 2, dummy.matrix);
    dummy.position.set(sx + 9, 0.04, -6);
    dummy.updateMatrix();
    hydrants.setMatrixAt(idx * 2 + 1, dummy.matrix);

    dummy.position.set(sx + 16, 0.62, -33.2);
    dummy.updateMatrix();
    fodBins.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(sx - 16.5, 0.58, -33.2);
    dummy.updateMatrix();
    extPosts.setMatrixAt(idx * 2, dummy.matrix);
    dummy.position.set(sx + 14.5, 0.58, -14);
    dummy.updateMatrix();
    extPosts.setMatrixAt(idx * 2 + 1, dummy.matrix);
  });
  hydrants.instanceMatrix.needsUpdate = true;
  fodBins.instanceMatrix.needsUpdate = true;
  extPosts.instanceMatrix.needsUpdate = true;
  group.add(hydrants, fodBins, extPosts);

  // Staged towbars, wheel chock carts & GPU trailers parked cleanly beside Stands
  const cartMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.48, metalness: 0.25 }));
  const towbarMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.6 }));
  const cartGeo = track(new THREE.BoxGeometry(2.2, 1.3, 1.35));
  const barGeo = track(new THREE.CylinderGeometry(0.09, 0.09, 4.4, 6));
  barGeo.rotateZ(Math.PI / 2);
  for (const sx of standXs) {
    const gpuCart = new THREE.Mesh(cartGeo, cartMat);
    gpuCart.position.set(sx + 12.2, 0.85, -31.5);
    gpuCart.castShadow = true;
    const bar = new THREE.Mesh(barGeo, towbarMat);
    bar.position.set(sx - 14.5, 0.35, -31.2);
    group.add(gpuCart, bar);
  }

  // Crew Briefing Shelter & Security Guard Booth (West Depot north flank, clear behind z=16 row)
  const shelterRoof = new THREE.Mesh(track(new THREE.BoxGeometry(11.0, 0.38, 6.2)), materials.jetwayAccent);
  shelterRoof.position.set(-133, 3.6, -8);
  shelterRoof.castShadow = true;
  group.add(shelterRoof);
  const legGeo = track(new THREE.BoxGeometry(0.28, 3.6, 0.28));
  for (const [lx, lz] of [[-137.8, -10.6], [-128.2, -10.6], [-137.8, -5.4], [-128.2, -5.4]]) {
    const leg = new THREE.Mesh(legGeo, materials.steelTrussWhite);
    leg.position.set(lx, 1.8, lz);
    group.add(leg);
  }
  const guardBooth = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 3.1, 3.4)), materials.steelTrussWhite);
  guardBooth.position.set(-132, 1.55, -24);
  const guardGlass = new THREE.Mesh(track(new THREE.BoxGeometry(3.48, 1.15, 3.48)), materials.towerGlass);
  guardGlass.position.set(-132, 2.15, -24);
  const guardRoof = new THREE.Mesh(track(new THREE.BoxGeometry(4.0, 0.28, 4.0)), materials.safetyYellow);
  guardRoof.position.set(-132, 3.22, -24);
  group.add(guardBooth, guardGlass, guardRoof);

  // 4. Perimeter Security Fence framing North/West/East Airside Boundary
  const fencePostGeo = track(new THREE.BoxGeometry(0.24, 3.4, 0.24));
  const fenceRailGeo = track(new THREE.BoxGeometry(10.0, 0.14, 0.14));
  const fenceMat = track(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72, metalness: 0.5 }));
  const fenceSegs: Array<{ x: number; z: number; rotY: number }> = [];
  for (let fx = -260; fx <= 260; fx += 10) {
    if (Math.abs(fx) < 12) continue; // open front entry boulevard
    fenceSegs.push({ x: fx, z: -133, rotY: 0 });
  }
  for (let fz = -125; fz <= 135; fz += 10) {
    fenceSegs.push({ x: -265, z: fz, rotY: Math.PI / 2 });
    fenceSegs.push({ x: 265, z: fz, rotY: Math.PI / 2 });
  }
  const fencePosts = new THREE.InstancedMesh(fencePostGeo, fenceMat, fenceSegs.length);
  const fenceRails = new THREE.InstancedMesh(fenceRailGeo, fenceMat, fenceSegs.length * 2);
  fenceSegs.forEach((seg, idx) => {
    dummy.position.set(seg.x, 1.7, seg.z);
    dummy.rotation.set(0, seg.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fencePosts.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(seg.x, 1.4, seg.z);
    dummy.updateMatrix();
    fenceRails.setMatrixAt(idx * 2, dummy.matrix);
    dummy.position.set(seg.x, 2.95, seg.z);
    dummy.updateMatrix();
    fenceRails.setMatrixAt(idx * 2 + 1, dummy.matrix);
  });
  fencePosts.instanceMatrix.needsUpdate = true;
  fenceRails.instanceMatrix.needsUpdate = true;
  group.add(fencePosts, fenceRails);

  // 5. Airport Landmarks Filling Empty Horizon: Solar Farm, Radome Tower, Water Tower & Hangar Props
  // Solar farm (East south meadow)
  const solarGeo = track(new THREE.BoxGeometry(5.6, 0.16, 3.2));
  const solarMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.25, metalness: 0.65 }),
  );
  const solarPanels = new THREE.InstancedMesh(solarGeo, solarMat, 24);
  let si = 0;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6; c++) {
      dummy.position.set(175 + c * 7.2, 1.5, 134 + r * 5.2);
      dummy.rotation.set(-0.34, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      solarPanels.setMatrixAt(si++, dummy.matrix);
    }
  }
  solarPanels.instanceMatrix.needsUpdate = true;
  group.add(solarPanels);

  // Radome Weather Radar Tower (West hill flank)
  const radomeBase = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 4.2, 18, 10)), materials.towerConcrete);
  radomeBase.position.set(-228, 9, -78);
  const radomeBall = new THREE.Mesh(
    track(new THREE.SphereGeometry(5.6, 16, 12)),
    track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.08 })),
  );
  radomeBall.position.set(-228, 22, -78);
  const radomeLight = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.45, 8, 8)),
    materials.beaconRedBulb,
  );
  radomeLight.position.set(-228, 27.9, -78);
  group.add(radomeBase, radomeBall, radomeLight);

  // Airport Water Tower (East utility flank)
  const wtLegs = new THREE.Mesh(track(new THREE.CylinderGeometry(2.1, 3.6, 19, 8)), materials.steelTrussWhite);
  wtLegs.position.set(222, 9.5, -82);
  const wtTank = new THREE.Mesh(track(new THREE.CylinderGeometry(5.4, 4.8, 7.6, 12)), materials.jetwayAccent);
  wtTank.position.set(222, 22.2, -82);
  const wtCap = new THREE.Mesh(track(new THREE.ConeGeometry(5.6, 2.8, 12)), materials.safetyRed);
  wtCap.position.set(222, 27.4, -82);
  group.add(wtLegs, wtTank, wtCap);

  // 6. Neatly Parked Passenger Taxis & Support Vans in Landside Parking Lot (STATIC — zero clutter traffic!)
  const pCarBodyGeo = track(new THREE.BoxGeometry(1.95, 0.88, 4.2));
  const pCarCabGeo = track(new THREE.BoxGeometry(1.65, 0.6, 2.0));
  const pCarMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.25 }));
  const pCarCabMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.45 }));
  const parkedCoords: Array<[number, number, number]> = [];
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 10; col++) {
      if (seeded(row * 20 + col) > 0.78) continue;
      parkedCoords.push([-92 + col * 5.2, -108 - row * 7.8, row === 0 ? 0 : Math.PI]);
    }
  }
  const pBodies = new THREE.InstancedMesh(pCarBodyGeo, pCarMat, parkedCoords.length);
  const pCabins = new THREE.InstancedMesh(pCarCabGeo, pCarCabMat, parkedCoords.length);
  const parkedPalette = [0xf8fafc, 0xfacc15, 0x334155, 0x0ea5e9, 0xe11d48, 0x10b981, 0x94a3b8];
  parkedCoords.forEach(([px, pz, pyaw], idx) => {
    dummy.position.set(px, 0.56, pz);
    dummy.rotation.set(0, pyaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pBodies.setMatrixAt(idx, dummy.matrix);
    colorTmp.setHex(parkedPalette[idx % parkedPalette.length]);
    pBodies.setColorAt(idx, colorTmp);

    dummy.position.set(px, 1.24, pz - Math.cos(pyaw) * 0.2);
    dummy.updateMatrix();
    pCabins.setMatrixAt(idx, dummy.matrix);
  });
  pBodies.instanceMatrix.needsUpdate = true;
  if (pBodies.instanceColor) pBodies.instanceColor.needsUpdate = true;
  pCabins.instanceMatrix.needsUpdate = true;
  group.add(pBodies, pCabins);

  // Dynamic snow tinting for grass lawns & tree foliage
  const dryGrass = new THREE.Color(0x3b7a3e);
  const snowGrass = new THREE.Color(0xdce7f2);
  const dryDarkGrass = new THREE.Color(0x2f6835);
  const snowDarkGrass = new THREE.Color(0xcbd7e6);
  const dryPine = new THREE.Color(0xffffff);
  const snowPine = new THREE.Color(0xe6eff7);

  const setSnowCover = (snowAmount: number) => {
    const s = Math.max(0, Math.min(1, snowAmount));
    grassMat.color.lerpColors(dryGrass, snowGrass, s * 0.88);
    darkerGrassMat.color.lerpColors(dryDarkGrass, snowDarkGrass, s * 0.88);
    pineMat.color.lerpColors(dryPine, snowPine, s * 0.48);
    leafMat.color.lerpColors(dryPine, snowPine, s * 0.55);
  };

  const update = (simTime: number) => {
    radomeLight.visible = Math.sin(simTime * 3.5) > 0;
  };

  return {
    group,
    setSnowCover,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
