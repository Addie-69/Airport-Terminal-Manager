import * as THREE from 'three';
import { CountryId } from '../../sim/worldAirports';
import gandhiImgUrl from '../../assets/images/heritage_india_gandhi_1797709957073.jpg';
import najafShrineUrl from '../../assets/images/heritage_iraq_najaf_1797709957186.jpg';
import iranPortraitUrl from '../../assets/images/heritage_iran_portrait_1797709978060.jpg';
import iranShrineUrl from '../../assets/images/heritage_iran_shrine_1797709957695.jpg';
import pakistanMuralUrl from '../../assets/images/heritage_pakistan_lahore_1797709957049.jpg';
import chinaMuralUrl from '../../assets/images/heritage_china_wall_1797709957305.jpg';

export interface TerminalInteriorAndHeritageHandle {
  group: THREE.Group;
  setCountry: (country: CountryId) => void;
  update: (simTime: number) => void;
  dispose: () => void;
}

function drawFlagCanvas(country: CountryId): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  if (country === 'INDIA') {
    ctx.fillStyle = '#FF9933';
    ctx.fillRect(0, 0, 512, 107);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 107, 512, 106);
    ctx.fillStyle = '#138808';
    ctx.fillRect(0, 213, 512, 107);
    // Ashoka Chakra (24 spokes)
    ctx.strokeStyle = '#000080';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 160, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#000080';
    ctx.beginPath();
    ctx.arc(256, 160, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(256, 160);
      ctx.lineTo(256 + Math.cos(a) * 37, 160 + Math.sin(a) * 37);
      ctx.stroke();
    }
  } else if (country === 'PAKISTAN') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 128, 320);
    ctx.fillStyle = '#01411C';
    ctx.fillRect(128, 0, 384, 320);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(320, 160, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#01411C';
    ctx.beginPath();
    ctx.arc(338, 146, 56, 0, Math.PI * 2);
    ctx.fill();
    drawStar(ctx, 375, 118, 5, 22, 9, '#FFFFFF');
  } else if (country === 'IRAQ') {
    ctx.fillStyle = '#CE1126';
    ctx.fillRect(0, 0, 512, 107);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 107, 512, 106);
    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 213, 512, 107);
    ctx.fillStyle = '#007A3D';
    ctx.font = 'bold 48px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('الله أكبر', 256, 162);
  } else if (country === 'IRAN') {
    ctx.fillStyle = '#239F40';
    ctx.fillRect(0, 0, 512, 107);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 107, 512, 106);
    ctx.fillStyle = '#DA0000';
    ctx.fillRect(0, 213, 512, 107);
    // Decorative white Takbir borders
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (let x = 24; x < 500; x += 48) {
      ctx.fillText('الله أكبر', x, 102);
      ctx.fillText('الله أكبر', x, 224);
    }
    // Red stylized emblem
    ctx.strokeStyle = '#DA0000';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(256, 160, 28, -0.4, Math.PI + 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(256, 126);
    ctx.lineTo(256, 196);
    ctx.stroke();
  } else {
    // CHINA
    ctx.fillStyle = '#DE2910';
    ctx.fillRect(0, 0, 512, 320);
    drawStar(ctx, 96, 86, 5, 38, 15, '#FFDE00');
    drawStar(ctx, 168, 44, 5, 13, 5, '#FFDE00');
    drawStar(ctx, 194, 80, 5, 13, 5, '#FFDE00');
    drawStar(ctx, 194, 124, 5, 13, 5, '#FFDE00');
    drawStar(ctx, 168, 156, 5, 13, 5, '#FFDE00');
  }
  return c;
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
  color: string,
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function makeBannerTexture(
  bgHex: string,
  accentHex: string,
  title: string,
  subtitle: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, c.width, 16);
  ctx.fillRect(0, c.height - 16, c.width, 16);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  ctx.strokeRect(20, 26, c.width - 40, c.height - 52);

  ctx.fillStyle = '#fefce8';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 512, 108);

  ctx.fillStyle = accentHex;
  ctx.font = '600 34px sans-serif';
  ctx.fillText(subtitle, 512, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFidsBoardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090f1d';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 1024, 72);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 34px monospace';
  ctx.fillText('DEPARTURES  ·  LIVE TERMINAL OPS', 36, 48);

  const rows = [
    ['DY-104', 'MUMBAI (BOM)', '301', 'BOARDING', '#22c55e'],
    ['PK-302', 'ISLAMABAD (ISB)', '302', 'ON TIME', '#38bdf8'],
    ['NJ-412', 'NAJAF (NJF)', '303', 'CHECK-IN', '#fbbf24'],
    ['IR-718', 'TEHRAN (IKA)', '304', 'ON TIME', '#38bdf8'],
    ['CA-820', 'BEIJING (PKX)', '301', 'SCHEDULED', '#cbd5e1'],
  ];
  ctx.font = 'bold 28px monospace';
  rows.forEach((r, idx) => {
    const y = 140 + idx * 72;
    ctx.fillStyle = idx % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.09)';
    ctx.fillRect(24, y - 38, 976, 56);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(r[0], 42, y);
    ctx.fillText(r[1], 220, y);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`G${r[2]}`, 640, y);
    ctx.fillStyle = r[4];
    ctx.fillText(r[3], 760, y);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const COUNTRY_SIGNAGE: Record<CountryId, { bg: string; accent: string; title: string; subtitle: string }> = {
  INDIA: {
    bg: '#162447',
    accent: '#FF9933',
    title: 'स्वागत है · INDIA',
    subtitle: 'SATYAMEVA JAYATE · MAHATMA GANDHI HERITAGE HALL',
  },
  PAKISTAN: {
    bg: '#01411C',
    accent: '#f8fafc',
    title: 'خوش آمدید · PAKISTAN',
    subtitle: 'UNITY · FAITH · DISCIPLINE · INDUS GATEWAY',
  },
  IRAQ: {
    bg: '#0b2f3a',
    accent: '#fbbf24',
    title: 'يا حسين · يا علي · النجف الأشرف',
    subtitle: 'IRAQ · SHIA HERITAGE & KARBALA ROAD SHUTTLE GATEWAY',
  },
  IRAN: {
    bg: '#0c2c24',
    accent: '#2dd4bf',
    title: 'يا علي · يا حسين · خوش آمدید',
    subtitle: 'ISLAMIC REPUBLIC OF IRAN · PERSIAN HERITAGE TERMINAL',
  },
  CHINA: {
    bg: '#7f1d1d',
    accent: '#facc15',
    title: '欢迎光临 · 中国枢纽',
    subtitle: 'CHINA · IMPERIAL SKYLINE & GLOBAL AVIATION HUB',
  },
};

export function buildTerminalInteriorAndHeritage(): TerminalInteriorAndHeritageHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };
  const texLoader = new THREE.TextureLoader();
  const loadTrackedTex = (url: string) => {
    const t = texLoader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    return track(t);
  };

  // Materials
  const floorMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.08 }));
  const floorAccentMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.15 }));
  const metalMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.72 }));
  const darkMetal = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 }));
  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.72 }));
  const goldMat = track(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.26, metalness: 0.85 }));
  const warmGlow = track(new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: new THREE.Color(0xfde68a),
    emissiveIntensity: 1.25,
    roughness: 0.4,
  }));
  const seatNavy = track(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.65 }));
  const beltBlack = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 }));
  const greenDesk = track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45 }));

  // =========================================================================
  // 1. WALKABLE GRAND ENTRANCE PORTAL FRAME (x = -11..+11, z = -38.8)
  // =========================================================================
  const portalGroup = new THREE.Group();
  for (const px of [-11.3, 11.3]) {
    const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 7.2, 1.4)), metalMat);
    pillar.position.set(px, 3.6, -38.6);
    pillar.castShadow = true;
    portalGroup.add(pillar);
  }
  const lintel = new THREE.Mesh(track(new THREE.BoxGeometry(23.5, 0.95, 1.8)), darkMetal);
  lintel.position.set(0, 7.05, -38.5);
  portalGroup.add(lintel);

  const ledStrip = new THREE.Mesh(track(new THREE.BoxGeometry(21.6, 0.16, 0.25)), warmGlow);
  ledStrip.position.set(0, 6.52, -37.8);
  portalGroup.add(ledStrip);

  // Welcome Header Sign right above Entrance Doorway
  const doorSignTex = makeBannerTexture('#0f172a', '#fbbf24', 'TERMINAL ENTRANCE · WALK IN', 'CHECK-IN · HERITAGE HALL · DEPARTURES');
  track(doorSignTex);
  const doorSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(14.5, 1.9)),
    track(new THREE.MeshBasicMaterial({ map: doorSignTex })),
  );
  doorSign.position.set(0, 8.2, -37.65);
  portalGroup.add(doorSign);
  group.add(portalGroup);

  // =========================================================================
  // 2. REAL TERMINAL INTERIOR (Check-In, Security, Seating, Café, FIDS)
  // =========================================================================
  // Polished marble tile floor & central red/navy walkway runner
  const innerFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(246, 40)), floorMat);
  innerFloor.rotation.x = -Math.PI / 2;
  innerFloor.position.set(0, 0.62, -59.5);
  innerFloor.receiveShadow = true;
  group.add(innerFloor);

  const runnerMat = track(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.88 }));
  const runner = new THREE.Mesh(track(new THREE.PlaneGeometry(9.5, 36)), runnerMat);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.64, -58.5);
  group.add(runner);

  // Check-In Desks (West Side: x = -44 .. -18, z = -58)
  for (let i = 0; i < 4; i++) {
    const cx = -42 + i * 7.2;
    const desk = new THREE.Mesh(track(new THREE.BoxGeometry(5.2, 1.15, 2.2)), woodMat);
    desk.position.set(cx, 1.18, -58);
    desk.castShadow = true;
    group.add(desk);
    const belt = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.45, 2.8)), beltBlack);
    belt.position.set(cx + 2.8, 0.85, -58.5);
    group.add(belt);
    const screen = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.9, 0.14)), darkMetal);
    screen.position.set(cx, 2.85, -58.8);
    group.add(screen);
    const glow = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, 0.65, 0.08)), greenDesk);
    glow.position.set(cx, 2.85, -58.72);
    group.add(glow);
  }

  // Security Screening Archways (East Side: x = 18 .. 40, z = -52)
  for (const sx of [20, 32]) {
    const leftPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 2.8, 1.1)), metalMat);
    leftPost.position.set(sx - 1.2, 2.0, -52);
    group.add(leftPost);
    const rightPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 2.8, 1.1)), metalMat);
    rightPost.position.set(sx + 1.2, 2.0, -52);
    group.add(rightPost);
    const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(2.85, 0.4, 1.1)), darkMetal);
    topBar.position.set(sx, 3.4, -52);
    group.add(topBar);
    const xray = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 1.65, 4.2)), darkMetal);
    xray.position.set(sx + 3.2, 1.45, -52);
    group.add(xray);
  }

  // Departure Lounge Seating Rows (facing apron glass!)
  for (const rowX of [-24, 24]) {
    for (const rowZ of [-44.5, -47.5]) {
      const benchFrame = new THREE.Mesh(track(new THREE.BoxGeometry(11.5, 0.52, 0.85)), metalMat);
      benchFrame.position.set(rowX, 0.92, rowZ);
      group.add(benchFrame);
      const seatBack = new THREE.Mesh(track(new THREE.BoxGeometry(11.5, 0.65, 0.16)), seatNavy);
      seatBack.position.set(rowX, 1.42, rowZ - 0.35);
      group.add(seatBack);
    }
  }

  // Terminal Café & Hospitality Counter (Far East inside concourse)
  const cafeCounter = new THREE.Mesh(track(new THREE.BoxGeometry(11, 1.25, 3.0)), woodMat);
  cafeCounter.position.set(52, 1.22, -62);
  group.add(cafeCounter);
  const cafeCanopy = new THREE.Mesh(track(new THREE.BoxGeometry(12.2, 0.45, 4.2)), floorAccentMat);
  cafeCanopy.position.set(52, 4.4, -62);
  group.add(cafeCanopy);

  // Live Flight Departure Board (FIDS) facing the main lobby entrance
  const fidsTex = makeFidsBoardTexture();
  track(fidsTex);
  const fidsFrame = new THREE.Mesh(track(new THREE.BoxGeometry(12.6, 5.2, 0.35)), darkMetal);
  fidsFrame.position.set(-22, 5.2, -68);
  group.add(fidsFrame);
  const fidsScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(11.8, 4.6)),
    track(new THREE.MeshBasicMaterial({ map: fidsTex })),
  );
  fidsScreen.position.set(-22, 5.2, -67.8);
  group.add(fidsScreen);

  // Warm Overhead Pendant Lights down the Grand Atrium
  const pendGeo = track(new THREE.CylinderGeometry(0.95, 1.2, 0.35, 14));
  for (const lx of [-48, -28, -14, 0, 14, 28, 48]) {
    const p = new THREE.Mesh(pendGeo, warmGlow);
    p.position.set(lx, 11.2, -52);
    group.add(p);
  }

  // =========================================================================
  // 2B. LIVELY CONCOURSE: DUTY-FREE SHOPS, CAFÉ SEATING, QUEUES & TRAVELERS
  // =========================================================================
  const lifeGroup = new THREE.Group();
  const hTorsoGeo = track(new THREE.CapsuleGeometry(0.18, 0.32, 5, 8));
  const hHeadGeo = track(new THREE.SphereGeometry(0.155, 10, 8));
  const hLegGeo = track(new THREE.CapsuleGeometry(0.068, 0.36, 4, 6));
  const hArmGeo = track(new THREE.CapsuleGeometry(0.056, 0.32, 4, 6));
  const hHairGeo = track(new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55));
  const bagGeo = track(new THREE.BoxGeometry(0.32, 0.48, 0.2));

  const skinMats = [0xf1c7a6, 0xdda47d, 0xc08256, 0x8d5524].map((c) =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })),
  );
  const outfitMats = [0x2563eb, 0xdc2626, 0x0d9488, 0x7c3aed, 0xd97706, 0x0f766e, 0xdb2777, 0x334155].map((c) =>
    track(new THREE.MeshStandardMaterial({ color: c, roughness: 0.66 })),
  );
  const darkPantsMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
  const hairDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.8 }));

  const makePassenger = (idx: number, seated: boolean, hasBag: boolean): THREE.Group => {
    const g = new THREE.Group();
    const oMat = outfitMats[idx % outfitMats.length];
    const sMat = skinMats[idx % skinMats.length];
    const torso = new THREE.Mesh(hTorsoGeo, oMat);
    torso.position.y = seated ? 0.92 : 1.04;
    g.add(torso);
    const head = new THREE.Mesh(hHeadGeo, sMat);
    head.position.y = seated ? 1.38 : 1.5;
    g.add(head);
    const hair = new THREE.Mesh(hHairGeo, idx % 6 === 0 ? oMat : hairDarkMat);
    hair.position.y = seated ? 1.4 : 1.52;
    g.add(hair);
    const legs: THREE.Group[] = [];
    for (const sx of [-0.1, 0.1]) {
      const legPivot = new THREE.Group();
      if (seated) {
        legPivot.position.set(sx, 0.62, 0.08);
        const leg = new THREE.Mesh(hLegGeo, darkPantsMat);
        leg.rotation.x = Math.PI * 0.42;
        leg.position.set(0, -0.06, 0.12);
        legPivot.add(leg);
      } else {
        legPivot.position.set(sx, 0.72, 0);
        const leg = new THREE.Mesh(hLegGeo, darkPantsMat);
        leg.position.y = -0.28;
        legPivot.add(leg);
      }
      g.add(legPivot);
      legs.push(legPivot);
    }
    const arms: THREE.Group[] = [];
    for (const sx of [-0.24, 0.24]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(sx, seated ? 1.1 : 1.24, 0);
      const arm = new THREE.Mesh(hArmGeo, oMat);
      arm.position.y = -0.19;
      armPivot.add(arm);
      g.add(armPivot);
      arms.push(armPivot);
    }
    g.userData.legs = legs;
    g.userData.arms = arms;
    g.userData.hasBag = hasBag && !seated;
    if (hasBag && !seated) {
      const bag = new THREE.Mesh(bagGeo, outfitMats[(idx + 3) % outfitMats.length]);
      bag.position.set(0.36, 0.26, -0.1);
      g.add(bag);
    }
    return g;
  };

  // Duty-Free Shops (West Wing & East Wing) with lit shelves & colorful products
  const productColors = [0xef4444, 0xf59e0b, 0x3b82f6, 0x10b981, 0xec4899, 0xa855f7];
  const buildShop = (sx: number, sz: number, title: string, accentHex: string) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0.62, sz);
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(14, 4.4, 0.4)), darkMetal);
    backWall.position.set(0, 2.2, -3.2);
    sg.add(backWall);
    const fasciaTex = track(makeBannerTexture('#0f172a', accentHex, title, 'TAX FREE · SOUVENIRS & GIFTS'));
    const fascia = new THREE.Mesh(
      track(new THREE.PlaneGeometry(14.2, 1.35)),
      track(new THREE.MeshBasicMaterial({ map: fasciaTex })),
    );
    fascia.position.set(0, 4.2, 1.05);
    sg.add(fascia);
    const canopy = new THREE.Mesh(track(new THREE.BoxGeometry(14.4, 0.45, 4.6)), darkMetal);
    canopy.position.set(0, 4.65, -1.1);
    sg.add(canopy);
    // Lit product shelves along back wall
    for (let row = 0; row < 3; row++) {
      const shelf = new THREE.Mesh(track(new THREE.BoxGeometry(12.2, 0.14, 0.9)), metalMat);
      shelf.position.set(0, 1.05 + row * 0.95, -2.5);
      sg.add(shelf);
      for (let col = 0; col < 7; col++) {
        const prod = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.68, 0.52, 0.45)),
          track(new THREE.MeshStandardMaterial({ color: productColors[(row + col) % productColors.length], roughness: 0.35 })),
        );
        prod.position.set(-4.8 + col * 1.6, 1.38 + row * 0.95, -2.45);
        sg.add(prod);
      }
    }
    const shopCounter = new THREE.Mesh(track(new THREE.BoxGeometry(8.5, 1.05, 1.2)), woodMat);
    shopCounter.position.set(0, 0.52, 0.4);
    sg.add(shopCounter);
    const lightBar = new THREE.Mesh(track(new THREE.BoxGeometry(12.6, 0.12, 0.25)), warmGlow);
    lightBar.position.set(0, 4.35, 0.6);
    sg.add(lightBar);
    // Browsing shoppers
    const shopper1 = makePassenger(sx > 0 ? 1 : 4, false, true);
    shopper1.position.set(-3.2, 0, 1.8);
    shopper1.rotation.y = Math.PI;
    sg.add(shopper1);
    const shopper2 = makePassenger(sx > 0 ? 5 : 2, false, false);
    shopper2.position.set(2.8, 0, 2.0);
    shopper2.rotation.y = Math.PI - 0.3;
    sg.add(shopper2);
    lifeGroup.add(sg);
  };
  buildShop(-62, -62, 'DUTY FREE BOUTIQUE', '#fbbf24');
  buildShop(74, -62, 'AIRPORT MARKET', '#38bdf8');

  // Café Bistro Tables, Chairs, Menu Board & Barista
  const menuTex = track(makeBannerTexture('#1c1917', '#fbbf24', 'ATRIUM CAFÉ & ROASTERY', 'ESPRESSO · CHAI · PASTRIES · SANDWICHES'));
  const menuSign = new THREE.Mesh(
    track(new THREE.PlaneGeometry(10.5, 1.45)),
    track(new THREE.MeshBasicMaterial({ map: menuTex })),
  );
  menuSign.position.set(52, 3.65, -60.2);
  lifeGroup.add(menuSign);
  const barista = makePassenger(7, false, false);
  barista.position.set(52, 0.62, -63.8);
  lifeGroup.add(barista);

  const tableTopGeo = track(new THREE.CylinderGeometry(0.92, 0.92, 0.1, 14));
  const tableLegGeo = track(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 8));
  const cupGeo = track(new THREE.CylinderGeometry(0.08, 0.06, 0.14, 8));
  for (const [tx, tz] of [
    [45.5, -56.0],
    [50.2, -55.5],
    [55.2, -55.8],
    [59.5, -56.2],
  ]) {
    const tTop = new THREE.Mesh(tableTopGeo, woodMat);
    tTop.position.set(tx, 1.48, tz);
    lifeGroup.add(tTop);
    const tLeg = new THREE.Mesh(tableLegGeo, darkMetal);
    tLeg.position.set(tx, 1.04, tz);
    lifeGroup.add(tLeg);
    const cup = new THREE.Mesh(cupGeo, metalMat);
    cup.position.set(tx + 0.25, 1.6, tz);
    lifeGroup.add(cup);
    const patron = makePassenger(Math.round(tx) % 8, true, false);
    patron.position.set(tx - 1.05, 0.62, tz);
    patron.rotation.y = Math.PI / 2;
    lifeGroup.add(patron);
  }

  // Check-In Queue Stanchions & Queuing Travelers with Suitcases
  const postGeo = track(new THREE.CylinderGeometry(0.05, 0.05, 0.98, 6));
  const beltGeo = track(new THREE.BoxGeometry(0.06, 0.08, 2.2));
  const idlePassengers: Array<{ group: THREE.Group; basePhase: number }> = [];
  for (let i = 0; i < 4; i++) {
    const cx = -42 + i * 7.2;
    for (const qz of [-55.8, -53.6, -51.4]) {
      const pL = new THREE.Mesh(postGeo, metalMat);
      pL.position.set(cx - 1.1, 1.1, qz);
      const pR = new THREE.Mesh(postGeo, metalMat);
      pR.position.set(cx + 1.1, 1.1, qz);
      lifeGroup.add(pL, pR);
      if (qz < -51.5) {
        const bL = new THREE.Mesh(beltGeo, seatNavy);
        bL.position.set(cx - 1.1, 1.48, qz + 1.1);
        const bR = new THREE.Mesh(beltGeo, seatNavy);
        bR.position.set(cx + 1.1, 1.48, qz + 1.1);
        lifeGroup.add(bL, bR);
      }
    }
    const q1 = makePassenger(i * 2, false, true);
    q1.position.set(cx, 0.62, -55.4);
    q1.rotation.y = Math.PI;
    lifeGroup.add(q1);
    idlePassengers.push({ group: q1, basePhase: i * 1.1 });

    const q2 = makePassenger(i * 2 + 1, false, true);
    q2.position.set(cx + 0.15, 0.62, -53.2);
    q2.rotation.y = Math.PI;
    lifeGroup.add(q2);
    idlePassengers.push({ group: q2, basePhase: i * 1.7 + 0.6 });
  }

  // Seated Travelers & Families on Waiting Lounge Benches
  const benchSeats: Array<[number, number, number]> = [
    [-27.5, -44.5, 0],
    [-25.6, -44.5, 1],
    [-22.2, -44.5, 3],
    [-20.4, -47.5, 4],
    [-24.8, -47.5, 5],
    [20.8, -44.5, 2],
    [22.4, -44.5, 6],
    [26.2, -44.5, 0],
    [23.5, -47.5, 7],
    [27.8, -47.5, 3],
  ];
  benchSeats.forEach(([bx, bz, idx]) => {
    const seated = makePassenger(idx, true, false);
    seated.position.set(bx, 0.62, bz + 0.05);
    seated.rotation.y = 0; // facing window toward parked planes!
    lifeGroup.add(seated);
    idlePassengers.push({ group: seated, basePhase: idx * 0.8 });
  });

  // Chrome Luggage Trolleys parked along grand entrance aisle
  const trolleyBaseGeo = track(new THREE.BoxGeometry(0.76, 0.1, 1.18));
  for (const [cx, cz] of [
    [-8.2, -43.5],
    [-6.9, -43.5],
    [7.2, -43.5],
  ]) {
    const base = new THREE.Mesh(trolleyBaseGeo, metalMat);
    base.position.set(cx, 0.78, cz);
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.86, 0.06)), metalMat);
    bar.position.set(cx, 1.22, cz - 0.54);
    lifeGroup.add(base, bar);
  }

  // Animated strolling concourse travelers (smoothly patrolling central walkways)
  const strollers: Array<{
    group: THREE.Group;
    startX: number;
    endX: number;
    z: number;
    speed: number;
    phase: number;
  }> = [
    { group: makePassenger(0, false, true), startX: -36, endX: 36, z: -41.5, speed: 0.075, phase: 0.0 },
    { group: makePassenger(2, false, false), startX: 38, endX: -32, z: -42.6, speed: 0.062, phase: 1.8 },
    { group: makePassenger(5, false, true), startX: -14, endX: 44, z: -49.5, speed: 0.068, phase: 0.9 },
    { group: makePassenger(6, false, false), startX: 28, endX: -28, z: -50.6, speed: 0.056, phase: 3.1 },
  ];
  strollers.forEach((s) => {
    s.group.position.set(s.startX, 0.62, s.z);
    lifeGroup.add(s.group);
  });

  group.add(lifeGroup);

  // =========================================================================
  // 3. WAVING NATIONAL FLAGPOLES (4 Outside Entrance + 2 Inside Lobby)
  // =========================================================================
  const flagTexMap: Record<CountryId, THREE.CanvasTexture> = {
    INDIA: track(new THREE.CanvasTexture(drawFlagCanvas('INDIA'))),
    PAKISTAN: track(new THREE.CanvasTexture(drawFlagCanvas('PAKISTAN'))),
    IRAQ: track(new THREE.CanvasTexture(drawFlagCanvas('IRAQ'))),
    IRAN: track(new THREE.CanvasTexture(drawFlagCanvas('IRAN'))),
    CHINA: track(new THREE.CanvasTexture(drawFlagCanvas('CHINA'))),
  };
  Object.values(flagTexMap).forEach((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
  });

  const flagMat = track(
    new THREE.MeshStandardMaterial({
      map: flagTexMap.INDIA,
      side: THREE.DoubleSide,
      roughness: 0.65,
    }),
  );

  const wavingFlags: THREE.Mesh[] = [];
  const polePositions: Array<[number, number, number, number]> = [
    [-25, 0, -33.6, 13.5],
    [-16.5, 0, -33.6, 11.5],
    [16.5, 0, -33.6, 11.5],
    [25, 0, -33.6, 13.5],
    [-9.5, 0.62, -50.5, 7.6],
    [9.5, 0.62, -50.5, 7.6],
  ];
  const flagGeo = track(new THREE.PlaneGeometry(4.4, 2.75, 10, 2));
  flagGeo.translate(2.2, 0, 0); // hinge at pole edge

  for (const [fx, fy, fz, h] of polePositions) {
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.16, h, 10)), metalMat);
    pole.position.set(fx, fy + h / 2, fz);
    pole.castShadow = true;
    group.add(pole);
    const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 10, 8)), goldMat);
    finial.position.set(fx, fy + h + 0.18, fz);
    group.add(finial);
    const flag = new THREE.Mesh(flagGeo.clone(), flagMat);
    track(flag.geometry);
    flag.position.set(fx + 0.08, fy + h - 1.55, fz);
    if (h < 9) flag.scale.setScalar(0.68);
    group.add(flag);
    wavingFlags.push(flag);
  }

  // =========================================================================
  // 4. COUNTRY HERITAGE GALLERY WALL & PORTRAITS (Visible Inside & Apron!)
  // =========================================================================
  const galleryGroup = new THREE.Group();
  const buildFramedArt = (
    tex: THREE.Texture,
    w: number,
    h: number,
    frameColorMat: THREE.Material,
  ): THREE.Group => {
    const fg = new THREE.Group();
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.7, h + 0.7, 0.35)), frameColorMat);
    fg.add(frame);
    const canvas = new THREE.Mesh(
      track(new THREE.PlaneGeometry(w, h)),
      track(new THREE.MeshBasicMaterial({ map: tex })),
    );
    canvas.position.z = 0.2;
    fg.add(canvas);
    return fg;
  };

  // Country-specific dynamic heritage sets
  const countryHeritageGroups: Record<CountryId, THREE.Group> = {
    INDIA: new THREE.Group(),
    PAKISTAN: new THREE.Group(),
    IRAQ: new THREE.Group(),
    IRAN: new THREE.Group(),
    CHINA: new THREE.Group(),
  };

  // INDIA: Mahatma Gandhi Museum Portrait + Exterior Welcome Showcase + Banner
  const gandhiTex = loadTrackedTex(gandhiImgUrl);
  const inMainPortrait = buildFramedArt(gandhiTex, 5.4, 7.2, goldMat);
  inMainPortrait.position.set(0, 5.2, -74.5);
  countryHeritageGroups.INDIA.add(inMainPortrait);
  const inExtPortrait = buildFramedArt(gandhiTex, 3.0, 4.0, goldMat);
  inExtPortrait.position.set(-14.6, 4.1, -36.6);
  countryHeritageGroups.INDIA.add(inExtPortrait);
  const inBannerTex = track(makeBannerTexture(COUNTRY_SIGNAGE.INDIA.bg, COUNTRY_SIGNAGE.INDIA.accent, COUNTRY_SIGNAGE.INDIA.title, COUNTRY_SIGNAGE.INDIA.subtitle));
  const inBanner = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 3.2)), track(new THREE.MeshBasicMaterial({ map: inBannerTex })));
  inBanner.position.set(0, 10.6, -74.4);
  countryHeritageGroups.INDIA.add(inBanner);

  // IRAQ: Imam Ali Shrine (Najaf) Golden Dome Mural + Shia Heritage Banners + Karbala Shuttle Desk
  const najafTex = loadTrackedTex(najafShrineUrl);
  const iqMural = buildFramedArt(najafTex, 15.0, 8.2, goldMat);
  iqMural.position.set(0, 5.4, -74.5);
  countryHeritageGroups.IRAQ.add(iqMural);
  const iqExtMural = buildFramedArt(najafTex, 5.6, 3.2, goldMat);
  iqExtMural.position.set(-15.5, 4.0, -36.6);
  countryHeritageGroups.IRAQ.add(iqExtMural);
  const iqBannerTex = track(makeBannerTexture(COUNTRY_SIGNAGE.IRAQ.bg, COUNTRY_SIGNAGE.IRAQ.accent, COUNTRY_SIGNAGE.IRAQ.title, COUNTRY_SIGNAGE.IRAQ.subtitle));
  const iqBanner = new THREE.Mesh(track(new THREE.PlaneGeometry(16.5, 3.2)), track(new THREE.MeshBasicMaterial({ map: iqBannerTex })));
  iqBanner.position.set(0, 11.4, -74.4);
  countryHeritageGroups.IRAQ.add(iqBanner);
  // Karbala Overland Shuttle Information Desk inside Najaf Terminal
  const karbalaDesk = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 1.25, 2.2)), greenDesk);
  karbalaDesk.position.set(16, 1.25, -62);
  countryHeritageGroups.IRAQ.add(karbalaDesk);
  const karbalaSignTex = track(makeBannerTexture('#064e3b', '#fbbf24', 'KARBALA SHUTTLE DESK', '82 KM OVERLAND BUS · HWY 1'));
  const karbalaSign = new THREE.Mesh(track(new THREE.PlaneGeometry(6.2, 1.5)), track(new THREE.MeshBasicMaterial({ map: karbalaSignTex })));
  karbalaSign.position.set(16, 3.1, -62);
  countryHeritageGroups.IRAQ.add(karbalaSign);

  // IRAN: Ayatollah Ali Khamenei Portrait + Turquoise Shrine Mural + Shia Calligraphy Banner
  const iranPortraitTex = loadTrackedTex(iranPortraitUrl);
  const iranShrineTex = loadTrackedTex(iranShrineUrl);
  const irPortrait = buildFramedArt(iranPortraitTex, 5.2, 6.9, goldMat);
  irPortrait.position.set(-6.5, 5.2, -74.5);
  countryHeritageGroups.IRAN.add(irPortrait);
  const irShrine = buildFramedArt(iranShrineTex, 11.2, 6.4, goldMat);
  irShrine.position.set(3.2, 5.1, -74.5);
  countryHeritageGroups.IRAN.add(irShrine);
  const irExtPortrait = buildFramedArt(iranPortraitTex, 3.0, 4.0, goldMat);
  irExtPortrait.position.set(-14.6, 4.1, -36.6);
  countryHeritageGroups.IRAN.add(irExtPortrait);
  const irBannerTex = track(makeBannerTexture(COUNTRY_SIGNAGE.IRAN.bg, COUNTRY_SIGNAGE.IRAN.accent, COUNTRY_SIGNAGE.IRAN.title, COUNTRY_SIGNAGE.IRAN.subtitle));
  const irBanner = new THREE.Mesh(track(new THREE.PlaneGeometry(16.5, 3.2)), track(new THREE.MeshBasicMaterial({ map: irBannerTex })));
  irBanner.position.set(0, 10.6, -74.4);
  countryHeritageGroups.IRAN.add(irBanner);

  // PAKISTAN: Badshahi Mosque & Minar-e-Pakistan Mural + Crescent Emerald Banner
  const pkTex = loadTrackedTex(pakistanMuralUrl);
  const pkMural = buildFramedArt(pkTex, 14.5, 8.0, goldMat);
  pkMural.position.set(0, 5.4, -74.5);
  countryHeritageGroups.PAKISTAN.add(pkMural);
  const pkExt = buildFramedArt(pkTex, 5.6, 3.2, goldMat);
  pkExt.position.set(-15.5, 4.0, -36.6);
  countryHeritageGroups.PAKISTAN.add(pkExt);
  const pkBannerTex = track(makeBannerTexture(COUNTRY_SIGNAGE.PAKISTAN.bg, COUNTRY_SIGNAGE.PAKISTAN.accent, COUNTRY_SIGNAGE.PAKISTAN.title, COUNTRY_SIGNAGE.PAKISTAN.subtitle));
  const pkBanner = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 3.2)), track(new THREE.MeshBasicMaterial({ map: pkBannerTex })));
  pkBanner.position.set(0, 11.4, -74.4);
  countryHeritageGroups.PAKISTAN.add(pkBanner);

  // CHINA: Great Wall & Temple of Heaven Mural + Red Silk Lanterns + Imperial Banner
  const cnTex = loadTrackedTex(chinaMuralUrl);
  const cnMural = buildFramedArt(cnTex, 14.5, 8.0, goldMat);
  cnMural.position.set(0, 5.4, -74.5);
  countryHeritageGroups.CHINA.add(cnMural);
  const cnExt = buildFramedArt(cnTex, 5.6, 3.2, goldMat);
  cnExt.position.set(-15.5, 4.0, -36.6);
  countryHeritageGroups.CHINA.add(cnExt);
  const cnBannerTex = track(makeBannerTexture(COUNTRY_SIGNAGE.CHINA.bg, COUNTRY_SIGNAGE.CHINA.accent, COUNTRY_SIGNAGE.CHINA.title, COUNTRY_SIGNAGE.CHINA.subtitle));
  const cnBanner = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 3.2)), track(new THREE.MeshBasicMaterial({ map: cnBannerTex })));
  cnBanner.position.set(0, 11.4, -74.4);
  countryHeritageGroups.CHINA.add(cnBanner);
  const lanternMat = track(new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: new THREE.Color(0xef4444), emissiveIntensity: 1.4 }));
  for (const lx of [-18, -6, 6, 18]) {
    const l = new THREE.Mesh(track(new THREE.SphereGeometry(0.65, 12, 10)), lanternMat);
    l.scale.set(1, 0.85, 1);
    l.position.set(lx, 7.6, -46);
    countryHeritageGroups.CHINA.add(l);
  }

  (Object.keys(countryHeritageGroups) as CountryId[]).forEach((cid) => {
    galleryGroup.add(countryHeritageGroups[cid]);
  });
  group.add(galleryGroup);

  const setCountry = (country: CountryId) => {
    flagMat.map = flagTexMap[country];
    flagMat.needsUpdate = true;
    // Match lobby carpet runner to national heritage palette
    if (country === 'IRAN') runnerMat.color.setHex(0x991b1b);
    else if (country === 'IRAQ') runnerMat.color.setHex(0x0f766e);
    else if (country === 'INDIA') runnerMat.color.setHex(0xc2410c);
    else if (country === 'PAKISTAN') runnerMat.color.setHex(0x065f46);
    else runnerMat.color.setHex(0x991b1b);

    (Object.keys(countryHeritageGroups) as CountryId[]).forEach((cid) => {
      countryHeritageGroups[cid].visible = cid === country;
    });
  };
  setCountry('INDIA');

  const update = (simTime: number) => {
    for (let f = 0; f < wavingFlags.length; f++) {
      const flag = wavingFlags[f];
      const pos = flag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const factor = Math.max(0, lx / 4.4);
        const wave = Math.sin(simTime * 3.4 - lx * 1.45 + f * 0.9) * 0.28 * factor;
        pos.setZ(i, wave);
      }
      pos.needsUpdate = true;
    }

    // Subtle idle life for seated & queuing travelers
    for (let i = 0; i < idlePassengers.length; i++) {
      const p = idlePassengers[i];
      p.group.rotation.z = Math.sin(simTime * 1.4 + p.basePhase) * 0.025;
    }

    // Smoothly strolling concourse travelers along clear walkways with articulated gait
    for (let i = 0; i < strollers.length; i++) {
      const s = strollers[i];
      const cycle = ((simTime * s.speed + s.phase) % 2 + 2) % 2;
      const forward = cycle < 1;
      const t = forward ? cycle : 2 - cycle;
      const x = s.startX + (s.endX - s.startX) * t;
      const stridePhase = simTime * 5.8 + s.phase * 2.1;
      const swing = Math.sin(stridePhase) * 0.44;
      s.group.position.set(x, 0.62 + Math.abs(Math.sin(stridePhase)) * 0.036, s.z);
      const dir = (s.endX > s.startX ? 1 : -1) * (forward ? 1 : -1);
      s.group.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      s.group.rotation.z = Math.sin(stridePhase) * 0.02;
      const legs = s.group.userData.legs as THREE.Group[] | undefined;
      const arms = s.group.userData.arms as THREE.Group[] | undefined;
      if (legs && legs.length === 2) {
        legs[0].rotation.x = swing;
        legs[1].rotation.x = -swing;
      }
      if (arms && arms.length === 2) {
        arms[0].rotation.x = -swing * 0.72;
        arms[1].rotation.x = s.group.userData.hasBag ? -0.25 : swing * 0.72;
      }
    }
  };

  return {
    group,
    setCountry,
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
