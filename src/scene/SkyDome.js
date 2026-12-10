import * as THREE from 'three';

/**
 * Custom GLSL atmospheric sky dome featuring:
 * - Smooth early-evening sunset gradient (amber/gold western horizon -> deep indigo-cobalt zenith)
 * - Solar disc + Mie atmospheric scattering aureole
 * - Dynamic storm anvil darkening across the sky vault
 * - Overhead Supercell Eye Opening: clear twilight portal directly above during Act IV revealing twinkling stars!
 * - Act V Double Rainbow (Primary + Alexander's dark band + reversed Secondary arc) arching across the eastern sky!
 */
export function createSkyDome() {
  const geo = new THREE.SphereGeometry(12000, 64, 40);

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.92, 0.16, -0.34).normalize() },
    uZenithColor: { value: new THREE.Color('#203b66') },
    uHorizonColor: { value: new THREE.Color('#f09c52') },
    uSunColor: { value: new THREE.Color('#ffb86c') },
    uStormPresence: { value: 0 },
    uEyeFactor: { value: 0 },
    uClearingGlow: { value: 0 },
    uLightningFlash: { value: 0 },
    uStormDir: { value: new THREE.Vector3(-0.8, 0.2, -0.5).normalize() }
  };

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform float uStormPresence;
      uniform float uEyeFactor;
      uniform float uClearingGlow;
      uniform float uLightningFlash;
      uniform vec3 uStormDir;

      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash31(vec3(i, 0.0));
        float b = hash31(vec3(i + vec2(1.0, 0.0), 0.0));
        float c = hash31(vec3(i + vec2(0.0, 1.0), 0.0));
        float d = hash31(vec3(i + vec2(1.0, 1.0), 0.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbmSky(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.07 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }

      vec3 spectralRainbow(float t) {
        // Physically inspired smooth rainbow spectrum for t in [0, 1]
        vec3 c = 0.5 + 0.5 * cos(6.28318 * (vec3(1.0, 1.0, 1.0) * t + vec3(0.00, 0.33, 0.67)));
        return c;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float elev = clamp(dir.y, -0.15, 1.0);
        float horizonMask = pow(1.0 - clamp(elev, 0.0, 1.0), 3.1);

        // Base sunset sky gradient
        vec3 sky = mix(uZenithColor, uHorizonColor, horizonMask);

        // Warm western sunset band around the sun azimuth
        float sunCos = max(dot(dir, uSunDir), 0.0);
        float mieHalo = pow(sunCos, 6.0) * 0.55 + pow(sunCos, 42.0) * 0.75;
        float sunVisibility = (1.0 - uStormPresence * 0.90) + uClearingGlow * 0.75;
        sky += uSunColor * mieHalo * sunVisibility;

        // Crisp solar disc near western horizon when unobstructed
        float sunDisc = smoothstep(0.99935, 0.99982, dot(dir, uSunDir));
        sky += uSunColor * 2.8 * sunDisc * clamp(sunVisibility, 0.0, 1.0);

        // Horizon-spanning storm wall & radial stratospheric anvil striations + mammatus pouches!
        vec2 horizDir = normalize(vec2(dir.x, dir.z) + vec2(0.0001));
        vec2 stormHoriz = normalize(vec2(uStormDir.x, uStormDir.z) + vec2(0.0001));
        float stormSide = smoothstep(-0.78, 0.65, dot(horizDir, stormHoriz));

        // Project onto upper sky dome for procedural radial anvil striations & mammatus cloud pouches
        vec2 skyUv = dir.xz / max(0.14, dir.y + 0.18);
        float anvilStreaks = fbmSky(skyUv * 1.45 - vec2(uTime * 0.035, uTime * 0.012));
        float mammatusRaw = fbmSky(skyUv * 4.8 + vec2(uTime * 0.05, -uTime * 0.02));
        float mammatusPouches = pow(1.0 - abs(mammatusRaw * 2.0 - 1.0), 2.2);

        vec3 stormCloudTint = vec3(0.036, 0.050, 0.078);
        // Authentic severe-supercell turquoise/jade hail-vault glow in the storm's core!
        vec3 hailCoreTint = vec3(0.058, 0.148, 0.158);
        vec3 mammatusGold = uSunColor * 0.36;

        vec3 anvilColor = mix(stormCloudTint, hailCoreTint, stormSide * 0.52 * anvilStreaks);
        anvilColor += mammatusGold * mammatusPouches * (1.0 - stormSide * 0.55) * smoothstep(0.05, 0.48, elev);
        // Dramatic shelf-band horizontal striations near the horizon
        float horizonStriation = sin(elev * 52.0 + anvilStreaks * 7.5) * 0.5 + 0.5;
        anvilColor *= (0.86 + 0.24 * anvilStreaks + 0.12 * horizonStriation * (1.0 - smoothstep(0.0, 0.28, elev)));

        sky = mix(sky, anvilColor, uStormPresence * (0.68 + 0.30 * stormSide) * (1.0 - uEyeFactor * 0.78));

        // ACT IV: Overhead Calm Eye Portal!
        // Directly above (high dir.y, slightly centered over valley z < 0), the storm canopy parts into a breathtaking circular amphitheater
        vec3 eyeAxis = normalize(vec3(0.0, 0.92, -0.39));
        float eyeCos = dot(dir, eyeAxis);
        float eyePortal = smoothstep(0.74, 0.91, eyeCos) * uEyeFactor;
        vec3 eyeDeepBlue = vec3(0.05, 0.13, 0.28);
        vec3 eyeRimGold = vec3(0.85, 0.66, 0.42);
        float eyeRim = smoothstep(0.70, 0.80, eyeCos) * (1.0 - smoothstep(0.82, 0.92, eyeCos)) * uEyeFactor;
        sky = mix(sky, eyeDeepBlue, eyePortal * 0.92);
        sky += eyeRimGold * eyeRim * 0.48;

        // Subtle twilight stars visible in high clear zenith & strongly inside the Eye of the Storm!
        float starVisibility = (smoothstep(0.32, 0.85, elev) * (0.28 * (1.0 - uStormPresence) + 0.95 * eyePortal + 0.45 * uClearingGlow));
        if (starVisibility > 0.01) {
          vec3 starGrid = floor(dir * 340.0);
          float h = hash31(starGrid);
          if (h > 0.9945) {
            float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + h * 6.0) + h * 90.0);
            float brightness = smoothstep(0.9945, 1.0, h) * twinkle * starVisibility;
            sky += vec3(0.88, 0.93, 1.0) * brightness * 1.9;
          }
        }

        // ACT V: Double Rainbow in the eastern clearing sky (anti-solar point)!
        if (uClearingGlow > 0.01 && dir.y > -0.02) {
          vec3 antiSun = normalize(vec3(-uSunDir.x, max(0.05, -uSunDir.y + 0.14), -uSunDir.z));
          float antiAngle = acos(clamp(dot(dir, antiSun), -1.0, 1.0)); // radians
          // Primary rainbow around ~0.73 rad (~42 deg), secondary around ~0.89 rad (~51 deg)
          float pBand = (antiAngle - 0.695) / 0.052;
          if (pBand > 0.0 && pBand < 1.0) {
            float fade = sin(pBand * 3.14159) * smoothstep(-0.01, 0.16, dir.y);
            sky += spectralRainbow(1.0 - pBand) * fade * uClearingGlow * 0.42;
          }
          float sBand = (antiAngle - 0.865) / 0.068;
          if (sBand > 0.0 && sBand < 1.0) {
            float fade2 = sin(sBand * 3.14159) * smoothstep(-0.01, 0.18, dir.y);
            sky += spectralRainbow(sBand) * fade2 * uClearingGlow * 0.19;
          }
        }

        // Sheet lightning illumination inside storm clouds
        float flashMask = smoothstep(-0.05, 0.65, elev) * (0.4 + 0.6 * stormSide);
        sky += vec3(0.68, 0.80, 1.0) * uLightningFlash * flashMask * 0.85;

        // Ground below horizon fallback
        sky = mix(sky, uHorizonColor * 0.25, smoothstep(0.02, -0.12, dir.y));

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    uniforms,
    update(state, elapsed, lightningFlash) {
      uniforms.uTime.value = elapsed;

      const elevRad = THREE.MathUtils.degToRad(state.sunElevationDeg);
      const azimRad = THREE.MathUtils.degToRad(state.sunAzimuthDeg);
      uniforms.uSunDir.value.set(
        Math.cos(elevRad) * Math.sin(azimRad),
        Math.sin(elevRad),
        Math.cos(elevRad) * Math.cos(azimRad)
      ).normalize();

      uniforms.uZenithColor.value.copy(state.zenithColor);
      uniforms.uHorizonColor.value.copy(state.horizonColor);
      uniforms.uSunColor.value.copy(state.sunColor);
      uniforms.uStormPresence.value = state.stormPresence;
      uniforms.uEyeFactor.value = state.eyeFactor;
      uniforms.uClearingGlow.value = state.clearingGlow;
      uniforms.uLightningFlash.value = lightningFlash;
      uniforms.uStormDir.value.set(state.stormCenterX, 32, state.stormCenterZ).normalize();
    }
  };
}
