import * as THREE from 'three';
import { createRng, getTerrainHeight, lerp, clamp } from '../utils/math.js';

/**
 * Builds the entire massive Supercell Storm & Overhead Eye Cathedral:
 * 1. Rotating Multi-Tiered Supercell Cloud Amphitheater (2,100 volumetric lit cloud billboards arranged in
 *    curved shelf-cloud bands, boiling cumulonimbus eyewall stadium, and sweeping anvil canopy).
 *    Crucially, it has a sculpted 135m-radius hollow EYE at its center so when the storm center passes
 *    overhead in Act IV, the bystander & camera stand directly inside a towering, slowly rotating
 *    stadium of golden-rimmed storm clouds with clear twilight stars above!
 * 2. Volumetric God-Ray Shafts pouring down through the Eye and post-storm clearing breaks.
 * 3. Distant Mesocyclone Tornado Funnel + Ground Dust-Ring & Debris Swirl tracking across the far plain
 *    (z ~ -118), visually dramatic yet safely far beyond the village and sanctuary ridge.
 * 4. Procedural Branching 3D Lightning Bolts + Intra-Cloud Sheet Flashes (triggering synchronized thunder callbacks).
 * 5. GPU Rain Streak Particle Curtain (22,000 wind-slanted rain streaks across the valley).
 * 6. Post-Storm Valley Mist & Starling Murmuration Flock.
 */
export function createStormSystem(textures, onLightningStrike) {
  const root = new THREE.Group();
  const rng = createRng(551903);

  // 1. Volumetric Rotating Supercell Eyewall & Shelf Cloud Amphitheater
  const cloudSystem = buildSupercellClouds(textures.cloudPuff, rng);
  root.add(cloudSystem.mesh);

  // 2. Cathedral God-Rays (Act IV Eye shafts + Act V clearing sunset beams)
  const godRays = buildGodRays();
  root.add(godRays.group);

  // 3. Far-Plain Tornado Vortex Funnel & Swirling Dust Collar
  const vortex = buildTornadoVortex(textures.cloudPuff, rng);
  root.add(vortex.group);

  // 4. Branching 3D Lightning Bolts + Cloud Illumination Point Light
  const lightning = buildLightningSystem(textures.lightningBolt, rng, onLightningStrike);
  root.add(lightning.group);

  // 5. GPU Wind-Slanted Rain Curtain
  const rain = buildRainSystem(textures.rainStreak, rng);
  root.add(rain.mesh);

  // 6. Post-Storm Valley Petrichor Mist + Evening Swallow/Starling Flock
  const mistAndBirds = buildMistAndBirds(textures.cloudPuff, rng);
  root.add(mistAndBirds.group);

  return {
    group: root,
    getLightningFlash: () => lightning.getFlashIntensity(),
    update(state, elapsed, dt, camera) {
      const flash = lightning.update(state, elapsed, dt);
      cloudSystem.update(state, elapsed, flash, camera);
      godRays.update(state, elapsed, camera);
      vortex.update(state, elapsed, dt, flash);
      rain.update(state, elapsed, camera);
      mistAndBirds.update(state, elapsed);
    }
  };
}

/**
 * Instanced camera-facing volumetric cloud puffs arranged around the supercell's center.
 * Forms:
 * - Outer Leading Shelf / Arcus Collar (low, menacing striated wedge)
 * - Towering Sloped Eyewall Stadium (sloping outward with altitude like a real hurricane/supercell eye!)
 * - High Stratospheric Anvil Canopy
 */
function buildSupercellClouds(cloudTex, rng) {
  const count = 1950;
  const baseGeo = new THREE.PlaneGeometry(1, 1);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;

  // Per-instance polar coordinates around storm center:
  // aPolar: (radius, altitudeY, baseAngle, angularSpeed)
  // aStyle: (scale, shadeBias, rotZ, tierType)
  const polar = new Float32Array(count * 4);
  const style = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const u = i / count;
    let radius, altY, angle, angSpeed, size, shade, tier;

    if (u < 0.48) {
      // Tier 0: Sloped Towering Eyewall Stadium (forms the dramatic circular cathedral wall in Act IV!)
      const hFrac = rng();
      altY = 82 + hFrac * 135; // High 82m cloud deck up to 217m towering wall so full funnel below 80m is unobstructed!
      // Stadium flare: inner radius widens from ~96m at cloud base to ~168m at top
      radius = 96 + hFrac * 74 + (rng() - 0.5) * 26;
      angle = rng() * Math.PI * 2;
      angSpeed = 0.085 + (1.0 - hFrac) * 0.065;
      size = 46 + hFrac * 48 + rng() * 24;
      shade = 0.25 + hFrac * 0.75; // Dark bruised base, sunlit ivory/gold upper stadium rim!
      tier = 0.0;
    } else if (u < 0.78) {
      // Tier 1: Outer Turbulent Feeder Bands & Menacing Arcus Shelf Wall (elevated cleanly at 76m+ ceiling!)
      const bandIdx = i % 3;
      const spiralProg = rng();
      angle = (bandIdx * Math.PI * 2) / 3 + spiralProg * 2.4 + (rng() - 0.5) * 0.45;
      radius = 135 + spiralProg * 215 + (rng() - 0.5) * 35;
      altY = 76 + spiralProg * 42 + rng() * 22;
      angSpeed = 0.055;
      size = 54 + rng() * 44;
      shade = 0.12 + ((altY - 60) / 110) * 0.45;
      tier = 1.0;
    } else {
      // Tier 2: Vast High Anvil Canopy (leaves central r < 118m open for the clear Eye!)
      radius = 128 + rng() * 290;
      altY = 142 + rng() * 68;
      angle = rng() * Math.PI * 2;
      angSpeed = 0.032;
      size = 95 + rng() * 75;
      shade = 0.58 + rng() * 0.42;
      tier = 2.0;
    }

    polar[i * 4] = radius;
    polar[i * 4 + 1] = altY;
    polar[i * 4 + 2] = angle;
    polar[i * 4 + 3] = angSpeed;

    style[i * 4] = size;
    style[i * 4 + 1] = shade;
    style[i * 4 + 2] = rng() * Math.PI * 2;
    style[i * 4 + 3] = tier;
  }

  instGeo.setAttribute('aPolar', new THREE.InstancedBufferAttribute(polar, 4));
  instGeo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(style, 4));
  instGeo.instanceCount = count;
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 80, -60), 950);

  const uniforms = {
    uMap: { value: cloudTex },
    uTime: { value: 0 },
    uStormCenter: { value: new THREE.Vector3(-250, 0, -140) },
    uFunnelPos: { value: new THREE.Vector2(-108, -108) },
    uFunnelVis: { value: 0 },
    uEyeFactor: { value: 0 },
    uStormPresence: { value: 0 },
    uClearingGlow: { value: 0 },
    uSunColor: { value: new THREE.Color('#ffb86c') },
    uHorizonColor: { value: new THREE.Color('#f09c52') },
    uLightningFlash: { value: 0 },
    uLightningPos: { value: new THREE.Vector3(0, 50, -100) }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 aPolar;
      attribute vec4 aStyle;

      uniform float uTime;
      uniform vec3 uStormCenter;
      uniform float uEyeFactor;

      varying vec2 vUv;
      varying float vShade;
      varying float vTier;
      varying vec3 vWorldPos;
      varying float vEyeRim;

      void main() {
        vUv = uv;
        vShade = aStyle.y;
        vTier = aStyle.w;

        // Cyclonic rotation around the supercell's vertical axis
        float ang = aPolar.z + uTime * aPolar.w;
        // During Act IV (Inside the Eye), ensure the inner eye stadium is crystal clear & well-defined
        float eyeExpand = 1.0 + uEyeFactor * 0.14;
        float rad = aPolar.x * eyeExpand;

        vec3 centerWorld = vec3(
          uStormCenter.x + cos(ang) * rad,
          aPolar.y + sin(uTime * 0.4 + aPolar.z * 3.0) * 1.8,
          uStormCenter.z + sin(ang) * rad * 0.88
        );

        // Camera-facing billboard with subtle slow Z-roll
        float roll = aStyle.z + uTime * 0.03 * (aStyle.w == 0.0 ? 1.0 : -0.6);
        float cr = cos(roll);
        float sr = sin(roll);
        vec2 rolled = vec2(
          position.x * cr - position.y * sr,
          position.x * sr + position.y * cr
        ) * aStyle.x;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = centerWorld + camRight * rolled.x + camUp * rolled.y;
        vWorldPos = worldPos;
        vEyeRim = smoothstep(165.0, 95.0, aPolar.x) * smoothstep(45.0, 145.0, aPolar.y);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec2 uFunnelPos;
      uniform float uFunnelVis;
      uniform float uEyeFactor;
      uniform float uStormPresence;
      uniform float uClearingGlow;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform float uLightningFlash;
      uniform vec3 uLightningPos;

      varying vec2 vUv;
      varying float vShade;
      varying float vTier;
      varying vec3 vWorldPos;
      varying float vEyeRim;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.02) discard;

        // Deep indigo-charcoal storm underbelly -> slate-teal mesocyclone mid -> warm amber/ivory sunlit crown
        vec3 darkBase = vec3(0.038, 0.050, 0.074);
        vec3 tealCore = vec3(0.075, 0.125, 0.155);
        vec3 crownLit = mix(vec3(0.62, 0.66, 0.74), uSunColor * 1.12, 0.65);

        float verticalGrad = clamp(vShade * 0.82 + vUv.y * 0.28, 0.0, 1.0);
        vec3 col = mix(darkBase, tealCore, smoothstep(0.05, 0.45, verticalGrad));
        col = mix(col, crownLit, smoothstep(0.42, 0.96, verticalGrad));

        // Golden silver-lining along the inner cathedral Eye rim in Act IV!
        vec3 eyeGold = vec3(1.0, 0.80, 0.48);
        col += eyeGold * vEyeRim * uEyeFactor * 0.52 * tex.r;

        // Post-storm warm sunset salmon/gold wash on receding eastern clouds
        col = mix(col, uHorizonColor * 1.15, uClearingGlow * 0.42 * verticalGrad);

        // Localized intra-cloud lightning glow!
        float dLight = length(vWorldPos - uLightningPos);
        float localFlash = exp(-dLight * 0.0085) * uLightningFlash;
        col += vec3(0.65, 0.82, 1.0) * (localFlash * 1.65 + uLightningFlash * 0.18);

        // Soft distance & base opacity, plus clean sightline window below cloud deck (y < 68m) around the funnel!
        float dist = length(vWorldPos - cameraPosition);
        float distAlpha = smoothstep(780.0, 420.0, dist) * 0.55 + 0.45;
        float funnelClear = mix(
          1.0,
          smoothstep(52.0, 74.0, vWorldPos.y),
          uFunnelVis * smoothstep(85.0, 32.0, length(vWorldPos.xz - uFunnelPos))
        );
        float alpha = tex.a * 0.44 * distAlpha * funnelClear * (0.38 + uStormPresence * 0.62 + uClearingGlow * 0.25);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.82));
      }
    `
  });

  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  return {
    mesh,
    update(state, elapsed, lightningInfo) {
      uniforms.uTime.value = elapsed;
      uniforms.uStormCenter.value.set(state.stormCenterX, 0, state.stormCenterZ);
      uniforms.uFunnelPos.value.set(state.funnelX, state.funnelZ);
      uniforms.uFunnelVis.value = state.funnelVisibility;
      uniforms.uEyeFactor.value = state.eyeFactor;
      uniforms.uStormPresence.value = state.stormPresence;
      uniforms.uClearingGlow.value = state.clearingGlow;
      uniforms.uSunColor.value.copy(state.sunColor);
      uniforms.uHorizonColor.value.copy(state.horizonColor);
      uniforms.uLightningFlash.value = lightningInfo.intensity;
      uniforms.uLightningPos.value.copy(lightningInfo.position);
    }
  };
}

/**
 * Volumetric Sunbeam / Crepuscular Shafts:
 * - Pour down through the open Eye Stadium onto Hollow Vale during Act IV
 * - Fan out from the low western sun during Act V clearing
 */
function buildGodRays() {
  const group = new THREE.Group();
  const shafts = [];

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uColor: { value: new THREE.Color('#ffe2a8') }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      void main() {
        // Soft edge fresnel so cone edges never look hard
        float edgeSoft = pow(abs(dot(vNormalView, vViewDir)), 1.7);
        float verticalFade = sin(vUv.y * 3.14159) * smoothstep(0.0, 0.28, vUv.y);
        float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.84 + uTime * 0.7);
        float alpha = edgeSoft * verticalFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

  const shaftSpecs = [
    { x: -16, z: -48, rTop: 9, rBot: 34, h: 155, tiltZ: -0.22, tiltX: 0.08 },
    { x: 8, z: -64, rTop: 12, rBot: 42, h: 160, tiltZ: -0.18, tiltX: 0.04 },
    { x: 24, z: -38, rTop: 7, rBot: 26, h: 148, tiltZ: -0.25, tiltX: 0.1 },
    { x: -34, z: -72, rTop: 10, rBot: 36, h: 158, tiltZ: -0.20, tiltX: 0.05 }
  ];

  for (const s of shaftSpecs) {
    const geo = new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 20, 1, true);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(s.x, s.h * 0.46, s.z);
    m.rotation.z = s.tiltZ;
    m.rotation.x = s.tiltX;
    m.renderOrder = 3;
    group.add(m);
    shafts.push(m);
  }

  return {
    group,
    update(state, elapsed) {
      uniforms.uTime.value = elapsed;
      const strength = state.eyeFactor * 0.13 + state.clearingGlow * 0.095;
      uniforms.uOpacity.value = strength;
      uniforms.uColor.value.copy(state.sunColor).lerp(new THREE.Color('#fff2d2'), state.eyeFactor * 0.45);
      group.visible = strength > 0.004;
    }
  };
}

/**
 * Twisting Mesocyclone Funnel, Rotating Wall-Cloud Collar & Ground Dust Vortex on the far northern plain (z ~ -108).
 * Sculpted with a realistic curved horn profile (broad mesocyclone collar at y=74m tapering to a sinuous rope/trunk
 * touching down inside a violent ground dust-collar), rendered with crisp backlit rim-contrast so the ENTIRE funnel
 * cloud reads unmistakably from ground touchdown to cloud ceiling!
 */
function buildTornadoVortex(puffTex, rng) {
  const group = new THREE.Group();

  const radialSegs = 44;
  const heightSegs = 64;
  const height = 74;
  const funnelGeo = new THREE.CylinderGeometry(1.0, 1.0, height, radialSegs, heightSegs, true);
  funnelGeo.translate(0, height * 0.5, 0);

  // Sculpt realistic curved trumpet/horn tornado profile directly into vertex XZ radius:
  // Tight 2.4m touchdown core -> graceful 5.5m mid-trunk -> dramatic 25m flaring mesocyclone wall-cloud mouth at top!
  const pos = funnelGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const h = clamp(y / height, 0, 1);
    const flare =
      2.35 +
      Math.pow(h, 1.65) * 9.5 +
      Math.pow(Math.max(0, (h - 0.62) / 0.38), 2.2) * 15.5 +
      Math.pow(1.0 - Math.min(1.0, h / 0.14), 2.0) * 2.2; // subtle ground debris foot flare
    pos.setX(i, pos.getX(i) * flare);
    pos.setZ(i, pos.getZ(i) * flare);
  }
  funnelGeo.computeVertexNormals();

  const funnelUniforms = {
    uTime: { value: 0 },
    uVisibility: { value: 0 },
    uFlash: { value: 0 },
    uSunColor: { value: new THREE.Color('#ffb86c') },
    uHorizonColor: { value: new THREE.Color('#394b63') }
  };

  const funnelMat = new THREE.ShaderMaterial({
    uniforms: funnelUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uVisibility;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewW;

      float height_const() { return 74.0; }

      void main() {
        vUv = uv;
        float h = uv.y; // 0 at ground touchdown, 1 at wall-cloud ceiling (74m)
        vec3 p = position;

        // Funnel descends smoothly from the wall-cloud ceiling down to the valley plain as uVisibility ramps 0 -> 1
        float touchProgress = clamp(uVisibility * 1.25, 0.0, 1.0);
        p.y = mix(height_const(), p.y, touchProgress);

        // Iconic sinuous S-curve snake bend of a live tornado vortex!
        float bendX = sin(h * 4.6 - uTime * 2.1) * (5.2 * (1.0 - h * 0.65)) + cos(uTime * 0.85) * 3.0 * (1.0 - h);
        float bendZ = cos(h * 3.9 - uTime * 1.7) * (3.2 * (1.0 - h));
        p.x += bendX;
        p.z += bendZ;

        vec4 wp = modelMatrix * vec4(p, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewW = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uVisibility;
      uniform float uFlash;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewW;

      void main() {
        if (uVisibility < 0.01) discard;
        // Multi-layered helical condensation bands spiraling violently upward!
        float spiral1 = sin(vUv.x * 25.1327 + vUv.y * 28.0 - uTime * 12.5) * 0.5 + 0.5;
        float spiral2 = cos(vUv.x * 37.6991 - vUv.y * 20.0 - uTime * 17.5) * 0.5 + 0.5;
        float spiral3 = sin(vUv.x * 12.5664 + vUv.y * 12.0 - uTime * 8.0) * 0.5 + 0.5;
        float texBand = 0.52 + 0.28 * spiral1 + 0.18 * spiral2 + 0.14 * spiral3;

        float ndv = abs(dot(normalize(vNormalW), normalize(vViewW)));
        // Solid dense core with soft feathered silhouette edges
        float silhouette = smoothstep(0.04, 0.42, ndv);
        // Dramatic atmospheric silver/amber rim-backlight on the edges of the funnel cylinder so it pops against dark sky!
        float rimGlow = pow(1.0 - ndv, 2.2) * smoothstep(0.02, 0.22, ndv);

        // Keep full opacity from ground foot (0.02) all the way into the wall-cloud collar (0.97)
        float endFade = smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.92, vUv.y);

        // Earthy dust-brown base at touchdown -> dense slate-silver condensation trunk -> dark bruised mesocyclone collar
        vec3 dustFoot = vec3(0.24, 0.19, 0.15);
        vec3 midTrunk = mix(vec3(0.18, 0.22, 0.27), uHorizonColor * 0.85, 0.35);
        vec3 topCollar = vec3(0.10, 0.13, 0.18);

        vec3 baseCol = mix(dustFoot, midTrunk, smoothstep(0.0, 0.24, vUv.y));
        baseCol = mix(baseCol, topCollar, smoothstep(0.68, 1.0, vUv.y));
        baseCol *= (0.78 + 0.38 * texBand);

        // Rim backlight + lightning silhouette illumination
        baseCol += mix(vec3(0.58, 0.68, 0.80), uSunColor, 0.55) * rimGlow * 0.85;
        baseCol += vec3(0.72, 0.86, 1.0) * uFlash * (0.75 + rimGlow * 1.2);

        float alpha = silhouette * endFade * (0.78 + 0.22 * texBand) * clamp(uVisibility * 1.15, 0.0, 1.0);
        gl_FragColor = vec4(baseCol, clamp(alpha, 0.0, 0.96));
      }
    `
  });

  const funnelMesh = new THREE.Mesh(funnelGeo, funnelMat);
  funnelMesh.frustumCulled = false;
  funnelMesh.renderOrder = 3;
  group.add(funnelMesh);

  // Rotating Wall-Cloud Pedestal Ring at y=72m + Swirling Ground Dust Collar & Outer Sheath Puffs
  const debrisCount = 320;
  const debrisPos = new Float32Array(debrisCount * 3);
  const debrisParams = [];
  for (let i = 0; i < debrisCount; i++) {
    if (i < 150) {
      // Violent swirling ground dust & debris foot (y = 0.8 .. 12m)
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 3.8 + rng() * 16.5,
        height: 0.8 + rng() * 11.5,
        speed: 4.2 + rng() * 2.8,
        bendScale: 1.0
      });
    } else if (i < 240) {
      // Helical outer condensation sheath wisps spiraling up the trunk (y = 12 .. 64m)
      const h = 12.0 + rng() * 52.0;
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 3.5 + Math.pow(h / 74, 1.6) * 11.0 + rng() * 4.5,
        height: h,
        speed: 3.0 + rng() * 2.2,
        bendScale: 1.0
      });
    } else {
      // Distinct Rotating Wall-Cloud Collar where the top of the funnel joins the storm ceiling (y = 66 .. 78m)
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 16.0 + rng() * 22.0,
        height: 66.0 + rng() * 12.0,
        speed: 1.6 + rng() * 1.1,
        bendScale: 0.35
      });
    }
  }
  const debrisGeo = new THREE.BufferGeometry();
  debrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPos, 3));
  const debrisMat = new THREE.PointsMaterial({
    map: puffTex,
    size: 12.5,
    color: '#5a5650',
    transparent: true,
    opacity: 0.44,
    depthWrite: false
  });
  const debrisPoints = new THREE.Points(debrisGeo, debrisMat);
  debrisPoints.frustumCulled = false;
  debrisPoints.renderOrder = 3;
  group.add(debrisPoints);

  return {
    group,
    update(state, elapsed, dt, flashInfo) {
      const vis = state.funnelVisibility;
      group.visible = vis > 0.01;
      if (!group.visible) return;

      const groundY = getTerrainHeight(state.funnelX, state.funnelZ);
      group.position.set(state.funnelX, groundY - 0.6, state.funnelZ);

      funnelUniforms.uTime.value = elapsed;
      funnelUniforms.uVisibility.value = vis;
      funnelUniforms.uFlash.value = flashInfo.intensity;
      funnelUniforms.uSunColor.value.copy(state.sunColor);
      funnelUniforms.uHorizonColor.value.copy(state.horizonColor);

      const posAttr = debrisGeo.attributes.position;
      const touchProgress = clamp(vis * 1.25, 0.0, 1.0);
      for (let i = 0; i < debrisCount; i++) {
        const p = debrisParams[i];
        p.angle += p.speed * dt;
        const hFrac = clamp(p.height / 74.0, 0, 1);
        const bendX =
          (Math.sin(hFrac * 4.6 - elapsed * 2.1) * (5.2 * (1 - hFrac * 0.65)) +
            Math.cos(elapsed * 0.85) * 3.0 * (1 - hFrac)) *
          p.bendScale;
        const bendZ = Math.cos(hFrac * 3.9 - elapsed * 1.7) * (3.2 * (1 - hFrac)) * p.bendScale;
        const rx = Math.cos(p.angle) * p.radius + bendX;
        const rz = Math.sin(p.angle) * p.radius + bendZ;
        const ry = lerp(74.0, p.height, touchProgress);
        posAttr.setXYZ(i, rx, ry, rz);
      }
      posAttr.needsUpdate = true;
      debrisMat.opacity = clamp(vis * 0.48, 0, 0.52);
    }
  };
}

/**
 * Procedural 3D Forked Lightning + Intra-Cloud Sheet Flashes.
 * Emits `{ intensity, position, distanceKm }` and notifies the Web Audio synthesizer for realistic
 * speed-of-sound delayed thunder!
 */
function buildLightningSystem(glowTex, rng, onStrike) {
  const group = new THREE.Group();

  const maxSegments = 160;
  const linePositions = new Float32Array(maxSegments * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lineGeo.setDrawRange(0, 0);

  const lineMat = new THREE.LineBasicMaterial({
    color: '#e8f3ff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending
  });

  const boltLines = new THREE.LineSegments(lineGeo, lineMat);
  boltLines.frustumCulled = false;
  boltLines.renderOrder = 5;
  group.add(boltLines);

  const flashSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: '#b8dcff',
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0
    })
  );
  flashSprite.scale.set(160, 110, 1);
  group.add(flashSprite);

  const flashLight = new THREE.DirectionalLight('#b5d8ff', 0);
  group.add(flashLight);

  let cooldown = 1.8;
  let flashIntensity = 0;
  let boltOpacity = 0;
  let restrikeTimer = -1;
  const strikePos = new THREE.Vector3(-120, 65, -120);

  function generateBoltGeometry(startX, startY, startZ, endX, endY, endZ) {
    let segCount = 0;
    function subdivide(ax, ay, az, bx, by, bz, disp, depth) {
      if (segCount >= maxSegments) return;
      if (depth === 0) {
        const idx = segCount * 6;
        linePositions[idx] = ax;
        linePositions[idx + 1] = ay;
        linePositions[idx + 2] = az;
        linePositions[idx + 3] = bx;
        linePositions[idx + 4] = by;
        linePositions[idx + 5] = bz;
        segCount++;
        return;
      }
      const mx = (ax + bx) * 0.5 + (rng() - 0.5) * disp;
      const my = (ay + by) * 0.5 + (rng() - 0.5) * disp * 0.32;
      const mz = (az + bz) * 0.5 + (rng() - 0.5) * disp;
      subdivide(ax, ay, az, mx, my, mz, disp * 0.54, depth - 1);
      subdivide(mx, my, mz, bx, by, bz, disp * 0.54, depth - 1);

      // Forking side branch!
      if (depth >= 2 && rng() < 0.42) {
        const fx = mx + (rng() - 0.5) * disp * 2.1;
        const fy = my - Math.abs(ay - by) * (0.45 + rng() * 0.35);
        const fz = mz + (rng() - 0.5) * disp * 1.8;
        subdivide(mx, my, mz, fx, fy, fz, disp * 0.42, depth - 2);
      }
    }

    subdivide(startX, startY, startZ, endX, endY, endZ, 24.0, 5);
    lineGeo.attributes.position.needsUpdate = true;
    lineGeo.setDrawRange(0, segCount * 2);
  }

  return {
    group,
    getFlashIntensity: () => flashIntensity,
    update(state, elapsed, dt) {
      cooldown -= dt;

      // Rapid double-flicker restrike realism
      if (restrikeTimer > 0) {
        restrikeTimer -= dt;
        if (restrikeTimer <= 0) {
          flashIntensity = Math.max(flashIntensity, 0.88);
          boltOpacity = 1.0;
        }
      }

      if (cooldown <= 0 && state.lightningActivity > 0.08) {
        // Trigger a strike in the storm wall or near the distant vortex (never on the bystander ridge!)
        const isCloudToGround = state.lightningActivity > 0.32 && rng() < 0.62;
        const sx = state.stormCenterX + (rng() - 0.5) * 240;
        const sz = Math.min(-88, state.stormCenterZ - 35 + (rng() - 0.5) * 90);
        const sy = 88 + rng() * 38;

        strikePos.set(sx, sy * 0.65, sz);
        flashSprite.position.copy(strikePos);
        flashLight.position.set(sx, sy, sz);

        if (isCloudToGround) {
          const gy = getTerrainHeight(sx, sz);
          generateBoltGeometry(sx, sy, sz, sx + (rng() - 0.5) * 28, gy, sz + (rng() - 0.5) * 18);
          boltOpacity = 1.0;
          flashIntensity = 1.0;
          restrikeTimer = 0.07 + rng() * 0.06;
        } else {
          // Sheet / intra-cloud anvil crawler
          generateBoltGeometry(sx - 35, sy, sz, sx + 38, sy - 8, sz + (rng() - 0.5) * 25);
          boltOpacity = 0.55;
          flashIntensity = 0.62;
          restrikeTimer = -1;
        }

        const distMeters = Math.hypot(sx, sz - 43);
        if (onStrike) {
          onStrike({
            isCloudToGround,
            distanceNorm: clamp(distMeters / 360, 0.15, 1.0),
            pan: clamp(sx / 180, -0.9, 0.9)
          });
        }

        // Next strike interval scales inversely with lightningActivity
        cooldown = lerp(4.4, 0.95, state.lightningActivity) * (0.65 + rng() * 0.8);
      }

      flashIntensity = Math.max(0, flashIntensity - dt * 4.8);
      boltOpacity = Math.max(0, boltOpacity - dt * 6.5);

      lineMat.opacity = boltOpacity;
      flashSprite.material.opacity = flashIntensity * 0.55;
      flashLight.intensity = flashIntensity * 6.5;

      return {
        intensity: flashIntensity,
        position: strikePos
      };
    }
  };
}

/**
 * GPU Rain Streak Curtain across the valley floor.
 * Notice how rain wraps around the valley & village while sparing the immediate dry sanctuary ledge z > 40!
 */
function buildRainSystem(rainTex, rng) {
  const count = 16000;
  const baseGeo = new THREE.PlaneGeometry(0.055, 1.65);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;

  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = (rng() - 0.5) * 240; // X spread
    seeds[i * 4 + 1] = rng() * 65; // Y cycle phase
    seeds[i * 4 + 2] = -145 + rng() * 182; // Z in [-145 .. +37] (stops just in front of bystander ridge z=43!)
    seeds[i * 4 + 3] = 0.78 + rng() * 0.52; // speed multiplier
  }

  instGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  instGeo.instanceCount = count;
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 25, -40), 320);

  const uniforms = {
    uMap: { value: rainTex },
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uWind: { value: 0.4 },
    uLightColor: { value: new THREE.Color('#9ab4d4') },
    uFlash: { value: 0 }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uWind;
      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        vUv = uv;
        float fallSpeed = (34.0 + uWind * 14.0) * aSeed.w;
        float y = 58.0 - mod(aSeed.y + uTime * fallSpeed, 64.0);
        float driftX = mod(aSeed.x + 120.0 + uTime * uWind * 12.0, 240.0) - 120.0;

        // Slant streak along wind velocity vector
        float slant = -uWind * 0.38;
        vec3 local = position;
        local.y *= (0.7 + uIntensity * 0.65);
        vec3 tilted = vec3(
          local.x + local.y * slant,
          local.y,
          local.z
        );

        vec3 worldPos = vec3(driftX, y, aSeed.z) + tilted;
        float dist = length(worldPos - cameraPosition);
        // Fade gracefully near sanctuary ridge z > 30 so bystander stands dry on the overlook
        float sanctuaryDry = smoothstep(37.0, 22.0, aSeed.z);
        vAlpha = uIntensity * sanctuaryDry * smoothstep(190.0, 28.0, dist);

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uLightColor;
      uniform float uFlash;
      varying vec2 vUv;
      varying float vAlpha;

      void main() {
        if (vAlpha < 0.01) discard;
        vec4 tex = texture2D(uMap, vUv);
        vec3 col = uLightColor + vec3(0.65, 0.80, 1.0) * uFlash * 0.9;
        gl_FragColor = vec4(col, tex.a * vAlpha * 0.42);
      }
    `
  });

  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;

  return {
    mesh,
    update(state, elapsed) {
      uniforms.uTime.value = elapsed;
      uniforms.uIntensity.value = state.rainIntensity;
      uniforms.uWind.value = state.windStrength;
      uniforms.uLightColor.value.copy(state.horizonColor).lerp(new THREE.Color('#b6cce6'), 0.55);
      mesh.visible = state.rainIntensity > 0.01;
    }
  };
}

/**
 * Low petrichor valley mist drifting above the creek in Act I / IV / V +
 * a graceful flock of swallows/starlings wheeling across the golden dusk & post-storm rainbow sky!
 */
function buildMistAndBirds(puffTex, rng) {
  const group = new THREE.Group();

  // Soft valley mist cards hovering above the creek & village meadows
  const mistMat = new THREE.SpriteMaterial({
    map: puffTex,
    color: '#e8d5bd',
    transparent: true,
    opacity: 0.14,
    depthWrite: false
  });
  const mists = [];
  for (let i = 0; i < 36; i++) {
    const sp = new THREE.Sprite(mistMat);
    const z = -115 + rng() * 120;
    const x = -65 + rng() * 130;
    const y = getTerrainHeight(x, z) + 2.2 + rng() * 3.5;
    sp.position.set(x, y, z);
    const sc = 24 + rng() * 28;
    sp.scale.set(sc * 1.8, sc * 0.55, 1);
    group.add(sp);
    mists.push({ sprite: sp, baseX: x, speed: 0.6 + rng() * 0.8 });
  }

  // Instanced V-wing birds wheeling in calm early evening (Act I), inside the Eye (Act IV), and after the storm (Act V)
  const birdCount = 55;
  const wingGeo = new THREE.BufferGeometry();
  // Simple graceful gull/swallow chevron (2 triangles)
  const verts = new Float32Array([
    0, 0, 0.18,  -0.38, 0.06, -0.08,  0, 0, -0.10,
    0, 0, 0.18,   0, 0, -0.10,         0.38, 0.06, -0.08
  ]);
  wingGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  wingGeo.computeVertexNormals();

  const birdMat = new THREE.MeshBasicMaterial({
    color: '#1b1d24',
    side: THREE.DoubleSide
  });
  const birdMesh = new THREE.InstancedMesh(wingGeo, birdMat, birdCount);
  birdMesh.frustumCulled = false;
  group.add(birdMesh);

  const birdSeeds = [];
  for (let i = 0; i < birdCount; i++) {
    birdSeeds.push({
      ang: (i / birdCount) * Math.PI * 2 + rng() * 0.5,
      rad: 24 + rng() * 34,
      yOffset: rng() * 14,
      flapSpeed: 8.5 + rng() * 4.5,
      phase: rng() * Math.PI * 2
    });
  }
  const dummy = new THREE.Object3D();

  return {
    group,
    update(state, elapsed) {
      // Mist thickest in post-storm petrichor glow & calm eye
      const mistOpacity =
        0.09 * (1.0 - state.stormPresence) +
        state.eyeFactor * 0.12 +
        state.clearingGlow * 0.22;
      mistMat.opacity = mistOpacity;
      mistMat.color.copy(state.fogColor).lerp(new THREE.Color('#fff0db'), 0.35);

      for (const m of mists) {
        m.sprite.position.x = m.baseX + Math.sin(elapsed * 0.08 * m.speed + m.baseX) * 8.0;
      }

      // Birds wheel in calm dusk, soar inside the sunlit Eye amphitheater, and celebrate the rainbow in Act V!
      const birdVis = clamp(
        (1.0 - state.stormPresence * 1.4) + state.eyeFactor * 1.1 + state.clearingGlow * 1.2,
        0,
        1
      );
      birdMesh.visible = birdVis > 0.05;
      if (birdMesh.visible) {
        const flockCenterX = Math.sin(elapsed * 0.14) * 28;
        const flockCenterZ = -42 + Math.cos(elapsed * 0.11) * 22;
        const flockBaseY = 18 + state.eyeFactor * 22;

        for (let i = 0; i < birdCount; i++) {
          const b = birdSeeds[i];
          const a = b.ang + elapsed * 0.28;
          const x = flockCenterX + Math.cos(a) * b.rad;
          const z = flockCenterZ + Math.sin(a) * b.rad * 0.68;
          const flap = Math.sin(elapsed * b.flapSpeed + b.phase);
          const y = flockBaseY + b.yOffset + Math.sin(a * 2.0 + elapsed * 0.7) * 2.5 + flap * 0.08;

          dummy.position.set(x, y, z);
          dummy.rotation.set(0, -a, Math.sin(a) * 0.28);
          const sc = (0.75 + 0.25 * Math.abs(flap)) * birdVis;
          dummy.scale.set(sc, sc * (0.5 + 0.8 * flap), sc);
          dummy.updateMatrix();
          birdMesh.setMatrixAt(i, dummy.matrix);
        }
        birdMesh.instanceMatrix.needsUpdate = true;
      }
    }
  };
}
