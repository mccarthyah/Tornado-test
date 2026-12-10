import * as THREE from 'three';
import {
  fbm2D,
  getTerrainHeight,
  roadCenterX,
  streamCenterX,
  smoothstep,
  lerp
} from '../utils/math.js';

/**
 * Builds the 760m x 560m rolling Hollow Vale terrain mesh with vertex-painted soil,
 * golden wheat-stubble earth, winding country dirt lane, meadow grass, far indigo hills,
 * and wet-earth sheen when rain dampens the valley, plus the reflective meadow creek.
 */
export function createTerrain() {
  const group = new THREE.Group();

  const width = 4200;
  const depth = 1800;
  const segX = 280;
  const segZ = 220;

  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  // Shift Z north so [-1520 .. +280] spans the vast far storm plain through the foreground sanctuary ridge (+70)
  geo.translate(0, 0, -620);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const colWheatSoil = new THREE.Color('#6b5228');
  const colGoldenLoam = new THREE.Color('#8a6832');
  const colMeadow = new THREE.Color('#3e4e2a');
  const colRoad = new THREE.Color('#5a4633');
  const colStreamBed = new THREE.Color('#283238');
  const colFarHill = new THREE.Color('#2d372b');
  const colRidgeStone = new THREE.Color('#5c5549');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    const n = fbm2D(x * 0.045 + 2.1, z * 0.045 - 6.3, 3);
    const roadDist = Math.abs(x - roadCenterX(z));
    const streamDist = Math.abs(x - streamCenterX(z));

    // Base agricultural golden soil / pasture blend
    tmp.copy(colWheatSoil).lerp(colGoldenLoam, n);

    // Meadow patches near village & creek
    const villageDist = Math.hypot(x - 4, z + 68);
    const meadowMask =
      smoothstep(42, 16, villageDist) * 0.75 +
      smoothstep(18, 5, streamDist) * 0.65;
    tmp.lerp(colMeadow, Math.min(1, meadowMask));

    // Far hills cooler olive-slate tone
    const farMask = smoothstep(-115, -210, z);
    tmp.lerp(colFarHill, farMask * 0.85);

    // Sanctuary ridge stony grass outcrop
    const sanctuaryDist = Math.hypot(x - 1.5, z - 44);
    const sanctuaryMask = smoothstep(16, 4, sanctuaryDist);
    tmp.lerp(colRidgeStone, sanctuaryMask * 0.6);

    // Dirt lane
    const roadMask = 1.0 - smoothstep(1.5, 3.2, roadDist);
    tmp.lerp(colRoad, roadMask * (1.0 - farMask));

    // Stream bed
    const bedMask = 1.0 - smoothstep(1.4, 3.8, streamDist);
    tmp.lerp(colStreamBed, bedMask * (1.0 - smoothstep(15, 40, z)));

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04
  });

  // Inject cloud shadow & storm wetness darkening on the valley floor while keeping sanctuary ridge dry!
  const customUniforms = {
    uTime: { value: 0 },
    uStormCenter: { value: new THREE.Vector2(-240, -120) },
    uStormPresence: { value: 0 },
    uEyeFactor: { value: 0 },
    uWetness: { value: 0 }
  };

  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = customUniforms.uTime;
    shader.uniforms.uStormCenter = customUniforms.uStormCenter;
    shader.uniforms.uStormPresence = customUniforms.uStormPresence;
    shader.uniforms.uEyeFactor = customUniforms.uEyeFactor;
    shader.uniforms.uWetness = customUniforms.uWetness;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPosTerrain;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWorldPosTerrain = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vWorldPosTerrain;
         uniform float uTime;
         uniform vec2 uStormCenter;
         uniform float uStormPresence;
         uniform float uEyeFactor;
         uniform float uWetness;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Rolling cloud-shadow waves sweeping across the valley floor
         float cloudWave = sin(vWorldPosTerrain.x * 0.025 - uTime * 0.45) * cos(vWorldPosTerrain.z * 0.022 + uTime * 0.25);
         float shadowBand = 0.88 + 0.12 * cloudWave;

         // Supercell shadow footprint + bright golden Eye spotlight inside Act IV!
         float distToStorm = length(vWorldPosTerrain.xz - uStormCenter);
         float stormShadow = mix(1.0, 0.42, uStormPresence * smoothstep(260.0, 40.0, distToStorm));
         float eyeSpotlight = smoothstep(135.0, 22.0, length(vWorldPosTerrain.xz - vec2(0.0, -48.0))) * uEyeFactor;
         float totalShade = mix(shadowBand * stormShadow, 1.18, eyeSpotlight);

         // Keep the bystander's foreground sanctuary ridge (z > 28) untouched & dry
         float valleyWet = uWetness * smoothstep(32.0, 5.0, vWorldPosTerrain.z);
         diffuseColor.rgb *= totalShade * mix(1.0, 0.74, valleyWet);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         float valleyWetR = uWetness * smoothstep(32.0, 5.0, vWorldPosTerrain.z);
         roughnessFactor = mix(roughnessFactor, 0.34, valleyWetR);`
      );
  };

  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Shimmering meadow stream ribbon winding along streamCenterX(z)
  const streamMesh = buildMeadowStream();
  group.add(streamMesh.mesh);

  let wetnessAccum = 0;

  return {
    group,
    update(state, elapsed, dt) {
      customUniforms.uTime.value = elapsed;
      customUniforms.uStormCenter.value.set(state.stormCenterX, state.stormCenterZ);
      customUniforms.uStormPresence.value = state.stormPresence;
      customUniforms.uEyeFactor.value = state.eyeFactor;

      // Rain wets the valley floor and persists into Act V for petrichor sunset reflections, then dries at loop reset
      if (state.rainIntensity > 0.1) {
        wetnessAccum = Math.min(1, wetnessAccum + dt * 0.14);
      } else if (state.t < 0.12) {
        wetnessAccum = lerp(wetnessAccum, 0, dt * 1.5);
      } else {
        wetnessAccum = Math.max(0, wetnessAccum - dt * 0.012);
      }
      customUniforms.uWetness.value = wetnessAccum;

      streamMesh.update(state, elapsed);
    }
  };
}

function buildMeadowStream() {
  const segsZ = 90;
  const zStart = 18;
  const zEnd = -145;
  const halfWidth = 2.4;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segsZ; i++) {
    const v = i / segsZ;
    const z = lerp(zStart, zEnd, v);
    const cx = streamCenterX(z);
    const centerH = getTerrainHeight(cx, z) + 0.38;

    positions.push(cx - halfWidth, centerH, z);
    positions.push(cx + halfWidth, centerH, z);
    uvs.push(0, v * 18);
    uvs.push(1, v * 18);

    if (i < segsZ) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const uniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color('#f09c52') },
    uSunColor: { value: new THREE.Color('#ffb86c') },
    uWind: { value: 0.25 }
  };

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSkyColor;
      uniform vec3 uSunColor;
      uniform float uWind;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        float edgeFade = sin(vUv.x * 3.14159);
        float ripple = sin(vUv.y * 9.0 - uTime * (2.2 + uWind * 4.0) + sin(vUv.x * 8.0)) * 0.5 + 0.5;
        float ripple2 = cos(vUv.y * 15.0 + uTime * 1.7 - vUv.x * 6.0) * 0.5 + 0.5;
        float spec = pow(ripple * ripple2, 4.0);

        vec3 deepWater = vec3(0.06, 0.10, 0.14);
        vec3 col = mix(deepWater, uSkyColor * 0.85, 0.52);
        col += uSunColor * spec * 0.65;

        // Distance fade
        float distFade = smoothstep(-145.0, -105.0, vWorldPos.z) * smoothstep(18.0, 6.0, vWorldPos.z);
        gl_FragColor = vec4(col, edgeFade * 0.82 * distFade);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  return {
    mesh,
    update(state, elapsed) {
      uniforms.uTime.value = elapsed;
      uniforms.uSkyColor.value.copy(state.horizonColor);
      uniforms.uSunColor.value.copy(state.sunColor);
      uniforms.uWind.value = state.windStrength;
    }
  };
}
