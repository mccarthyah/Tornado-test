import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { createProceduralTextures } from './utils/textures.js';
import { FILM_DURATION, DEFAULT_USER_CONTROLS, evaluateStoryState } from './scene/Timeline.js';
import { createSkyDome } from './scene/SkyDome.js';
import { createTerrain } from './scene/Terrain.js';
import { createWheatFields } from './scene/WheatField.js';
import { createVillage } from './scene/Village.js';
import { createBystander } from './scene/Bystander.js';
import { createStormSystem } from './scene/StormSystem.js';
import { StormAudioEngine } from './audio/StormAudioEngine.js';

// --- DOM Elements ---
const frameEl = document.getElementById('cinema-frame');
const canvas = document.getElementById('scene-canvas');

const introOverlay = document.getElementById('intro-overlay');
const btnBeginSound = document.getElementById('btn-begin-sound');
const btnBeginMuted = document.getElementById('btn-begin-muted');

const chapterKicker = document.getElementById('chapter-kicker');
const chapterTitle = document.getElementById('chapter-title');
const chapterCaption = document.getElementById('chapter-caption');

const telePressure = document.getElementById('tele-pressure');
const teleWind = document.getElementById('tele-wind');
const teleDist = document.getElementById('tele-dist');

const btnPlay = document.getElementById('btn-play');
const slider = document.getElementById('timeline-slider');
const scrubberFill = document.getElementById('scrubber-fill');
const timeReadout = document.getElementById('time-readout');
const btnStormMenu = document.getElementById('btn-storm-menu');
const stormPopup = document.getElementById('storm-popup');
const btnClosePopup = document.getElementById('btn-close-popup');
const btnResetControls = document.getElementById('btn-reset-controls');
const ctrlWindSpeed = document.getElementById('ctrl-wind-speed');
const ctrlStormWidth = document.getElementById('ctrl-storm-width');
const ctrlViewDistance = document.getElementById('ctrl-view-distance');
const valWindSpeed = document.getElementById('val-wind-speed');
const valStormWidth = document.getElementById('val-storm-width');
const valViewDistance = document.getElementById('val-view-distance');
const btnCamera = document.getElementById('btn-camera');
const btnAudio = document.getElementById('btn-audio');
const btnHud = document.getElementById('btn-hud');
const btnFullscreen = document.getElementById('btn-fullscreen');
const actButtons = Array.from(document.querySelectorAll('.act-chip'));

// --- Renderer & 16:9 Scene Setup ---
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#d69c6a', 0.002);

const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.25, 16000);
camera.position.set(-2.8, 12.15, 49.5);

// Optional Free Orbit Camera (press C or click button to explore Hollow Vale & Eye freely!)
const orbit = new OrbitControls(camera, canvas);
orbit.enabled = false;
orbit.enableDamping = true;
orbit.dampingFactor = 0.05;
orbit.maxPolarAngle = Math.PI * 0.56;
orbit.minDistance = 2.2;
orbit.maxDistance = 180;
orbit.target.set(1.5, 11.2, 41.5);

// --- Lighting Rig ---
const hemiLight = new THREE.HemisphereLight('#5c7eb5', '#524024', 0.7);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#ffb86c', 2.8);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 8;
sunLight.shadow.camera.far = 380;
const shadowExtent = 115;
sunLight.shadow.camera.left = -shadowExtent;
sunLight.shadow.camera.right = shadowExtent;
sunLight.shadow.camera.top = shadowExtent;
sunLight.shadow.camera.bottom = -shadowExtent;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);
scene.add(sunLight.target);

// Overhead Eye Cathedral Skylight (illuminates bystander & valley from straight above during Act IV!)
const eyeSkylight = new THREE.DirectionalLight('#ffe8bf', 0.0);
eyeSkylight.position.set(0, 140, -25);
scene.add(eyeSkylight);

// --- World Systems & Procedural PBR + PMREM IBL Assets ---
const textures = createProceduralTextures(renderer);
if (textures.envMap) {
  scene.environment = textures.envMap;
  scene.environmentIntensity = 0.62;
}
const audio = new StormAudioEngine();

const skyDome = createSkyDome();
scene.add(skyDome.mesh);

const terrain = createTerrain(textures);
scene.add(terrain.group);

const wheat = createWheatFields(textures);
scene.add(wheat.mesh);

const village = createVillage(textures);
scene.add(village.group);

const bystander = createBystander(textures);
scene.add(bystander.group);

const storm = createStormSystem(textures, (strikeInfo) => {
  audio.triggerThunder(strikeInfo);
});
scene.add(storm.group);

// --- Post-Processing Pipeline (ACES Filmic + UnrealBloom + Subtle Anamorphic Film Grain/Chromatic Vignette) ---
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(1280, 720),
  0.34, // strength
  0.62, // radius
  0.82  // threshold
);
composer.addPass(bloomPass);

const cinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uTime: { value: 0 },
    uStormPresence: { value: 0 },
    uEyeFactor: { value: 0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexelSize;
    uniform float uTime;
    uniform float uStormPresence;
    uniform float uEyeFactor;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // Subtle edge chromatic aberration during outer eyewall fury, crystal pure inside the Eye
      float ca = (0.0010 + uStormPresence * 0.0015) * (1.0 - uEyeFactor * 0.7) * r2;
      float r = texture2D(tDiffuse, vUv + centered * ca).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - centered * ca).b;
      vec3 col = vec3(r, g, b);

      // Subtle adaptive micro-contrast / clarity pass so stone masonry, wheat beards & vortex turbulence pop crisply!
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, uTexelSize.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, uTexelSize.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(uTexelSize.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(uTexelSize.x, 0.0)).rgb;
      vec3 blurCross = 0.25 * (n + s + e + w);
      col += clamp((col - blurCross) * 0.28, -0.06, 0.06);

      // Subtle 35mm organic film grain
      float grain = (hash12(vUv * 900.0 + fract(uTime * 37.0)) - 0.5) * 0.015;
      col += grain;

      // Soft cinema vignette
      float vig = smoothstep(0.94, 0.25, r2 * 1.32);
      col *= mix(0.70, 1.0, vig);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `
};
const gradePass = new ShaderPass(cinemaGradeShader);
composer.addPass(gradePass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// --- Sizing strictly to the 16:9 Cinema Frame ---
function handleResize() {
  const rect = frameEl.getBoundingClientRect();
  const w = Math.max(320, Math.floor(rect.width));
  const h = Math.max(180, Math.floor(rect.height));

  camera.aspect = 16 / 9;
  camera.updateProjectionMatrix();

  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloomPass.resolution.set(w, h);
  gradePass.uniforms.uTexelSize.value.set(1 / w, 1 / h);
}
window.addEventListener('resize', handleResize);
handleResize();

// --- Playback & Interactive State ---
let isPlaying = true;
let isDirectorCam = true;
let isScrubbing = false;
let filmTime = 0; // 0 .. FILM_DURATION seconds
let elapsedTotal = 0;
let currentChapterId = -1;

function formatTime(sec) {
  const s = Math.floor(sec % 60);
  const m = Math.floor(sec / 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
const totalFormatted = formatTime(FILM_DURATION);

function syncAudioButton() {
  btnAudio.textContent = audio.enabled ? 'Sound: On' : 'Sound: Off';
  btnAudio.classList.toggle('active-mode', audio.enabled);
}

// Intro overlay buttons
btnBeginSound.addEventListener('click', async () => {
  await audio.start();
  syncAudioButton();
  introOverlay.classList.add('dismissed');
  isPlaying = true;
  btnPlay.textContent = '❚❚';
});

btnBeginMuted.addEventListener('click', () => {
  audio.mute();
  syncAudioButton();
  introOverlay.classList.add('dismissed');
  isPlaying = true;
  btnPlay.textContent = '❚❚';
});

// Transport Controls
btnPlay.addEventListener('click', () => {
  isPlaying = !isPlaying;
  btnPlay.textContent = isPlaying ? '❚❚' : '▶';
});

slider.addEventListener('pointerdown', () => {
  isScrubbing = true;
});
window.addEventListener('pointerup', () => {
  isScrubbing = false;
});
slider.addEventListener('input', () => {
  const u = Number(slider.value) / 1000;
  filmTime = u * FILM_DURATION;
  scrubberFill.style.width = `${u * 100}%`;
});

actButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const targetU = parseFloat(btn.dataset.time || '0');
    filmTime = targetU * FILM_DURATION;
    if (!introOverlay.classList.contains('dismissed')) {
      introOverlay.classList.add('dismissed');
    }
  });
});

function setCameraMode(director) {
  isDirectorCam = director;
  orbit.enabled = !director;
  btnCamera.textContent = director ? 'Director Cam' : 'Free Orbit Cam';
  btnCamera.classList.toggle('active-mode', !director);
  if (!director) {
    // Anchor orbit around the bystander on the ridge so the user can inspect the scene & look up into the Eye!
    orbit.target.set(bystander.position.x, bystander.position.y + 1.4, bystander.position.z - 2.0);
    orbit.update();
  }
}

// --- Live User Storm Controls Popup State ---
const userControls = { ...DEFAULT_USER_CONTROLS };
let isPopupOpen = false;

function setPopupOpen(open) {
  isPopupOpen = open;
  stormPopup.classList.toggle('open', open);
  stormPopup.setAttribute('aria-hidden', String(!open));
  btnStormMenu.setAttribute('aria-expanded', String(open));
  btnStormMenu.classList.toggle('active-mode', open);
}

btnStormMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  setPopupOpen(!isPopupOpen);
});

btnClosePopup.addEventListener('click', () => {
  setPopupOpen(false);
});

// Close popup if clicking outside on the canvas/stage
window.addEventListener('pointerdown', (e) => {
  if (!isPopupOpen) return;
  const target = e.target;
  if (stormPopup.contains(target) || btnStormMenu.contains(target)) return;
  setPopupOpen(false);
});

ctrlWindSpeed.addEventListener('input', () => {
  userControls.windSpeed = Number(ctrlWindSpeed.value) / 100;
});

ctrlStormWidth.addEventListener('input', () => {
  userControls.stormWidth = Number(ctrlStormWidth.value) / 100;
});

ctrlViewDistance.addEventListener('input', () => {
  userControls.viewDistance = Number(ctrlViewDistance.value) / 100;
});

btnResetControls.addEventListener('click', () => {
  userControls.windSpeed = DEFAULT_USER_CONTROLS.windSpeed;
  userControls.stormWidth = DEFAULT_USER_CONTROLS.stormWidth;
  userControls.viewDistance = DEFAULT_USER_CONTROLS.viewDistance;
  ctrlWindSpeed.value = '100';
  ctrlStormWidth.value = '100';
  ctrlViewDistance.value = '100';
});

btnCamera.addEventListener('click', () => {
  setCameraMode(!isDirectorCam);
});

btnAudio.addEventListener('click', () => {
  audio.toggle();
  syncAudioButton();
});

btnHud.addEventListener('click', () => {
  document.body.classList.toggle('hud-hidden');
});

btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && isPopupOpen) {
    setPopupOpen(false);
    return;
  }
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    btnPlay.click();
  } else if (e.key === 's' || e.key === 'S') {
    setPopupOpen(!isPopupOpen);
  } else if (e.key === 'm' || e.key === 'M') {
    btnAudio.click();
  } else if (e.key === 'c' || e.key === 'C') {
    btnCamera.click();
  } else if (e.key === 'h' || e.key === 'H') {
    btnHud.click();
  } else if (e.key === 'f' || e.key === 'F') {
    btnFullscreen.click();
  } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
    const idx = parseInt(e.key, 10) - 1;
    if (actButtons[idx]) actButtons[idx].click();
  }
});

// Expose a deterministic debug/inspection hook for automated verification & director scrubbing
window.__HollowValeDirector = {
  seekNormalized(u) {
    filmTime = Math.max(0, Math.min(1, u)) * FILM_DURATION;
    introOverlay.classList.add('dismissed');
  },
  setControls(partial) {
    Object.assign(userControls, partial);
  },
  getState() {
    return evaluateStoryState(filmTime / FILM_DURATION, elapsedTotal, userControls);
  }
};

// --- Main Real-Time Render Loop ---
const clock = new THREE.Clock();
const lookTarget = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);

  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.05);
  elapsedTotal += dt;

  if (isPlaying && !isScrubbing) {
    filmTime = (filmTime + dt) % FILM_DURATION;
  }

  const u = filmTime / FILM_DURATION;
  const state = evaluateStoryState(u, elapsedTotal, userControls);

  // Update Lighting & Fog
  const elevRad = THREE.MathUtils.degToRad(state.sunElevationDeg);
  const azimRad = THREE.MathUtils.degToRad(state.sunAzimuthDeg);
  sunLight.position.set(
    Math.cos(elevRad) * Math.sin(azimRad) * 180,
    Math.sin(elevRad) * 180,
    Math.cos(elevRad) * Math.cos(azimRad) * 180 - 20
  );
  sunLight.target.position.set(0, 4, -25);
  sunLight.color.copy(state.sunColor);
  sunLight.intensity = state.sunIntensity;

  hemiLight.color.copy(state.zenithColor).lerp(new THREE.Color('#ffffff'), 0.25);
  hemiLight.groundColor.copy(state.fogColor).multiplyScalar(0.55);
  hemiLight.intensity = state.ambientIntensity;

  eyeSkylight.intensity = state.eyeFactor * 1.95;

  scene.fog.color.copy(state.fogColor);
  scene.fog.density = state.fogDensity;

  // Update World Subsystems
  storm.update(state, elapsedTotal, dt, camera);
  const lightningFlash = storm.getLightningFlash();

  skyDome.update(state, elapsedTotal, lightningFlash);
  terrain.update(state, elapsedTotal, dt);
  wheat.update(state, elapsedTotal, lightningFlash);
  village.update(state, elapsedTotal, dt);
  bystander.update(state, elapsedTotal);
  audio.update(state, elapsedTotal, dt);

  // Camera Update
  if (isDirectorCam) {
    camera.position.set(state.cam.px, state.cam.py, state.cam.pz);
    lookTarget.set(state.cam.lx, state.cam.ly, state.cam.lz);
    camera.lookAt(lookTarget);
    if (Math.abs(camera.fov - state.cam.fov) > 0.02) {
      camera.fov = state.cam.fov;
      camera.updateProjectionMatrix();
    }
  } else {
    orbit.update();
  }

  // Post-processing dynamic mood
  bloomPass.strength = 0.28 + state.eyeFactor * 0.24 + state.clearingGlow * 0.18 + lightningFlash * 0.35;
  gradePass.uniforms.uTime.value = elapsedTotal;
  gradePass.uniforms.uStormPresence.value = state.stormPresence;
  gradePass.uniforms.uEyeFactor.value = state.eyeFactor;
  renderer.toneMappingExposure = 1.04 + state.eyeFactor * 0.12 - state.stormPresence * 0.08 * (1 - state.eyeFactor);

  // Update UI HUD
  if (!isScrubbing) {
    slider.value = String(Math.round(u * 1000));
    scrubberFill.style.width = `${(u * 100).toFixed(2)}%`;
  }
  timeReadout.textContent = `${formatTime(filmTime)} / ${totalFormatted}`;

  telePressure.textContent = `${state.pressureHpa} hPa`;
  teleWind.textContent = `${state.gustKmh} km/h`;
  teleDist.textContent = state.distText;

  // Live Popup Menu Readouts
  if (isPopupOpen) {
    valWindSpeed.textContent = `${Math.round(userControls.windSpeed * 100)}% · ${state.gustKmh} km/h`;
    const spanKm = (14.5 * userControls.stormWidth).toFixed(1);
    valStormWidth.textContent = `${userControls.stormWidth.toFixed(2)}× · ${spanKm} km`;
    const liveRangeM = Math.round(Math.hypot(state.funnelX - camera.position.x, state.funnelZ - camera.position.z));
    const rangeTag =
      userControls.viewDistance < 0.75
        ? 'Point-Blank'
        : userControls.viewDistance <= 1.25
          ? 'Close'
          : 'Wide Vista';
    valViewDistance.textContent = `${liveRangeM} m · ${rangeTag}`;
  }

  if (state.chapter.id !== currentChapterId) {
    currentChapterId = state.chapter.id;
    chapterKicker.textContent = state.chapter.kicker;
    chapterTitle.textContent = state.chapter.title;
    chapterCaption.textContent = state.chapter.caption;

    actButtons.forEach((btn, idx) => {
      btn.classList.toggle('active', idx + 1 === currentChapterId);
    });
  }

  composer.render();
}

animate();
