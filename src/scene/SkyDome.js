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
  const geo = new THREE.SphereGeometry(920, 64, 40);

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

        // Directional storm wall bruising the sky from the storm's current bearing
        float stormSide = smoothstep(-0.45, 0.75, dot(normalize(vec3(dir.x, 0.0, dir.z)), normalize(vec3(uStormDir.x, 0.0, uStormDir.z))));
        vec3 stormCloudTint = vec3(0.045, 0.062, 0.092);
        // greenish-teal hail core tint subtle hint in severe supercells
        vec3 hailCoreTint = vec3(0.065, 0.125, 0.135);
        vec3 anvilColor = mix(stormCloudTint, hailCoreTint, stormSide * 0.45);
        sky = mix(sky, anvilColor, uStormPresence * (0.55 + 0.40 * stormSide) * (1.0 - uEyeFactor * 0.75));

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
