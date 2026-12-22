import * as THREE from 'three';
import { StandState } from '../../sim/apronSimulation';
import { AirportMaterialLibrary } from '../materials';
import {
  createGateSignTexture,
  createVdgsDisplay,
  VdgsDisplayHandle,
} from '../textures';

import { AirportDefinition } from '../../sim/worldAirports';

export interface TerminalBuildResult {
  group: THREE.Group;
  vdgsDisplays: Map<string, VdgsDisplayHandle>;
  interactiveProxies: THREE.Mesh[];
  updateTerminalAirport: (airport: AirportDefinition) => void;
  dispose: () => void;
}

export function buildTerminalComplex(
  stands: StandState[],
  materials: AirportMaterialLibrary,
  maxAnisotropy: number,
): TerminalBuildResult {
  const group = new THREE.Group();
  const vdgsDisplays = new Map<string, VdgsDisplayHandle>();
  const interactiveProxies: THREE.Mesh[] = [];
  const localDisposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    localDisposables.push(d);
    return d;
  };

  // 1. Terminal Airside Apron Curb / Sidewalk Plinth (Z = -42 to -34.5)
  const plinthGeo = track(new THREE.BoxGeometry(284, 0.45, 9));
  const plinth = new THREE.Mesh(plinthGeo, materials.steelTrussWhite);
  plinth.position.set(0, 0.225, -39.5);
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Interior Concourse Floor Decks & Departure Lounge Warm Glow
  const floor1Geo = track(new THREE.BoxGeometry(268, 0.6, 46));
  const floor1 = new THREE.Mesh(floor1Geo, materials.apronConcrete);
  floor1.position.set(0, 0.3, -59);
  floor1.receiveShadow = true;
  group.add(floor1);

  const deck2Geo = track(new THREE.BoxGeometry(266, 0.5, 16));
  const deck2 = new THREE.Mesh(deck2Geo, materials.steelTrussWhite);
  deck2.position.set(0, 8.2, -72);
  group.add(deck2);

  // Warm illuminated interior concourse backdrop wall pulled back to z=-80 for deep walkable lobby
  const interiorBackGeo = track(new THREE.BoxGeometry(262, 16.5, 2));
  const interiorBack = new THREE.Mesh(interiorBackGeo, materials.terminalInteriorGlow);
  interiorBack.position.set(0, 8.5, -80);
  group.add(interiorBack);

  const ceilingGlowGeo = track(new THREE.BoxGeometry(260, 0.4, 34));
  const ceilingGlow = new THREE.Mesh(ceilingGlowGeo, materials.terminalInteriorGlow);
  ceilingGlow.position.set(0, 14.5, -58);
  group.add(ceilingGlow);

  // 3. Outward-Leaning Curtain Wall Glass Facade with 22m wide Grand Entrance Doorway (x = -11..+11)
  const glassHeight = 14.5;
  const sideGlassGeo = track(new THREE.PlaneGeometry(123, glassHeight));
  const glassWest = new THREE.Mesh(sideGlassGeo, materials.curtainGlass);
  glassWest.position.set(-72.5, 7.4, -39.2);
  glassWest.rotation.x = -0.11;
  group.add(glassWest);

  const glassEast = new THREE.Mesh(sideGlassGeo, materials.curtainGlass);
  glassEast.position.set(72.5, 7.4, -39.2);
  glassEast.rotation.x = -0.11;
  group.add(glassEast);

  // Upper glass transom above the open 22m × 6.8m walk-through entrance portal
  const transomGeo = track(new THREE.PlaneGeometry(22, 7.8));
  const glassTransom = new THREE.Mesh(transomGeo, materials.curtainGlass);
  glassTransom.position.set(0, 10.7, -38.8);
  glassTransom.rotation.x = -0.11;
  group.add(glassTransom);

  // Structural Y-columns supporting the sweeping roof canopy (InstancedMesh)
  const colGeo = track(new THREE.CylinderGeometry(0.42, 0.58, 15.2, 12));
  const colPositions: number[] = [];
  for (let x = -126; x <= 126; x += 18) {
    colPositions.push(x);
  }
  const colInst = new THREE.InstancedMesh(colGeo, materials.steelTrussWhite, colPositions.length);
  colInst.castShadow = true;
  colInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  colPositions.forEach((x, idx) => {
    dummy.position.set(x, 7.6, -41.5);
    dummy.rotation.set(0.08, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    colInst.setMatrixAt(idx, dummy.matrix);
  });
  colInst.instanceMatrix.needsUpdate = true;
  colInst.computeBoundingSphere();
  group.add(colInst);

  // 4. Sweeping Aerodynamic Champagne-Titanium Roof Canopy (PKX-inspired arch)
  const roofShape = new THREE.Shape();
  // Cross section in Z-Y plane, then extruded along X or curved via custom vertices
  // Build custom curved roof surface with smooth arch along X and aerodynamic airfoil camber along Z
  const segX = 40;
  const segZ = 14;
  const roofWidth = 286;
  const roofDepth = 48; // Z from -80 to -32
  const roofGeo = track(new THREE.PlaneGeometry(roofWidth, roofDepth, segX, segZ));
  roofGeo.rotateX(-Math.PI / 2);

  const posAttr = roofGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const zLocal = posAttr.getZ(i); // -24 .. +24
    const nx = x / (roofWidth / 2); // -1 .. 1
    const nz = zLocal / (roofDepth / 2); // -1 .. 1

    // Gentle dome arch across X, sweeping up toward central spine and curving down at cantilevered nose
    const archX = (1 - nx * nx * 0.48) * 6.5;
    const camberZ = Math.cos(nz * 1.15) * 4.2;
    const tipCurl = nz > 0.6 ? -Math.pow((nz - 0.6) / 0.4, 2) * 2.2 : 0;
    const y = 14.2 + archX + camberZ + tipCurl;
    posAttr.setY(i, y);
  }
  roofGeo.computeVertexNormals();

  const roofMesh = new THREE.Mesh(roofGeo, materials.roofCladding);
  roofMesh.position.set(0, 0, -56);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Roof underside white diagrid fascia trim
  const roofUnderMesh = new THREE.Mesh(roofGeo, materials.steelTrussWhite);
  roofUnderMesh.position.set(0, -0.45, -56);
  group.add(roofUnderMesh);

  // Exposed white aerodynamic spine ribs along the roof overhang
  const ribGeo = track(new THREE.BoxGeometry(0.55, 0.9, 47));
  const ribInst = new THREE.InstancedMesh(ribGeo, materials.steelTrussWhite, 19);
  for (let i = 0; i < 19; i++) {
    const x = -126 + i * 14;
    const nx = x / (roofWidth / 2);
    const archY = 17.6 + (1 - nx * nx * 0.48) * 5.8;
    dummy.position.set(x, archY, -56);
    dummy.rotation.set(0.03, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ribInst.setMatrixAt(i, dummy.matrix);
  }
  ribInst.instanceMatrix.needsUpdate = true;
  ribInst.computeBoundingSphere();
  group.add(ribInst);

  // 5. Central Illuminated Terminal Fascia Sign (北京兴城国际机场 · T3航站楼)
  const signFrameGeo = track(new THREE.BoxGeometry(58, 5.4, 1.1));
  const signFrame = new THREE.Mesh(signFrameGeo, materials.jetwayAccent);
  signFrame.position.set(0, 17.2, -33.6);
  group.add(signFrame);

  const signFaceGeo = track(new THREE.PlaneGeometry(56.5, 4.6));
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 1024;
  bannerCanvas.height = 128;
  const bannerCtx = bannerCanvas.getContext('2d');
  const bannerTex = track(new THREE.CanvasTexture(bannerCanvas));
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  bannerTex.anisotropy = maxAnisotropy;

  const signFaceMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: bannerTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: bannerTex,
      emissiveIntensity: 0.72,
      roughness: 0.28,
    }),
  );

  const drawBanner = (primary: string, secondary: string, bgHex: string, textHex: string, accentHex: string) => {
    if (!bannerCtx) return;
    bannerCtx.fillStyle = bgHex;
    bannerCtx.fillRect(0, 0, 1024, 128);
    bannerCtx.fillStyle = accentHex;
    bannerCtx.fillRect(0, 114, 1024, 14);
    bannerCtx.fillRect(0, 0, 16, 128);
    bannerCtx.fillRect(1008, 0, 16, 128);
    bannerCtx.fillStyle = textHex;
    bannerCtx.textAlign = 'center';
    bannerCtx.textBaseline = 'middle';
    bannerCtx.font = 'bold 42px system-ui, -apple-system, sans-serif';
    bannerCtx.fillText(primary, 512, 48, 960);
    bannerCtx.fillStyle = accentHex;
    bannerCtx.font = '600 22px system-ui, -apple-system, sans-serif';
    bannerCtx.fillText(secondary, 512, 92, 960);
    bannerTex.needsUpdate = true;
  };
  drawBanner('北京兴城国际机场 · T3 航站楼', 'BEIJING XINGCHENG INTL · TERMINAL 3', '#0b1220', '#f8fafc', '#f59e0b');

  const signFace = new THREE.Mesh(signFaceGeo, signFaceMat);
  signFace.position.set(0, 17.2, -33.02);
  group.add(signFace);

  // 6. Four Gate Piers, Bilingual Gate Signs & Live VDGS Docking Boards
  const pierGeo = track(new THREE.BoxGeometry(8.5, 8.2, 6.5));
  const pierRoofGeo = track(new THREE.BoxGeometry(9.2, 0.5, 7.2));
  const vdgsHousingGeo = track(new THREE.BoxGeometry(2.6, 1.5, 0.45));
  const vdgsScreenGeo = track(new THREE.PlaneGeometry(2.35, 1.18));
  const gateBoardGeo = track(new THREE.PlaneGeometry(4.4, 2.2));
  const gateBackingGeo = track(new THREE.BoxGeometry(4.6, 2.4, 0.35));

  for (const stand of stands) {
    const pierX = stand.x - 3.6;

    // Gate Pier structure protruding from glass curtain wall
    const pier = new THREE.Mesh(pierGeo, materials.steelTrussWhite);
    pier.position.set(pierX, 4.1, -36.5);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);

    const pierRoof = new THREE.Mesh(pierRoofGeo, materials.jetwayAccent);
    pierRoof.position.set(pierX, 8.45, -36.5);
    group.add(pierRoof);

    // Bilingual Gate Board (301 · 登机口 301) mounted above pier
    const gateTex = track(createGateSignTexture(stand.standId, maxAnisotropy));
    const gateMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: gateTex,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: gateTex,
        emissiveIntensity: 0.42,
        roughness: 0.35,
      }),
    );

    const gateBacking = new THREE.Mesh(gateBackingGeo, materials.jetwayAccent);
    gateBacking.position.set(pierX, 10.6, -34.2);
    group.add(gateBacking);

    const gateSign = new THREE.Mesh(gateBoardGeo, gateMat);
    gateSign.position.set(pierX, 10.6, -34.0);
    group.add(gateSign);

    // VDGS (Visual Docking Guidance System) aligned directly with aircraft nose centerline (stand.x)
    const vdgsPostGeo = track(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 10));
    const vdgsPost = new THREE.Mesh(vdgsPostGeo, materials.jetwayAccent);
    vdgsPost.position.set(stand.x, 3.1, -35.6);
    group.add(vdgsPost);

    const vdgsHousing = new THREE.Mesh(vdgsHousingGeo, materials.jetwayAccent);
    vdgsHousing.position.set(stand.x, 6.4, -35.4);
    group.add(vdgsHousing);

    const vdgs = createVdgsDisplay(maxAnisotropy);
    track(vdgs.texture);
    vdgs.update(stand.flightNumber, stand.aircraftType, stand.vdgsText);
    vdgsDisplays.set(stand.standId, vdgs);

    const vdgsMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: vdgs.texture,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: vdgs.texture,
        emissiveIntensity: 0.95,
        roughness: 0.25,
      }),
    );

    const vdgsScreen = new THREE.Mesh(vdgsScreenGeo, vdgsMat);
    vdgsScreen.position.set(stand.x, 6.4, -35.16);
    group.add(vdgsScreen);

    // Ground-level Gate Marshalling & Jetway Control Console (interactive in First-Person)
    const consolePedGeo = track(new THREE.BoxGeometry(0.95, 1.35, 0.72));
    const consolePed = new THREE.Mesh(consolePedGeo, materials.jetwayAccent);
    consolePed.position.set(stand.x + 1.35, 0.675, -35.2);
    consolePed.castShadow = true;
    group.add(consolePed);

    const consolePanelGeo = track(new THREE.BoxGeometry(0.76, 0.42, 0.08));
    const consolePanel = new THREE.Mesh(consolePanelGeo, materials.safetyYellow);
    consolePanel.position.set(stand.x + 1.35, 1.15, -34.81);
    consolePanel.rotation.x = -0.35;
    group.add(consolePanel);

    const consoleProxyGeo = track(new THREE.BoxGeometry(1.7, 2.2, 1.6));
    const consoleProxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const consoleProxy = new THREE.Mesh(consoleProxyGeo, consoleProxyMat);
    consoleProxy.position.set(stand.x + 1.35, 1.1, -35.2);
    consoleProxy.layers.set(1);
    consoleProxy.userData.interaction = {
      id: `vdgs_${stand.standId}`,
      kind: 'vdgs_panel',
      standId: stand.standId,
      title: `Gate ${stand.standId} Marshalling Console`,
      actionLabel: `Dispatch Gate ${stand.standId} Pushback`,
      maxDistance: 16,
    };
    group.add(consoleProxy);
    interactiveProxies.push(consoleProxy);
  }

  // 7. Distinct Country Terminal Architecture Packs (roof silhouette, crowns, domes & color identity)
  // Makes India, Pakistan, China, Iran, and Iraq unmistakably different from overview AND close-up!
  const countryRoofMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd4c3a3,
      roughness: 0.42,
      metalness: 0.28,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32,
    }),
  );
  roofMesh.material = countryRoofMat;

  const countryTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.35,
      metalness: 0.38,
    }),
  );

  const countryArchGroups = new Map<string, THREE.Group>();
  const makeGroup = (id: string) => {
    const g = new THREE.Group();
    g.visible = false;
    group.add(g);
    countryArchGroups.set(id, g);
    return g;
  };

  // --- INDIA: Warm sandstone lotus-ribbed canopy, dual golden chhatri domes & tricolor fascia ---
  const indiaG = makeGroup('INDIA');
  const indiaSandMat = track(new THREE.MeshStandardMaterial({ color: 0xc26e44, roughness: 0.68, metalness: 0.08 }));
  const indiaCreamMat = track(new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.58, metalness: 0.06 }));
  const indiaGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.28, metalness: 0.72 }));
  const indiaSaffronMat = track(new THREE.MeshStandardMaterial({ color: 0xff9933, roughness: 0.45 }));
  const indiaGreenMat = track(new THREE.MeshStandardMaterial({ color: 0x138808, roughness: 0.45 }));
  const chhatriDomeGeo = track(new THREE.SphereGeometry(5.8, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const chhatriBaseGeo = track(new THREE.CylinderGeometry(6.1, 6.5, 2.2, 16));
  const lotusFinialGeo = track(new THREE.ConeGeometry(0.9, 3.6, 8));
  for (const cx of [-68, 0, 68]) {
    const b = new THREE.Mesh(chhatriBaseGeo, cx === 0 ? indiaCreamMat : indiaSandMat);
    b.position.set(cx, cx === 0 ? 25.0 : 22.8, -55);
    indiaG.add(b);
    const d = new THREE.Mesh(chhatriDomeGeo, cx === 0 ? indiaGoldMat : indiaSandMat);
    d.position.set(cx, cx === 0 ? 25.8 : 23.6, -55);
    d.scale.set(cx === 0 ? 1.5 : 1.0, cx === 0 ? 1.15 : 0.9, cx === 0 ? 1.5 : 1.0);
    indiaG.add(d);
    const fin = new THREE.Mesh(lotusFinialGeo, indiaGoldMat);
    fin.position.set(cx, cx === 0 ? 33.4 : 29.8, -55);
    indiaG.add(fin);
  }
  const indiaBandGeo = track(new THREE.BoxGeometry(278, 0.9, 1.0));
  const sBand = new THREE.Mesh(indiaBandGeo, indiaSaffronMat);
  sBand.position.set(0, 15.6, -34.35);
  const gBand = new THREE.Mesh(indiaBandGeo, indiaGreenMat);
  gBand.position.set(0, 14.3, -34.35);
  indiaG.add(sBand, gBand);
  // Decorative sandstone arcade pillars flanking the main entrance glass
  const archGeo = track(new THREE.TorusGeometry(4.2, 0.58, 8, 16, Math.PI));
  for (let ax = -112; ax <= 112; ax += 28) {
    if (Math.abs(ax) < 22) continue;
    const arch = new THREE.Mesh(archGeo, indiaSandMat);
    arch.position.set(ax, 9.8, -38.6);
    indiaG.add(arch);
  }

  // --- PAKISTAN: Crisp white marble facade, emerald-jade Mughal domes & twin minarets ---
  const pakG = makeGroup('PAKISTAN');
  const pakMarbleMat = track(new THREE.MeshStandardMaterial({ color: 0xf1f5f0, roughness: 0.44, metalness: 0.1 }));
  const pakEmeraldMat = track(new THREE.MeshStandardMaterial({ color: 0x0f764a, roughness: 0.34, metalness: 0.38 }));
  const pakGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xe7c15a, roughness: 0.28, metalness: 0.72 }));
  const mughalDomeGeo = track(new THREE.SphereGeometry(6.8, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6));
  const drumGeo = track(new THREE.CylinderGeometry(6.4, 7.2, 3.2, 18));
  for (const dx of [-58, 0, 58]) {
    const sc = dx === 0 ? 1.38 : 0.92;
    const dr = new THREE.Mesh(drumGeo, pakMarbleMat);
    dr.position.set(dx, 22.8 + (dx === 0 ? 2.4 : 0), -56);
    dr.scale.set(sc, sc, sc);
    pakG.add(dr);
    const dm = new THREE.Mesh(mughalDomeGeo, dx === 0 ? pakMarbleMat : pakEmeraldMat);
    dm.position.set(dx, 24.4 + (dx === 0 ? 3.2 : 0), -56);
    dm.scale.set(sc, sc * 1.15, sc);
    pakG.add(dm);
    const sp = new THREE.Mesh(lotusFinialGeo, pakGoldMat);
    sp.position.set(dx, 24.4 + (dx === 0 ? 3.2 : 0) + 8.6 * sc, -56);
    pakG.add(sp);
  }
  const minaretGeo = track(new THREE.CylinderGeometry(1.1, 1.8, 22, 12));
  for (const mx of [-130, 130]) {
    const mn = new THREE.Mesh(minaretGeo, pakMarbleMat);
    mn.position.set(mx, 23, -44);
    pakG.add(mn);
    const cap = new THREE.Mesh(track(new THREE.ConeGeometry(1.8, 4.4, 12)), pakEmeraldMat);
    cap.position.set(mx, 35.8, -44);
    pakG.add(cap);
  }
  const pakBand = new THREE.Mesh(track(new THREE.BoxGeometry(282, 1.3, 1.0)), pakEmeraldMat);
  pakBand.position.set(0, 14.9, -34.35);
  pakG.add(pakBand);

  // --- CHINA: Imperial crimson-red & gold double-eave upturned pagoda roofline ---
  const cnG = makeGroup('CHINA');
  const cnRedMat = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.16 }));
  const cnGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.65 }));
  const ridgeGeo = track(new THREE.BoxGeometry(264, 2.2, 4.4));
  const ridge = new THREE.Mesh(ridgeGeo, cnGoldMat);
  ridge.position.set(0, 26.2, -56);
  cnG.add(ridge);
  // Upturned Imperial sweeping roof tier centered above Terminal
  const tierGeo = track(new THREE.BoxGeometry(116, 1.8, 30));
  const tier = new THREE.Mesh(tierGeo, cnRedMat);
  tier.position.set(0, 25.2, -56);
  cnG.add(tier);
  const eaveTipGeo = track(new THREE.ConeGeometry(4.5, 16, 4));
  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(eaveTipGeo, cnGoldMat);
    tip.position.set(side * 138, 22.8, -56);
    tip.rotation.z = side * -1.18;
    cnG.add(tip);
    const frontLanternPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.45, 12, 8)), cnRedMat);
    frontLanternPost.position.set(side * 24, 6, -34.2);
    cnG.add(frontLanternPost);
    const lantern = new THREE.Mesh(track(new THREE.SphereGeometry(1.9, 10, 8)), cnRedMat);
    lantern.scale.set(1.2, 0.85, 1.2);
    lantern.position.set(side * 24, 12.2, -33.2);
    cnG.add(lantern);
  }
  const cnFascia = new THREE.Mesh(track(new THREE.BoxGeometry(282, 1.6, 1.0)), cnRedMat);
  cnFascia.position.set(0, 14.9, -34.35);
  cnG.add(cnFascia);

  // --- IRAN: Persian turquoise & cobalt glazed dome, grand central iwan arch & gold frieze ---
  const irG = makeGroup('IRAN');
  const irTurqMat = track(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.28, metalness: 0.35 }));
  const irCobaltMat = track(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32, metalness: 0.3 }));
  const irGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.26, metalness: 0.72 }));
  const iwanFrameGeo = track(new THREE.BoxGeometry(36, 20, 4.2));
  const iwanFrame = new THREE.Mesh(iwanFrameGeo, irCobaltMat);
  iwanFrame.position.set(0, 14.5, -36.5);
  irG.add(iwanFrame);
  const iwanGoldTrim = new THREE.Mesh(track(new THREE.TorusGeometry(10.5, 0.9, 8, 20, Math.PI)), irGoldMat);
  iwanGoldTrim.position.set(0, 11.5, -34.2);
  irG.add(iwanGoldTrim);
  const irDomeGeo = track(new THREE.SphereGeometry(7.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62));
  for (const ix of [-64, 0, 64]) {
    const sc = ix === 0 ? 1.42 : 0.9;
    const dm = new THREE.Mesh(irDomeGeo, ix === 0 ? irTurqMat : irCobaltMat);
    dm.position.set(ix, 23.6 + (ix === 0 ? 2.4 : 0), -56);
    dm.scale.set(sc, sc * 1.18, sc);
    irG.add(dm);
    const f = new THREE.Mesh(lotusFinialGeo, irGoldMat);
    f.position.set(ix, 23.6 + (ix === 0 ? 2.4 : 0) + 9.4 * sc, -56);
    irG.add(f);
  }
  const irBand = new THREE.Mesh(track(new THREE.BoxGeometry(282, 1.5, 1.0)), irTurqMat);
  irBand.position.set(0, 14.9, -34.35);
  irG.add(irBand);

  // --- IRAQ: Golden alabaster dome, Mesopotamian colonnade & deep lapis-gold cornice ---
  const iqG = makeGroup('IRAQ');
  const iqGoldMat = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.24, metalness: 0.78 }));
  const iqAlabasterMat = track(new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.52, metalness: 0.08 }));
  const iqLapisMat = track(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.36, metalness: 0.25 }));
  const iqCentralDome = new THREE.Mesh(track(new THREE.SphereGeometry(11.5, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.6)), iqGoldMat);
  iqCentralDome.position.set(0, 24.5, -56);
  iqCentralDome.scale.set(1.05, 1.15, 1.05);
  iqG.add(iqCentralDome);
  const iqDrum = new THREE.Mesh(track(new THREE.CylinderGeometry(11.4, 12.2, 4.4, 20)), iqLapisMat);
  iqDrum.position.set(0, 23.2, -56);
  iqG.add(iqDrum);
  const iqSpire = new THREE.Mesh(track(new THREE.ConeGeometry(1.1, 6.2, 10)), iqGoldMat);
  iqSpire.position.set(0, 39.2, -56);
  iqG.add(iqSpire);
  for (const mx of [-24, 24]) {
    const m = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 1.7, 25, 12)), iqAlabasterMat);
    m.position.set(mx, 23, -46);
    iqG.add(m);
    const gTop = new THREE.Mesh(track(new THREE.SphereGeometry(2.1, 12, 10)), iqGoldMat);
    gTop.position.set(mx, 36.2, -46);
    iqG.add(gTop);
  }
  const iqCornice = new THREE.Mesh(track(new THREE.BoxGeometry(282, 1.8, 1.0)), iqGoldMat);
  iqCornice.position.set(0, 14.9, -34.35);
  iqG.add(iqCornice);

  const ROOF_COLORS_BY_COUNTRY: Record<string, { roof: number; trim: number; rough: number; metal: number }> = {
    INDIA: { roof: 0xd9a882, trim: 0xff9933, rough: 0.48, metal: 0.18 },
    PAKISTAN: { roof: 0xe6f0ea, trim: 0x0f764a, rough: 0.36, metal: 0.24 },
    CHINA: { roof: 0x991b1b, trim: 0xf59e0b, rough: 0.4, metal: 0.28 },
    IRAN: { roof: 0x0f766e, trim: 0x1d4ed8, rough: 0.32, metal: 0.34 },
    IRAQ: { roof: 0xe5d5b4, trim: 0xeab308, rough: 0.42, metal: 0.36 },
  };

  const updateTerminalAirport = (airport: AirportDefinition) => {
    drawBanner(
      airport.terminalBannerPrimary,
      `${airport.terminalBannerSecondary} · RWY ${airport.runwayLabel}`,
      airport.palette.signBgHex,
      airport.palette.signTextHex,
      airport.palette.signAccentHex,
    );

    const style = ROOF_COLORS_BY_COUNTRY[airport.country] ?? ROOF_COLORS_BY_COUNTRY.INDIA;
    countryRoofMat.color.setHex(style.roof);
    countryRoofMat.roughness = style.rough;
    countryRoofMat.metalness = style.metal;
    countryTrimMat.color.setHex(style.trim);

    for (const [cid, grp] of countryArchGroups.entries()) {
      grp.visible = cid === airport.country;
    }
  };

  // Default to India architectural identity on initial spawn
  for (const [cid, grp] of countryArchGroups.entries()) {
    grp.visible = cid === 'INDIA';
  }

  return {
    group,
    vdgsDisplays,
    interactiveProxies,
    updateTerminalAirport,
    dispose: () => {
      for (const d of localDisposables) d.dispose();
    },
  };
}
