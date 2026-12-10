import * as THREE from 'three';
import { createRng, getTerrainHeight, lerp, clamp } from '../utils/math.js';

/**
 * Builds a colossal, horizon-spanning Supercell Storm & Overhead Eye Cathedral:
 * 1. Horizon-Wide Multi-Tiered Supercell Cloud Architecture (4,200 volumetric lit cloud billboards
 *    stretching >1,300m across the horizon with sculpted 3-tier striated Arcus Shelf-Cloud Wedges,
 *    boiling Cumulonimbus Eyewall Stadium, spiral Feeder/Inflow Tail Bands, golden-lit Mammatus
 *    pouches, and vast Stratospheric Anvil Canopy).
 * 2. Sculpted Striated 3D Arcus Shelf-Cloud Collars & Low Scud/Pannus Cloud Wisps racing in the inflow.
 * 3. Volumetric God-Ray Shafts pouring down through the Eye and post-storm clearing breaks.
 * 4. Multi-Vortex Wedge-to-Stovepipe Mesocyclone Tornado Funnel:
 *    - Wide sculpted mesocyclone condensation horn + inner high-velocity core cylinder
 *    - 3 orbiting Suction Sub-Vortices dancing around the main funnel foot
 *    - Translucent outer RFD / Condensation Ghost Sheath
 *    - Rotating Wall-Cloud Pedestal Collar + Multi-Ring Swirling Ground Dust & Lofted Debris Cloud
 *    - Distant Rain-Shaft / Hail-Core Virga Columns flanking the storm wall across the horizon
 * 5. Dual-Bolt Procedural 3D Forked Lightning + Wide Anvil Crawler Bolts (with synchronized thunder).
 * 6. Horizon-Wide GPU Wind-Slanted Rain Curtain (26,000 streaks).
 * 7. Post-Storm Valley Petrichor Mist & Evening Swallow/Starling Murmuration Flock.
 */
export function createStormSystem(textures, onLightningStrike) {
  const root = new THREE.Group();
  const rng = createRng(551903);

  // 1. Horizon-Spanning Volumetric Rotating Supercell & Eyewall Amphitheater (4,200 puffs)
  const cloudSystem = buildSupercellClouds(textures.cloudPuff, rng);
  root.add(cloudSystem.mesh);

  // 2. Sculpted Striated 3D Arcus Shelf-Cloud Ribs & Distant Precipitation Virga Shafts
  const shelfAndVirga = buildArcusShelfAndVirga(textures.rainStreak, rng);
  root.add(shelfAndVirga.group);

  // 3. Cathedral God-Rays (Act IV Eye shafts + Act V clearing sunset beams)
  const godRays = buildGodRays();
  root.add(godRays.group);

  // 4. Wide Multi-Vortex Tornado Funnel, Wall-Cloud Collar, Suction Vortices & Debris Cloud
  const vortex = buildTornadoVortex(textures.cloudPuff, rng);
  root.add(vortex.group);

  // 5. Multi-Branching 3D Lightning Bolts + Wide Anvil Crawlers
  const lightning = buildLightningSystem(textures.lightningBolt, rng, onLightningStrike);
  root.add(lightning.group);

  // 6. Horizon-Wide GPU Wind-Slanted Rain Curtain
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
      cloudSystem.update(state, elapsed, flash, camera);
      shelfAndVirga.update(state, elapsed, flash);
      godRays.update(state, elapsed, camera);
      vortex.update(state, elapsed, dt, flash);
      rain.update(state, elapsed, camera);
      mistAndBirds.update(state, elapsed);
    }
  };
}

/**
 * 4,200 instanced volumetric cloud billboards spanning >1,300m horizontally so the storm fills
 * the entire 16:9 horizon from edge to edge while preserving the crisp 105m-radius calm Eye overhead!
 */
function buildSupercellClouds(cloudTex, rng) {
  const count = 4200;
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

    if (u < 0.34) {
      // Tier 0: Towering Sloped Eyewall Stadium (forms the breathtaking circular cathedral wall in Act IV!)
      const hFrac = rng();
      altY = 82 + hFrac * 150; // 82m deck up to 232m stratospheric tower
      radius = 98 + hFrac * 82 + (rng() - 0.5) * 28;
      angle = rng() * Math.PI * 2;
      angSpeed = 0.088 + (1.0 - hFrac) * 0.065;
      size = 48 + hFrac * 54 + rng() * 26;
      shade = 0.22 + hFrac * 0.78;
      stretchX = 1.15; // Slightly elliptical E-W
    } else if (u < 0.64) {
      // Tier 1: Colossal Horizon-Wide Arcus Shelf & Spiral Inflow Feeder Bands (stretching 1.85x wider E-W!)
      const bandIdx = i % 5;
      const spiralProg = rng();
      angle = (bandIdx * Math.PI * 2) / 5 + spiralProg * 2.75 + (rng() - 0.5) * 0.38;
      radius = 132 + spiralProg * 360 + (rng() - 0.5) * 44; // Reaches > 850m wide with stretchX!
      altY = 76 + spiralProg * 52 + rng() * 26;
      angSpeed = 0.048 - spiralProg * 0.018;
      size = 62 + spiralProg * 38 + rng() * 48;
      shade = 0.08 + ((altY - 65) / 130) * 0.44;
      stretchX = 1.82; // Stretches supercell across the ENTIRE left-to-right horizon!
    } else if (u < 0.80) {
      // Tier 2: Low Ragged Scud / Pannus & Mammatus Underbelly Pouches flanking the wide storm wings
      angle = rng() * Math.PI * 2;
      radius = 165 + rng() * 380;
      altY = 58 + rng() * 34;
      angSpeed = 0.068;
      size = 44 + rng() * 38;
      shade = 0.05 + rng() * 0.22; // Deep menacing charcoal-bruised scud
      stretchX = 1.95;
    } else {
      // Tier 3: Vast Stratospheric Anvil Canopy & Overshooting Top (leaves central r < 120m open for the Eye!)
      radius = 126 + rng() * 440;
      altY = 148 + rng() * 85;
      angle = rng() * Math.PI * 2;
      angSpeed = 0.026;
      size = 105 + rng() * 88;
      shade = 0.56 + rng() * 0.44;
      stretchX = 1.75;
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
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 95, -60), 1400);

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
      varying vec3 vWorldPos;
      varying float vEyeRim;
      varying float vHailVault;

      void main() {
        vUv = uv;
        vShade = aStyle.y;

        // Cyclonic rotation around the supercell's vertical axis
        float ang = aPolar.z + uTime * aPolar.w;
        float eyeExpand = 1.0 + uEyeFactor * 0.12;
        float rad = aPolar.x * eyeExpand;

        // During Act IV (Inside the Eye), morph stretchX toward circular 1.08 so the overhead Eye is a pure cathedral ring;
        // During approach/tempest/retreat, stretch 1.85x horizontally so the storm wall spans the entire horizon!
        float horizStretch = mix(aStyle.w, 1.08, uEyeFactor * 0.85);

        vec3 centerWorld = vec3(
          uStormCenter.x + cos(ang) * rad * horizStretch,
          aPolar.y + sin(uTime * 0.45 + aPolar.z * 3.0) * 2.2,
          uStormCenter.z + sin(ang) * rad * 0.86
        );

        // Camera-facing billboard with subtle boiling roll & horizontal shelf elongation on lower clouds
        float roll = aStyle.z + uTime * 0.028 * (aPolar.y < 95.0 ? 1.0 : -0.5);
        float cr = cos(roll);
        float sr = sin(roll);
        vec2 localScaled = vec2(position.x * (aPolar.y < 105.0 ? 1.32 : 1.08), position.y);
        vec2 rolled = vec2(
          localScaled.x * cr - localScaled.y * sr,
          localScaled.x * sr + localScaled.y * cr
        ) * aStyle.x;

        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp    = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);

        vec3 worldPos = centerWorld + camRight * rolled.x + camUp * rolled.y;
        vWorldPos = worldPos;
        vEyeRim = smoothstep(175.0, 96.0, aPolar.x) * smoothstep(50.0, 155.0, aPolar.y);
        // Inner mesocyclone hail-vault greenish-teal core signature
        vHailVault = smoothstep(280.0, 110.0, aPolar.x) * (1.0 - smoothstep(75.0, 145.0, aPolar.y));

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
      varying vec3 vWorldPos;
      varying float vEyeRim;
      varying float vHailVault;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.02) discard;

        // Multi-channel volumetric cloud texture:
        // tex.r = self-shadowed cauliflower dome luminance
        // tex.g = thin-edge silver-lining scatter
        // tex.b = deep core density for subsurface lightning glow
        vec3 darkUnderbelly = vec3(0.028, 0.038, 0.058);
        vec3 hailTealCore   = vec3(0.052, 0.138, 0.156);
        vec3 slateMid       = vec3(0.18, 0.22, 0.29);
        vec3 crownLit       = mix(vec3(0.68, 0.72, 0.80), uSunColor * 1.18, 0.68);

        float verticalGrad = clamp(vShade * 0.76 + tex.r * 0.34 + vUv.y * 0.18 - 0.12, 0.0, 1.0);
        vec3 col = mix(darkUnderbelly, mix(slateMid, hailTealCore, vHailVault * 0.78), smoothstep(0.04, 0.46, verticalGrad));
        col = mix(col, crownLit, smoothstep(0.44, 0.96, verticalGrad));

        // Crisp warm amber rim-scattering on thin cauliflower cloud edges
        float silverLining = tex.g * smoothstep(0.25, 0.85, verticalGrad);
        col += uSunColor * silverLining * (0.22 + uClearingGlow * 0.35 + uEyeFactor * 0.25);

        // Golden cathedral rim along the inner Eye wall in Act IV!
        vec3 eyeGold = vec3(1.0, 0.82, 0.50);
        col += eyeGold * vEyeRim * uEyeFactor * 0.58 * tex.r;

        // Post-storm warm sunset salmon/amber wash on receding eastern clouds
        col = mix(col, uHorizonColor * 1.18, uClearingGlow * 0.44 * verticalGrad);

        // Deep internal volumetric lightning scattering!
        float dLight = length(vWorldPos - uLightningPos);
        float localFlash = exp(-dLight * 0.0068) * uLightningFlash;
        col += vec3(0.62, 0.82, 1.0) * (localFlash * (1.2 + tex.b * 1.1) + uLightningFlash * 0.16 * tex.g);

        // Keep clean sightline window below cloud deck (y < 72m) right around the main funnel so the whole funnel is crystal clear!
        float dist = length(vWorldPos - cameraPosition);
        float distAlpha = smoothstep(980.0, 480.0, dist) * 0.55 + 0.45;
        float funnelClear = mix(
          1.0,
          smoothstep(54.0, 76.0, vWorldPos.y),
          uFunnelVis * smoothstep(92.0, 36.0, length(vWorldPos.xz - uFunnelPos))
        );
        float alpha = tex.a * 0.48 * distAlpha * funnelClear * (0.42 + uStormPresence * 0.58 + uClearingGlow * 0.26);

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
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
 * Adds dramatic wide-scale mesocyclone structure across the horizon:
 * 1. Three stacked, curved 3D Striated Arcus Shelf-Cloud Wedges ("mothership" laminar collars spanning 520m+ wide!)
 * 2. Distant Flanking Rain-Foot / Hail-Shaft Virga Columns pouring from the storm wings on the far horizon
 *    (carefully parted around the tornado funnel so the funnel itself remains 100% unobstructed!).
 */
function buildArcusShelfAndVirga(rainTex, rng) {
  const group = new THREE.Group();

  // A) Stacked Curved Laminar Arcus Shelf-Cloud Collars (spanning a 220-degree arc, 240m..340m radius, stretched 1.75x E-W!)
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
        // Organic rolling Kelvin-Helmholtz wave undulation along the shelf lip
        p.y += sin(uv.x * 24.0 + uTime * 0.9) * 2.4 + cos(uv.x * 11.0 - uTime * 0.5) * 3.2;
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
        //Sharp laminar horizontal shelf striations ("whale's mouth" / "mothership" terraces!)
        float stria1 = sin(vUv.y * 28.0 + sin(vUv.x * 16.0 - uTime * 0.4) * 2.2) * 0.5 + 0.5;
        float stria2 = cos(vUv.y * 54.0 - uTime * 0.8 + vUv.x * 9.0) * 0.5 + 0.5;
        float bands = 0.55 + 0.30 * stria1 + 0.20 * stria2;

        float horizFade = sin(vUv.x * 3.14159);
        float vertFade = sin(vUv.y * 3.14159);
        float graze = pow(abs(dot(vNormalV, vViewV)), 0.65);

        vec3 darkLip = vec3(0.032, 0.046, 0.070);
        vec3 tealShelf = vec3(0.085, 0.155, 0.185);
        vec3 rimAmber = uSunColor * 0.58;

        vec3 col = mix(darkLip, tealShelf, vUv.y * bands);
        col += rimAmber * smoothstep(0.55, 0.98, vUv.y) * 0.48;
        col += vec3(0.65, 0.82, 1.0) * uFlash * 0.65;

        float alpha = horizFade * vertFade * graze * bands * uOpacity * 0.56;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
      }
    `
  });

  const shelfGroup = new THREE.Group();
  const tiers = [
    { rTop: 215, rBot: 255, h: 19, y: 78 },
    { rTop: 248, rBot: 292, h: 17, y: 92 },
    { rTop: 280, rBot: 328, h: 16, y: 106 }
  ];
  for (const t of tiers) {
    const geo = new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 56, 8, true, -Math.PI * 0.68, Math.PI * 1.36);
    geo.scale(1.65, 1.0, 0.85); // Wide horizon-spanning elliptical arc!
    const m = new THREE.Mesh(geo, shelfMat);
    m.position.y = t.y;
    m.frustumCulled = false;
    m.renderOrder = 2;
    shelfGroup.add(m);
  }
  group.add(shelfGroup);

  // B) Distant Horizon Rain-Foot & Hail-Shaft Virga Curtains flanking the left and right wings of the supercell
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
        float streak1 = sin(vUv.x * 42.0 + vUv.y * 8.0) * 0.5 + 0.5;
        float fall = fract(vUv.y * 2.5 + uTime * 0.55);
        vec4 rTex = texture2D(uMap, vec2(fract(vUv.x * 14.0), fall));
        float edge = sin(vUv.x * 3.14159) * sin(vUv.y * 3.14159);
        vec3 col = uColor + vec3(0.60, 0.78, 1.0) * uFlash * 0.7;
        float alpha = edge * (0.55 + 0.45 * streak1 + rTex.a * 0.25) * uOpacity * 0.42;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const virgaGroup = new THREE.Group();
  // Flanking shafts placed wide to the West (-165, -95) and East (+95, +170) of the storm center so they frame—never block—the funnel!
  const virgaOffsets = [
    { dx: -175, dz: -25, w: 95, h: 82, slant: -0.22 },
    { dx: -105, dz: -35, w: 78, h: 80, slant: -0.18 },
    { dx: 105, dz: -30, w: 84, h: 80, slant: -0.20 },
    { dx: 180, dz: -20, w: 98, h: 82, slant: -0.24 }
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
      shelfGroup.position.set(state.stormCenterX, 0, state.stormCenterZ);
      shelfGroup.rotation.y = Math.sin(elapsed * 0.05) * 0.12;
      shelfUniforms.uTime.value = elapsed;
      shelfUniforms.uOpacity.value = shelfVis;
      shelfUniforms.uSunColor.value.copy(state.sunColor);
      shelfUniforms.uFlash.value = flashInfo.intensity;

      virgaGroup.position.set(state.stormCenterX, 0, state.stormCenterZ - 15);
      virgaUniforms.uTime.value = elapsed;
      virgaUniforms.uOpacity.value = shelfVis * (0.55 + state.rainIntensity * 0.45);
      virgaUniforms.uColor.value.copy(state.fogColor).lerp(new THREE.Color('#2c3e52'), 0.65);
      virgaUniforms.uFlash.value = flashInfo.intensity;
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
    { x: -24, z: -48, rTop: 10, rBot: 36, h: 162, tiltZ: -0.22, tiltX: 0.08 },
    { x: 6, z: -64, rTop: 13, rBot: 46, h: 168, tiltZ: -0.18, tiltX: 0.04 },
    { x: 28, z: -38, rTop: 8, rBot: 28, h: 155, tiltZ: -0.25, tiltX: 0.1 },
    { x: -42, z: -72, rTop: 11, rBot: 38, h: 165, tiltZ: -0.20, tiltX: 0.05 },
    { x: 48, z: -68, rTop: 10, rBot: 34, h: 160, tiltZ: -0.21, tiltX: 0.06 }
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
 * Wide Multi-Vortex Tornado Funnel, Translucent Ghost Condensation Sheath, Orbiting Suction Vortices,
 * Rotating Wall-Cloud Pedestal Collar & Swirling Ground Debris Cloud on the northern plain (z ~ -108).
 *
 * Upgraded to be much wider, richer, and hyper-detailed from ground touchdown to the mesocyclone mouth:
 * - Main Wedge/Horn Vortex: 5.8m touchdown core -> 13.5m roaring trunk -> 38m wide flaring wall-cloud mouth!
 * - Outer Translucent Condensation Sheath: 1.48x wider counter-rippling RFD ghost collar wrapping the trunk
 * - 3 Orbiting Suction Sub-Vortices: slender helical tendrils dancing cyclonically around the lower vortex
 * - 520 Volumetric Debris, Dust-Foot, Helical Sheath & Wall-Cloud Pedestal Puffs
 */
function buildTornadoVortex(puffTex, rng) {
  const group = new THREE.Group();

  const radialSegs = 52;
  const heightSegs = 72;
  const height = 76;

  function createHornGeometry(scaleRadius = 1.0) {
    const g = new THREE.CylinderGeometry(1.0, 1.0, height, radialSegs, heightSegs, true);
    g.translate(0, height * 0.5, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const h = clamp(y / height, 0, 1);
      // Powerful wide wedge-to-horn tornado profile:
      // 5.6m ground touchdown -> 14m mid-trunk -> 38m wide mesocyclone mouth + violent ground debris foot flare!
      const flare =
        (5.4 +
          Math.pow(h, 1.45) * 14.8 +
          Math.pow(Math.max(0, (h - 0.56) / 0.44), 2.0) * 21.5 +
          Math.pow(1.0 - Math.min(1.0, h / 0.18), 2.0) * 5.2) *
        scaleRadius;
      pos.setX(i, pos.getX(i) * flare);
      pos.setZ(i, pos.getZ(i) * flare);
    }
    g.computeVertexNormals();
    return g;
  }

  const funnelUniforms = {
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
      float h = uv.y; // 0 at ground touchdown, 1 at wall-cloud ceiling (76m)
      vec3 p = position;

      float touchProgress = clamp(uVisibility * 1.25, 0.0, 1.0);
      p.y = mix(76.0, p.y, touchProgress);

      // Helical surface ridges rippling upward along the funnel wall!
      float ridge = sin(uv.x * 31.4159 + h * 22.0 - uTime * 13.0 + uTwistPhase) * 0.65;
      p.xz *= (1.0 + ridge * 0.055);

      // Iconic sinuous S-curve snake bend of a massive live tornado!
      float bendX = sin(h * 4.4 - uTime * 1.95) * (5.6 * (1.0 - h * 0.62)) + cos(uTime * 0.82) * 3.2 * (1.0 - h);
      float bendZ = cos(h * 3.8 - uTime * 1.60) * (3.4 * (1.0 - h));
      p.x += bendX;
      p.z += bendZ;

      vec4 wp = modelMatrix * vec4(p, 1.0);
      vNormalW = normalize(mat3(modelMatrix) * normal);
      vViewW = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  // 1) Dense Inner Funnel Core & Striated Condensation Wall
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
        // High-detail multi-scale helical cloud bands & turbulent vortex filaments
        float spiral1 = sin(vUv.x * 25.1327 + vUv.y * 30.0 - uTime * 13.5) * 0.5 + 0.5;
        float spiral2 = cos(vUv.x * 50.2655 - vUv.y * 24.0 - uTime * 19.0) * 0.5 + 0.5;
        float spiral3 = sin(vUv.x * 12.5664 + vUv.y * 14.0 - uTime * 8.5) * 0.5 + 0.5;
        float horizRings = sin(vUv.y * 68.0 - uTime * 9.0 + spiral1 * 3.0) * 0.5 + 0.5;
        float texBand = 0.46 + 0.24 * spiral1 + 0.16 * spiral2 + 0.12 * spiral3 + 0.12 * horizRings;

        float ndv = abs(dot(normalize(vNormalW), normalize(vViewW)));
        float silhouette = smoothstep(0.03, 0.40, ndv);
        // Strong backlit atmospheric rim-glow so the full funnel pops dramatically against dark clouds!
        float rimGlow = pow(1.0 - ndv, 2.1) * smoothstep(0.02, 0.24, ndv);

        float endFade = smoothstep(0.0, 0.035, vUv.y) * smoothstep(1.0, 0.93, vUv.y);

        vec3 dustFoot  = vec3(0.26, 0.20, 0.15);
        vec3 midTrunk  = mix(vec3(0.17, 0.21, 0.27), uHorizonColor * 0.88, 0.36);
        vec3 topCollar = vec3(0.08, 0.11, 0.16);

        vec3 baseCol = mix(dustFoot, midTrunk, smoothstep(0.0, 0.28, vUv.y));
        baseCol = mix(baseCol, topCollar, smoothstep(0.68, 1.0, vUv.y));
        baseCol *= (0.74 + 0.44 * texBand);

        baseCol += mix(vec3(0.60, 0.72, 0.84), uSunColor, 0.55) * rimGlow * 0.92;
        baseCol += vec3(0.74, 0.88, 1.0) * uFlash * (0.80 + rimGlow * 1.35);

        float alpha = silhouette * endFade * (0.80 + 0.20 * texBand) * clamp(uVisibility * 1.15, 0.0, 1.0);
        gl_FragColor = vec4(baseCol, clamp(alpha, 0.0, 0.97));
      }
    `
  });

  const coreMesh = new THREE.Mesh(createHornGeometry(1.0), coreMat);
  coreMesh.frustumCulled = false;
  coreMesh.renderOrder = 3;
  group.add(coreMesh);

  // 2) Wide Translucent Outer Condensation / Dust Ghost Sheath (1.46x wider outer vortex veil!)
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
      uniform float uTime;
      uniform float uVisibility;
      uniform float uFlash;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewW;

      void main() {
        if (uVisibility < 0.01) discard;
        float wisp1 = sin(vUv.x * 18.8496 - vUv.y * 22.0 - uTime * 15.0) * 0.5 + 0.5;
        float wisp2 = cos(vUv.x * 31.4159 + vUv.y * 16.0 - uTime * 11.0) * 0.5 + 0.5;
        float veil = pow(wisp1 * wisp2, 1.35);

        float ndv = abs(dot(normalize(vNormalW), normalize(vViewW)));
        float edgeMask = smoothstep(0.02, 0.32, ndv) * (1.0 - smoothstep(0.45, 0.95, ndv) * 0.45);
        // Strongest around ground debris foot (0..0.38) and upper wall-cloud collar (0.65..0.96)
        float heightWeight = (1.0 - smoothstep(0.10, 0.55, vUv.y) * 0.45) * smoothstep(0.0, 0.04, vUv.y) * smoothstep(1.0, 0.90, vUv.y);

        vec3 col = mix(vec3(0.28, 0.23, 0.19), vec3(0.20, 0.25, 0.31), smoothstep(0.0, 0.45, vUv.y));
        col += uSunColor * 0.24 * (1.0 - ndv);
        col += vec3(0.70, 0.85, 1.0) * uFlash * 0.85;

        float alpha = edgeMask * heightWeight * (0.24 + 0.52 * veil) * uVisibility * 0.62;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.58));
      }
    `
  });

  const sheathMesh = new THREE.Mesh(createHornGeometry(1.46), sheathMat);
  sheathMesh.frustumCulled = false;
  sheathMesh.renderOrder = 3;
  group.add(sheathMesh);

  // 3) Three Orbiting Multi-Vortex Suction Sub-Vortices dancing cyclonically around the lower/mid tornado!
  const subVortexGeo = new THREE.CylinderGeometry(1.35, 0.65, 42, 14, 24, true);
  subVortexGeo.translate(0, 21, 0);
  const subVortices = [];
  for (let s = 0; s < 3; s++) {
    const svMat = new THREE.ShaderMaterial({
      uniforms: {
        ...funnelUniforms,
        uSeed: { value: s * 2.094 }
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
          // Orbit cyclonically around main funnel trunk while spiraling inward with height!
          float orbitAng = uTime * 3.6 + uSeed + h * 3.4;
          float orbitRad = mix(11.5, 16.5, h);
          vec3 p = position;
          p.y = mix(74.0, p.y, clamp(uVisibility * 1.25, 0.0, 1.0));
          float mainBendX = sin(h * 0.55 * 4.4 - uTime * 1.95) * 4.8 + cos(uTime * 0.82) * 2.5 * (1.0 - h * 0.5);
          float mainBendZ = cos(h * 0.55 * 3.8 - uTime * 1.60) * 2.8 * (1.0 - h * 0.5);

          p.x += cos(orbitAng) * orbitRad + mainBendX;
          p.z += sin(orbitAng) * orbitRad + mainBendZ;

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
          float twist = sin(vUv.x * 18.84 + vUv.y * 20.0 - uTime * 18.0) * 0.5 + 0.5;
          vec3 col = mix(vec3(0.25, 0.21, 0.17), vec3(0.22, 0.27, 0.33), vUv.y) + vec3(0.7, 0.85, 1.0) * uFlash * 0.85;
          gl_FragColor = vec4(col, fade * (0.45 + 0.35 * twist) * uVisibility * 0.65);
        }
      `
    });
    const svMesh = new THREE.Mesh(subVortexGeo, svMat);
    svMesh.frustumCulled = false;
    svMesh.renderOrder = 3;
    group.add(svMesh);
    subVortices.push(svMesh);
  }

  // 4) 520 Volumetric Puffs: Wide Swirling Ground Dust-Foot, Lofted Debris Ring, Helical Trunk Wisps & Broad Rotating Wall-Cloud Pedestal!
  const debrisCount = 520;
  const debrisPos = new Float32Array(debrisCount * 3);
  const debrisParams = [];
  for (let i = 0; i < debrisCount; i++) {
    if (i < 220) {
      // Wide violent ground dust & debris bowl (radius 5m .. 34m, y = 0.8 .. 15m)
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 5.0 + rng() * 29.0,
        height: 0.8 + rng() * 14.5,
        speed: 4.4 + rng() * 3.0,
        bendScale: 1.0
      });
    } else if (i < 360) {
      // Helical outer condensation & lofted soil wisps spiraling up the wide trunk (y = 14 .. 64m)
      const h = 14.0 + rng() * 50.0;
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 7.5 + Math.pow(h / 76, 1.45) * 18.0 + rng() * 6.5,
        height: h,
        speed: 3.1 + rng() * 2.2,
        bendScale: 1.0
      });
    } else {
      // Massive Rotating Wall-Cloud Pedestal Collar (radius 22m .. 58m at y = 66 .. 80m!)
      debrisParams.push({
        angle: rng() * Math.PI * 2,
        radius: 22.0 + rng() * 36.0,
        height: 66.0 + rng() * 14.0,
        speed: 1.5 + rng() * 1.1,
        bendScale: 0.32
      });
    }
  }

  const debrisGeo = new THREE.BufferGeometry();
  debrisGeo.setAttribute('position', new THREE.BufferAttribute(debrisPos, 3));
  const debrisMat = new THREE.PointsMaterial({
    map: puffTex,
    size: 15.5,
    color: '#5c564f',
    transparent: true,
    opacity: 0.46,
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
        const hFrac = clamp(p.height / 76.0, 0, 1);
        const bendX =
          (Math.sin(hFrac * 4.4 - elapsed * 1.95) * (5.6 * (1 - hFrac * 0.62)) +
            Math.cos(elapsed * 0.82) * 3.2 * (1 - hFrac)) *
          p.bendScale;
        const bendZ = Math.cos(hFrac * 3.8 - elapsed * 1.60) * (3.4 * (1 - hFrac)) * p.bendScale;
        const rx = Math.cos(p.angle) * p.radius + bendX;
        const rz = Math.sin(p.angle) * p.radius + bendZ;
        const ry = lerp(76.0, p.height, touchProgress);
        posAttr.setXYZ(i, rx, ry, rz);
      }
      posAttr.needsUpdate = true;
      debrisMat.opacity = clamp(vis * 0.50, 0, 0.54);
    }
  };
}

/**
 * Horizon-Wide Multi-Branching 3D Lightning Bolts + Spider Anvil Crawlers!
 * Supports simultaneous forked cloud-to-ground strikes and sprawling 280m horizontal anvil crawlers
 * across the entire width of the storm wall.
 */
function buildLightningSystem(glowTex, rng, onStrike) {
  const group = new THREE.Group();

  const maxSegments = 360;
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
  flashSprite.scale.set(240, 145, 1);
  group.add(flashSprite);

  const flashLight = new THREE.DirectionalLight('#b5d8ff', 0);
  group.add(flashLight);

  let cooldown = 1.4;
  let flashIntensity = 0;
  let boltOpacity = 0;
  let restrikeTimer = -1;
  const strikePos = new THREE.Vector3(-120, 75, -120);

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
      const my = (ay + by) * 0.5 + (rng() - 0.5) * disp * 0.34;
      const mz = (az + bz) * 0.5 + (rng() - 0.5) * disp;
      subdivide(ax, ay, az, mx, my, mz, disp * 0.54, depth - 1, branchProb);
      subdivide(mx, my, mz, bx, by, bz, disp * 0.54, depth - 1, branchProb);

      if (depth >= 2 && rng() < branchProb) {
        const fx = mx + (rng() - 0.5) * disp * 2.4;
        const fy = my - Math.abs(ay - by) * (0.38 + rng() * 0.35) - (rng() - 0.3) * 10.0;
        const fz = mz + (rng() - 0.5) * disp * 1.9;
        subdivide(mx, my, mz, fx, fy, fz, disp * 0.45, depth - 2, branchProb * 0.7);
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
          flashIntensity = Math.max(flashIntensity, 0.92);
          boltOpacity = 1.0;
        }
      }

      if (cooldown <= 0 && state.lightningActivity > 0.08) {
        const isCloudToGround = state.lightningActivity > 0.28 && rng() < 0.68;
        // Spread strikes across the entire 460m-wide supercell wall!
        const sx = state.stormCenterX + (rng() - 0.5) * 420;
        const sz = Math.min(-86, state.stormCenterZ - 28 + (rng() - 0.5) * 95);
        const sy = 88 + rng() * 44;

        strikePos.set(sx, sy * 0.68, sz);
        flashSprite.position.copy(strikePos);
        flashLight.position.set(sx, sy, sz);

        if (isCloudToGround) {
          const gy = getTerrainHeight(sx, sz);
          const bolts = [
            {
              x0: sx,
              y0: sy,
              z0: sz,
              x1: sx + (rng() - 0.5) * 32,
              y1: gy,
              z1: sz + (rng() - 0.5) * 20,
              disp: 26.0,
              branchProb: 0.48
            }
          ];
          // Often spawn a simultaneous horizontal spider-lightning crawler across the cloud base!
          if (rng() < 0.65) {
            bolts.push({
              x0: sx,
              y0: sy,
              z0: sz,
              x1: sx + (rng() > 0.5 ? 1 : -1) * (95 + rng() * 110),
              y1: sy + (rng() - 0.5) * 18,
              z1: sz + (rng() - 0.5) * 45,
              disp: 32.0,
              branchProb: 0.55
            });
          }
          generateStormBolts(bolts);
          boltOpacity = 1.0;
          flashIntensity = 1.0;
          restrikeTimer = 0.065 + rng() * 0.06;
        } else {
          // Sprawling 240m horizontal anvil crawler across the storm canopy!
          const span = 110 + rng() * 130;
          generateStormBolts([
            {
              x0: sx - span * 0.5,
              y0: sy,
              z0: sz,
              x1: sx + span * 0.5,
              y1: sy - 6 + (rng() - 0.5) * 16,
              z1: sz + (rng() - 0.5) * 40,
              disp: 34.0,
              branchProb: 0.58
            }
          ]);
          boltOpacity = 0.68;
          flashIntensity = 0.68;
          restrikeTimer = -1;
        }

        const distMeters = Math.hypot(sx, sz - 43);
        if (onStrike) {
          onStrike({
            isCloudToGround,
            distanceNorm: clamp(distMeters / 420, 0.15, 1.0),
            pan: clamp(sx / 220, -0.92, 0.92)
          });
        }

        cooldown = lerp(3.8, 0.78, state.lightningActivity) * (0.62 + rng() * 0.78);
      }

      flashIntensity = Math.max(0, flashIntensity - dt * 4.6);
      boltOpacity = Math.max(0, boltOpacity - dt * 6.2);

      lineMat.opacity = boltOpacity;
      flashSprite.material.opacity = flashIntensity * 0.58;
      flashLight.intensity = flashIntensity * 7.2;

      return {
        intensity: flashIntensity,
        position: strikePos
      };
    }
  };
}

/**
 * Horizon-Wide GPU Rain Streak Curtain across the entire 380m valley breadth (24,000 wind-slanted streaks)
 * while still sparing the untouched bystander's dry stone ridge overlook (`z > 37`).
 */
function buildRainSystem(rainTex, rng) {
  const count = 24000;
  const baseGeo = new THREE.PlaneGeometry(0.055, 1.72);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseGeo.index;
  instGeo.attributes.position = baseGeo.attributes.position;
  instGeo.attributes.uv = baseGeo.attributes.uv;

  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    seeds[i * 4] = (rng() - 0.5) * 380; // Wide 380m X spread across whole 16:9 field of view!
    seeds[i * 4 + 1] = rng() * 72; // Y cycle phase
    seeds[i * 4 + 2] = -160 + rng() * 197; // Z in [-160 .. +37] (stops cleanly in front of sanctuary ridge z=43!)
    seeds[i * 4 + 3] = 0.78 + rng() * 0.54; // speed multiplier
  }

  instGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  instGeo.instanceCount = count;
  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 30, -45), 420);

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
        float fallSpeed = (35.0 + uWind * 15.0) * aSeed.w;
        float y = 66.0 - mod(aSeed.y + uTime * fallSpeed, 72.0);
        float driftX = mod(aSeed.x + 190.0 + uTime * uWind * 14.0, 380.0) - 190.0;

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
        vAlpha = uIntensity * sanctuaryDry * smoothstep(230.0, 28.0, dist);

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
 * Low petrichor valley mist drifting above the creek in Act I / IV / V +
 * a graceful flock of swallows/starlings wheeling across the golden dusk & post-storm rainbow sky!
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
  for (let i = 0; i < 44; i++) {
    const sp = new THREE.Sprite(mistMat);
    const z = -120 + rng() * 125;
    const x = -95 + rng() * 190;
    const y = getTerrainHeight(x, z) + 2.2 + rng() * 3.8;
    sp.position.set(x, y, z);
    const sc = 26 + rng() * 32;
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
