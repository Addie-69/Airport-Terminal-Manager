import * as THREE from 'three';
import { GuidedWorldTarget } from '../../sim/missionGuide';

export interface MissionBeaconHandle {
  group: THREE.Group;
  update: (simTime: number, target: GuidedWorldTarget | null) => void;
  dispose: () => void;
}

/**
 * Floating 3D glowing mission target beacon (pulsing ground ring, soft light pillar,
 * and bobbing diamond marker) so players can instantly spot where the active step is.
 */
export function buildMissionBeacon(): MissionBeaconHandle {
  const group = new THREE.Group();
  group.name = 'ActiveMissionBeacon';

  // Ground pulsing ring
  const ringGeo = new THREE.RingGeometry(2.6, 3.45, 36);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.14;
  group.add(ring);

  // Soft vertical light beam
  const beamGeo = new THREE.CylinderGeometry(0.45, 1.85, 22, 18, 1, true);
  beamGeo.translate(0, 11, 0);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  group.add(beam);

  // Floating bobbing downward pointer arrow (octahedron + cone)
  const arrowGroup = new THREE.Group();
  const arrowMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.94,
  });
  const diamondGeo = new THREE.OctahedronGeometry(0.85, 0);
  const diamond = new THREE.Mesh(diamondGeo, arrowMat);
  diamond.position.y = 1.65;
  arrowGroup.add(diamond);

  const coneGeo = new THREE.ConeGeometry(0.72, 1.55, 4);
  coneGeo.rotateX(Math.PI);
  const cone = new THREE.Mesh(coneGeo, arrowMat);
  cone.position.y = 0.2;
  arrowGroup.add(cone);

  group.add(arrowGroup);

  const colorTmp = new THREE.Color();

  const update = (simTime: number, target: GuidedWorldTarget | null) => {
    if (!target) {
      group.visible = false;
      return;
    }
    group.visible = true;
    group.position.set(target.x, 0, target.z);

    colorTmp.setHex(target.colorHex);
    ringMat.color.copy(colorTmp);
    beamMat.color.copy(colorTmp);
    arrowMat.color.copy(colorTmp).lerp(new THREE.Color(0xffffff), 0.25);

    const pulse = 0.5 + 0.5 * Math.sin(simTime * 4.2);
    const ringScale = 0.92 + pulse * 0.34;
    ring.scale.set(ringScale, 1, ringScale);
    ringMat.opacity = 0.45 + (1 - pulse) * 0.42;

    beamMat.opacity = 0.1 + pulse * 0.1;

    arrowGroup.position.y = Math.max(5.5, target.y + 6.0) + Math.sin(simTime * 3.4) * 0.85;
    arrowGroup.rotation.y = simTime * 1.45;
  };

  return {
    group,
    update,
    dispose: () => {
      ringGeo.dispose();
      ringMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      diamondGeo.dispose();
      coneGeo.dispose();
      arrowMat.dispose();
    },
  };
}
