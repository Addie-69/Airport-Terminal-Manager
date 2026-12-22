import * as THREE from 'three';
import { RUNWAY_Z } from '../../sim/aircraftTrafficController';
import { AirportArchitecturePalette } from '../../sim/worldAirports';

export interface DistantMountainsHandle {
  group: THREE.Group;
  applyPaletteAndSnow: (palette: AirportArchitecturePalette, snowAccumulation: number) => void;
  dispose: () => void;
}

// Fast deterministic 2D value noise + ridged fBm for dramatic alpine peaks
function hash2(ix: number, iz: number, seed: number): number {
  let n = ix * 374761393 + iz * 668265263 + seed * 1442695041;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function ridgedFbm(x: number, z: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.56;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = valueNoise2(x * freq, z * freq, seed + i * 31);
    const ridge = 1 - Math.abs(n * 2 - 1);
    sum += ridge * ridge * amp;
    norm += amp;
    freq *= 2.07;
    amp *= 0.48;
  }
  return sum / Math.max(norm, 0.0001);
}

function fbm(x: number, z: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2(x * freq, z * freq, seed + i * 17) * amp;
    norm += amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum / Math.max(norm, 0.0001);
}

interface AlpineLayerConfig {
  name: string;
  innerRadius: number;
  outerRadius: number;
  radialSegs: number;
  angularSegs: number;
  maxHeight: number;
  baseHeight: number;
  noiseScale: number;
  ridgeWeight: number;
  seed: number;
  snowlineStart: number; // 0..1 normalized elevation
  snowlineFull: number;
  baseRockHex: number;
  midFoothillHex: number;
  snowHex: number;
  roughness: number;
}

function createAlpineTextures(): {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (aCtx && bCtx) {
    const aImg = aCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);
    const aData = aImg.data;
    const bData = bImg.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Seamless-ish tiled multi-scale rock strata + fine grain
        const u = (x / size) * Math.PI * 2;
        const v = (y / size) * Math.PI * 2;
        const nx = Math.cos(u) * 2.4 + Math.sin(v) * 0.9;
        const nz = Math.sin(u) * 2.4 + Math.cos(v) * 0.9;
        const strata = Math.sin(v * 6 + fbm(nx * 1.4, nz * 1.4, 3, 7) * 3.5) * 0.5 + 0.5;
        const grit = ridgedFbm(nx * 3.2, nz * 3.2, 3, 41);
        const h = strata * 0.42 + grit * 0.58;
        const shade = Math.round(212 + (h - 0.5) * 76); // multiplicative around neutral bright
        const bumpVal = Math.round(h * 255);
        const idx = (y * size + x) * 4;
        aData[idx] = shade;
        aData[idx + 1] = Math.min(255, shade + 2);
        aData[idx + 2] = Math.min(255, shade + 6);
        aData[idx + 3] = 255;

        bData[idx] = bumpVal;
        bData[idx + 1] = bumpVal;
        bData[idx + 2] = bumpVal;
        bData[idx + 3] = 255;
      }
    }
    aCtx.putImageData(aImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.repeat.set(16, 4);
  albedoMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 4);

  return { albedoMap, bumpMap };
}

function runwayCorridorFactor(x: number, z: number): number {
  // Carve gentle realistic departure/approach valleys along East & West ends of Runway (z=190)
  const dz = Math.abs(z - RUNWAY_Z);
  if (Math.abs(x) < 280 || dz > 260) return 1;
  const distFromCenter = Math.max(0, dz - 55) / 205;
  const smooth = smoothstep(Math.min(1, distFromCenter));
  return 0.24 + 0.76 * smooth;
}

/**
 * Builds a rich, multi-layered 360-degree distant alpine mountain range around the entire airport
 * with sculpted ridged fBm peaks, procedural rock/snow textures, slope-blended vertex colors,
 * and scattered snow-dusted evergreen foothill forests so the horizon never feels empty.
 */
export function buildDistantMountainRange(
  maxAnisotropy: number,
  initialSnow = 0.78,
): DistantMountainsHandle {
  const group = new THREE.Group();
  group.name = 'DistantAlpineRange360';
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const { albedoMap, bumpMap } = createAlpineTextures();
  albedoMap.anisotropy = Math.min(8, maxAnisotropy);
  bumpMap.anisotropy = Math.min(4, maxAnisotropy);
  track(albedoMap);
  track(bumpMap);

  const layers: AlpineLayerConfig[] = [
    {
      name: 'FoothillsRing',
      innerRadius: 385,
      outerRadius: 610,
      radialSegs: 16,
      angularSegs: 144,
      maxHeight: 68,
      baseHeight: 8,
      noiseScale: 0.0052,
      ridgeWeight: 0.35,
      seed: 101,
      snowlineStart: 0.48,
      snowlineFull: 0.92,
      baseRockHex: 0x4b5563,
      midFoothillHex: 0x354f3c,
      snowHex: 0xe6eff8,
      roughness: 0.93,
    },
    {
      name: 'MidAlpineRange',
      innerRadius: 560,
      outerRadius: 910,
      radialSegs: 20,
      angularSegs: 176,
      maxHeight: 168,
      baseHeight: 24,
      noiseScale: 0.0038,
      ridgeWeight: 0.72,
      seed: 257,
      snowlineStart: 0.34,
      snowlineFull: 0.68,
      baseRockHex: 0x46515e,
      midFoothillHex: 0x3f5449,
      snowHex: 0xecf4fc,
      roughness: 0.88,
    },
    {
      name: 'OuterHighMassifs',
      innerRadius: 840,
      outerRadius: 1380,
      radialSegs: 22,
      angularSegs: 196,
      maxHeight: 310,
      baseHeight: 54,
      noiseScale: 0.0029,
      ridgeWeight: 0.86,
      seed: 419,
      snowlineStart: 0.28,
      snowlineFull: 0.56,
      baseRockHex: 0x4b596b,
      midFoothillHex: 0x566475,
      snowHex: 0xf4f8fd,
      roughness: 0.82,
    },
  ];

  interface LayerMeta {
    config: AlpineLayerConfig;
    mesh: THREE.Mesh;
    geo: THREE.BufferGeometry;
    mat: THREE.MeshStandardMaterial;
    heights: Float32Array;
    baseColorsRock: THREE.Color;
    baseColorsMid: THREE.Color;
    snowColor: THREE.Color;
  }

  const layerMetas: LayerMeta[] = [];
  const foothillTreeSpots: Array<{ x: number; y: number; z: number; scale: number; yaw: number }> = [];

  for (const cfg of layers) {
    const aSeg = cfg.angularSegs;
    const rSeg = cfg.radialSegs;
    const vertCount = (aSeg + 1) * (rSeg + 1);
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const colors = new Float32Array(vertCount * 3);
    const heights = new Float32Array(vertCount);
    const indices: number[] = [];

    for (let r = 0; r <= rSeg; r++) {
      const vr = r / rSeg;
      // Radial profile: rises organically from flat valley edge, crests slightly past mid-ring, tapers gently behind
      const env = Math.sin(Math.pow(vr, 0.86) * Math.PI);
      const radius = cfg.innerRadius + (cfg.outerRadius - cfg.innerRadius) * vr;

      for (let a = 0; a <= aSeg; a++) {
        // Wrap exact seam at a === aSeg to a === 0 for zero cracks
        const va = a === aSeg ? 0 : a / aSeg;
        const theta = va * Math.PI * 2;
        const wx = Math.cos(theta) * radius;
        const wz = Math.sin(theta) * radius;

        // Subtle domain warp so ridges bend naturally instead of forming concentric donuts
        const warpX = (fbm(wx * 0.0018, wz * 0.0018, 2, cfg.seed + 3) - 0.5) * 160;
        const warpZ = (fbm(wx * 0.0018 + 11.4, wz * 0.0018 - 6.2, 2, cfg.seed + 9) - 0.5) * 160;

        const rNoise = ridgedFbm((wx + warpX) * cfg.noiseScale, (wz + warpZ) * cfg.noiseScale, 4, cfg.seed);
        const mNoise = fbm((wx - warpZ * 0.5) * cfg.noiseScale * 1.4, (wz + warpX * 0.5) * cfg.noiseScale * 1.4, 3, cfg.seed + 55);
        const blend = rNoise * cfg.ridgeWeight + mNoise * (1 - cfg.ridgeWeight);

        // Make dramatic North backdrop behind Terminal 3 even taller & grander
        const northBoost = wz < -180 ? 1.24 : wz > 220 ? 1.05 : 0.96;
        // Regional clusters of taller peaks alternating with scenic passes
        const cluster = 0.62 + 0.58 * ridgedFbm(Math.cos(theta) * 2.3, Math.sin(theta) * 2.3, 2, cfg.seed + 88);
        const corridor = runwayCorridorFactor(wx, wz);

        // Sharp peak boost on mid & outer alpine walls
        const peakShape = Math.pow(Math.max(0, blend), cfg.ridgeWeight > 0.6 ? 1.38 : 1.08);
        let h = (cfg.baseHeight + cfg.maxHeight * peakShape * cluster) * env * northBoost * corridor;
        // Keep exact inner and outer skirts buried slightly below ground plane (-1.5m)
        if (r === 0 || r === rSeg) h = -2.2;

        const idx = r * (aSeg + 1) + a;
        positions[idx * 3] = wx;
        positions[idx * 3 + 1] = h;
        positions[idx * 3 + 2] = wz;

        uvs[idx * 2] = va;
        uvs[idx * 2 + 1] = vr;
        heights[idx] = h;

        // Collect organic foothill pine clusters on lower gentle slopes
        if (
          cfg.name === 'FoothillsRing' &&
          a < aSeg &&
          r >= 2 &&
          r <= 7 &&
          h > 3 &&
          h < 32 &&
          corridor > 0.55
        ) {
          const chance = hash2(a * 3, r * 7, 901);
          if (chance > 0.56) {
            foothillTreeSpots.push({
              x: wx + (hash2(a, r, 12) - 0.5) * 14,
              y: h - 0.8,
              z: wz + (hash2(r, a, 34) - 0.5) * 14,
              scale: 1.45 + hash2(a, r, 56) * 1.45,
              yaw: hash2(a, r, 78) * Math.PI * 2,
            });
          }
        }
      }
    }

    for (let r = 0; r < rSeg; r++) {
      for (let a = 0; a < aSeg; a++) {
        const i0 = r * (aSeg + 1) + a;
        const i1 = i0 + 1;
        const i2 = i0 + (aSeg + 1);
        const i3 = i2 + 1;
        // Flip winding so normals face inward toward the airport AND upward toward the sky
        indices.push(i0, i2, i1);
        indices.push(i1, i2, i3);
      }
    }

    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: albedoMap,
        bumpMap,
        bumpScale: cfg.name === 'OuterHighMassifs' ? 3.8 : 2.2,
        vertexColors: true,
        roughness: cfg.roughness,
        metalness: 0.03,
        side: THREE.DoubleSide,
      }),
    );

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = cfg.name;
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    group.add(mesh);

    layerMetas.push({
      config: cfg,
      mesh,
      geo,
      mat,
      heights,
      baseColorsRock: new THREE.Color(cfg.baseRockHex),
      baseColorsMid: new THREE.Color(cfg.midFoothillHex),
      snowColor: new THREE.Color(cfg.snowHex),
    });
  }

  // Foothill Evergreen Pine Belt (single InstancedMesh for trunks + cones -> 2 draw calls total!)
  const treeCount = Math.min(340, foothillTreeSpots.length);
  const fTrunkGeo = track(new THREE.CylinderGeometry(0.42, 0.72, 4.2, 5));
  fTrunkGeo.translate(0, 2.1, 0);
  const fTrunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.96 }),
  );
  const fCanopyGeo = track(new THREE.ConeGeometry(4.0, 12.5, 6));
  fCanopyGeo.translate(0, 8.6, 0);
  const fCanopyMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
  );
  const fTrunks = new THREE.InstancedMesh(fTrunkGeo, fTrunkMat, Math.max(1, treeCount));
  const fCanopies = new THREE.InstancedMesh(fCanopyGeo, fCanopyMat, Math.max(1, treeCount));
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const basePineHexes = [0x264432, 0x2f523a, 0x213d2e, 0x385e41];

  for (let i = 0; i < treeCount; i++) {
    const t = foothillTreeSpots[i];
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.yaw, 0);
    dummy.scale.set(t.scale, t.scale * (0.9 + (i % 5) * 0.08), t.scale);
    dummy.updateMatrix();
    fTrunks.setMatrixAt(i, dummy.matrix);
    fCanopies.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(basePineHexes[i % basePineHexes.length]);
    fCanopies.setColorAt(i, cTmp);
  }
  fTrunks.instanceMatrix.needsUpdate = true;
  fCanopies.instanceMatrix.needsUpdate = true;
  if (fCanopies.instanceColor) fCanopies.instanceColor.needsUpdate = true;
  fTrunks.computeBoundingSphere();
  fCanopies.computeBoundingSphere();
  if (treeCount > 0) {
    group.add(fTrunks);
    group.add(fCanopies);
  }

  // Vertex-color shading routine: steep slopes stay craggy granite, upper ridges/flats hold glistening snow
  const rockCol = new THREE.Color();
  const midCol = new THREE.Color();
  const outCol = new THREE.Color();
  const shadowTint = new THREE.Color(0x93adc9);
  const snowTint = new THREE.Color(0xeef5fc);
  const litSnow = new THREE.Color();

  const updateVertexColors = (
    palette: AirportArchitecturePalette | null,
    snowAccumulation: number,
  ) => {
    const snow = Math.max(0, Math.min(1, snowAccumulation));
    const scaleY = palette ? Math.max(0.55, Math.min(1.38, palette.mountainScale * 0.92 + 0.16)) : 1;
    const regionHill = palette ? new THREE.Color(palette.hillColor) : null;
    const regionEarth = palette ? new THREE.Color(palette.earthColor) : null;

    for (const meta of layerMetas) {
      meta.mesh.scale.y = scaleY;

      rockCol.copy(meta.baseColorsRock);
      midCol.copy(meta.baseColorsMid);
      if (regionHill) rockCol.lerp(regionHill, 0.42);
      if (regionEarth) midCol.lerp(regionEarth, 0.36);

      const nrm = meta.geo.attributes.normal as THREE.BufferAttribute;
      const col = meta.geo.attributes.color as THREE.BufferAttribute;
      const hArr = meta.heights;
      const maxRef = Math.max(10, meta.config.maxHeight * 0.92);

      // Lower the snowline dramatically when winter snow accumulates
      const snowShift = snow * 0.32;
      const startH = Math.max(0.06, meta.config.snowlineStart - snowShift);
      const fullH = Math.max(startH + 0.14, meta.config.snowlineFull - snowShift * 0.95);

      for (let i = 0; i < hArr.length; i++) {
        const ny = Math.max(0, Math.min(1, Math.abs(nrm.getY(i))));
        const relH = Math.max(0, Math.min(1, hArr[i] / maxRef));

        // Base blend: forested/earthy lower foothills -> exposed granite cliffs
        const cliffFactor = Math.max(0, Math.min(1, (0.86 - ny) * 2.9 + relH * 0.55));
        outCol.copy(midCol).lerp(rockCol, cliffFactor);

        // Snow coverage favors higher elevations AND flatter shoulders (so vertical cliffs show rock strata!)
        const elevSnow = Math.max(0, Math.min(1, (relH - startH) / Math.max(0.08, fullH - startH)));
        const slopeMask = Math.max(0.18, Math.min(1, (ny - 0.32) * 2.25));
        const snowCapAmt = Math.min(1, elevSnow * slopeMask * (0.45 + snow * 0.72));

        // Subtle cool alpine shadow tone on steep snowy faces facing away from peak crest
        if (snowCapAmt > 0.02) {
          litSnow.copy(meta.snowColor).lerp(shadowTint, (1 - ny) * 0.28);
          outCol.lerp(litSnow, snowCapAmt);
        }

        // Extra light frost dusting on lower hills when heavy snow blankets the airport
        if (snow > 0.25 && meta.config.name === 'FoothillsRing') {
          outCol.lerp(snowTint, (snow - 0.25) * 0.36 * ny);
        }

        col.setXYZ(i, outCol.r, outCol.g, outCol.b);
      }
      col.needsUpdate = true;
    }

    // Gently snow-dust foothill pine canopy material
    fCanopyMat.color.setHex(0xffffff).lerp(snowTint, snow * 0.58);
  };

  updateVertexColors(null, initialSnow);

  return {
    group,
    applyPaletteAndSnow: (palette, snowAccumulation) => {
      updateVertexColors(palette, snowAccumulation);
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
