import * as THREE from 'three';
import { CountryId } from '../../sim/worldAirports';

export interface CountryDecorHandle {
  group: THREE.Group;
  setCountry: (country: CountryId) => void;
  dispose: () => void;
}

function makePlanterPot(
  radius: number,
  height: number,
  mat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Mesh {
  const pts = [
    new THREE.Vector2(radius * 0.62, 0),
    new THREE.Vector2(radius * 0.85, height * 0.35),
    new THREE.Vector2(radius, height * 0.88),
    new THREE.Vector2(radius * 1.06, height),
    new THREE.Vector2(radius * 0.9, height),
    new THREE.Vector2(0.01, height * 0.86),
  ];
  const geo = track(new THREE.LatheGeometry(pts, 14));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildCurvedArch(
  span: number,
  height: number,
  depth: number,
  mat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Mesh {
  const shape = new THREE.Shape();
  const half = span / 2;
  shape.moveTo(-half - 1.2, 0);
  shape.lineTo(-half - 1.2, height);
  shape.lineTo(half + 1.2, height);
  shape.lineTo(half + 1.2, 0);
  shape.lineTo(half - 0.1, 0);
  shape.absarc(0, height * 0.42, half - 0.1, 0, Math.PI, false);
  shape.lineTo(-half - 1.2, 0);

  const geo = track(
    new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.14,
      bevelSegments: 2,
    }),
  );
  geo.translate(0, 0, -depth / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildPalmTree(
  height: number,
  trunkMat: THREE.Material,
  frondMat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 0.34, height, 8)),
    trunkMat,
  );
  trunk.position.y = height / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const frondGeo = track(new THREE.ConeGeometry(0.75, 4.2, 5));
  frondGeo.rotateX(Math.PI / 2 - 0.25);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const f = new THREE.Mesh(frondGeo, frondMat);
    f.position.set(Math.sin(a) * 1.4, height - 0.15, Math.cos(a) * 1.4);
    f.rotation.y = a;
    f.rotation.x = 0.28;
    g.add(f);
  }
  return g;
}

function buildCypressTree(
  height: number,
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.16, 0.24, height * 0.22, 8)),
    trunkMat,
  );
  trunk.position.y = height * 0.11;
  g.add(trunk);

  const foliagePts = [
    new THREE.Vector2(0.25, 0),
    new THREE.Vector2(1.15, height * 0.18),
    new THREE.Vector2(1.05, height * 0.5),
    new THREE.Vector2(0.55, height * 0.8),
    new THREE.Vector2(0.02, height),
  ];
  const crown = new THREE.Mesh(track(new THREE.LatheGeometry(foliagePts, 10)), leafMat);
  crown.position.y = height * 0.16;
  crown.castShadow = true;
  g.add(crown);
  return g;
}

export function buildCountryAirportDecor(): CountryDecorHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Shared PBR Materials across cultures
  const whiteMarble = track(new THREE.MeshStandardMaterial({ color: 0xf1efe9, roughness: 0.34, metalness: 0.08 }));
  const warmSandstone = track(new THREE.MeshStandardMaterial({ color: 0xc99c72, roughness: 0.78, metalness: 0.04 }));
  const redSandstone = track(new THREE.MeshStandardMaterial({ color: 0xa4503c, roughness: 0.76, metalness: 0.04 }));
  const vermilion = track(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.12 }));
  const goldTrim = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.26, metalness: 0.85 }));
  const lanternGlow = track(new THREE.MeshStandardMaterial({
    color: 0xfee2e2,
    emissive: new THREE.Color(0xf97316),
    emissiveIntensity: 1.55,
    roughness: 0.35,
  }));
  const warmBrassGlow = track(new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  }));
  const turquoiseTile = track(new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.22, metalness: 0.15 }));
  const cobaltTile = track(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.22, metalness: 0.2 }));
  const lapisFrieze = track(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.24, metalness: 0.22 }));
  const emeraldDome = track(new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.28, metalness: 0.35 }));
  const saffronMat = track(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65, metalness: 0.05 }));
  const darkSlate = track(new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.52, metalness: 0.25 }));
  const trunkMat = track(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 }));
  const pineLeaf = track(new THREE.MeshStandardMaterial({ color: 0x1f4d36, roughness: 0.85 }));
  const palmLeaf = track(new THREE.MeshStandardMaterial({ color: 0x3b6e38, roughness: 0.78 }));
  const waterMat = track(new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    roughness: 0.1,
    metalness: 0.08,
    clearcoat: 1.0,
  }));
  const terracotta = track(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 }));

  const countryGroups: Record<CountryId, THREE.Group> = {
    CHINA: new THREE.Group(),
    INDIA: new THREE.Group(),
    IRAN: new THREE.Group(),
    IRAQ: new THREE.Group(),
    PAKISTAN: new THREE.Group(),
  };

  // =========================================================================
  // 1. CHINA — Imperial Vermilion Paifang Gateways, Hanging Lanterns & Pines
  // =========================================================================
  const buildPaifang = () => {
    const g = new THREE.Group();
    const baseGeo = track(new THREE.BoxGeometry(1.7, 0.9, 1.7));
    const colGeo = track(new THREE.CylinderGeometry(0.45, 0.52, 9.6, 12));
    for (const px of [-5.8, -2.8, 2.8, 5.8]) {
      const base = new THREE.Mesh(baseGeo, whiteMarble);
      base.position.set(px, 0.45, 0);
      g.add(base);
      const col = new THREE.Mesh(colGeo, vermilion);
      col.position.set(px, 5.2, 0);
      col.castShadow = true;
      g.add(col);
    }
    const beamMain = new THREE.Mesh(track(new THREE.BoxGeometry(14.8, 1.25, 1.6)), vermilion);
    beamMain.position.set(0, 8.8, 0);
    g.add(beamMain);

    const goldPlaque = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 1.6, 0.32)), darkSlate);
    goldPlaque.position.set(0, 9.6, 0.9);
    g.add(goldPlaque);
    const goldFrame = new THREE.Mesh(track(new THREE.BoxGeometry(4.7, 1.85, 0.22)), goldTrim);
    goldFrame.position.set(0, 9.6, 0.84);
    g.add(goldFrame);

    // Sweeping imperial curved eave roofs (tier 1 & tier 2)
    const eaveLower = new THREE.Mesh(track(new THREE.BoxGeometry(16.8, 0.55, 4.2)), darkSlate);
    eaveLower.position.set(0, 10.6, 0);
    g.add(eaveLower);
    const ridgeLower = new THREE.Mesh(track(new THREE.BoxGeometry(17.2, 0.28, 0.55)), goldTrim);
    ridgeLower.position.set(0, 11.0, 0);
    g.add(ridgeLower);

    const eaveUpper = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 0.65, 3.4)), darkSlate);
    eaveUpper.position.set(0, 12.2, 0);
    g.add(eaveUpper);
    const ridgeUpper = new THREE.Mesh(track(new THREE.BoxGeometry(10.2, 0.35, 0.55)), goldTrim);
    ridgeUpper.position.set(0, 12.7, 0);
    g.add(ridgeUpper);

    // Hanging silk red lanterns
    const lanGeo = track(new THREE.SphereGeometry(0.55, 12, 10));
    for (const lx of [-4.3, 0, 4.3]) {
      const l = new THREE.Mesh(lanGeo, lanternGlow);
      l.scale.set(1, 0.82, 1);
      l.position.set(lx, 7.6, 0.8);
      g.add(l);
      const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 10)), goldTrim);
      cap.position.set(lx, 8.05, 0.8);
      g.add(cap);
    }
    return g;
  };
  const cnLeft = buildPaifang();
  cnLeft.position.set(-146, 0, -28);
  cnLeft.rotation.y = Math.PI / 2;
  countryGroups.CHINA.add(cnLeft);
  const cnRight = buildPaifang();
  cnRight.position.set(146, 0, -28);
  cnRight.rotation.y = -Math.PI / 2;
  countryGroups.CHINA.add(cnRight);

  // Decorative Chinese Lantern Bollards along Terminal Curb
  for (const x of [-102, -46, 0, 46, 102]) {
    const post = new THREE.Group();
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.12, 0.18, 4.4, 8)), vermilion);
    pole.position.y = 2.2;
    post.add(pole);
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.14, 0.14)), goldTrim);
    arm.position.set(0, 4.2, 0.3);
    post.add(arm);
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 10, 8)), lanternGlow);
    bulb.position.set(0, 3.7, 0.65);
    post.add(bulb);
    post.position.set(x, 0.45, -35.8);
    countryGroups.CHINA.add(post);

    const pot = makePlanterPot(0.95, 1.0, whiteMarble, track);
    pot.position.set(x + 3.2, 0.45, -36.5);
    countryGroups.CHINA.add(pot);
    const pine = buildCypressTree(4.6, trunkMat, pineLeaf, track);
    pine.position.set(x + 3.2, 1.25, -36.5);
    countryGroups.CHINA.add(pine);
  }

  // =========================================================================
  // 2. INDIA — Rajput Sandstone Chhatri Domes, Jali Screens & Marigold Urns
  // =========================================================================
  const buildChhatriPavilion = () => {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(track(new THREE.CylinderGeometry(5.8, 6.4, 1.1, 8)), redSandstone);
    plinth.position.y = 0.55;
    plinth.castShadow = true;
    g.add(plinth);
    const colGeo = track(new THREE.CylinderGeometry(0.32, 0.38, 5.4, 10));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const col = new THREE.Mesh(colGeo, warmSandstone);
      col.position.set(Math.cos(a) * 4.4, 3.8, Math.sin(a) * 4.4);
      col.castShadow = true;
      g.add(col);
    }
    const chhajja = new THREE.Mesh(track(new THREE.CylinderGeometry(5.6, 6.2, 0.45, 8)), redSandstone);
    chhajja.position.y = 6.55;
    g.add(chhajja);
    const domePts = [
      new THREE.Vector2(4.2, 0),
      new THREE.Vector2(4.45, 1.3),
      new THREE.Vector2(3.5, 3.2),
      new THREE.Vector2(1.6, 4.6),
      new THREE.Vector2(0.08, 5.2),
    ];
    const dome = new THREE.Mesh(track(new THREE.LatheGeometry(domePts, 18)), whiteMarble);
    dome.position.y = 6.7;
    dome.castShadow = true;
    g.add(dome);
    const finial = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.24, 1.8, 8)), goldTrim);
    finial.position.y = 12.6;
    g.add(finial);
    const garland = new THREE.Mesh(track(new THREE.TorusGeometry(4.6, 0.18, 6, 16)), saffronMat);
    garland.rotation.x = Math.PI / 2;
    garland.position.y = 6.32;
    g.add(garland);
    return g;
  };
  const inLeft = buildChhatriPavilion();
  inLeft.position.set(-146, 0, -28);
  countryGroups.INDIA.add(inLeft);
  const inRight = buildChhatriPavilion();
  inRight.position.set(146, 0, -28);
  countryGroups.INDIA.add(inRight);

  for (const x of [-102, -46, 0, 46, 102]) {
    const pot = makePlanterPot(1.05, 1.15, terracotta, track);
    pot.position.set(x, 0.45, -36.2);
    countryGroups.INDIA.add(pot);
    const palm = buildPalmTree(5.2, trunkMat, palmLeaf, track);
    palm.position.set(x, 1.3, -36.2);
    countryGroups.INDIA.add(palm);

    const lampPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.22, 3.8, 8)), redSandstone);
    lampPost.position.set(x + 3.2, 2.35, -36.2);
    countryGroups.INDIA.add(lampPost);
    const globe = new THREE.Mesh(track(new THREE.SphereGeometry(0.38, 10, 8)), warmBrassGlow);
    globe.position.set(x + 3.2, 4.4, -36.2);
    countryGroups.INDIA.add(globe);
  }

  // =========================================================================
  // 3. IRAN — Persian Turquoise & Cobalt Glazed Iwan Arches, Fountain & Cypress
  // =========================================================================
  const buildPersianIwan = () => {
    const g = new THREE.Group();
    const arch = buildCurvedArch(8.6, 11.4, 2.6, cobaltTile, track);
    g.add(arch);
    const frieze = new THREE.Mesh(track(new THREE.BoxGeometry(11.6, 1.1, 3.1)), turquoiseTile);
    frieze.position.y = 11.8;
    g.add(frieze);
    const goldBand = new THREE.Mesh(track(new THREE.BoxGeometry(11.9, 0.28, 3.22)), goldTrim);
    goldBand.position.y = 11.2;
    g.add(goldBand);
    const domePts = [
      new THREE.Vector2(3.6, 0),
      new THREE.Vector2(4.05, 1.6),
      new THREE.Vector2(3.1, 3.8),
      new THREE.Vector2(1.2, 5.1),
      new THREE.Vector2(0.05, 5.6),
    ];
    const dome = new THREE.Mesh(track(new THREE.LatheGeometry(domePts, 20)), turquoiseTile);
    dome.position.y = 12.2;
    dome.castShadow = true;
    g.add(dome);
    const finial = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.22, 1.6, 8)), goldTrim);
    finial.position.y = 18.4;
    g.add(finial);
    // Flanking minarets
    for (const mx of [-6.8, 6.8]) {
      const m = new THREE.Mesh(track(new THREE.CylinderGeometry(0.65, 0.85, 14.5, 12)), warmSandstone);
      m.position.set(mx, 7.25, 0);
      m.castShadow = true;
      g.add(m);
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.95, 0.82, 1.1, 12)), turquoiseTile);
      collar.position.set(mx, 13.8, 0);
      g.add(collar);
    }
    return g;
  };
  const irLeft = buildPersianIwan();
  irLeft.position.set(-146, 0, -28);
  irLeft.rotation.y = Math.PI / 2;
  countryGroups.IRAN.add(irLeft);
  const irRight = buildPersianIwan();
  irRight.position.set(146, 0, -28);
  irRight.rotation.y = -Math.PI / 2;
  countryGroups.IRAN.add(irRight);

  // Turquoise reflection pool near terminal plaza flank
  const poolRim = new THREE.Mesh(track(new THREE.CylinderGeometry(5.2, 5.6, 0.65, 8)), turquoiseTile);
  poolRim.position.set(122, 0.32, -32);
  countryGroups.IRAN.add(poolRim);
  const poolWater = new THREE.Mesh(track(new THREE.CylinderGeometry(4.5, 4.5, 0.72, 8)), waterMat);
  poolWater.position.set(122, 0.33, -32);
  countryGroups.IRAN.add(poolWater);

  for (const x of [-102, -46, 0, 46, 102]) {
    const pot = makePlanterPot(0.95, 1.0, turquoiseTile, track);
    pot.position.set(x, 0.45, -36.2);
    countryGroups.IRAN.add(pot);
    const cy = buildCypressTree(6.2, trunkMat, pineLeaf, track);
    cy.position.set(x, 1.2, -36.2);
    countryGroups.IRAN.add(cy);
  }

  // =========================================================================
  // 4. IRAQ — Mesopotamian Sandstone Gate, Lapis Ceramic Frieze & Date Palms
  // =========================================================================
  const buildMesopotamianGate = () => {
    const g = new THREE.Group();
    const arch = buildCurvedArch(8.2, 10.6, 3.0, warmSandstone, track);
    g.add(arch);
    const lapisBand = new THREE.Mesh(track(new THREE.BoxGeometry(11.1, 1.85, 3.35)), lapisFrieze);
    lapisBand.position.y = 9.4;
    g.add(lapisBand);
    const goldStrip = new THREE.Mesh(track(new THREE.BoxGeometry(11.3, 0.3, 3.45)), goldTrim);
    goldStrip.position.y = 10.35;
    g.add(goldStrip);
    // Stepped battlements across parapet
    const merlonGeo = track(new THREE.BoxGeometry(1.1, 1.25, 0.8));
    for (let mx = -4.6; mx <= 4.6; mx += 1.84) {
      const m1 = new THREE.Mesh(merlonGeo, warmSandstone);
      m1.position.set(mx, 11.2, 1.2);
      g.add(m1);
      const m2 = new THREE.Mesh(merlonGeo, warmSandstone);
      m2.position.set(mx, 11.2, -1.2);
      g.add(m2);
    }
    return g;
  };
  const iqLeft = buildMesopotamianGate();
  iqLeft.position.set(-146, 0, -28);
  iqLeft.rotation.y = Math.PI / 2;
  countryGroups.IRAQ.add(iqLeft);
  const iqRight = buildMesopotamianGate();
  iqRight.position.set(146, 0, -28);
  iqRight.rotation.y = -Math.PI / 2;
  countryGroups.IRAQ.add(iqRight);

  for (const x of [-102, -46, 0, 46, 102]) {
    const pot = makePlanterPot(1.05, 1.05, warmSandstone, track);
    pot.position.set(x, 0.45, -36.2);
    countryGroups.IRAQ.add(pot);
    const palm = buildPalmTree(6.4, trunkMat, palmLeaf, track);
    palm.position.set(x, 1.25, -36.2);
    countryGroups.IRAQ.add(palm);

    const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.24, 3.6, 8)), lapisFrieze);
    col.position.set(x + 3.2, 2.25, -36.2);
    countryGroups.IRAQ.add(col);
    const lamp = new THREE.Mesh(track(new THREE.SphereGeometry(0.36, 10, 8)), warmBrassGlow);
    lamp.position.set(x + 3.2, 4.2, -36.2);
    countryGroups.IRAQ.add(lamp);
  }

  // =========================================================================
  // 5. PAKISTAN — Mughal White Marble & Emerald Dome Pavilion, Brass Lanterns
  // =========================================================================
  const buildMughalPavilion = () => {
    const g = new THREE.Group();
    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 1.0, 7.6)), whiteMarble);
    plinth.position.y = 0.5;
    plinth.castShadow = true;
    g.add(plinth);
    const arch = buildCurvedArch(6.4, 7.8, 2.2, redSandstone, track);
    arch.position.set(0, 1.0, 0);
    g.add(arch);
    const domeBase = new THREE.Mesh(track(new THREE.CylinderGeometry(3.4, 3.8, 1.1, 16)), whiteMarble);
    domeBase.position.y = 9.2;
    g.add(domeBase);
    const domePts = [
      new THREE.Vector2(3.3, 0),
      new THREE.Vector2(3.65, 1.2),
      new THREE.Vector2(2.8, 3.1),
      new THREE.Vector2(1.1, 4.2),
      new THREE.Vector2(0.06, 4.7),
    ];
    const dome = new THREE.Mesh(track(new THREE.LatheGeometry(domePts, 18)), emeraldDome);
    dome.position.y = 9.7;
    dome.castShadow = true;
    g.add(dome);
    const crescent = new THREE.Mesh(track(new THREE.TorusGeometry(0.55, 0.1, 8, 14, Math.PI * 1.4)), goldTrim);
    crescent.position.set(0, 15.1, 0);
    crescent.rotation.z = -0.35;
    g.add(crescent);
    for (const cx of [-4.9, 4.9]) {
      const m = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.62, 10.6, 10)), whiteMarble);
      m.position.set(cx, 5.8, 0);
      g.add(m);
      const cap = new THREE.Mesh(track(new THREE.SphereGeometry(0.68, 10, 8)), emeraldDome);
      cap.position.set(cx, 11.4, 0);
      g.add(cap);
    }
    return g;
  };
  const pkLeft = buildMughalPavilion();
  pkLeft.position.set(-146, 0, -28);
  pkLeft.rotation.y = Math.PI / 2;
  countryGroups.PAKISTAN.add(pkLeft);
  const pkRight = buildMughalPavilion();
  pkRight.position.set(146, 0, -28);
  pkRight.rotation.y = -Math.PI / 2;
  countryGroups.PAKISTAN.add(pkRight);

  for (const x of [-102, -46, 0, 46, 102]) {
    const pot = makePlanterPot(0.95, 1.0, whiteMarble, track);
    pot.position.set(x, 0.45, -36.2);
    countryGroups.PAKISTAN.add(pot);
    const cy = buildCypressTree(5.6, trunkMat, pineLeaf, track);
    cy.position.set(x, 1.2, -36.2);
    countryGroups.PAKISTAN.add(cy);

    const bollard = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.18, 2.9, 8)), emeraldDome);
    bollard.position.set(x + 3.2, 1.9, -36.2);
    countryGroups.PAKISTAN.add(bollard);
    const bulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 8)), warmBrassGlow);
    bulb.position.set(x + 3.2, 3.5, -36.2);
    countryGroups.PAKISTAN.add(bulb);
  }

  (Object.keys(countryGroups) as CountryId[]).forEach((cid) => {
    group.add(countryGroups[cid]);
  });

  const setCountry = (country: CountryId) => {
    (Object.keys(countryGroups) as CountryId[]).forEach((cid) => {
      countryGroups[cid].visible = cid === country;
    });
  };
  setCountry('CHINA');

  return {
    group,
    setCountry,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
