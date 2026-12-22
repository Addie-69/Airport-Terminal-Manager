import * as THREE from 'three';
import { TimeOfDayId, WeatherId } from '../sim/apronSimulation';
import { isWinterSnowWeather } from '../sim/worldAirports';
import { AirportMaterialLibrary } from './materials';

export interface AtmosphereRig {
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  skyMesh: THREE.Mesh;
  applyAtmosphere: (
    mode: TimeOfDayId,
    weather: WeatherId,
    floodSpots: THREE.SpotLight[],
    snowAccumulation?: number,
    hillBaseColorHex?: number,
  ) => void;
  updateWeather: (dt: number, cameraPos: THREE.Vector3, weather: WeatherId) => void;
  dispose: () => void;
}

interface PresetLighting {
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  exposure: number;
  envIntensity: number;
  interiorGlow: number;
  floodIntensity: number;
  floodPoolOpacity: number;
  floodBulbEmissive: number;
  taxiBulbEmissive: number;
  hillColor: number;
}

const PRESETS: Record<TimeOfDayId, PresetLighting> = {
  morning: {
    skyTop: 0x2b6cb0,
    skyHorizon: 0xd9eeff,
    fogColor: 0xc2daf2,
    fogDensity: 0.00072,
    keyColor: 0xfff5e0,
    keyIntensity: 2.5,
    keyPos: [155, 118, 120],
    hemiSky: 0x99d0ff,
    hemiGround: 0x5c646d,
    hemiIntensity: 1.0,
    rimColor: 0xdbeafe,
    rimIntensity: 0.6,
    exposure: 1.06,
    envIntensity: 1.08,
    interiorGlow: 0.42,
    floodIntensity: 0,
    floodPoolOpacity: 0,
    floodBulbEmissive: 0.25,
    taxiBulbEmissive: 0.75,
    hillColor: 0x4c5d6b,
  },
  dusk: {
    skyTop: 0x1a3269,
    skyHorizon: 0xf89b7e,
    fogColor: 0x9f7c95,
    fogDensity: 0.00068,
    keyColor: 0xffb87d,
    keyIntensity: 2.55,
    keyPos: [-175, 42, 115],
    hemiSky: 0xd69ec4,
    hemiGround: 0x454754,
    hemiIntensity: 1.05,
    rimColor: 0xfca572,
    rimIntensity: 0.95,
    exposure: 1.1,
    envIntensity: 0.94,
    interiorGlow: 1.65,
    floodIntensity: 2.8,
    floodPoolOpacity: 0.22,
    floodBulbEmissive: 2.7,
    taxiBulbEmissive: 2.8,
    hillColor: 0x4d4662,
  },
  overcast: {
    skyTop: 0x67798c,
    skyHorizon: 0xb9c5d1,
    fogColor: 0xaab7c4,
    fogDensity: 0.0021,
    keyColor: 0xf1f5f9,
    keyIntensity: 1.45,
    keyPos: [80, 140, 75],
    hemiSky: 0xcbd5e1,
    hemiGround: 0x525861,
    hemiIntensity: 1.25,
    rimColor: 0xe2e8f0,
    rimIntensity: 0.5,
    exposure: 1.03,
    envIntensity: 0.88,
    interiorGlow: 0.95,
    floodIntensity: 0.8,
    floodPoolOpacity: 0.1,
    floodBulbEmissive: 1.1,
    taxiBulbEmissive: 1.5,
    hillColor: 0x505c68,
  },
  night: {
    skyTop: 0x020614,
    skyHorizon: 0x102247,
    fogColor: 0x0a162e,
    fogDensity: 0.00105,
    keyColor: 0x8cb8ff,
    keyIntensity: 0.42,
    keyPos: [125, 118, 108],
    hemiSky: 0x1e3866,
    hemiGround: 0x0f1624,
    hemiIntensity: 0.36,
    rimColor: 0x60a5fa,
    rimIntensity: 0.56,
    exposure: 1.16,
    envIntensity: 0.32,
    interiorGlow: 3.4,
    floodIntensity: 8.2,
    floodPoolOpacity: 0.62,
    floodBulbEmissive: 5.2,
    taxiBulbEmissive: 5.0,
    hillColor: 0x10192b,
  },
};

const WEATHER_DROP_COUNT = 520;
const SNOW_FLAKE_COUNT = 1450;

export function createAtmosphereRig(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  materials: AirportMaterialLibrary,
  isSoftwareGl: boolean,
): AtmosphereRig {
  const skyGeo = new THREE.SphereGeometry(2500, 32, 20);
  const skyUniforms = {
    topColor: { value: new THREE.Color(PRESETS.dusk.skyTop) },
    midColor: { value: new THREE.Color(0x4b74a6) },
    bottomColor: { value: new THREE.Color(PRESETS.dusk.skyHorizon) },
    sunDir: { value: new THREE.Vector3(-0.78, 0.22, 0.48).normalize() },
    sunColor: { value: new THREE.Color(0xffdfa8) },
    cloudColor: { value: new THREE.Color(0xf6dfc6) },
    cloudShadowColor: { value: new THREE.Color(0x8fa2bd) },
    cloudOpacity: { value: 0.62 },
    nightFactor: { value: 0.0 },
    uTime: { value: 0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform vec3 cloudColor;
      uniform vec3 cloudShadowColor;
      uniform float cloudOpacity;
      uniform float nightFactor;
      uniform float uTime;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm4(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.06 + vec2(17.1, 31.7);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(bottomColor, midColor, smoothstep(0.0, 0.28, h));
        sky = mix(sky, topColor, smoothstep(0.18, 0.86, h));

        vec3 nSunDir = normalize(sunDir);
        float sunAmt = max(dot(dir, nSunDir), 0.0);

        // Night-time stars, Milky Way band, cratered Moon & warm city horizon glow
        if (nightFactor > 0.01) {
          float upMask = smoothstep(0.025, 0.14, dir.y);
          float starVis = smoothstep(0.45, 0.95, nightFactor);
          // Warm amber city glow along the horizon
          float horizonBand = exp(-abs(dir.y) * 16.0) * (0.45 + 0.55 * smoothstep(-0.3, 0.8, -dir.z));
          sky += vec3(0.28, 0.17, 0.09) * horizonBand * nightFactor * 0.65;

          // Subtle tilted Milky Way band across zenith
          vec2 galUv = vec2(dir.x * 0.82 - dir.z * 0.57, dir.y * 0.9 - dir.x * 0.35);
          float milkyBand = exp(-pow((galUv.x * 1.6 + galUv.y * 0.35) * 2.3, 2.0));
          float dust = fbm4(vec2(dir.x, dir.z) * 4.5 + vec2(dir.y * 3.0));
          sky += vec3(0.16, 0.25, 0.46) * milkyBand * smoothstep(0.32, 0.82, dust) * upMask * starVis * 0.92;

          // Crisp twinkling pinpoint starfield (primary bright stars)
          vec2 starUv = dir.xz / (max(dir.y, 0.06) + 0.22) * 86.0;
          vec2 starCell = floor(starUv);
          vec2 starF = fract(starUv) - 0.5;
          float rnd = hash21(starCell);
          if (rnd > 0.925) {
            vec2 jitter = (vec2(hash21(starCell + 7.3), hash21(starCell + 19.1)) - 0.5) * 0.65;
            float d = length(starF - jitter);
            float twinkle = 0.75 + 0.25 * sin(uTime * (2.2 + rnd * 4.8) + rnd * 40.0);
            float starGlow = smoothstep(0.095, 0.0, d) * twinkle;
            vec3 starTint = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.92, 0.78), fract(rnd * 27.3));
            sky += starTint * starGlow * (1.45 + (rnd - 0.925) * 16.0) * upMask * starVis;
          }

          // Secondary fine pinpoint star dust layer
          vec2 s2Uv = dir.xz / (max(dir.y, 0.08) + 0.26) * 155.0;
          vec2 s2Cell = floor(s2Uv);
          float r2 = hash21(s2Cell + 53.7);
          if (r2 > 0.94) {
            float d2 = length(fract(s2Uv) - 0.5);
            float tw2 = 0.78 + 0.22 * sin(uTime * 3.1 + r2 * 60.0);
            sky += vec3(0.86, 0.92, 1.0) * smoothstep(0.115, 0.0, d2) * tw2 * 0.88 * upMask * starVis;
          }

          // Detailed Moon disc with lunar corona & soft mare shading
          float moonAmt = sunAmt;
          float moonHalo = pow(moonAmt, 7.0) * 0.28 + pow(moonAmt, 36.0) * 0.52;
          sky += vec3(0.56, 0.78, 1.0) * moonHalo * starVis;
          float moonDisc = smoothstep(0.9964, 0.998, moonAmt);
          if (moonDisc > 0.001) {
            vec3 mRight = normalize(cross(vec3(0.0, 1.0, 0.0), nSunDir));
            vec3 mUp = cross(nSunDir, mRight);
            vec2 mUv = vec2(dot(dir - nSunDir, mRight), dot(dir - nSunDir, mUp)) * 18.0;
            float crater = fbm4(mUv * 1.4 + vec2(2.3, 1.7));
            float shade = 0.8 + 0.24 * crater - 0.25 * smoothstep(0.35, 0.75, crater);
            vec3 moonCol = vec3(0.92, 0.97, 1.0) * shade;
            sky = mix(sky, moonCol * 1.55, moonDisc * starVis);
          }
        } else {
          // Daytime / golden-hour sun glow + Rayleigh horizon scatter + crisp solar disc
          sky += sunColor * pow(sunAmt, 4.5) * 0.34 * (1.0 - smoothstep(0.35, 0.92, h));
          sky += sunColor * pow(sunAmt, 22.0) * 0.5;
          float sunDisc = smoothstep(0.9968, 0.9992, sunAmt);
          sky += sunColor * sunDisc * 2.1;
        }

        // Multi-layered volumetric-style clouds (billowing cumulus + high wispy cirrus)
        if (dir.y > 0.01 && cloudOpacity > 0.01) {
          float horizonFade = smoothstep(0.01, 0.14, dir.y);
          // High wispy cirrus streaks
          vec2 cirrusUv = dir.xz / (dir.y + 0.22) * 0.72;
          float cirrus = fbm4(cirrusUv * vec2(1.8, 0.65) + vec2(uTime * 0.006, 0.0));
          float cirrusAlpha = smoothstep(0.52, 0.82, cirrus) * 0.3 * horizonFade * (1.0 - nightFactor * 0.45);
          vec3 cirrusCol = mix(cloudColor, sunColor, pow(sunAmt, 3.0) * 0.48);
          sky = mix(sky, cirrusCol, cirrusAlpha);

          // Main billowing cumulus deck with silver/gold directional rims
          vec2 uv1 = dir.xz / (dir.y + 0.14) * 0.92;
          vec2 drift = vec2(uTime * 0.011, uTime * 0.004);
          float n1 = fbm4(uv1 + drift);
          float nLit = fbm4(uv1 + drift + nSunDir.xz * 0.13);
          float density = smoothstep(0.43, 0.72, n1);
          float selfShade = clamp(0.42 + (n1 - nLit) * 3.4, 0.0, 1.0);
          float rim = pow(sunAmt, 2.5) * (1.0 - smoothstep(0.32, 0.78, n1)) * (nightFactor > 0.5 ? 0.95 : 0.78);
          vec3 litColor = mix(cloudColor, sunColor, rim * 0.65 + pow(sunAmt, 5.0) * 0.38);
          vec3 finalCloud = mix(cloudShadowColor, litColor, selfShade);
          sky = mix(sky, finalCloud, density * horizonFade * cloudOpacity);
        }

        // Subtle horizon atmospheric mist blend
        float mist = exp(-max(dir.y, 0.0) * 18.0) * 0.14;
        sky = mix(sky, bottomColor, mist * (1.0 - nightFactor * 0.5));

        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  const hemiLight = new THREE.HemisphereLight(
    PRESETS.dusk.hemiSky,
    PRESETS.dusk.hemiGround,
    PRESETS.dusk.hemiIntensity,
  );
  hemiLight.position.set(0, 120, 0);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(
    PRESETS.dusk.keyColor,
    PRESETS.dusk.keyIntensity,
  );
  keyLight.position.set(...PRESETS.dusk.keyPos);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 25;
    keyLight.shadow.camera.far = 360;
    const d = 122;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.04;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(
    PRESETS.dusk.rimColor,
    PRESETS.dusk.rimIntensity,
  );
  rimLight.position.set(140, 48, -135);
  scene.add(rimLight);

  const fog = new THREE.FogExp2(PRESETS.dusk.fogColor, PRESETS.dusk.fogDensity);
  scene.fog = fog;
  scene.background = new THREE.Color(PRESETS.dusk.fogColor);

  // Pooled zero-GC rain/wind streak lines
  const dropPositions = new Float32Array(WEATHER_DROP_COUNT * 6);
  const dropOffsets = new Float32Array(WEATHER_DROP_COUNT * 3);
  for (let i = 0; i < WEATHER_DROP_COUNT; i++) {
    dropOffsets[i * 3] = (((i * 73) % 100) / 100 - 0.5) * 110;
    dropOffsets[i * 3 + 1] = ((i * 37) % 100) / 100 * 36;
    dropOffsets[i * 3 + 2] = (((i * 19) % 100) / 100 - 0.5) * 110;
  }
  const weatherGeo = new THREE.BufferGeometry();
  const weatherPosAttr = new THREE.BufferAttribute(dropPositions, 3);
  weatherPosAttr.setUsage(THREE.DynamicDrawUsage);
  weatherGeo.setAttribute('position', weatherPosAttr);

  const weatherMat = new THREE.LineBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const weatherLines = new THREE.LineSegments(weatherGeo, weatherMat);
  weatherLines.visible = false;
  weatherLines.frustumCulled = false;
  scene.add(weatherLines);

  // Pooled wind-driven snow particle cloud (Points)
  const snowPositions = new Float32Array(SNOW_FLAKE_COUNT * 3);
  const snowOffsets = new Float32Array(SNOW_FLAKE_COUNT * 3);
  for (let i = 0; i < SNOW_FLAKE_COUNT; i++) {
    snowOffsets[i * 3] = (((i * 89 + 11) % 120) / 120 - 0.5) * 124;
    snowOffsets[i * 3 + 1] = ((i * 53 + 7) % 100) / 100 * 42;
    snowOffsets[i * 3 + 2] = (((i * 41 + 19) % 120) / 120 - 0.5) * 124;
  }
  const snowGeo = new THREE.BufferGeometry();
  const snowPosAttr = new THREE.BufferAttribute(snowPositions, 3);
  snowPosAttr.setUsage(THREE.DynamicDrawUsage);
  snowGeo.setAttribute('position', snowPosAttr);

  const flakeCanvas = document.createElement('canvas');
  flakeCanvas.width = 32;
  flakeCanvas.height = 32;
  const fCtx = flakeCanvas.getContext('2d');
  if (fCtx) {
    const grad = fCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.45, 'rgba(235,244,255,0.85)');
    grad.addColorStop(1, 'rgba(220,235,255,0)');
    fCtx.fillStyle = grad;
    fCtx.fillRect(0, 0, 32, 32);
  }
  const flakeTex = new THREE.CanvasTexture(flakeCanvas);

  const snowMat = new THREE.PointsMaterial({
    color: 0xf8fbff,
    map: flakeTex,
    size: 0.72,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  snowPoints.frustumCulled = false;
  scene.add(snowPoints);

  let snowClock = 0;
  const tmpColor = new THREE.Color();
  const tmpSnowWhite = new THREE.Color(0xe5edf5);

  const applyAtmosphere = (
    mode: TimeOfDayId,
    weather: WeatherId,
    floodSpots: THREE.SpotLight[],
    snowAccumulation = 0,
    hillBaseColorHex?: number,
  ) => {
    const p = PRESETS[mode];
    const isRain = weather === 'rain';
    const isFog = weather === 'fog';
    const isWindy = weather === 'windy';
    const isLightSnow = weather === 'light_snow';
    const isHeavySnow = weather === 'heavy_snow';
    const isSnowstorm = weather === 'snowstorm';
    const isFreezingFog = weather === 'freezing_fog';
    const isFrostyMorning = weather === 'frosty_morning';
    const isWinterNight = weather === 'clear_winter_night';
    const isWinter = isWinterSnowWeather(weather);
    const isFallingSnow = isLightSnow || isHeavySnow || isSnowstorm;

    const fogMul = isSnowstorm
      ? 2.85
      : isFreezingFog
        ? 2.45
        : isFog
          ? 2.35
          : isHeavySnow
            ? 1.55
            : isRain
              ? 1.48
              : isLightSnow
                ? 1.25
                : isWindy
                  ? 1.12
                  : 1.0;

    const keyMul = isSnowstorm
      ? 0.45
      : isHeavySnow
        ? 0.62
        : isFreezingFog
          ? 0.56
          : isRain
            ? 0.62
            : isFog
              ? 0.52
              : isFrostyMorning
                ? 1.15
                : isWinterNight
                  ? 0.9
                  : 1.0;

    skyUniforms.topColor.value.setHex(p.skyTop);
    skyUniforms.bottomColor.value.setHex(p.skyHorizon);
    skyUniforms.midColor.value.setHex(
      mode === 'night'
        ? 0x0d1f47
        : mode === 'dusk'
          ? 0x7c5b9e
          : mode === 'overcast'
            ? 0x8e9fb0
            : 0x4b9ce6,
    );
    skyUniforms.nightFactor.value = mode === 'night' || isWinterNight ? 1.0 : mode === 'dusk' ? 0.18 : 0.0;
    skyUniforms.sunDir.value
      .set(
        mode === 'night' ? 88 : p.keyPos[0],
        mode === 'night' ? 30 : Math.max(14, p.keyPos[1]),
        mode === 'night' ? -155 : p.keyPos[2],
      )
      .normalize();
    skyUniforms.sunColor.value.setHex(mode === 'night' ? 0xd0e6ff : mode === 'dusk' ? 0xffa868 : 0xfff5d8);
    skyUniforms.cloudColor.value.setHex(
      mode === 'night' ? 0x456796 : mode === 'dusk' ? 0xfed2bc : mode === 'overcast' ? 0xdbe3ec : 0xffffff,
    );
    skyUniforms.cloudShadowColor.value.setHex(
      mode === 'night' ? 0x101c33 : mode === 'dusk' ? 0x735680 : mode === 'overcast' ? 0x7b8b9c : 0x9db4cc,
    );
    skyUniforms.cloudOpacity.value =
      isRain || isSnowstorm
        ? 0.84
        : mode === 'night'
          ? 0.42
          : mode === 'overcast'
            ? 0.74
            : 0.68;

    if (isWinterNight) {
      skyUniforms.topColor.value.setHex(0x040b1f);
      skyUniforms.midColor.value.setHex(0x102854);
      skyUniforms.bottomColor.value.setHex(0x213f70);
      skyUniforms.cloudOpacity.value = 0.34;
    } else if (isFrostyMorning) {
      skyUniforms.topColor.value.setHex(0x3a6fa8);
      skyUniforms.midColor.value.setHex(0x8bb6e0);
      skyUniforms.bottomColor.value.setHex(0xdcebff);
    } else if (isSnowstorm || isHeavySnow) {
      skyUniforms.topColor.value.lerp(tmpColor.setHex(0x5b6e84), 0.78);
      skyUniforms.bottomColor.value.lerp(tmpColor.setHex(0xb6c7d9), 0.76);
      skyUniforms.cloudColor.value.setHex(0xd0dce8);
    } else if (isLightSnow || isFreezingFog) {
      skyUniforms.topColor.value.lerp(tmpColor.setHex(0x56718f), 0.58);
      skyUniforms.bottomColor.value.lerp(tmpColor.setHex(0xc5d5e6), 0.62);
    } else if (isRain || isFog) {
      skyUniforms.topColor.value.lerp(tmpColor.setHex(isRain ? 0x334155 : 0x526070), isRain ? 0.66 : 0.48);
      skyUniforms.bottomColor.value.lerp(tmpColor.setHex(isRain ? 0x64748b : 0x8896a6), isRain ? 0.62 : 0.55);
      skyUniforms.cloudColor.value.setHex(isRain ? 0x7c8b9c : 0xcbd5e1);
    }

    fog.color.setHex(p.fogColor);
    if (isWinterNight) {
      fog.color.setHex(0x142642);
    } else if (isSnowstorm || isHeavySnow) {
      fog.color.lerp(tmpColor.setHex(0xb8c9dc), mode === 'night' ? 0.32 : 0.78);
    } else if (isFreezingFog) {
      fog.color.lerp(tmpColor.setHex(0xc8d8e8), mode === 'night' ? 0.3 : 0.72);
    } else if (isLightSnow || isFrostyMorning) {
      fog.color.lerp(tmpColor.setHex(0xc7d8ea), mode === 'night' ? 0.25 : 0.52);
    } else if (isFog) {
      fog.color.lerp(tmpColor.setHex(0xb8c3cf), mode === 'night' ? 0.25 : 0.62);
    } else if (isRain) {
      fog.color.lerp(tmpColor.setHex(0x475569), 0.55);
    }
    fog.density = p.fogDensity * fogMul;
    (scene.background as THREE.Color).copy(fog.color);

    keyLight.color.setHex(isWinter ? (isFrostyMorning ? 0xdbeafe : 0xbdd7f7) : p.keyColor);
    keyLight.intensity = p.keyIntensity * keyMul;
    keyLight.position.set(...p.keyPos);

    hemiLight.color.setHex(isWinter ? 0x9dc2eb : p.hemiSky);
    hemiLight.groundColor.setHex(isWinter ? 0x64748b : p.hemiGround);
    hemiLight.intensity = p.hemiIntensity * (isRain ? 0.85 : isWinter ? 1.12 : 1.0);

    rimLight.color.setHex(isWinter ? 0xbae6fd : p.rimColor);
    rimLight.intensity = p.rimIntensity * (isWinter ? 1.25 : 1.0);

    renderer.toneMappingExposure = p.exposure * (isRain ? 0.94 : isWinterNight ? 1.15 : 1.0);
    scene.environmentIntensity = p.envIntensity * (isRain ? 1.12 : isWinter ? 0.98 : 1.0);
    materials.terminalInteriorGlow.emissiveIntensity =
      p.interiorGlow * (isRain || isFog || isWinter ? 1.25 : 1.0);

    const lightBoost = isRain || isFog || isFallingSnow || isFreezingFog ? 1.45 : 1.0;
    materials.floodLightBulb.emissiveIntensity = Math.max(
      p.floodBulbEmissive,
      isRain || isFog || isFallingSnow || isFreezingFog ? 2.6 : 0,
    );
    materials.floodPool.opacity = Math.max(
      p.floodPoolOpacity,
      isRain || isFog || isFallingSnow || isFreezingFog ? 0.28 : 0,
    );
    materials.taxiBlueBulb.emissiveIntensity = p.taxiBulbEmissive * lightBoost;
    materials.taxiGreenBulb.emissiveIntensity = p.taxiBulbEmissive * lightBoost;

    // Blend distant hills toward snow white based on accumulation
    const baseHill = hillBaseColorHex ?? p.hillColor;
    tmpColor.setHex(baseHill);
    if (snowAccumulation > 0.01) {
      tmpColor.lerp(tmpSnowWhite, Math.min(0.86, snowAccumulation * 0.88));
    }
    materials.distantHill.color.copy(tmpColor);

    // Apron concrete & asphalt frost/wet roughness + visible snow coating on wings/roofs
    materials.apronConcrete.roughness = isRain ? 0.28 : isFrostyMorning ? 0.56 : 0.92;
    materials.asphalt.roughness = isRain ? 0.32 : isFrostyMorning ? 0.62 : 0.88;
    const snowTint = Math.min(0.48, snowAccumulation * 0.46);
    materials.apronConcrete.color.setHex(0xffffff).lerp(tmpSnowWhite, snowTint);
    materials.aircraftWing.color.setHex(0xd9e1ea).lerp(tmpSnowWhite, Math.min(0.85, snowAccumulation * 0.82));
    materials.roofCladding.color.setHex(0x8896a6).lerp(tmpSnowWhite, Math.min(0.82, snowAccumulation * 0.78));

    weatherLines.visible = isRain || isWindy;
    weatherMat.opacity = isRain ? 0.68 : 0.3;
    weatherMat.color.setHex(isRain ? 0xdbeafe : 0xe2e8f0);

    snowPoints.visible = isFallingSnow;
    snowMat.size = isSnowstorm ? 0.82 : isHeavySnow ? 0.68 : 0.48;
    snowMat.opacity = isSnowstorm ? 0.98 : isHeavySnow ? 0.96 : 0.85;

    const effectiveFlood = Math.max(p.floodIntensity, isRain || isFog || isFallingSnow || isFreezingFog ? 3.2 : 0);
    for (const spot of floodSpots) {
      spot.intensity = effectiveFlood;
    }
  };

  const updateWeather = (dt: number, cameraPos: THREE.Vector3, weather: WeatherId) => {
    skyUniforms.uTime.value += dt;
    const isRain = weather === 'rain';
    const isWindy = weather === 'windy';
    const isSnowstorm = weather === 'snowstorm';
    const isHeavySnow = weather === 'heavy_snow';
    const isLightSnow = weather === 'light_snow';
    const isFallingSnow = isLightSnow || isHeavySnow || isSnowstorm;

    if (isRain || isWindy) {
      weatherLines.visible = true;
      const fallSpeed = isRain ? 28 : 4.2;
      const driftX = isRain ? -5.5 : -26;
      const streakY = isRain ? -1.85 : -0.18;
      const streakX = isRain ? -0.32 : -1.75;

      for (let i = 0; i < WEATHER_DROP_COUNT; i++) {
        const idx3 = i * 3;
        let ox = dropOffsets[idx3] + driftX * dt;
        let oy = dropOffsets[idx3 + 1] - fallSpeed * dt;
        const oz = dropOffsets[idx3 + 2];

        if (oy < 0) oy += 36;
        if (ox < -55) ox += 110;
        if (ox > 55) ox -= 110;

        dropOffsets[idx3] = ox;
        dropOffsets[idx3 + 1] = oy;

        const wx = cameraPos.x + ox;
        const wy = oy;
        const wz = cameraPos.z + oz;

        const base = i * 6;
        dropPositions[base] = wx;
        dropPositions[base + 1] = wy;
        dropPositions[base + 2] = wz;
        dropPositions[base + 3] = wx + streakX;
        dropPositions[base + 4] = wy + streakY;
        dropPositions[base + 5] = wz;
      }
      weatherPosAttr.needsUpdate = true;
    } else {
      weatherLines.visible = false;
    }

    if (isFallingSnow) {
      snowPoints.visible = true;
      snowClock += dt;
      const fallSpeed = isSnowstorm ? 12.0 : isHeavySnow ? 7.2 : 3.4;
      const windX = isSnowstorm ? -17.0 : isHeavySnow ? -6.8 : -2.2;
      const windZ = isSnowstorm ? 5.0 : isHeavySnow ? 2.1 : 0.7;

      for (let i = 0; i < SNOW_FLAKE_COUNT; i++) {
        const idx3 = i * 3;
        const swirl = Math.sin(snowClock * 1.9 + i * 0.43) * (isSnowstorm ? 2.6 : 1.15);
        let ox = snowOffsets[idx3] + (windX + swirl) * dt;
        let oy = snowOffsets[idx3 + 1] - fallSpeed * dt;
        let oz = snowOffsets[idx3 + 2] + windZ * dt;

        if (oy < 0) oy += 44;
        if (ox < -68) ox += 136;
        if (ox > 68) ox -= 136;
        if (oz < -68) oz += 136;
        if (oz > 68) oz -= 136;

        snowOffsets[idx3] = ox;
        snowOffsets[idx3 + 1] = oy;
        snowOffsets[idx3 + 2] = oz;

        snowPositions[idx3] = cameraPos.x + ox;
        snowPositions[idx3 + 1] = oy;
        snowPositions[idx3 + 2] = cameraPos.z + oz;
      }
      snowPosAttr.needsUpdate = true;
    } else {
      snowPoints.visible = false;
    }
  };

  return {
    keyLight,
    rimLight,
    hemiLight,
    skyMesh,
    applyAtmosphere,
    updateWeather,
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      weatherGeo.dispose();
      weatherMat.dispose();
      snowGeo.dispose();
      snowMat.dispose();
      flakeTex.dispose();
    },
  };
}

