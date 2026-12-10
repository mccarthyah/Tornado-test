import * as THREE from 'three';
import { createRng, getTerrainHeight, lerp, clamp } from '../utils/math.js';

/**
 * Builds the 10X-WIDER Colossal Continental Supercell & Mile-Wide EF5 Wedge Tornado System:
 * 1. 13-Kilometer Horizon-Spanning Supercell Cloud Architecture (6,500 volumetric cloud billboards
 *    stretching >13,000m across the horizon from West to East, with massive spiral inflow arms,
 *    boiling cumulonimbus eyewall stadium, ragged scud wings, turquoise hail-vault core, and vast
 *    stratospheric anvil canopy—while preserving the sacred circular calm Eye Cathedral overhead in Act IV!).
 * 2. 5.5-Kilometer Striated 3D "Mothership" Arcus Shelf-Cloud Terraces & Horizon-Wide Flanking Virga Curtains.
 * 3. Volumetric Cathedral God-Ray Shafts pouring down through the Eye and post-storm clearing breaks.
 * 4. 10X-WIDER Mile-Wide EF5 Multi-Vortex Wedge Tornado (`z ~ -295`, safely beyond the village & ridge):
 *    - Massive 110m-wide ground touchdown core expanding to a 280m-wide roaring wedge trunk and a
 *      760m-wide flaring mesocyclone wall-cloud mouth at `y = 148m`!
 *    - Outer 1.44x wider translucent RFD / Condensation Ghost Veil (~400m trunk, ~1,090m top collar!)
 *    - 6 Orbiting Cyclonic Suction Sub-Vortices dancing around the colossal wedge perimeter!
 *    - 900 Volumetric Dust-Bowl, Lofted Debris, Trunk-Sheath & Wall-Cloud Pedestal Puffs!
 * 5. Multi-Kilometer Spider Anvil Crawlers + Simultaneous Forked Cloud-to-Ground Lightning Bolts.
 * 6. 2.4-Kilometer Horizon-Wide Wind-Slanted GPU Rain Curtain (32,000 streaks).
 * 7. Post-Storm Valley Petrichor Mist & Evening Swallow/Starling Murmuration Flock.
 */
export function createStormSystem(textures, onLightningStrike) {
  const root = new THREE.Group();
  const rng = createRng(551903);

  // 1. 13-km Horizon-Spanning Volumetric Rotating Supercell & Eyewall Amphitheater (6,500 puffs)
  const cloudSystem = buildSupercellClouds(textures.cloudPuff, rng);
  root.add(cloudSystem.mesh);

  // 2. 5.5-km Sculpted Striated 3D Arcus Shelf-Cloud Collars & Flanking Precipitation Virga Curtains
  const shelfAndVirga = buildArcusShelfAndVirga(textures.rainStreak, rng);
  root.add(shelfAndVirga.group);

  // 3. Cathedral God-Rays (Act IV Eye shafts + Act V clearing sunset beams)
  const godRays = buildGodRays();
  root.add(godRays.group);

  // 4. 10X-Wider Mile-Wide EF5 Multi-Vortex Wedge Tornado, Suction Vortices & Debris Cloud
  const vortex = buildTornadoVortex(textures.cloudPuff, rng);
  root.add(vortex.group);

  // 5. Multi-Kilometer 3D Forked Lightning + Sprawling Spider Anvil Crawlers
  const lightning = buildLightningSystem(textures.lightningBolt, rng, onLightningStrike);
  root.add(lightning.group);

  // 6. 2.4-km Horizon-Wide GPU Wind-Slanted Rain Curtain
  const rain = buildRainSystem(textures.rainStreak, rng);
  root.add(rain.mesh);

  // 7. Post-Storm Valley Petrichor Mist + Evening Swallow/Starling Flock
  const mistAndBirds = buildMistAndBirds(textures.cloudPuff, rng);
  root.add(mistAndBirds.group);

  return {
    group: root,
    getLightningFlash: () => lightning.getFlashIntensity(),
    update(state, elapsed, dt, camera) {
      const flash = lightning.update(state, elapsed, dt);
      cloudSystem.update(state, elapsed, dt, flash);
      shelfAndVirga.update(state, elapsed, flash);
      godRays.update(state, elapsed, camera);
      vortex.update(state, elapsed, dt, flash);
      rain.update(state, elapsed, camera);
      mistAndBirds.update(state, elapsed);
    }
  };
}

/**
 * 6,500 instanced volumetric cloud billboards spanning >13,000m (13 km — 10x wider!) across the entire
 * eastern-to-western sky vault while keeping the overhead Act IV Eye Stadium crisp and circular.
 */
function buildSupercellClouds(cloudTex, rng) {
  const count = 6500;
  const baseGeo = new THREE.PlaneGeometry(1, 1);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;

  // aPolar: (radius, altitudeY, baseAngle, angularSpeed)
  // aStyle: (scale, shadeBias, rotZ, xStretchFactor)
  const polar = new Float32Array(count * 4);
  const style = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const u = i / count;
    let radius, altY, angle, angSpeed, size, shade, stretchX;

    if (u < 0.28) {
      // Tier 0: Towering Sloped Eyewall Stadium (forms the breathtaking circular cathedral wall in Act IV!)
      const hFrac = rng();
      altY = 148 + hFrac * 210; // Elevated cleanly at 148m cloud deck up to 358m tower so the close-range 148m Mega-Wedge Funnel is 100% visible!
      radius = 108 + hFrac * 95 + (rng() - 0.5) * 32;
      angle = rng() * Math.PI * 2;
      angSpeed = 0.085 + (1.0 - hFrac) * 0.06;
      size = 64 + hFrac * 68 + rng() * 34;
      shade = 0.22 + hFrac * 0.78;
      stretchX = 1.65;
    } else if (u < 0.62) {
      // Tier 1: 10X-WIDER Continental Supercell Shelf & Spiral Feeder Bands (stretching >13,000m E-W!)
      const bandIdx = i % 6;
      const spiralProg = rng();
      angle = (bandIdx * Math.PI * 2) / 6 + spiralProg * 2.9 + (rng() - 0.5) * 0.42;
      radius = 160 + spiralProg * 1180 + (rng() - 0.5) * 95;
      altY = 146 + spiralProg * 115 + rng() * 48;
      angSpeed = 0.042 - spiralProg * 0.022;
      size = 145 + spiralProg * 240 + rng() * 135;
      shade = 0.07 + ((altY - 130) / 220) * 0.46;
      stretchX = 5.4;
    } else if (u < 0.80) {
      // Tier 2: Mile-Wide Ragged Scud / Pannus & Mammatus Underbelly Wings spanning the distant horizon
      angle = rng() * Math.PI * 2;
      radius = 240 + rng() * 1250;
      altY = 136 + rng() * 54;
      angSpeed = 0.055;
      size = 115 + rng() * 145;
      shade = 0.04 + rng() * 0.22;
      stretchX = 5.8;
    } else {
      // Tier 3: Vast 15-km Stratospheric Anvil Canopy & Overshooting Top (leaves central r < 130m open for the Eye!)
      radius = 145 + rng() * 1350;
      altY = 250 + rng() * 165;
      angle = rng() * Math.PI * 2;
      angSpeed = 0.022;
      size = 220 + rng() * 260;
      shade = 0.56 + rng() * 0.44;
      stretchX = 5.2;
    }

    polar[i * 4] = radius;
    polar[i * 4 + 1] = altY;
    polar[i * 4 + 2] = angle;
    polar[i * 4 + 3] = angSpeed;

    style[i * 4] = size;
    style[i * 4 + 1] = shade;
    style[i * 4 + 2] = rng() * Math.PI * 2;
    style[i * 4 + 3] = stretchX;
  }

  instGeo.setAttribute('aPolar', new THREE.InstancedBufferAttribute(polar, 4));
  instGeo.setAttribute('aStyle', new THREE.InstancedBufferAttribute(style, 4));
  instGeo.instanceCount = count;
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 180, -180), 12000);

  const uniforms = {
    uMap: { value: cloudTex },
    uTime: { value: 0 },
    uStormWidth: { value: 1.0 },
    uFunnelClearRadius: { value: 520.0 },
    uStormCenter: { value: new THREE.Vector3(-850, 0, -320) },
    uFunnelPos: { value: new THREE.Vector2(-220, -295) },
    uFunnelVis: { value: 0 },
    uEyeFactor: { value: 0 },
    uStormPresence: { value: 0 },
    uClearingGlow: { value: 0 },
    uSunColor: { value: new THREE.Color('#ffb86c') },
    uHorizonColor: { value: new THREE.Color('#f09c52') },
    uLightningFlash: { value: 0 },
    uLightningPos: { value: new THREE.Vector3(0, 120, -280) }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 aPolar;
      attribute vec4 aStyle;

      uniform float uTime;
      uniform float uStormWidth;
      uniform vec3 uStormCenter;
      uniform float uEyeFactor;

      varying vec2 vUv;
      varying float vShade;
      varying vec3 vWorldPos;
      varying float vEyeRim;
      varying float vHailVault;

      void main() {
        vUv = uv;
        vShade = aStyle.y;

        float ang = aPolar.z + uTime * aPolar.w;
        float eyeExpand = 1.0 + uEyeFactor * 0.12;
        float rad = aPolar.x * eyeExpand;

        // Inner stadium morphs to a majestic circular ring overhead during Act IV Inside The Eye,
        // while outer storm wings scale live with the user's Storm Width popup slider!
        float innerMask = smoothstep(320.0, 150.0, aPolar.x);
        float scaledOuterStretch = aStyle.w * mix(uStormWidth, 1.0, innerMask * 0.65);
        float horizStretch = mix(scaledOuterStretch, 1.10, uEyeFactor * (0.45 + 0.50 * innerMask));

        vec3 centerWorld = vec3(
          uStormCenter.x + cos(ang) * rad * horizStretch,
          aPolar.y + sin(uTime * 0.45 + aPolar.z * 3.0) * 3.2,
          uStormCenter.z + sin(ang) * rad * 0.92
        );

        // Wide lenticular/shelf elongation on lower clouds
        float roll = aStyle.z + uTime * 0.025 * (aPolar.y < 180.0 ? 1.0 : -0.5);
        float cr = cos(roll);
        float sr = sin(roll);
        vec2 localScaled = vec2(position.x * (aPolar.y < 190.0 ? 1.58 : 1.22), position.y);
        vec2 rolled = vec2(
          localScaled.x * cr - localScaled.y * sr,
          localScaled.x * sr + localScaled.y * cr
        ) * aStyle.x;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = centerWorld + camRight * rolled.x + camUp * rolled.y;
        vWorldPos = worldPos;
        vEyeRim = smoothstep(210.0, 105.0, aPolar.x) * smoothstep(90.0, 240.0, aPolar.y);
        vHailVault = smoothstep(750.0, 160.0, aPolar.x) * (1.0 - smoothstep(130.0, 240.0, aPolar.y));

        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec2 uFunnelPos;
      uniform float uFunnelVis;
      uniform float uFunnelClearRadius;
      uniform float uEyeFactor;
      uniform float uStormPresence;
      uniform float uClearingGlow;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform float uLightningFlash;
      uniform vec3 uLightningPos;

      varying vec2 vUv;
      varying float vShade;
      varying vec3 vWorldPos;
      varying float vEyeRim;
      varying float vHailVault;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.02) discard;

        vec3 darkUnderbelly = vec3(0.026, 0.036, 0.056);
        vec3 hailTealCore   = vec3(0.050, 0.142, 0.160);
        vec3 slateMid       = vec3(0.18, 0.22, 0.29);
        vec3 crownLit       = mix(vec3(0.68, 0.72, 0.80), uSunColor * 1.18, 0.68);

        float verticalGrad = clamp(vShade * 0.76 + tex.r * 0.34 + vUv.y * 0.18 - 0.12, 0.0, 1.0);
        vec3 col = mix(darkUnderbelly, mix(slateMid, hailTealCore, vHailVault * 0.78), smoothstep(0.04, 0.46, verticalGrad));
        col = mix(col, crownLit, smoothstep(0.44, 0.96, verticalGrad));

        float silverLining = tex.g * smoothstep(0.25, 0.85, verticalGrad);
        col += uSunColor * silverLining * (0.22 + uClearingGlow * 0.35 + uEyeFactor * 0.25);

        vec3 eyeGold = vec3(1.0, 0.82, 0.50);
        col += eyeGold * vEyeRim * uEyeFactor * 0.58 * tex.r;

        col = mix(col, uHorizonColor * 1.18, uClearingGlow * 0.44 * verticalGrad);

        float dLight = length(vWorldPos - uLightningPos);
        float localFlash = exp(-dLight * 0.0022) * uLightningFlash;
        col += vec3(0.62, 0.82, 1.0) * (localFlash * (1.2 + tex.b * 1.1) + uLightningFlash * 0.18 * tex.g);

        // Keep wide sightline window below cloud ceiling (y < 146m) around the close-range Mega-Wedge Funnel so it is 100% unobstructed!
        float dist = length(vWorldPos - cameraPosition);
        float distAlpha = smoothstep(7800.0, 2600.0, dist) * 0.55 + 0.45;
        float funnelClear = mix(
          1.0,
          smoothstep(118.0, 148.0, vWorldPos.y),
          uFunnelVis * smoothstep(520.0, 210.0, length(vWorldPos.xz - uFunnelPos))
        );
        float alpha = tex.a * 0.48 * distAlpha * funnelClear * (0.42 + uStormPresence * 0.58 + uClearingGlow * 0.26);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
      }
    `
  });

  const mesh = new THREE.Mesh(instGeo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  let cloudSpinPhase = 0;

  return {
    mesh,
    update(state, elapsed, dt, lightningInfo) {
      cloudSpinPhase += dt * (0.45 + 0.55 * (state.windMultiplier ?? 1.0));
      uniforms.uTime.value = cloudSpinPhase;
      uniforms.uStormWidth.value = state.stormWidthMultiplier ?? 1.0;
      uniforms.uFunnelClearRadius.value = 520.0 * Math.max(0.75, state.stormWidthMultiplier ?? 1.0);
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
 * 10X-WIDER Sculpted 3D Striated "Mothership" Arcus Shelf-Cloud Collars (~5,400m wide!) &
 * Horizon-Spanning Rain-Foot / Hail-Shaft Virga Columns flanking the colossal wedge tornado.
 */
function buildArcusShelfAndVirga(rainTex, rng) {
  const group = new THREE.Group();

  const shelfUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uSunColor: { value: new THREE.Color('#ffb86c') },
    uFlash: { value: 0 }
  };

  const shelfMat = new THREE.ShaderMaterial({
    uniforms: shelfUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewV;

      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(uv.x * 36.0 + uTime * 0.85) * 4.5 + cos(uv.x * 15.0 - uTime * 0.45) * 6.0;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uSunColor;
      uniform float uFlash;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewV;

      void main() {
        if (uOpacity < 0.01) discard;
        float stria1 = sin(vUv.y * 32.0 + sin(vUv.x * 22.0 - uTime * 0.4) * 2.4) * 0.5 + 0.5;
        float stria2 = cos(vUv.y * 62.0 - uTime * 0.8 + vUv.x * 12.0) * 0.5 + 0.5;
        float bands = 0.55 + 0.30 * stria1 + 0.20 * stria2;

        float horizFade = sin(vUv.x * 3.14159);
        float vertFade = sin(vUv.y * 3.14159);
        float graze = pow(abs(dot(vNormalV, vViewV)), 0.62);

        vec3 darkLip = vec3(0.030, 0.044, 0.068);
        vec3 tealShelf = vec3(0.082, 0.155, 0.185);
        vec3 rimAmber = uSunColor * 0.58;

        vec3 col = mix(darkLip, tealShelf, vUv.y * bands);
        col += rimAmber * smoothstep(0.55, 0.98, vUv.y) * 0.48;
        col += vec3(0.65, 0.82, 1.0) * uFlash * 0.65;

        float alpha = horizFade * vertFade * graze * bands * uOpacity * 0.58;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.74));
      }
    `
  });

  const shelfGroup = new THREE.Group();
  // 4 stacked mothership arcus collars elevated cleanly above the 148m-tall close-range Mega-Wedge Funnel!
  const tiers = [
    { rTop: 340, rBot: 400, h: 32, y: 146 },
    { rTop: 395, rBot: 460, h: 30, y: 172 },
    { rTop: 450, rBot: 520, h: 28, y: 198 },
    { rTop: 505, rBot: 580, h: 26, y: 224 }
  ];
  for (const t of tiers) {
    const geo = new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 72, 8, true, -Math.PI * 0.72, Math.PI * 1.44);
    geo.scale(4.8, 1.0, 1.05); // 580 * 4.8 * 2 = ~5,568m wide sculpted shelf terrace!
    const m = new THREE.Mesh(geo, shelfMat);
    m.position.y = t.y;
    m.frustumCulled = false;
    m.renderOrder = 2;
    shelfGroup.add(m);
  }
  group.add(shelfGroup);

  // Horizon-Wide Flanking Rain-Foot & Hail-Shaft Virga Columns across 3.6 km of far horizon
  const virgaUniforms = {
    uMap: { value: rainTex },
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uColor: { value: new THREE.Color('#3b4e64') },
    uFlash: { value: 0 }
  };

  const virgaMat = new THREE.ShaderMaterial({
    uniforms: virgaUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform float uFlash;
      varying vec2 vUv;

      void main() {
        if (uOpacity < 0.01) discard;
        float streak1 = sin(vUv.x * 52.0 + vUv.y * 8.0) * 0.5 + 0.5;
        float fall = fract(vUv.y * 2.5 + uTime * 0.55);
        vec4 rTex = texture2D(uMap, vec2(fract(vUv.x * 18.0), fall));
        float edge = sin(vUv.x * 3.14159) * sin(vUv.y * 3.14159);
        vec3 col = uColor + vec3(0.60, 0.78, 1.0) * uFlash * 0.7;
        float alpha = edge * (0.55 + 0.45 * streak1 + rTex.a * 0.25) * uOpacity * 0.44;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const virgaGroup = new THREE.Group();
  // Placed wide outside [-480..+480] so they flank the 10x-wider wedge tornado across miles of horizon without obstructing it!
  const virgaOffsets = [
    { dx: -1450, dz: -50, w: 420, h: 155, slant: -0.22 },
    { dx: -980,  dz: -40, w: 380, h: 152, slant: -0.19 },
    { dx: -580,  dz: -35, w: 320, h: 150, slant: -0.16 },
    { dx: 580,   dz: -35, w: 320, h: 150, slant: -0.18 },
    { dx: 980,   dz: -40, w: 380, h: 152, slant: -0.21 },
    { dx: 1450,  dz: -50, w: 420, h: 155, slant: -0.24 }
  ];
  for (const v of virgaOffsets) {
    const pGeo = new THREE.PlaneGeometry(v.w, v.h, 8, 4);
    const pm = new THREE.Mesh(pGeo, virgaMat);
    pm.position.set(v.dx, v.h * 0.48, v.dz);
    pm.rotation.z = v.slant;
    pm.frustumCulled = false;
    pm.renderOrder = 1;
    virgaGroup.add(pm);
  }
  group.add(virgaGroup);

  return {
    group,
    update(state, elapsed, flashInfo) {
      const shelfVis = state.stormPresence * (1.0 - state.eyeFactor * 0.75);
      const widthMul = state.stormWidthMultiplier ?? 1.0;
      shelfGroup.position.set(state.stormCenterX, 0, state.stormCenterZ);
      shelfGroup.scale.set(widthMul, 1.0, 1.0);
      shelfGroup.rotation.y = Math.sin(elapsed * 0.05) * 0.08;
      shelfUniforms.uTime.value = elapsed;
      shelfUniforms.uOpacity.value = shelfVis;
      shelfUniforms.uSunColor.value.copy(state.sunColor);
      shelfUniforms.uFlash.value = flashInfo.intensity;

      virgaGroup.position.set(state.stormCenterX, 0, state.stormCenterZ - 25);
      virgaGroup.scale.set(widthMul, 1.0, 1.0);
      virgaUniforms.uTime.value = elapsed;
      virgaUniforms.uOpacity.value = shelfVis * (0.55 + state.rainIntensity * 0.45);
      virgaUniforms.uColor.value.copy(state.fogColor).lerp(new THREE.Color('#2c3e52'), 0.65);
      virgaUniforms.uFlash.value = flashInfo.intensity;
    }
  };
}

/**
 * Volumetric Sunbeam / Crepuscular Shafts
 */
function buildGodRays() {
  const group = new THREE.Group();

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
        float edgeSoft = pow(abs(dot(vNormalView, vViewDir)), 1.7);
        float verticalFade = sin(vUv.y * 3.14159) * smoothstep(0.0, 0.28, vUv.y);
        float shimmer = 0.78 + 0.22 * sin(vUv.x * 18.84 + uTime * 0.7);
        float alpha = edgeSoft * verticalFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `
  });

  const shaftSpecs = [
    { x: -28, z: -48, rTop: 12, rBot: 42, h: 210, tiltZ: -0.22, tiltX: 0.08 },
    { x: 6, z: -64, rTop: 15, rBot: 52, h: 220, tiltZ: -0.18, tiltX: 0.04 },
    { x: 32, z: -38, rTop: 10, rBot: 34, h: 205, tiltZ: -0.25, tiltX: 0.1 },
    { x: -48, z: -72, rTop: 13, rBot: 44, h: 215, tiltZ: -0.20, tiltX: 0.05 },
    { x: 56, z: -68, rTop: 12, rBot: 40, h: 210, tiltZ: -0.21, tiltX: 0.06 }
  ];

  for (const s of shaftSpecs) {
    const geo = new THREE.CylinderGeometry(s.rTop, s.rBot, s.h, 20, 1, true);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(s.x, s.h * 0.46, s.z);
    m.rotation.z = s.tiltZ;
    m.rotation.x = s.tiltX;
    m.renderOrder = 3;
    group.add(m);
  }

  return {
    group,
    update(state, elapsed) {
      uniforms.uTime.value = elapsed;
      const strength = state.eyeFactor * 0.135 + state.clearingGlow * 0.10;
      uniforms.uOpacity.value = strength;
      uniforms.uColor.value.copy(state.sunColor).lerp(new THREE.Color('#fff2d2'), state.eyeFactor * 0.45);
      group.visible = strength > 0.004;
    }
  };
}

/**
 * UP-CLOSE COLOSSAL EF5 MEGA-WEDGE TORNADO FUNNEL (`z ~ -106`, roaring right behind the village church spire!):
 * - Positioned nearly 2x closer to the bystander (`~148m` away instead of `295m`!) so surface turbulence,
 *   helical vortex furrows, and orbiting suction vortices feel visceral and towering!
 * - Elliptical Z-profile (`0.18x` Z-depth) keeps the tornado's southern edge safely north of `z = -89m`
 *   so the village (`z = -56..-87m`) and bystander (`z = +43m`) remain completely untouched!
 */
function buildTornadoVortex(puffTex, rng) {
  const group = new THREE.Group();

  const radialSegs = 84;
  const heightSegs = 90;
  const height = 148;

  function createColossalWedgeGeometry(scaleRadius = 1.0) {
    const g = new THREE.CylinderGeometry(1.0, 1.0, height, radialSegs, heightSegs, true);
    g.translate(0, height * 0.5, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const h = clamp(y / height, 0, 1);
      // Up-Close Colossal EF5 Mega-Wedge Profile!
      // X-Radius: Base = 76m (152m wide, 232m w/ foot flare!) -> Mid = 158m (316m wide!) -> Top Mouth = 360m (720m wide!)
      // Z-Radius flattened 0.18x so at z=-106 it never touches the village cottages at z=-87!
      const flare =
        (76.0 +
          Math.pow(h, 1.28) * 124.0 +
          Math.pow(Math.max(0, (h - 0.52) / 0.48), 1.85) * 160.0 +
          Math.pow(1.0 - Math.min(1.0, h / 0.22), 2.0) * 40.0) *
        scaleRadius;
      pos.setX(i, pos.getX(i) * flare);
      pos.setZ(i, pos.getZ(i) * flare * 0.18);
    }
    g.computeVertexNormals();
    return g;
  }

  const funnelUniforms = {
    uCloudMap: { value: puffTex },
    uTime: { value: 0 },
    uVisibility: { value: 0 },
    uFlash: { value: 0 },
    uSunColor: { value: new THREE.Color('#ffb86c') },
    uHorizonColor: { value: new THREE.Color('#394b63') }
  };

  const funnelVertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uVisibility;
    uniform float uTwistPhase;
    varying vec2 vUv;
    varying vec3 vNormalW;
    varying vec3 vViewW;

    void main() {
      vUv = uv;
      float h = uv.y; // 0 at ground touchdown, 1 at wall-cloud ceiling (148m)
      vec3 p = position;

      float touchProgress = clamp(uVisibility * 1.25, 0.0, 1.0);
      p.y = mix(148.0, p.y, touchProgress);

      // Deep turbulent helical vortex furrows & horizontal inflow terraces rippling up the close-range wedge wall!
      float ridge1 = sin(uv.x * 37.6991 + h * 26.0 - uTime * 10.5 + uTwistPhase) * 0.58;
      float ridge2 = cos(uv.x * 75.3982 - h * 20.0 - uTime * 15.0) * 0.38;
      p.xz *= (1.0 + (ridge1 + ridge2) * 0.055);

      // Heavy, earth-shaking sway of an up-close mega-wedge
      float bendX = sin(h * 3.6 - uTime * 1.25) * (12.0 * (1.0 - h * 0.60)) + cos(uTime * 0.58) * 7.5 * (1.0 - h);
      float bendZ = cos(h * 3.0 - uTime * 1.05) * (2.5 * (1.0 - h));
      p.x += bendX;
      p.z += bendZ;

      vec4 wp = modelMatrix * vec4(p, 1.0);
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vViewW = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  // 1) Dense Colossal Inner Wedge Core & Striated Condensation Wall
  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      ...funnelUniforms,
      uTwistPhase: { value: 0.0 }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: funnelVertexShader,
    fragmentShader: /* glsl */ `
      uniform sampler2D uCloudMap;
      uniform float uTime;
      uniform float uVisibility;
      uniform float uFlash;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewW;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbmVortex(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * vNoise(p);
          p = p * 2.04 + vec2(17.1, 9.3);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        if (uVisibility < 0.01) discard;

        // Helically advected multi-octave domain-warped condensation & soil turbulence!
        vec2 helicalUv = vec2(vUv.x * 6.0 - uTime * 1.45 + vUv.y * 2.8, vUv.y * 7.5 - uTime * 0.85);
        float warpA = fbmVortex(helicalUv * 1.35);
        float warpB = fbmVortex(helicalUv * 2.9 + vec2(warpA * 2.4, -uTime * 0.6));
        float microGranule = fbmVortex(helicalUv * 7.2 - vec2(uTime * 1.9, warpB * 2.2));

        // Sample procedural volumetric cloud-puff lobes tiled seamlessly around the wedge
        vec4 puffSample = texture2D(uCloudMap, fract(vec2(vUv.x * 4.0 - uTime * 0.75 + warpA * 0.35, vUv.y * 3.5 - uTime * 0.38)));

        // Crisp horizontal mesocyclone inflow striations + roiling cauliflower folds
        float stria = sin(vUv.y * 78.0 - uTime * 7.5 + warpB * 8.5) * 0.5 + 0.5;
        float texBand = 0.34 + 0.36 * warpB + 0.22 * microGranule + 0.14 * stria + 0.16 * puffSample.r;

        vec3 nW = normalize(vNormalW);
        vec3 vW = normalize(vViewW);
        float ndv = abs(dot(nW, vW));

        // Organic tattered condensation edge (no rigid geometric cylinder seam!)
        float raggedEdge = smoothstep(0.02, 0.34 + (warpB - 0.5) * 0.18, ndv + (microGranule - 0.5) * 0.10);
        float rimScatter = pow(1.0 - ndv, 2.3) * smoothstep(0.01, 0.25, ndv);

        // Directional western golden-dusk key light + cool storm sky fill across the 3D funnel curvature
        vec3 sunKeyDir = normalize(vec3(-0.88, 0.22, -0.38));
        float sunWrap = clamp(dot(nW, sunKeyDir) * 0.5 + 0.5, 0.0, 1.0);

        float endFade = smoothstep(0.0, 0.035, vUv.y) * smoothstep(1.0, 0.91, vUv.y);

        // Realistic churning soil-brown debris base -> slate-blue condensation wall -> dark mesocyclone throat
        vec3 dustFoot  = vec3(0.24, 0.175, 0.125);
        vec3 midTrunk  = mix(vec3(0.11, 0.15, 0.20), uHorizonColor * 0.80, 0.32);
        vec3 topCollar = vec3(0.045, 0.068, 0.105);

        vec3 baseCol = mix(dustFoot, midTrunk, smoothstep(0.0, 0.32 + (warpA - 0.5) * 0.12, vUv.y));
        baseCol = mix(baseCol, topCollar, smoothstep(0.64, 1.0, vUv.y));
        baseCol *= (0.58 + 0.64 * texBand) * (0.76 + 0.44 * sunWrap);

        // Silver-lining multiple scattering rim + internal lightning illumination
        baseCol += mix(vec3(0.58, 0.70, 0.84), uSunColor, 0.60) * rimScatter * (0.75 + 0.5 * warpB);
        baseCol += vec3(0.76, 0.90, 1.0) * uFlash * (0.65 + 0.65 * warpB + rimScatter * 1.45);

        float alpha = raggedEdge * endFade * (0.82 + 0.18 * warpB) * clamp(uVisibility * 1.18, 0.0, 1.0);
        gl_FragColor = vec4(baseCol, clamp(alpha, 0.0, 0.98));
      }
    `
  });

  const coreMesh = new THREE.Mesh(createColossalWedgeGeometry(1.0), coreMat);
  coreMesh.frustumCulled = false;
  coreMesh.renderOrder = 3;
  group.add(coreMesh);

  // 2) Massive Outer Translucent Condensation & RFD Ghost Veil (1.38x wider -> ~1,460m top collar!)
  const sheathMat = new THREE.ShaderMaterial({
    uniforms: {
      ...funnelUniforms,
      uTwistPhase: { value: 2.1 }
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: funnelVertexShader,
    fragmentShader: /* glsl */ `
      uniform sampler2D uCloudMap;
      uniform float uTime;
      uniform float uVisibility;
      uniform float uFlash;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewW;

      void main() {
        if (uVisibility < 0.01) discard;
        vec4 cA = texture2D(uCloudMap, fract(vec2(vUv.x * 5.0 - uTime * 0.95, vUv.y * 4.0 - uTime * 0.45)));
        vec4 cB = texture2D(uCloudMap, fract(vec2(vUv.x * 8.0 + uTime * 0.65, vUv.y * 6.0 - uTime * 0.75)));
        float veil = pow(clamp(cA.a * 0.65 + cB.r * 0.55, 0.0, 1.0), 1.35);

        float ndv = abs(dot(normalize(vNormalW), normalize(vViewW)));
        float edgeMask = smoothstep(0.015, 0.30, ndv) * (1.0 - smoothstep(0.45, 0.95, ndv) * 0.48);
        float heightWeight = (1.0 - smoothstep(0.12, 0.55, vUv.y) * 0.40) * smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.90, vUv.y);

        vec3 col = mix(vec3(0.25, 0.19, 0.145), vec3(0.17, 0.22, 0.28), smoothstep(0.0, 0.45, vUv.y));
        col += uSunColor * 0.30 * (1.0 - ndv) * cA.g;
        col += vec3(0.70, 0.85, 1.0) * uFlash * 0.85;

        float alpha = edgeMask * heightWeight * (0.26 + 0.52 * veil) * uVisibility * 0.64;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.60));
      }
    `
  });

  const sheathMesh = new THREE.Mesh(createColossalWedgeGeometry(1.38), sheathMat);
  sheathMesh.frustumCulled = false;
  sheathMesh.renderOrder = 3;
  group.add(sheathMesh);

  // 3) Eight Giant Orbiting Multi-Vortex Suction Sub-Vortices (24m-wide roaring satellite funnels up close!)
  const subVortexGeo = new THREE.CylinderGeometry(12.0, 6.2, 98, 18, 30, true);
  subVortexGeo.translate(0, 49, 0);
  for (let s = 0; s < 8; s++) {
    const svMat = new THREE.ShaderMaterial({
      uniforms: {
        ...funnelUniforms,
        uSeed: { value: (s * Math.PI * 2) / 8 }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uVisibility;
        uniform float uSeed;
        varying vec2 vUv;
        varying float vRim;
        void main() {
          vUv = uv;
          float h = uv.y;
          float orbitAng = uTime * 2.3 + uSeed + h * 2.6;
          float orbitRad = mix(118.0, 185.0, h);
          vec3 p = position;
          p.y = mix(148.0, p.y, clamp(uVisibility * 1.25, 0.0, 1.0));
          float mainBendX = sin(h * 0.64 * 3.6 - uTime * 1.25) * 10.0 + cos(uTime * 0.58) * 6.0 * (1.0 - h * 0.5);
          float mainBendZ = cos(h * 0.64 * 3.0 - uTime * 1.05) * 2.0 * (1.0 - h * 0.5);

          p.x += cos(orbitAng) * orbitRad + mainBendX;
          p.z += sin(orbitAng) * orbitRad * 0.16 + mainBendZ;

          vec4 wp = modelMatrix * vec4(p, 1.0);
          vec3 nW = normalize(mat3(modelMatrix) * normal);
          vec3 vW = normalize(cameraPosition - wp.xyz);
          vRim = abs(dot(nW, vW));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uVisibility;
        uniform float uFlash;
        varying vec2 vUv;
        varying float vRim;
        void main() {
          if (uVisibility < 0.05) discard;
          float fade = sin(vUv.y * 3.14159) * smoothstep(0.05, 0.45, vRim);
          float twist = sin(vUv.x * 18.84 + vUv.y * 22.0 - uTime * 16.0) * 0.5 + 0.5;
          vec3 col = mix(vec3(0.24, 0.20, 0.16), vec3(0.20, 0.25, 0.31), vUv.y) + vec3(0.7, 0.85, 1.0) * uFlash * 0.85;
          gl_FragColor = vec4(col, fade * (0.48 + 0.36 * twist) * uVisibility * 0.68);
        }
      `
    });
    const svMesh = new THREE.Mesh(subVortexGeo, svMat);
    svMesh.frustumCulled = false;
    svMesh.renderOrder = 3;
    group.add(svMesh);
  }

  // 4) 1,100 Volumetric Puffs: Up-Close Swirling Ground Dust Bowl, Helical Wedge Wisps & Rotating Wall-Cloud Pedestal!
  const debrisCount = 1100;
  const debrisPos = new Float32Array(debrisCount * 3);
  const debrisParams = [];
  for (let i = 0; i < debrisCount; i++) {
    if (i < 460) {
      // Close-range violent ground dust & lofted soil bowl (radius 65m .. 280m, y = 1.5 .. 34m)
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 65.0 + rng() * 215.0,
        height: 1.5 + rng() * 32.5,
        speed: 2.6 + rng() * 2.1,
        bendScale: 1.0
      });
    } else if (i < 780) {
      // Helical outer condensation & debris clouds spiraling up the giant wedge (y = 28 .. 128m)
      const h = 28.0 + rng() * 100.0;
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 85.0 + Math.pow(h / 148, 1.28) * 190.0 + rng() * 45.0,
        height: h,
        speed: 1.9 + rng() * 1.5,
        bendScale: 1.0
      });
    } else {
      // Rotating Mesocyclone Wall-Cloud Pedestal Collar (radius 260m .. 560m at y = 128 .. 156m!)
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 260.0 + rng() * 300.0,
        height: 128.0 + rng() * 28.0,
        speed: 0.95 + rng() * 0.8,
        bendScale: 0.30
      });
    }
  }

  const debrisGeo = new THREE.BufferGeometry();
  debrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPos, 3));
  const debrisMat = new THREE.PointsMaterial({
    map: puffTex,
    size: 46.0,
    color: '#5c564f',
    transparent: true,
    opacity: 0.48,
    depthWrite: false
  });
  const debrisPoints = new THREE.Points(debrisGeo, debrisMat);
  debrisPoints.frustumCulled = false;
  debrisPoints.renderOrder = 3;
  group.add(debrisPoints);

  // 5) 420 Instanced Tumbling 3D Lofted Debris Shards (splintered barn planks, branches & clods orbiting the vortex!)
  const chunkCount = 420;
  const chunkGeo = new THREE.BoxGeometry(1.15, 0.22, 0.42);
  const chunkMat = new THREE.MeshStandardMaterial({
    color: '#463729',
    roughness: 0.92,
    metalness: 0.04
  });
  const chunkInst = new THREE.InstancedMesh(chunkGeo, chunkMat, chunkCount);
  chunkInst.frustumCulled = false;
  chunkInst.renderOrder = 3;
  const chunkParams = [];
  for (let i = 0; i < chunkCount; i++) {
    chunkParams.push({
      angle: rng() * Math.PI * 2,
      radius: 72.0 + rng() * 195.0,
      height: 3.0 + Math.pow(rng(), 1.45) * 112.0,
      speed: 2.2 + rng() * 2.4,
      rx: rng() * Math.PI * 2,
      ry: rng() * Math.PI * 2,
      rz: rng() * Math.PI * 2,
      spinX: (rng() - 0.5) * 9.0,
      spinY: (rng() - 0.5) * 9.0,
      scale: 0.65 + rng() * 1.45
    });
  }
  const chunkDummy = new THREE.Object3D();
  group.add(chunkInst);

  let spinPhase = 0;

  return {
    group,
    update(state, elapsed, dt, flashInfo) {
      const vis = state.funnelVisibility;
      group.visible = vis > 0.01;
      if (!group.visible) return;

      const windMul = state.windMultiplier ?? 1.0;
      const widthMul = state.stormWidthMultiplier ?? 1.0;
      const depthFactor = state.funnelDepthFactor ?? 0.18;

      // Accumulate vortex spin phase cleanly according to Wind Speed slider!
      const spinScale = 0.35 + 0.65 * windMul;
      spinPhase += dt * spinScale;

      const groundY = getTerrainHeight(state.funnelX, state.funnelZ);
      group.position.set(state.funnelX, groundY - 1.2, state.funnelZ);
      // Scale tornado width with Storm Width while guaranteeing Z-clearance north of the village!
      group.scale.set(widthMul, 1.0, depthFactor / 0.18);

      funnelUniforms.uTime.value = spinPhase;
      funnelUniforms.uVisibility.value = vis;
      funnelUniforms.uFlash.value = flashInfo.intensity;
      funnelUniforms.uSunColor.value.copy(state.sunColor);
      funnelUniforms.uHorizonColor.value.copy(state.horizonColor);

      const posAttr = debrisGeo.attributes.position;
      const touchProgress = clamp(vis * 1.25, 0.0, 1.0);
      for (let i = 0; i < debrisCount; i++) {
        const p = debrisParams[i];
        p.angle += p.speed * dt * spinScale;
        const hFrac = clamp(p.height / 148.0, 0, 1);
        const bendX =
          (Math.sin(hFrac * 3.6 - spinPhase * 1.25) * (12.0 * (1 - hFrac * 0.60)) +
            Math.cos(spinPhase * 0.58) * 7.5 * (1 - hFrac)) *
          p.bendScale;
        const bendZ = Math.cos(hFrac * 3.0 - spinPhase * 1.05) * (2.5 * (1 - hFrac)) * p.bendScale;
        const rx = Math.cos(p.angle) * p.radius + bendX;
        const rz = Math.sin(p.angle) * (p.radius * 0.14) + bendZ; // Keep Z-depth tight north of z=-88 so village cottages remain untouched!
        const ry = lerp(148.0, p.height, touchProgress);
        posAttr.setXYZ(i, rx, ry, rz);
      }
      posAttr.needsUpdate = true;
      debrisMat.opacity = clamp(vis * 0.52, 0, 0.56);

      // Update tumbling 3D debris chunks
      for (let i = 0; i < chunkCount; i++) {
        const c = chunkParams[i];
        c.angle += c.speed * dt * spinScale;
        c.rx += c.spinX * dt * spinScale;
        c.ry += c.spinY * dt * spinScale;
        const hFrac = clamp(c.height / 148.0, 0, 1);
        const bendX = Math.sin(hFrac * 3.6 - spinPhase * 1.25) * (12.0 * (1 - hFrac * 0.60));
        const bendZ = Math.cos(hFrac * 3.0 - spinPhase * 1.05) * (2.5 * (1 - hFrac));
        chunkDummy.position.set(
          Math.cos(c.angle) * c.radius + bendX,
          lerp(148.0, c.height, touchProgress),
          Math.sin(c.angle) * (c.radius * 0.14) + bendZ
        );
        chunkDummy.rotation.set(c.rx, c.ry, c.rz);
        const sVis = c.scale * touchProgress;
        chunkDummy.scale.set(sVis, sVis, sVis);
        chunkDummy.updateMatrix();
        chunkInst.setMatrixAt(i, chunkDummy.matrix);
      }
      chunkInst.instanceMatrix.needsUpdate = true;
    }
  };
}

/**
 * Multi-Kilometer 3D Forked Lightning + Sprawling 1,200m Spider Anvil Crawlers across the 13-km storm wall!
 */
function buildLightningSystem(glowTex, rng, onStrike) {
  const group = new THREE.Group();

  const maxSegments = 480;
  const linePositions = new Float32Array(maxSegments * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lineGeo.setDrawRange(0, 0);

  const lineMat = new THREE.LineBasicMaterial({
    color: '#ebf5ff',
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
  flashSprite.scale.set(520, 260, 1);
  group.add(flashSprite);

  const flashLight = new THREE.DirectionalLight('#b5d8ff', 0);
  group.add(flashLight);

  let cooldown = 1.2;
  let flashIntensity = 0;
  let boltOpacity = 0;
  let restrikeTimer = -1;
  const strikePos = new THREE.Vector3(-180, 130, -280);

  function generateStormBolts(bolts) {
    let segCount = 0;
    function subdivide(ax, ay, az, bx, by, bz, disp, depth, branchProb) {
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
      subdivide(ax, ay, az, mx, my, mz, disp * 0.54, depth - 1, branchProb);
      subdivide(mx, my, mz, bx, by, bz, disp * 0.54, depth - 1, branchProb);

      if (depth >= 2 && rng() < branchProb) {
        const fx = mx + (rng() - 0.5) * disp * 2.6;
        const fy = my - Math.abs(ay - by) * (0.38 + rng() * 0.35) - (rng() - 0.3) * 14.0;
        const fz = mz + (rng() - 0.5) * disp * 1.8;
        subdivide(mx, my, mz, fx, fy, fz, disp * 0.46, depth - 2, branchProb * 0.72);
      }
    }

    for (const b of bolts) {
      subdivide(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, b.disp, 5, b.branchProb);
    }
    lineGeo.attributes.position.needsUpdate = true;
    lineGeo.setDrawRange(0, segCount * 2);
  }

  return {
    group,
    getFlashIntensity: () => flashIntensity,
    update(state, elapsed, dt) {
      cooldown -= dt;

      if (restrikeTimer > 0) {
        restrikeTimer -= dt;
        if (restrikeTimer <= 0) {
          flashIntensity = Math.max(flashIntensity, 0.94);
          boltOpacity = 1.0;
        }
      }

      if (cooldown <= 0 && state.lightningActivity > 0.08) {
        const isCloudToGround = state.lightningActivity > 0.25 && rng() < 0.72;
        // Strikes scale dynamically with Storm Width & View Distance along the storm wall!
        const widthMul = state.stormWidthMultiplier ?? 1.0;
        const sx = state.funnelX + (rng() - 0.5) * 980 * widthMul;
        const sz = state.funnelZ - 8 - rng() * 95;
        const sy = 146 + rng() * 58;

        strikePos.set(sx, sy * 0.72, sz);
        flashSprite.position.copy(strikePos);
        flashLight.position.set(sx, sy, sz);

        if (isCloudToGround) {
          const gy = getTerrainHeight(sx, sz);
          const bolts = [
            {
              x0: sx,
              y0: sy,
              z0: sz,
              x1: sx + (rng() - 0.5) * 55,
              y1: gy,
              z1: sz + (rng() - 0.5) * 35,
              disp: 44.0,
              branchProb: 0.52
            }
          ];
          // Simultaneous 600m-1,100m horizontal spider-lightning crawler across the shelf base!
          if (rng() < 0.75) {
            bolts.push({
              x0: sx,
              y0: sy,
              z0: sz,
              x1: sx + (rng() > 0.5 ? 1 : -1) * (380 + rng() * 520),
              y1: sy + (rng() - 0.5) * 28,
              z1: sz + (rng() - 0.5) * 75,
              disp: 72.0,
              branchProb: 0.60
            });
          }
          generateStormBolts(bolts);
          boltOpacity = 1.0;
          flashIntensity = 1.0;
          restrikeTimer = 0.065 + rng() * 0.06;
        } else {
          // Colossal 900m-wide horizontal anvil crawler across the sky!
          const span = 520 + rng() * 580;
          generateStormBolts([
            {
              x0: sx - span * 0.5,
              y0: sy,
              z0: sz,
              x1: sx + span * 0.5,
              y1: sy - 8 + (rng() - 0.5) * 24,
              z1: sz + (rng() - 0.5) * 65,
              disp: 85.0,
              branchProb: 0.62
            }
          ]);
          boltOpacity = 0.72;
          flashIntensity = 0.70;
          restrikeTimer = -1;
        }

        const distMeters = Math.hypot(sx, sz - 43);
        if (onStrike) {
          onStrike({
            isCloudToGround,
            distanceNorm: clamp(distMeters / 1200, 0.15, 1.0),
            pan: clamp(sx / 750, -0.95, 0.95)
          });
        }

        cooldown = lerp(3.4, 0.72, state.lightningActivity) * (0.60 + rng() * 0.75);
      }

      flashIntensity = Math.max(0, flashIntensity - dt * 4.5);
      boltOpacity = Math.max(0, boltOpacity - dt * 6.0);

      lineMat.opacity = boltOpacity;
      flashSprite.material.opacity = flashIntensity * 0.58;
      flashLight.intensity = flashIntensity * 7.5;

      return {
        intensity: flashIntensity,
        position: strikePos
      };
    }
  };
}

/**
 * Horizon-Wide GPU Rain Streak Curtain (28,000 streaks across a wide expanse while sparing the bystander ridge)
 */
function buildRainSystem(rainTex, rng) {
  const count = 28000;
  const baseGeo = new THREE.PlaneGeometry(0.06, 1.85);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;

  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = (rng() - 0.5) * 640; // Wide 640m foreground/midground rain curtain
    seeds[i * 4 + 1] = rng() * 88;
    seeds[i * 4 + 2] = -260 + rng() * 297; // Stops cleanly at z=+37 in front of bystander ridge z=43!
    seeds[i * 4 + 3] = 0.78 + rng() * 0.54;
  }

  instGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  instGeo.instanceCount = count;
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40, -90), 800);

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
        float fallSpeed = (36.0 + uWind * 15.0) * aSeed.w;
        float y = 80.0 - mod(aSeed.y + uTime * fallSpeed, 88.0);
        float driftX = mod(aSeed.x + 320.0 + uTime * uWind * 16.0, 640.0) - 320.0;

        float slant = -uWind * 0.40;
        vec3 local = position;
        local.y *= (0.72 + uIntensity * 0.68);
        vec3 tilted = vec3(
          local.x + local.y * slant,
          local.y,
          local.z
        );

        vec3 worldPos = vec3(driftX, y, aSeed.z) + tilted;
        float dist = length(worldPos - cameraPosition);
        float sanctuaryDry = smoothstep(37.0, 22.0, aSeed.z);
        vAlpha = uIntensity * sanctuaryDry * smoothstep(320.0, 28.0, dist);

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
        vec3 col = uLightColor + vec3(0.65, 0.80, 1.0) * uFlash * 0.95;
        gl_FragColor = vec4(col, tex.a * vAlpha * 0.44);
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
 * Low petrichor valley mist & wheeling starling/swallow flock
 */
function buildMistAndBirds(puffTex, rng) {
  const group = new THREE.Group();

  const mistMat = new THREE.SpriteMaterial({
    map: puffTex,
    color: '#e8d5bd',
    transparent: true,
    opacity: 0.14,
    depthWrite: false
  });
  const mists = [];
  for (let i = 0; i < 48; i++) {
    const sp = new THREE.Sprite(mistMat);
    const z = -140 + rng() * 145;
    const x = -120 + rng() * 240;
    const y = getTerrainHeight(x, z) + 2.2 + rng() * 3.8;
    sp.position.set(x, y, z);
    const sc = 28 + rng() * 34;
    sp.scale.set(sc * 1.9, sc * 0.55, 1);
    group.add(sp);
    mists.push({ sprite: sp, baseX: x, speed: 0.6 + rng() * 0.8 });
  }

  const birdCount = 65;
  const wingGeo = new THREE.BufferGeometry();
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
      rad: 26 + rng() * 38,
      yOffset: rng() * 15,
      flapSpeed: 8.5 + rng() * 4.5,
      phase: rng() * Math.PI * 2
    });
  }
  const dummy = new THREE.Object3D();

  return {
    group,
    update(state, elapsed) {
      const mistOpacity =
        0.09 * (1.0 - state.stormPresence) +
        state.eyeFactor * 0.12 +
        state.clearingGlow * 0.22;
      mistMat.opacity = mistOpacity;
      mistMat.color.copy(state.fogColor).lerp(new THREE.Color('#fff0db'), 0.35);

      for (const m of mists) {
        m.sprite.position.x = m.baseX + Math.sin(elapsed * 0.08 * m.speed + m.baseX) * 8.0;
      }

      const birdVis = clamp(
        (1.0 - state.stormPresence * 1.4) + state.eyeFactor * 1.1 + state.clearingGlow * 1.2,
        0,
        1
      );
      birdMesh.visible = birdVis > 0.05;
      if (birdMesh.visible) {
        const flockCenterX = Math.sin(elapsed * 0.14) * 32;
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
