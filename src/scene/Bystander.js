import * as THREE from 'three';
import { getTerrainHeight, lerp } from '../utils/math.js';

/**
 * Builds the Sanctuary Ridge Outcrop & the Bystander Subject:
 * - Weathered stone wall & rocky promontory overlooking the entire wheat valley & village
 * - Detailed stylized traveler figure (boots, trousers, weathered long coat, billowing scarf/cloak,
 *   wide-brimmed hat, and a warm brass storm lantern resting on the stone wall beside them)
 * - Animated head/gaze tracking the storm's journey across the horizon and tilting upward in awe
 *   when standing inside the colossal calm Eye of the Storm!
 * - Cloak & scarf billow dynamically with outflow breeze while the bystander remains completely safe & untouched.
 */
export function createBystander(textures) {
  const root = new THREE.Group();

  const bx = 2.1;
  const bz = 43.0;
  const groundY = getTerrainHeight(bx, bz);
  root.position.set(bx, groundY, bz);

  // 1. Rocky Sanctuary Outcrop & Low Dry-Stone Wall (PBR coursed limestone masonry!)
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall || null,
    normalMap: textures.stoneWallNormal || null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: textures.stoneWallRoughness || null,
    color: '#b5ada0',
    roughness: 0.90,
    metalness: 0.04
  });

  const slabGeo = new THREE.CylinderGeometry(2.6, 3.2, 0.48, 9);
  const slab = new THREE.Mesh(slabGeo, stoneMat);
  slab.position.set(-0.2, 0.12, 0.1);
  slab.receiveShadow = true;
  slab.castShadow = true;
  root.add(slab);

  // Dry-stone wall stones curving along the ridge edge in front/left of the watcher
  const boulderPositions = [
    [-1.45, 0.46, -1.15, 0.95, 0.58, 0.52, 0.15],
    [-0.55, 0.44, -1.32, 0.88, 0.54, 0.48, -0.08],
    [-2.25, 0.38, -0.82, 0.78, 0.46, 0.5, 0.38],
    [1.35, 0.34, -1.1, 0.72, 0.38, 0.52, -0.24]
  ];
  for (const [x, y, z, sx, sy, sz, ry] of boulderPositions) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), stoneMat);
    rock.position.set(x, y, z);
    rock.scale.set(sx, sy, sz);
    rock.rotation.y = ry;
    rock.castShadow = true;
    rock.receiveShadow = true;
    root.add(rock);
  }

  // 2. Warm Brass Hurricane Lantern sitting on the stone wall beside the bystander
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(-0.62, 0.72, -1.28);

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#8a6836',
    roughness: 0.42,
    metalness: 0.72
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: '#ffefc8',
    emissive: new THREE.Color('#ff9d3b'),
    emissiveIntensity: 3.2,
    roughness: 0.1
  });

  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 10), brassMat);
  lanternGroup.add(lBase);
  const lGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.22, 10), flameMat);
  lGlass.position.y = 0.14;
  lanternGroup.add(lGlass);
  const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.09, 10), brassMat);
  lCap.position.y = 0.28;
  lanternGroup.add(lCap);

  // Subtle warm rim point-light illuminating the bystander's coat, face & stone ledge!
  const sanctuaryLight = new THREE.PointLight('#ffaa4c', 3.4, 9.5, 1.7);
  sanctuaryLight.position.set(-0.55, 1.15, -1.1);
  root.add(sanctuaryLight);

  const lanternSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowDisc,
      color: '#ffb156',
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.65
    })
  );
  lanternSprite.position.set(0, 0.15, 0);
  lanternSprite.scale.set(1.15, 1.15, 1);
  lanternGroup.add(lanternSprite);

  root.add(lanternGroup);

  // 3. The Bystander Human Figure (standing ~1.78m tall on the stone outcrop, facing the valley)
  const figure = new THREE.Group();
  figure.position.set(0.25, 0.34, -0.15);
  figure.rotation.y = 0.08; // Facing north-northwest over the wheat fields & village

  const coatMat = new THREE.MeshStandardMaterial({
    color: '#2b313a',
    normalMap: textures.fabricNormal || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.fabricRoughness || null,
    roughness: 0.84,
    metalness: 0.05
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: '#a34829', // Warm rust-ochre woven wool scarf catching golden light
    normalMap: textures.fabricNormal || null,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.fabricRoughness || null,
    roughness: 0.86,
    side: THREE.DoubleSide
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: '#23201d',
    normalMap: textures.fabricNormal || null,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.88
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#2d1d12',
    normalMap: textures.plasterNormal || null,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.52,
    metalness: 0.08
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#cfa182',
    roughness: 0.68
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: '#34271d',
    normalMap: textures.fabricNormal || null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.84
  });

  // Boots & Legs (planted confidently shoulder-width apart)
  for (const side of [-1, 1]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.25), bootMat);
    boot.position.set(side * 0.13, 0.09, -0.03);
    boot.castShadow = true;
    figure.add(boot);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.44, 8), trouserMat);
    shin.position.set(side * 0.13, 0.38, 0);
    shin.castShadow = true;
    figure.add(shin);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.07, 0.42, 8), trouserMat);
    thigh.position.set(side * 0.115, 0.76, 0);
    thigh.castShadow = true;
    figure.add(thigh);
  }

  // Torso & Upper Coat
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.94, 0);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.16, 0.52, 10), coatMat);
  torso.scale.set(1.18, 1.0, 0.76);
  torso.position.y = 0.26;
  torso.castShadow = true;
  upperBody.add(torso);

  // Shoulders
  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 10), coatMat);
  shoulders.rotation.z = Math.PI * 0.5;
  shoulders.position.set(0, 0.46, 0);
  shoulders.castShadow = true;
  upperBody.add(shoulders);

  // Arms (left hand resting near coat lapel / hat brim, right arm relaxed at side holding walking staff)
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.46, 5, 8), coatMat);
  leftArm.position.set(-0.24, 0.24, -0.04);
  leftArm.rotation.z = 0.14;
  leftArm.rotation.x = -0.18;
  leftArm.castShadow = true;
  upperBody.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.46, 5, 8), coatMat);
  rightArm.position.set(0.25, 0.25, -0.08);
  rightArm.rotation.z = -0.16;
  rightArm.rotation.x = -0.28;
  rightArm.castShadow = true;
  upperBody.add(rightArm);

  // Wooden shepherd / traveler walking staff planted beside right boot
  const staff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.018, 1.58, 7),
    new THREE.MeshStandardMaterial({ color: '#4d3723', roughness: 0.85 })
  );
  staff.position.set(0.32, -0.15, -0.18);
  staff.rotation.z = -0.06;
  staff.rotation.x = 0.08;
  staff.castShadow = true;
  upperBody.add(staff);

  // Billowing Long Coat Tail & Flowing Scarf (custom wind-animated vertex shader!)
  const clothUniforms = {
    uTime: { value: 0 },
    uWind: { value: 0.3 }
  };

  const coatTailMat = coatMat.clone();
  coatTailMat.side = THREE.DoubleSide;
  coatTailMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clothUniforms.uTime;
    shader.uniforms.uWind = clothUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uWind;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float tailFactor = clamp(-transformed.y / 0.62, 0.0, 1.0);
         float ripple = sin(uTime * (5.0 + uWind * 5.0) + transformed.x * 8.0 + transformed.y * 6.0);
         transformed.x += (uWind * 0.26 + ripple * 0.045 * uWind) * tailFactor * tailFactor;
         transformed.z += (0.08 * uWind + cos(uTime * 6.2 + transformed.x * 5.0) * 0.035 * uWind) * tailFactor;`
      );
  };

  // Open-front long coat skirt wrapping back & sides
  const skirtGeo = new THREE.CylinderGeometry(0.17, 0.29, 0.62, 14, 6, true, -Math.PI * 0.78, Math.PI * 1.56);
  skirtGeo.scale(1.16, 1.0, 0.82);
  skirtGeo.translate(0, -0.31, 0);
  const coatSkirt = new THREE.Mesh(skirtGeo, coatTailMat);
  coatSkirt.position.set(0, 0.05, 0.02);
  coatSkirt.castShadow = true;
  upperBody.add(coatSkirt);

  // Neck collar scarf + flowing ribbon tail streaming to the east in the wind
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.042, 8, 16), scarfMat);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.set(0, 0.52, 0);
  upperBody.add(collar);

  const scarfTailGeo = new THREE.PlaneGeometry(0.72, 0.14, 14, 2);
  scarfTailGeo.translate(0.36, 0, 0);
  const scarfFlowMat = scarfMat.clone();
  scarfFlowMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clothUniforms.uTime;
    shader.uniforms.uWind = clothUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uWind;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float dist = clamp(transformed.x / 0.72, 0.0, 1.0);
         float wave = sin(transformed.x * 11.0 - uTime * (7.5 + uWind * 6.0));
         transformed.y += wave * 0.08 * dist * (0.4 + uWind) - (1.0 - clamp(uWind, 0.0, 1.0)) * 0.26 * dist * dist;
         transformed.z += cos(transformed.x * 9.0 - uTime * 6.2) * 0.06 * dist;`
      );
  };

  const scarfTail = new THREE.Mesh(scarfTailGeo, scarfFlowMat);
  scarfTail.position.set(0.06, 0.5, 0.1);
  scarfTail.rotation.y = -0.22;
  scarfTail.castShadow = true;
  upperBody.add(scarfTail);

  // Head & Wide-Brimmed Traveler Hat (articulated so bystander tracks the storm & looks up into the Eye!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 0.09;
  head.castShadow = true;
  headPivot.add(head);

  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.022, 18), hatMat);
  hatBrim.position.set(0, 0.16, 0);
  hatBrim.rotation.x = -0.08;
  hatBrim.castShadow = true;
  headPivot.add(hatBrim);

  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.125, 0.11, 14), hatMat);
  hatCrown.position.set(0, 0.215, 0);
  hatCrown.rotation.x = -0.08;
  hatCrown.castShadow = true;
  headPivot.add(hatCrown);

  upperBody.add(headPivot);
  figure.add(upperBody);
  root.add(figure);

  return {
    group: root,
    position: new THREE.Vector3(bx, groundY, bz),
    update(state, elapsed) {
      clothUniforms.uTime.value = elapsed;
      const sanctuaryWind = state.windStrength * 0.85 * (1.0 - state.eyeFactor * 0.78);
      clothUniforms.uWind.value = sanctuaryWind;

      // Subtle breathing & wind lean
      upperBody.rotation.z = -sanctuaryWind * 0.055;
      upperBody.position.y = 0.94 + Math.sin(elapsed * 1.4) * 0.006;

      // Head tracks storm from West (+Y yaw) across center to East (-Y yaw),
      // and tilts dramatically skyward (+X pitch in local -Z forward frame) during Act IV Inside The Eye!
      const stormYaw = lerp(0.38, -0.38, state.t) * (1.0 - state.eyeFactor * 0.65);
      const eyeLookUp = state.eyeFactor * 0.58 + state.stormPresence * 0.12;
      headPivot.rotation.y = stormYaw + Math.sin(elapsed * 0.55) * 0.04;
      headPivot.rotation.x = eyeLookUp;

      // Warm sanctuary lantern glow
      const flicker = 0.94 + 0.06 * Math.sin(elapsed * 9.5);
      const glowLevel = 0.45 + state.lanternGlow * 0.85;
      sanctuaryLight.intensity = (2.2 + state.stormPresence * 2.8) * flicker;
      lanternSprite.material.opacity = 0.55 * glowLevel * flicker;
    }
  };
}
