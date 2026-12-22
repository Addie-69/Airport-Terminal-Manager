import * as THREE from 'three';
import {
  createApronConcreteMaps,
  createAsphaltMaps,
  createContactShadowTexture,
  createCurtainWallTexture,
  createFloodPoolTexture,
  createRoofPanelMaps,
  createStopBarLabelTexture,
  createTerminalSignTexture,
} from './textures';

export interface AirportMaterialLibrary {
  apronConcrete: THREE.MeshStandardMaterial;
  asphalt: THREE.MeshStandardMaterial;
  roofCladding: THREE.MeshPhysicalMaterial;
  steelTrussWhite: THREE.MeshStandardMaterial;
  curtainGlass: THREE.MeshPhysicalMaterial;
  terminalInteriorGlow: THREE.MeshStandardMaterial;
  terminalSign: THREE.MeshStandardMaterial;
  jetwayBody: THREE.MeshStandardMaterial;
  jetwayAccent: THREE.MeshStandardMaterial;
  rubberTire: THREE.MeshStandardMaterial;
  safetyYellow: THREE.MeshStandardMaterial;
  safetyRed: THREE.MeshStandardMaterial;
  markingYellow: THREE.MeshStandardMaterial;
  markingWhite: THREE.MeshStandardMaterial;
  markingRed: THREE.MeshStandardMaterial;
  stopBarLabel: THREE.MeshStandardMaterial;
  chromeMetal: THREE.MeshPhysicalMaterial;
  titaniumMetal: THREE.MeshPhysicalMaterial;
  aircraftWing: THREE.MeshStandardMaterial;
  engineCowling: THREE.MeshPhysicalMaterial;
  cockpitGlass: THREE.MeshPhysicalMaterial;
  towerConcrete: THREE.MeshStandardMaterial;
  towerGlass: THREE.MeshPhysicalMaterial;
  floodLightBulb: THREE.MeshStandardMaterial;
  taxiBlueBulb: THREE.MeshStandardMaterial;
  taxiGreenBulb: THREE.MeshStandardMaterial;
  beaconRedBulb: THREE.MeshStandardMaterial;
  strobeWhiteBulb: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  floodPool: THREE.MeshBasicMaterial;
  distantHill: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createAirportMaterials(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): AirportMaterialLibrary {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const concreteMaps = createApronConcreteMaps(maxAnisotropy);
  track(concreteMaps.map);
  track(concreteMaps.bumpMap);
  track(concreteMaps.roughnessMap);

  const asphaltMaps = createAsphaltMaps(maxAnisotropy);
  track(asphaltMaps.map);
  track(asphaltMaps.bumpMap);

  const roofMaps = createRoofPanelMaps(maxAnisotropy);
  track(roofMaps.map);
  track(roofMaps.bumpMap);

  const curtainTex = track(createCurtainWallTexture(maxAnisotropy));
  const terminalSignTex = track(createTerminalSignTexture(maxAnisotropy));
  const stopBarTex = track(createStopBarLabelTexture(maxAnisotropy));
  const shadowTex = track(createContactShadowTexture());
  const floodPoolTex = track(createFloodPoolTexture());

  const apronConcrete = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: concreteMaps.map,
      bumpMap: concreteMaps.bumpMap,
      bumpScale: 0.04,
      roughnessMap: concreteMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );

  const asphalt = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: asphaltMaps.map,
      bumpMap: asphaltMaps.bumpMap,
      bumpScale: 0.03,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );

  const roofCladding = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: roofMaps.map,
      bumpMap: roofMaps.bumpMap,
      bumpScale: 0.02,
      metalness: 0.82,
      roughness: 0.28,
      anisotropy: 0.7,
      clearcoat: 0.35,
      clearcoatRoughness: 0.24,
    }),
  );

  const steelTrussWhite = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.42,
      metalness: 0.35,
    }),
  );

  const curtainGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xbfe3f7,
      map: curtainTex,
      metalness: 0.15,
      roughness: 0.08,
      transparent: true,
      opacity: isSoftwareGl ? 0.45 : 0.52,
      transmission: isSoftwareGl ? 0 : 0.35,
      ior: 1.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
    }),
  );

  const terminalInteriorGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xfde6c4,
      emissive: new THREE.Color(0xffc77d),
      emissiveIntensity: 0.85,
      roughness: 0.75,
      metalness: 0.05,
    }),
  );

  const terminalSign = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: terminalSignTex,
      emissive: new THREE.Color(0xfff1d6),
      emissiveMap: terminalSignTex,
      emissiveIntensity: 0.55,
      roughness: 0.32,
      metalness: 0.2,
    }),
  );

  const jetwayBody = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9dfe6,
      roughness: 0.45,
      metalness: 0.32,
    }),
  );

  const jetwayAccent = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.58,
      metalness: 0.45,
    }),
  );

  const rubberTire = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2228,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const safetyYellow = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.22,
    }),
  );

  const safetyRed = track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.38,
      metalness: 0.18,
    }),
  );

  const makeDecalMat = (color: number, map?: THREE.Texture) =>
    track(
      new THREE.MeshStandardMaterial({
        color,
        map: map ?? null,
        transparent: Boolean(map),
        roughness: 0.72,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );

  const markingYellow = makeDecalMat(0xfacc15);
  const markingWhite = makeDecalMat(0xf1f5f9);
  const markingRed = makeDecalMat(0xdc2626);
  const stopBarLabel = makeDecalMat(0xffffff, stopBarTex);

  const chromeMetal = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe5e7eb,
      metalness: 0.94,
      roughness: 0.14,
      anisotropy: 0.8,
      clearcoat: 0.6,
    }),
  );

  const titaniumMetal = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x64748b,
      metalness: 0.9,
      roughness: 0.26,
      anisotropy: 0.75,
      clearcoat: 0.25,
    }),
  );

  const aircraftWing = track(
    new THREE.MeshStandardMaterial({
      color: 0xdde3ea,
      roughness: 0.34,
      metalness: 0.28,
    }),
  );

  const engineCowling = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      roughness: 0.22,
      metalness: 0.3,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
  );

  const cockpitGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x122233,
      roughness: 0.06,
      metalness: 0.25,
      clearcoat: 1.0,
    }),
  );

  const towerConcrete = track(
    new THREE.MeshStandardMaterial({
      color: 0xd6d9de,
      roughness: 0.78,
      metalness: 0.06,
    }),
  );

  const towerGlass = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e3a4c,
      roughness: 0.08,
      metalness: 0.4,
      clearcoat: 1.0,
    }),
  );

  const floodLightBulb = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff8e7,
      emissive: new THREE.Color(0xfff0cc),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
  );

  const taxiBlueBulb = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 2.4,
      roughness: 0.25,
    }),
  );

  const taxiGreenBulb = track(
    new THREE.MeshStandardMaterial({
      color: 0x4ade80,
      emissive: new THREE.Color(0x16a34a),
      emissiveIntensity: 2.2,
      roughness: 0.25,
    }),
  );

  const beaconRedBulb = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 2.5,
      roughness: 0.2,
    }),
  );

  const strobeWhiteBulb = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xf8fafc),
      emissiveIntensity: 2.5,
      roughness: 0.2,
    }),
  );

  const contactShadow = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );

  const floodPool = track(
    new THREE.MeshBasicMaterial({
      map: floodPoolTex,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const distantHill = track(
    new THREE.MeshStandardMaterial({
      color: 0x3d4854,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );

  return {
    apronConcrete,
    asphalt,
    roofCladding,
    steelTrussWhite,
    curtainGlass,
    terminalInteriorGlow,
    terminalSign,
    jetwayBody,
    jetwayAccent,
    rubberTire,
    safetyYellow,
    safetyRed,
    markingYellow,
    markingWhite,
    markingRed,
    stopBarLabel,
    chromeMetal,
    titaniumMetal,
    aircraftWing,
    engineCowling,
    cockpitGlass,
    towerConcrete,
    towerGlass,
    floodLightBulb,
    taxiBlueBulb,
    taxiGreenBulb,
    beaconRedBulb,
    strobeWhiteBulb,
    contactShadow,
    floodPool,
    distantHill,
    dispose: () => {
      for (const item of disposables) item.dispose();
    },
  };
}
