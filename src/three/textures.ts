import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function createApronConcreteMaps(maxAnisotropy: number): PbrTextureSet {
  const size = 1024;
  const albedoCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = bumpCanvas.width = roughCanvas.width = size;
  albedoCanvas.height = bumpCanvas.height = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;
  const rand = mulberry32(202608);

  // Base concrete tone
  aCtx.fillStyle = '#9aa0a6';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  const grid = 4; // 4x4 slabs per tile
  const slabSize = size / grid;

  // Per-slab tonal variation & weathered stains
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const shade = 144 + Math.floor((rand() - 0.5) * 18);
      const warm = Math.floor((rand() - 0.45) * 6);
      aCtx.fillStyle = `rgb(${shade + warm}, ${shade + 1}, ${shade - warm + 2})`;
      aCtx.fillRect(gx * slabSize, gy * slabSize, slabSize, slabSize);

      const roughVal = 190 + Math.floor((rand() - 0.5) * 32);
      rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rCtx.fillRect(gx * slabSize, gy * slabSize, slabSize, slabSize);
    }
  }

  // Aggregate concrete speckle
  for (let i = 0; i < 18000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 2.2;
    const delta = rand() > 0.5 ? 24 : -22;
    aCtx.fillStyle = delta > 0 ? 'rgba(235,238,242,0.14)' : 'rgba(62,66,72,0.14)';
    aCtx.fillRect(x, y, s, s);

    bCtx.fillStyle = delta > 0 ? 'rgba(210,210,210,0.22)' : 'rgba(50,50,50,0.22)';
    bCtx.fillRect(x, y, s, s);
  }

  // Subtle weathered oil / tire smudges
  for (let i = 0; i < 24; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const rad = 22 + rand() * 54;
    const grad = aCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    grad.addColorStop(0, 'rgba(52, 55, 60, 0.16)');
    grad.addColorStop(1, 'rgba(52, 55, 60, 0)');
    aCtx.fillStyle = grad;
    aCtx.beginPath();
    aCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    aCtx.fill();

    const rGrad = rCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    rGrad.addColorStop(0, 'rgba(110, 110, 110, 0.35)');
    rGrad.addColorStop(1, 'rgba(110, 110, 110, 0)');
    rCtx.fillStyle = rGrad;
    rCtx.beginPath();
    rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Bitumen expansion joints between concrete slabs
  aCtx.strokeStyle = 'rgba(42, 45, 50, 0.85)';
  aCtx.lineWidth = 4;
  bCtx.strokeStyle = '#202020';
  bCtx.lineWidth = 5;
  rCtx.strokeStyle = '#555555';
  rCtx.lineWidth = 4;

  for (let i = 0; i <= grid; i++) {
    const p = i * slabSize;
    aCtx.beginPath();
    aCtx.moveTo(p, 0);
    aCtx.lineTo(p, size);
    aCtx.moveTo(0, p);
    aCtx.lineTo(size, p);
    aCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, size);
    bCtx.moveTo(0, p);
    bCtx.lineTo(size, p);
    bCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(p, 0);
    rCtx.lineTo(p, size);
    rCtx.moveTo(0, p);
    rCtx.lineTo(size, p);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  for (const tex of [map, bumpMap, roughnessMap]) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 10);
    tex.anisotropy = maxAnisotropy;
  }

  return { map, bumpMap, roughnessMap };
}

export function createAsphaltMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  albedo.width = bump.width = size;
  albedo.height = bump.height = size;

  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rand = mulberry32(99104);

  aCtx.fillStyle = '#31353b';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 1.8;
    const v = rand() > 0.5 ? 'rgba(92,98,106,0.22)' : 'rgba(20,22,26,0.25)';
    aCtx.fillStyle = v;
    aCtx.fillRect(x, y, s, s);

    bCtx.fillStyle = rand() > 0.5 ? 'rgba(215,215,215,0.26)' : 'rgba(40,40,40,0.26)';
    bCtx.fillRect(x, y, s, s);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump);

  for (const tex of [map, bumpMap]) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 6);
    tex.anisotropy = maxAnisotropy;
  }

  return { map, bumpMap };
}

export function createRoofPanelMaps(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = size;
  c.height = b.height = size;
  const ctx = c.getContext('2d')!;
  const bCtx = b.getContext('2d')!;

  // Champagne-titanium architectural cladding inspired by PKX
  ctx.fillStyle = '#cab79a';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#888888';
  bCtx.fillRect(0, 0, size, size);

  const rand = mulberry32(4411);
  // Subtle diagonal brushed lines
  for (let i = 0; i < 600; i++) {
    const y = rand() * size;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,248,236,0.08)' : 'rgba(120,104,84,0.08)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Standing seam panel lines
  const cols = 8;
  const rows = 4;
  ctx.strokeStyle = 'rgba(78, 67, 54, 0.45)';
  ctx.lineWidth = 2;
  bCtx.strokeStyle = '#303030';
  bCtx.lineWidth = 3;

  for (let i = 0; i <= cols; i++) {
    const x = (i * size) / cols;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    const y = (j * size) / rows;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  for (const tex of [map, bumpMap]) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 5);
    tex.anisotropy = maxAnisotropy;
  }
  return { map, bumpMap };
}

export function createCurtainWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#5a7d95');
  grad.addColorStop(0.55, '#6d93ac');
  grad.addColorStop(0.75, '#466175');
  grad.addColorStop(1, '#263440');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Horizontal spandrel & transom mullions
  ctx.fillStyle = '#1f2933';
  for (let y = 0; y < h; y += 64) {
    ctx.fillRect(0, y, w, 5);
  }
  // Vertical mullions
  for (let x = 0; x < w; x += 32) {
    ctx.fillRect(x, 0, 3, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTerminalSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#111621';
  ctx.fillRect(0, 0, c.width, c.height);

  // Champagne-gold hairline accent along top & bottom
  ctx.fillStyle = '#d4af72';
  ctx.fillRect(0, 0, c.width, 8);
  ctx.fillRect(0, c.height - 8, c.width, 8);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 62px "Noto Sans SC", "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(
    '北京兴城国际机场 · T3 航站楼   TERMINAL 3 CONCOURSE E',
    c.width / 2,
    c.height / 2 + 2,
    c.width - 140,
  );

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGateSignTexture(
  standId: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);

  // CAAC-inspired yellow left band
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 180, 256);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 84px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(standId, 90, 132);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 44px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`登机口 ${standId}`, 204, 94, 290);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`GATE ${standId} · INT'L`, 204, 166, 290);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export interface VdgsDisplayHandle {
  texture: THREE.CanvasTexture;
  update: (flightNumber: string, aircraftType: string, statusText: string) => void;
}

export function createVdgsDisplay(maxAnisotropy: number): VdgsDisplayHandle {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let lastKey = '';
  const update = (flightNumber: string, aircraftType: string, statusText: string) => {
    const key = `${flightNumber}|${aircraftType}|${statusText}`;
    if (key === lastKey) return;
    lastKey = key;

    ctx.fillStyle = '#070b10';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 504, 248);

    // Top row: Flight & Type in amber LED
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 46px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${flightNumber}  ${aircraftType}`, 32, 68, 448);

    // Bottom row: Status in high-contrast green or red LED
    const isStop = statusText.includes('STOP') || statusText.includes('PUSHBACK');
    ctx.fillStyle = isStop ? '#ef4444' : '#22c55e';
    ctx.font = '700 72px "JetBrains Mono", monospace';
    ctx.fillText(statusText, 32, 168, 448);

    texture.needsUpdate = true;
  };

  update('CA1831', 'C919', 'STOP OK');
  return { texture, update };
}

export function createGroundStandNumberTexture(
  standId: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Yellow box with black CAAC-style stand number
  ctx.fillStyle = '#eab308';
  ctx.fillRect(16, 16, 480, 224);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 10;
  ctx.strokeRect(24, 24, 464, 208);

  ctx.fillStyle = '#111827';
  ctx.font = '700 138px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(standId, 256, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createStopBarLabelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const rows: [number, string][] = [
    [95, 'B777 / B787'],
    [220, 'C919'],
    [345, 'A320 / B737'],
  ];

  for (const [y, label] of rows) {
    // Yellow stop bar
    ctx.fillStyle = '#facc15';
    ctx.fillRect(150, y, 212, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 32px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 135, y + 7);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawAirlineLogoMotifCanvas(
  ctx: CanvasRenderingContext2D,
  motif: string,
  cx: number,
  cy: number,
  size: number,
  primary: string,
  secondary: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  const r = size / 2;

  switch (motif) {
    case 'crescent_wings': {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.9, 0.2, Math.PI * 1.85);
      ctx.arc(r * 0.28, -r * 0.1, r * 0.68, Math.PI * 1.85, 0.2, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, r * 0.1);
      ctx.lineTo(r * 0.95, -r * 0.35);
      ctx.lineTo(r * 0.35, r * 0.22);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'sky_compass': {
      ctx.strokeStyle = secondary;
      ctx.lineWidth = Math.max(2, size * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(r * 0.28, 0);
      ctx.lineTo(0, r * 0.95);
      ctx.lineTo(-r * 0.28, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, 0);
      ctx.lineTo(0, -r * 0.2);
      ctx.lineTo(r * 0.85, 0);
      ctx.lineTo(0, r * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'delta_crest': {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.lineTo(r * 0.9, r * 0.72);
      ctx.lineTo(-r * 0.9, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.28);
      ctx.lineTo(r * 0.55, r * 0.72);
      ctx.lineTo(-r * 0.12, r * 0.45);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'twin_star': {
      const drawStar = (ox: number, oy: number, rad: number, color: string) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          const dist = i % 2 === 0 ? rad : rad * 0.36;
          const px = ox + Math.cos(ang) * dist;
          const py = oy + Math.sin(ang) * dist;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };
      drawStar(-r * 0.25, r * 0.08, r * 0.65, primary);
      drawStar(r * 0.35, -r * 0.28, r * 0.44, secondary);
      break;
    }
    case 'royal_crown': {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.55);
      ctx.lineTo(-r * 0.65, -r * 0.45);
      ctx.lineTo(-r * 0.2, r * 0.05);
      ctx.lineTo(0, -r * 0.78);
      ctx.lineTo(r * 0.2, r * 0.05);
      ctx.lineTo(r * 0.65, -r * 0.45);
      ctx.lineTo(r * 0.85, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.fillRect(-r * 0.82, r * 0.58, r * 1.64, r * 0.22);
      break;
    }
    default: {
      // apex_falcon
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, r * 0.55);
      ctx.quadraticCurveTo(-r * 0.1, -r * 0.95, r * 0.95, -r * 0.45);
      ctx.quadraticCurveTo(r * 0.2, -r * 0.08, r * 0.4, r * 0.62);
      ctx.quadraticCurveTo(-r * 0.15, r * 0.15, -r * 0.9, r * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, r * 0.42);
      ctx.quadraticCurveTo(r * 0.1, -r * 0.35, r * 0.85, -r * 0.2);
      ctx.lineTo(r * 0.2, r * 0.2);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function createTailLiveryTexture(
  primaryColor: string,
  secondaryColor: string,
  liveryPattern: string,
  logoMotif: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Distinct tail backgrounds per pattern
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, primaryColor);
  grad.addColorStop(1, liveryPattern === 'executive_split' ? '#0f172a' : primaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = secondaryColor;
  if (liveryPattern === 'swept_ribbon') {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.quadraticCurveTo(w * 0.45, h * 0.52, w, h * 0.22);
    ctx.lineTo(w, h * 0.38);
    ctx.quadraticCurveTo(w * 0.48, h * 0.68, 0, h * 0.86);
    ctx.closePath();
    ctx.fill();
  } else if (liveryPattern === 'executive_split') {
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(w * 0.55, 0);
    ctx.lineTo(w * 0.68, 0);
    ctx.lineTo(w * 0.14, h);
    ctx.closePath();
    ctx.fill();
  } else if (liveryPattern === 'horizon_wave') {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.8);
    ctx.bezierCurveTo(w * 0.35, h * 0.45, w * 0.65, h * 0.9, w, h * 0.52);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  } else if (liveryPattern === 'royal_stripe') {
    ctx.fillRect(0, h * 0.14, w, h * 0.08);
    ctx.fillRect(0, h * 0.78, w, h * 0.1);
  } else if (liveryPattern === 'diagonal_tail') {
    ctx.beginPath();
    ctx.moveTo(w * 0.35, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w * 0.3, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(w, h * 0.34);
    ctx.lineTo(w, h * 0.48);
    ctx.lineTo(0, h * 0.76);
    ctx.closePath();
    ctx.fill();
  }

  // White halo badge behind motif for high legibility against any primary hue
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.beginPath();
  ctx.arc(w * 0.54, h * 0.44, 118, 0, Math.PI * 2);
  ctx.fill();
  drawAirlineLogoMotifCanvas(ctx, logoMotif, w * 0.54, h * 0.44, 170, primaryColor, secondaryColor);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFuselageLiveryTexture(
  airlineZh: string,
  airlineEn: string,
  registration: string,
  accentColor: string,
  maxAnisotropy: number,
  secondaryColor = '#d4af37',
  liveryPattern = 'classic_cheatline',
  logoMotif = 'crescent_wings',
): THREE.CanvasTexture {
  const w = 2048;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Aviation pearl-white upper fuselage with distinct tinted lower belly per airline pattern
  const upperGrad = ctx.createLinearGradient(0, 0, 0, 640);
  upperGrad.addColorStop(0, '#f8fafc');
  upperGrad.addColorStop(0.75, liveryPattern === 'executive_split' ? '#e2e8f0' : '#f1f5f9');
  upperGrad.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = upperGrad;
  ctx.fillRect(0, 0, w, 640);

  const bellyGrad = ctx.createLinearGradient(0, 640, 0, h);
  if (liveryPattern === 'executive_split' || liveryPattern === 'royal_stripe') {
    bellyGrad.addColorStop(0, accentColor);
    bellyGrad.addColorStop(0.65, '#0f172a');
    bellyGrad.addColorStop(1, '#090d16');
  } else if (liveryPattern === 'diagonal_tail') {
    bellyGrad.addColorStop(0, '#d6d3d1');
    bellyGrad.addColorStop(0.6, '#9ca3af');
    bellyGrad.addColorStop(1, '#4b5563');
  } else {
    bellyGrad.addColorStop(0, '#cbd5e1');
    bellyGrad.addColorStop(0.6, '#94a3b8');
    bellyGrad.addColorStop(1, '#64748b');
  }
  ctx.fillStyle = bellyGrad;
  ctx.fillRect(0, 640, w, h - 640);

  // Subtle fuselage skin panel seams (circumferential frames & longitudinal stringers)
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.2)';
  ctx.lineWidth = 2;
  for (let x = 180; x < w - 160; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 140);
    ctx.lineTo(x, h - 140);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
  for (const y of [280, 410, 640, 740]) {
    ctx.beginPath();
    ctx.moveTo(80, y);
    ctx.lineTo(w - 80, y);
    ctx.stroke();
  }

  // Distinct livery pattern along fuselage body
  if (liveryPattern === 'swept_ribbon') {
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(0, 622);
    ctx.quadraticCurveTo(920, 566, w, 470);
    ctx.lineTo(w, 650);
    ctx.lineTo(0, 646);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    ctx.moveTo(0, 610);
    ctx.quadraticCurveTo(940, 548, w, 444);
    ctx.lineTo(w, 470);
    ctx.quadraticCurveTo(920, 566, 0, 624);
    ctx.closePath();
    ctx.fill();
  } else if (liveryPattern === 'executive_split') {
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(0, 628, w, 16);
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(1380, 644);
    ctx.lineTo(w, 340);
    ctx.lineTo(w, 644);
    ctx.closePath();
    ctx.fill();
  } else if (liveryPattern === 'horizon_wave') {
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(0, 612);
    ctx.bezierCurveTo(640, 558, 1280, 668, w, 535);
    ctx.lineTo(w, 648);
    ctx.lineTo(0, 648);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    ctx.moveTo(0, 598);
    ctx.bezierCurveTo(640, 544, 1280, 652, w, 520);
    ctx.lineTo(w, 536);
    ctx.bezierCurveTo(1280, 668, 640, 558, 0, 612);
    ctx.closePath();
    ctx.fill();
  } else if (liveryPattern === 'royal_stripe') {
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(0, 578, w, 14);
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 596, w, 28);
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(0, 628, w, 12);
  } else if (liveryPattern === 'diagonal_tail') {
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 592, w, 24);
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(0, 616, w, 10);
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(1560, 640);
    ctx.lineTo(1860, 220);
    ctx.lineTo(w, 220);
    ctx.lineTo(w, 640);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = secondaryColor;
    ctx.beginPath();
    ctx.moveTo(1520, 640);
    ctx.lineTo(1820, 220);
    ctx.lineTo(1860, 220);
    ctx.lineTo(1560, 640);
    ctx.closePath();
    ctx.fill();
  } else {
    // classic_cheatline
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 588, w, 26);
    ctx.fillStyle = secondaryColor;
    ctx.fillRect(0, 614, w, 10);
  }

  // Nose radome subtle dielectric seam line
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(72, 220);
  ctx.lineTo(72, 780);
  ctx.stroke();

  // Wraparound 6-pane flight deck windshield with metallic frame dividers
  ctx.fillStyle = '#090f1a';
  ctx.beginPath();
  ctx.moveTo(92, 464);
  ctx.lineTo(176, 444);
  ctx.lineTo(222, 474);
  ctx.lineTo(166, 496);
  ctx.lineTo(88, 492);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const mx of [136, 178]) {
    ctx.beginPath();
    ctx.moveTo(mx, 448);
    ctx.lineTo(mx - 6, 494);
    ctx.stroke();
  }

  // Cabin passenger windows with brushed aluminum surround bezels
  for (let x = 330; x < 1730; x += 38) {
    if ((x > 910 && x < 1015) || (x > 300 && x < 332)) continue;
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(x - 2, 486, 24, 36, 9);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x + 1, 489, 18, 30, 7);
    ctx.fill();

    ctx.fillStyle = 'rgba(148, 197, 255, 0.25)';
    ctx.beginPath();
    ctx.roundRect(x + 3, 491, 14, 10, 4);
    ctx.fill();
  }

  // Overwing emergency exit doors
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 4;
  ctx.strokeRect(932, 466, 48, 104);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(948, 476, 16, 6);

  // Forward L1 & aft L4 passenger doors with warning placards
  for (const dx of [244, 1768]) {
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 5;
    ctx.strokeRect(dx, 468, 44, 112);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(dx + 16, 486, 12, 22);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(dx + 8, 524, 28, 6);
  }

  // Lower-deck forward & aft belly cargo hatches
  for (const cx of [470, 1430]) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(cx, 666, 92, 68);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(cx + 32, 720, 28, 6);
  }

  // Crisp airline emblem + bold English brand title above window belt
  drawAirlineLogoMotifCanvas(ctx, logoMotif, 372, 428, 72, accentColor, secondaryColor);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 54px "Plus Jakarta Sans", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(airlineEn, 428, 444);

  ctx.fillStyle = accentColor;
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText(airlineZh, 1090, 440);

  // Registration & airline flag badge near tail
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 46px "JetBrains Mono", monospace';
  ctx.fillText(registration, 1488, 566);

  ctx.fillStyle = accentColor;
  ctx.fillRect(1488, 492, 64, 30);
  ctx.fillStyle = secondaryColor;
  ctx.fillRect(1488, 514, 64, 8);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFuelTankTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 150, 512, 42);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 192, 512, 14);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 42px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('中国航油 · JET A-1', 256, 98);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    6,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(8, 10, 14, 0.72)');
  grad.addColorStop(0.55, 'rgba(8, 10, 14, 0.34)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFloodPoolTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(255, 232, 185, 0.85)');
  grad.addColorStop(0.42, 'rgba(255, 224, 168, 0.35)');
  grad.addColorStop(1, 'rgba(255, 224, 168, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
