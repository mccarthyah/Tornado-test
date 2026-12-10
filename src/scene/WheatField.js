import * as THREE from 'three';
import {
  createRng,
  fbm2D,
  getTerrainHeight,
  roadCenterX,
  streamCenterX
} from '../utils/math.js';

/**
 * High-density GPU-instanced golden wheat fields (~72,000 crossed stalk clusters = ~144,000 wheat cards).
 * Features:
 * - Rolling traveling wind-gust waves across the hillsides
 * - Outflow storm surges flattening the far fields while gentle sanctuary breeze brushes near the bystander
 * - Subsurface golden backlight scattering toward the early-evening sun
 * - Lightning flash specular glint
 */
export function createWheatFields(textures) {
  const rng = createRng(202612);
  const maxClusters = 65000;

  // Build a crossed-card wheat geometry (2 perpendicular curved planes per instance) so stalks look full from any angle
  const baseGeo = buildCrossedWheatGeometry();
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;
  instGeo.attributes.normal = baseGeo.attributes.normal;

  const offsets = new Float32Array(maxClusters * 3);
  const scalesAndRot = new Float32Array(maxClusters * 4); // x: scaleXZ, y: scaleY, z: rotY, w: colorTint

  let count = 0;

  // Distribute richly in foreground near camera/bystander and across the valley fields
  for (let attempt = 0; attempt < maxClusters * 2.1 && count < maxClusters; attempt++) {
    // Bias sampling so foreground & mid-valley are super lush while wide fields still stretch far
    const u = rng();
    let x, z;
    if (u < 0.42) {
      // Foreground slopes right below & around the sanctuary ridge (z: +8 .. +46, x: -58 .. +58)
      x = (rng() - 0.5) * 116;
      z = 8 + rng() * 39;
    } else if (u < 0.84) {
      // Main valley wheat sea (z: -56 .. +10, x: -135 .. +135)
      x = (rng() - 0.5) * 270;
      z = -56 + rng() * 66;
    } else {
      // Far fields flanking the village (z: -108 .. -54, x: -175 .. +175)
      x = (rng() - 0.5) * 350;
      z = -108 + rng() * 54;
    }

    // Keep dirt road clear
    const dRoad = Math.abs(x - roadCenterX(z));
    if (dRoad < 2.5 + rng() * 0.8) continue;

    // Keep stream & green banks clear
    const dStream = Math.abs(x - streamCenterX(z));
    if (dStream < 5.2 + rng() * 2.2) continue;

    // Keep rocky bystander promontory pad clear right at (2.1, 43.0) so bystander's boots & stone ledge read cleanly
    const dPad = Math.hypot(x - 2.1, z - 43.2);
    if (dPad < 3.1) continue;

    // Keep village core clear (cottages & green commons around x: -18..+22, z: -54..-88)
    if (x > -24 && x < 24 && z < -50 && z > -92) {
      const villageNoise = fbm2D(x * 0.08, z * 0.08, 2);
      if (villageNoise > 0.25) continue;
    }

    // Agricultural field hedgerow breaks so fields look like real tended European/pastoral parcels
    const parcelCheck = Math.sin(x * 0.052 + 0.4) * Math.cos(z * 0.048 - 0.2);
    if (Math.abs(parcelCheck) < 0.032 && z < 18) continue;

    const y = getTerrainHeight(x, z);

    offsets[count * 3] = x;
    offsets[count * 3 + 1] = y - 0.06;
    offsets[count * 3 + 2] = z;

    const patchVariation = fbm2D(x * 0.04 + 7.7, z * 0.04 - 3.1, 3);
    const heightScale = 0.82 + patchVariation * 0.52 + rng() * 0.22;
    const widthScale = 0.85 + rng() * 0.4;
    const rotY = rng() * Math.PI * 2;
    const goldTint = 0.75 + patchVariation * 0.35 + (rng() - 0.5) * 0.15;

    scalesAndRot[count * 4] = widthScale;
    scalesAndRot[count * 4 + 1] = heightScale;
    scalesAndRot[count * 4 + 2] = rotY;
    scalesAndRot[count * 4 + 3] = goldTint;

    count++;
  }

  instGeo.setAttribute(
    'aOffset',
    new THREE.InstancedBufferAttribute(offsets.subarray(0, count * 3), 3)
  );
  instGeo.setAttribute(
    'aInstance',
    new THREE.InstancedBufferAttribute(scalesAndRot.subarray(0, count * 4), 4)
  );
  instGeo.instanceCount = count;
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, -30), 340);

  const uniforms = {
    uMap: { value: textures.wheatBlade },
    uTime: { value: 0 },
    uWindStrength: { value: 0.25 },
    uWindDir: { value: new THREE.Vector2(0.88, 0.46).normalize() },
    uSunDir: { value: new THREE.Vector3(-0.9, 0.18, -0.35).normalize() },
    uSunColor: { value: new THREE.Color('#ffb86c') },
    uSkyColor: { value: new THREE.Color('#203b66') },
    uFogColor: { value: new THREE.Color('#d69c6a') },
    uFogDensity: { value: 0.002 },
    uSunIntensity: { value: 2.5 },
    uAmbientIntensity: { value: 0.65 },
    uStormPresence: { value: 0 },
    uEyeFactor: { value: 0 },
    uLightningFlash: { value: 0 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    alphaTest: 0.32,
    transparent: false,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aInstance;

      uniform float uTime;
      uniform float uWindStrength;
      uniform vec2 uWindDir;
      uniform float uEyeFactor;

      varying vec2 vUv;
      varying float vTint;
      varying float vGust;
      varying vec3 vWorldPos;
      varying float vHeightRatio;

      void main() {
        vUv = uv;
        vTint = aInstance.w;
        vHeightRatio = clamp(position.y / 1.35, 0.0, 1.0);

        // Rotate local blade around Y
        float c = cos(aInstance.z);
        float s = sin(aInstance.z);
        vec3 local = position;
        local.xz *= aInstance.x;
        local.y *= aInstance.y;

        vec3 rotated = vec3(
          local.x * c - local.z * s,
          local.y,
          local.x * s + local.z * c
        );

        vec3 worldBase = aOffset;

        // Traveling wind-gust waves across the valley!
        // Foreground sanctuary ridge (z > 34) experiences gentler, noble gusts while the valley below surges dramatically
        float ridgeCalm = mix(1.0, 0.58, smoothstep(26.0, 45.0, worldBase.z));
        float wavePhase = dot(worldBase.xz, uWindDir) * 0.075 - uTime * (1.8 + uWindStrength * 3.4);
        float macroGust = sin(wavePhase) * 0.5 + 0.5;
        float microFlutter = sin(uTime * (5.5 + uWindStrength * 5.0) + worldBase.x * 1.7 + worldBase.z * 2.1);

        float bendFactor = pow(vHeightRatio, 1.75);
        float totalWind = uWindStrength * ridgeCalm * (0.55 + 0.72 * macroGust) + microFlutter * 0.045 * uWindStrength;

        // Inside the Eye (Act IV), wind relaxes into a mystical slow breathing sway
        totalWind = mix(totalWind, 0.14 + 0.06 * sin(uTime * 1.1 + worldBase.x * 0.08), uEyeFactor * 0.82);

        vGust = clamp(macroGust * uWindStrength, 0.0, 1.0);

        vec2 swayOffset = uWindDir * totalWind * bendFactor * 0.92;
        // Conserve stalk length by dipping Y slightly when bent deeply
        float yDip = length(swayOffset) * 0.28 * bendFactor;

        vec3 finalPos = worldBase + rotated;
        finalPos.xz += swayOffset;
        finalPos.y -= yDip;

        vWorldPos = finalPos;
        gl_Position = projectionMatrix * viewMatrix * vec4(finalPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uSunIntensity;
      uniform float uAmbientIntensity;
      uniform float uStormPresence;
      uniform float uEyeFactor;
      uniform float uLightningFlash;

      varying vec2 vUv;
      varying float vTint;
      varying float vGust;
      varying vec3 vWorldPos;
      varying float vHeightRatio;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.34) discard;

        // Rich ripe wheat palette from earthy golden base to luminous amber ear
        vec3 baseGold = tex.rgb * mix(vec3(0.82, 0.68, 0.36), vec3(1.12, 0.96, 0.62), vTint * 0.65);
        // Root ambient occlusion
        float ao = mix(0.36, 1.08, smoothstep(0.0, 0.75, vHeightRatio));

        // View & translucency subsurface scattering when looking toward the low evening sun!
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float backLight = pow( clamp(dot(viewDir, -uSunDir), 0.0, 1.0), 3.2 );
        float tipMask = smoothstep(0.25, 0.95, vHeightRatio);

        // Gust shimmer: bent wheat stalks catch specular sky/sun sheen like ripples on silk
        float gustShimmer = vGust * tipMask * 0.34;

        // Overhead Eye cathedral spotlight on the valley center in Act IV
        float eyeSpot = smoothstep(130.0, 18.0, length(vWorldPos.xz - vec2(0.0, -42.0))) * uEyeFactor;

        vec3 directLight = uSunColor * (uSunIntensity * (0.42 + 0.58 * tipMask) + backLight * uSunIntensity * 0.72);
        vec3 ambientLight = mix(uSkyColor, vec3(0.55, 0.48, 0.38), 0.45) * uAmbientIntensity * 1.35;
        vec3 eyeLight = vec3(1.0, 0.88, 0.66) * eyeSpot * 0.95;
        vec3 flashLight = vec3(0.68, 0.82, 1.0) * uLightningFlash * tipMask * 0.75;

        vec3 litColor = baseGold * ao * (directLight * 0.38 + ambientLight + eyeLight) +
                        uSunColor * gustShimmer * (0.28 + uSunIntensity * 0.18) +
                        flashLight * 0.35;

        // Exponential squared fog matching scene.fog
        float dist = length(vWorldPos - cameraPosition);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        litColor = mix(litColor, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(litColor, 1.0);
      }
    `
  });

  const rootGroup = new THREE.Group();
  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.frustumCulled = false;
  rootGroup.add(mesh);

  // Add 8,500 GPU-instanced Wildflower & Meadow Fescue Clusters (field poppies, daisies & cornflowers)
  // along road verges, stream banks, and the foreground sanctuary ridge!
  const wildflowerMesh = buildWildflowerVerges(textures.wildflowerCluster, uniforms);
  if (wildflowerMesh) rootGroup.add(wildflowerMesh);

  return {
    mesh: rootGroup,
    count,
    update(state, elapsed, lightningFlash) {
      uniforms.uTime.value = elapsed;
      uniforms.uWindStrength.value = state.windStrength;

      // Outflow wind shifts subtly from W-to-E as the storm passes across the valley
      const angle = 0.25 - state.t * 0.45;
      uniforms.uWindDir.value.set(Math.cos(angle), Math.sin(angle)).normalize();

      const elevRad = THREE.MathUtils.degToRad(state.sunElevationDeg);
      const azimRad = THREE.MathUtils.degToRad(state.sunAzimuthDeg);
      uniforms.uSunDir.value
        .set(
          Math.cos(elevRad) * Math.sin(azimRad),
          Math.sin(elevRad),
          Math.cos(elevRad) * Math.cos(azimRad)
        )
        .normalize();

      uniforms.uSunColor.value.copy(state.sunColor);
      uniforms.uSkyColor.value.copy(state.zenithColor);
      uniforms.uFogColor.value.copy(state.fogColor);
      uniforms.uFogDensity.value = state.fogDensity;
      uniforms.uSunIntensity.value = state.sunIntensity;
      uniforms.uAmbientIntensity.value = state.ambientIntensity;
      uniforms.uStormPresence.value = state.stormPresence;
      uniforms.uEyeFactor.value = state.eyeFactor;
      uniforms.uLightningFlash.value = lightningFlash;
    }
  };
}

function buildWildflowerVerges(flowerTex, sharedUniforms) {
  if (!flowerTex) return null;
  const rng = createRng(55029);
  const maxFlowers = 8500;
  const baseGeo = buildCrossedCardGeometry(0.46, 0.72, 3);

  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;
  instGeo.attributes.normal = baseGeo.attributes.normal;

  const offsets = new Float32Array(maxFlowers * 3);
  const scalesAndRot = new Float32Array(maxFlowers * 4);
  let placed = 0;

  for (let i = 0; i < maxFlowers * 2.5 && placed < maxFlowers; i++) {
    const mode = rng();
    let x, z;
    if (mode < 0.42) {
      // Winding dirt-lane verges from foreground ridge (+46) down to village (-55)
      z = -55 + rng() * 101;
      const side = rng() > 0.5 ? 1 : -1;
      x = roadCenterX(z) + side * (2.1 + rng() * 2.4);
    } else if (mode < 0.78) {
      // Lush meadow stream banks
      z = -105 + rng() * 122;
      const side = rng() > 0.5 ? 1 : -1;
      x = streamCenterX(z) + side * (2.7 + rng() * 4.4);
    } else {
      // Foreground sanctuary ridge grassy slopes around the bystander (leaving stone pad clear)
      x = (rng() - 0.5) * 44;
      z = 30 + rng() * 18;
      if (Math.hypot(x - 2.1, z - 43.2) < 3.2) continue;
    }

    const y = getTerrainHeight(x, z);
    offsets[placed * 3] = x;
    offsets[placed * 3 + 1] = y - 0.05;
    offsets[placed * 3 + 2] = z;

    scalesAndRot[placed * 4] = 0.8 + rng() * 0.55;
    scalesAndRot[placed * 4 + 1] = 0.75 + rng() * 0.55;
    scalesAndRot[placed * 4 + 2] = rng() * Math.PI * 2;
    scalesAndRot[placed * 4 + 3] = 0.85 + rng() * 0.30;
    placed++;
  }

  instGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets.subarray(0, placed * 3), 3));
  instGeo.setAttribute('aInstance', new THREE.InstancedBufferAttribute(scalesAndRot.subarray(0, placed * 4), 4));
  instGeo.instanceCount = placed;
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, -20), 320);

  const flowerUniforms = {
    ...sharedUniforms,
    uMap: { value: flowerTex }
  };

  const flowerMat = new THREE.ShaderMaterial({
    uniforms: flowerUniforms,
    side: THREE.DoubleSide,
    alphaTest: 0.30,
    transparent: false,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute vec4 aInstance;
      uniform float uTime;
      uniform float uWindStrength;
      uniform vec2 uWindDir;
      uniform float uEyeFactor;
      varying vec2 vUv;
      varying float vTint;
      varying vec3 vWorldPos;
      varying float vHeightRatio;

      void main() {
        vUv = uv;
        vTint = aInstance.w;
        vHeightRatio = clamp(position.y / 0.72, 0.0, 1.0);

        float c = cos(aInstance.z);
        float s = sin(aInstance.z);
        vec3 local = position;
        local.xz *= aInstance.x;
        local.y *= aInstance.y;

        vec3 rotated = vec3(local.x * c - local.z * s, local.y, local.x * s + local.z * c);
        vec3 worldBase = aOffset;

        float ridgeCalm = mix(1.0, 0.58, smoothstep(26.0, 45.0, worldBase.z));
        float wavePhase = dot(worldBase.xz, uWindDir) * 0.08 - uTime * (2.0 + uWindStrength * 3.4);
        float gust = sin(wavePhase) * 0.5 + 0.5;
        float bend = pow(vHeightRatio, 1.65) * uWindStrength * ridgeCalm * (0.45 + 0.65 * gust);
        bend = mix(bend, 0.08 * pow(vHeightRatio, 1.65), uEyeFactor * 0.8);

        vec3 finalPos = worldBase + rotated;
        finalPos.xz += uWindDir * bend * 0.52;
        finalPos.y -= bend * 0.12;
        vWorldPos = finalPos;
        gl_Position = projectionMatrix * viewMatrix * vec4(finalPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uSunIntensity;
      uniform float uAmbientIntensity;
      uniform float uLightningFlash;
      varying vec2 vUv;
      varying float vTint;
      varying vec3 vWorldPos;
      varying float vHeightRatio;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.32) discard;

        float ao = mix(0.42, 1.06, smoothstep(0.0, 0.75, vHeightRatio));
        vec3 viewDir = normalize(vWorldPos - cameraPosition);
        float backLight = pow(clamp(dot(viewDir, -uSunDir), 0.0, 1.0), 2.8);

        vec3 direct = uSunColor * (uSunIntensity * 0.42 + backLight * uSunIntensity * 0.55 * vHeightRatio);
        vec3 amb = mix(uSkyColor, vec3(0.50, 0.46, 0.36), 0.4) * uAmbientIntensity * 1.4;
        vec3 lit = tex.rgb * vTint * ao * (direct + amb) + vec3(0.68, 0.82, 1.0) * uLightningFlash * 0.35;

        float dist = length(vWorldPos - cameraPosition);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        lit = mix(lit, uFogColor, clamp(fogFactor, 0.0, 1.0));
        gl_FragColor = vec4(lit, 1.0);
      }
    `
  });

  const m = new THREE.Mesh(instGeo, flowerMat);
  m.frustumCulled = false;
  return m;
}

function buildCrossedWheatGeometry() {
  return buildCrossedCardGeometry(0.36, 1.36, 4);
}

function buildCrossedCardGeometry(width, height, segsY) {
  const positions = [];
  const uvs = [];
  const normals = [];
  const indices = [];

  const angles = [0, Math.PI * 0.5];

  angles.forEach((ang, planeIdx) => {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const baseVertex = planeIdx * (segsY + 1) * 2;

    for (let yIdx = 0; yIdx <= segsY; yIdx++) {
      const v = yIdx / segsY;
      const y = v * height;
      const arch = v * v * (height * 0.085);

      for (let xIdx = 0; xIdx < 2; xIdx++) {
        const u = xIdx;
        const lx = (u - 0.5) * width;
        const rx = lx * c + arch * s;
        const rz = -lx * s + arch * c;

        positions.push(rx, y, rz);
        uvs.push(u, v);
        normals.push(0, 1, 0);
      }

      if (yIdx < segsY) {
        const row = baseVertex + yIdx * 2;
        indices.push(row, row + 1, row + 2);
        indices.push(row + 1, row + 3, row + 2);
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}
