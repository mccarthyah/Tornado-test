import * as THREE from 'three';
import { clamp, lerp, smoothstep, smootherstep } from '../utils/math.js';

export const FILM_DURATION = 135; // 2 minutes 15 seconds seamless loop

export const CHAPTERS = [
  {
    id: 1,
    start: 0.0,
    end: 0.18,
    kicker: 'ACT I · 18:42 · EARLY EVENING',
    title: 'Golden Dusk Over Hollow Vale',
    caption:
      'Low amber sunlight ripples across the ripening wheat. From the stone ridge sanctuary, a quiet observer watches an anvil cloud bruise the western horizon.'
  },
  {
    id: 2,
    start: 0.18,
    end: 0.37,
    kicker: 'ACT II · 18:54 · BAROMETRIC DROP',
    title: 'The Shelf Wall Approaches',
    caption:
      'Outflow gusts flatten the golden grain in rolling waves. Village lanterns flicker awake beneath the advancing mesocyclone shelf and distant sheet lightning.'
  },
  {
    id: 3,
    start: 0.37,
    end: 0.52,
    kicker: 'ACT III · 19:07 · OUTER EYEWALL',
    title: 'Tempest Across The Valley Floor',
    caption:
      'Curtains of rain, forked lightning, and the rotating vortex roar across the far plain while the ridge sanctuary stands untouched above the fury.'
  },
  {
    id: 4,
    start: 0.52,
    end: 0.73,
    kicker: 'ACT IV · 19:16 · INSIDE THE EYE',
    title: 'Cathedral Of The Calm Eye',
    caption:
      'Silence falls. Directly overhead, the colossal rotating cloud stadium parts to reveal twilight stars and golden stratospheric shafts pouring down into the amphitheater.'
  },
  {
    id: 5,
    start: 0.73,
    end: 1.01,
    kicker: 'ACT V · 19:31 · CLEARING HORIZON',
    title: 'Trailing Wall & Double Rainbow',
    caption:
      'The rear eyewall sweeps eastward, leaving wet petrichor mist, warm amber sunset rays, and a double rainbow arching above the unharmed village.'
  }
];

// Reusable color scratchpads
const cZenithCalm = new THREE.Color('#203b66');
const cZenithStorm = new THREE.Color('#090d15');
const cZenithEye = new THREE.Color('#13294b');
const cZenithAfter = new THREE.Color('#1d355e');

const cHorizonCalm = new THREE.Color('#f09c52');
const cHorizonStorm = new THREE.Color('#1b2430');
const cHorizonEye = new THREE.Color('#394b63');
const cHorizonAfter = new THREE.Color('#f4894b');

const cSunWarm = new THREE.Color('#ffb86c');
const cSunDim = new THREE.Color('#5a6f8c');
const cSunEye = new THREE.Color('#ffe0a8');
const cSunAfter = new THREE.Color('#ff9d52');

const cFogCalm = new THREE.Color('#d69c6a');
const cFogStorm = new THREE.Color('#121822');
const cFogEye = new THREE.Color('#27374d');
const cFogAfter = new THREE.Color('#b87c62');

/**
 * Computes every atmospheric, storm, lighting, audio, and camera parameter for normalized time u in [0, 1].
 */
export function evaluateStoryState(u, elapsedSeconds) {
  // Smooth loop wrap near u = 0 / 1
  const t = clamp(u, 0, 1);

  // Key envelopes:
  // 1) Storm arrival ramp (0.12 -> 0.44), stays high through rear wall, clears (0.74 -> 0.93)
  const stormPresence =
    smootherstep(0.10, 0.40, t) * (1.0 - smootherstep(0.76, 0.95, t));

  // 2) Eye openness! Peaks cleanly during Act IV (0.53 -> 0.71)
  const eyeFactor =
    smootherstep(0.49, 0.565, t) * (1.0 - smootherstep(0.685, 0.755, t));

  // 3) Outer eyewall fury (two peaks: leading wall ~0.44 and trailing wall ~0.75, dropping to near-zero inside the eye!)
  const leadingWall = Math.exp(-Math.pow((t - 0.435) / 0.085, 2));
  const trailingWall = Math.exp(-Math.pow((t - 0.745) / 0.065, 2)) * 0.82;
  const wallFury = clamp((leadingWall + trailingWall) * (1.0 - eyeFactor * 0.92), 0, 1);

  // 4) Post-storm clearing glow & rainbow (0.78 -> 0.98, gently fades before loop)
  const clearingGlow =
    smootherstep(0.77, 0.86, t) * (1.0 - smootherstep(0.95, 1.0, t));

  // Supercell center position in world coordinates:
  // Approaches from West-Northwest (-260, -145), crosses directly overhead the valley center (0, -35) during Act IV (t=0.615)
  // so the colossal 260m-wide Eye Stadium opens right above the bystander & village, then exits East (+265, -95)!
  // Meanwhile, the ground-touching tornado funnel stays safely on the far northern plain (z ~ -118) and lifts into
  // the eyewall while the calm eye passes overhead—guaranteeing the bystander and village are completely untouched.
  const eyeProgress = smootherstep(0.04, 0.96, t);
  const stormCenterX = lerp(-275, 275, eyeProgress);
  const stormCenterZ = lerp(-150, -32, smootherstep(0.15, 0.58, t)) * (1 - smootherstep(0.66, 0.95, t)) +
    -125 * smootherstep(0.66, 0.95, t);

  // Funnel cloud (mesocyclone vortex on the far plain beyond the village, never touching village or ridge):
  // Visible from early Act II approach (0.16..0.52) and trailing eyewall exit (0.70..0.84), lifting into the high wall cloud during the calm overhead Eye!
  const funnelVisibility =
    smootherstep(0.16, 0.27, t) *
    (1.0 - eyeFactor * 0.96) *
    (1.0 - smootherstep(0.80, 0.86, t));
  // Keep horizontal sweep well inside the 16:9 widescreen frame (-108m West -> +108m East) so the whole funnel is clearly visible!
  const funnelX = lerp(-108, 108, smootherstep(0.14, 0.88, t));
  const funnelZ = -108 - Math.sin(t * Math.PI) * 8;

  // Wind speed & direction (bystander gets dramatic breeze on cloak & foreground wheat, while valley gets massive waves)
  const baseBreeze = 0.22;
  const approachWind = smootherstep(0.14, 0.42, t) * 0.78;
  const rawWind = clamp(
    (baseBreeze + approachWind * (1.0 - smootherstep(0.75, 0.86, t))) *
      (1.0 - eyeFactor * 0.84) +
      wallFury * 0.35,
    0.12,
    1.25
  );

  // Rain intensity (heavy in leading/trailing eyewall, stops to mist/zero inside the eye, zero in Act I & late Act V)
  const rainIntensity = clamp(
    (smootherstep(0.28, 0.41, t) * (1.0 - smootherstep(0.77, 0.85, t))) *
      (1.0 - eyeFactor * 0.95),
    0,
    1
  );

  // Lightning probability / rate
  const lightningActivity = clamp(
    (smootherstep(0.20, 0.38, t) * (1.0 - smootherstep(0.78, 0.87, t))) *
      (1.0 - eyeFactor * 0.72) +
      wallFury * 0.4,
    0,
    1
  );

  // Village warm window & lantern glow (turns on as storm darkens the sky, stays warmly lit into evening dusk)
  const lanternGlow = clamp(smootherstep(0.16, 0.30, t) * (1.0 - smootherstep(0.94, 1.0, t) * 0.55) + 0.25, 0.25, 1.0);

  // Sun elevation & azimuth (early evening sun low in the WSW)
  const sunElevationDeg = lerp(11.5, 5.2, t) + clearingGlow * 2.5;
  const sunAzimuthDeg = lerp(252, 266, t); // WSW

  // Sky & Fog colors
  const zenithColor = cZenithCalm
    .clone()
    .lerp(cZenithStorm, stormPresence)
    .lerp(cZenithEye, eyeFactor * 0.85)
    .lerp(cZenithAfter, clearingGlow * 0.7);

  const horizonColor = cHorizonCalm
    .clone()
    .lerp(cHorizonStorm, stormPresence * 0.92)
    .lerp(cHorizonEye, eyeFactor * 0.65)
    .lerp(cHorizonAfter, clearingGlow * 0.88);

  const sunColor = cSunWarm
    .clone()
    .lerp(cSunDim, stormPresence * (1.0 - eyeFactor))
    .lerp(cSunEye, eyeFactor)
    .lerp(cSunAfter, clearingGlow);

  const fogColor = cFogCalm
    .clone()
    .lerp(cFogStorm, stormPresence * 0.92)
    .lerp(cFogEye, eyeFactor * 0.72)
    .lerp(cFogAfter, clearingGlow * 0.82);

  const sunIntensity =
    lerp(2.85, 0.28, stormPresence) +
    eyeFactor * 2.35 +
    clearingGlow * 2.15;

  const ambientIntensity =
    lerp(0.72, 0.24, stormPresence) +
    eyeFactor * 0.46 +
    clearingGlow * 0.38;

  const fogDensity =
    0.0019 +
    stormPresence * 0.0032 * (1.0 - eyeFactor * 0.68) +
    wallFury * 0.0022;

  // Chapter lookup
  let chapter = CHAPTERS[0];
  for (let i = 0; i < CHAPTERS.length; i++) {
    if (t >= CHAPTERS[i].start && t < CHAPTERS[i].end) {
      chapter = CHAPTERS[i];
      break;
    }
  }

  // Telemetry readouts for authenticity
  const pressureHpa = Math.round(1013 - stormPresence * 31 - eyeFactor * 14);
  const gustKmh = Math.round(12 + rawWind * 94 * (1 - eyeFactor * 0.78));
  const distKm = Math.abs((t - 0.61) * 42).toFixed(1);
  const dirLabel = t < 0.56 ? 'W' : t > 0.67 ? 'E' : 'OVERHEAD EYE';
  const distText = dirLabel === 'OVERHEAD EYE' ? '0.0 km · EYE' : `${distKm} km ${dirLabel}`;

  // Camera choreography (5-Act seamless cinematic camera around the untouched bystander on the sanctuary ridge)
  const cam = evaluateDirectorCamera(t, elapsedSeconds, wallFury, eyeFactor);

  return {
    t,
    chapter,
    stormPresence,
    eyeFactor,
    wallFury,
    clearingGlow,
    stormCenterX,
    stormCenterZ,
    funnelVisibility,
    funnelX,
    funnelZ,
    windStrength: rawWind,
    rainIntensity,
    lightningActivity,
    lanternGlow,
    sunElevationDeg,
    sunAzimuthDeg,
    sunIntensity,
    ambientIntensity,
    zenithColor,
    horizonColor,
    sunColor,
    fogColor,
    fogDensity,
    pressureHpa,
    gustKmh,
    distText,
    cam
  };
}

/**
 * Evaluates smooth keyframed camera shots so the film feels directed by a master cinematographer:
 * - Bystander stands on the stone sanctuary ridge at (x: 2.1, y: ground, z: 43.0), gazing toward (-10, 8, -75).
 * - Shots glide smoothly from over-the-shoulder widescreen establishing, to low-angle wheat-level push,
 *   to dramatic side-profile as the shelf wall arrives, to a breathtaking upward-tilted crane shot inside
 *   the colossal rotating eye cathedral, and back to a serene golden-rainbow wide shot.
 */
const SHOTS = [
  // t = 0.00: Establishing wide behind & left of bystander, framing golden wheat, village & distant western storm
  { u: 0.0, pos: [-2.8, 12.15, 49.5], look: [1.2, 11.0, -65.0], fov: 46 },
  // t = 0.18: Wide horizon push past bystander's shoulder as the colossal shelf wall & funnel span the western sky
  { u: 0.18, pos: [0.6, 11.55, 47.2], look: [-30.0, 23.0, -98.0], fov: 50 },
  // t = 0.32: Panoramic anamorphic framing showing the horizon-spanning mothership shelf & ENTIRE multi-vortex funnel!
  { u: 0.32, pos: [4.4, 10.85, 47.0], look: [-36.0, 32.0, -104.0], fov: 53 },
  // t = 0.45: Outer eyewall tempest — colossal supercell wall & wide wedge vortex towering behind village & bystander
  { u: 0.45, pos: [-0.8, 11.75, 49.0], look: [-8.0, 33.0, -105.0], fov: 54 },
  // t = 0.56: Entering the Eye — crane sweeps behind bystander and tilts skyward into the colossal open eye stadium!
  { u: 0.56, pos: [1.6, 10.55, 46.4], look: [0.0, 48.0, -24.0], fov: 55 },
  // t = 0.65: Deep inside the Eye Cathedral — slow orbital glide showing rotating cloud walls, stars & sunbeams + bystander
  { u: 0.65, pos: [3.9, 10.7, 45.9], look: [-2.0, 44.0, -28.0], fov: 54 },
  // t = 0.76: Trailing eyewall sweeps east — wide vista of the receding supercell & multi-vortex funnel cloud
  { u: 0.76, pos: [-2.2, 11.75, 48.4], look: [34.0, 30.0, -104.0], fov: 52 },
  // t = 0.89: Storm passing away — sweeping crane framing eastern double rainbow, warm sunset beams & peaceful village
  { u: 0.89, pos: [-3.2, 12.35, 49.2], look: [16.0, 15.0, -68.0], fov: 46 },
  // t = 1.00: Seamless return to Act I framing
  { u: 1.0, pos: [-2.8, 12.15, 49.5], look: [1.2, 11.0, -65.0], fov: 46 }
];

function evaluateDirectorCamera(t, elapsedSeconds, wallFury, eyeFactor) {
  let i = 0;
  while (i < SHOTS.length - 2 && t > SHOTS[i + 1].u) {
    i++;
  }
  const a = SHOTS[i];
  const b = SHOTS[i + 1];
  const localT = smootherstep(a.u, b.u, t);

  const px = lerp(a.pos[0], b.pos[0], localT);
  const py = lerp(a.pos[1], b.pos[1], localT);
  const pz = lerp(a.pos[2], b.pos[2], localT);

  const lx = lerp(a.look[0], b.look[0], localT);
  const ly = lerp(a.look[1], b.look[1], localT);
  const lz = lerp(a.look[2], b.look[2], localT);
  const fov = lerp(a.fov, b.fov, localT);

  // Subtle handheld breathing + distant sub-bass rumble vibration during outer eyewall (zero shake inside the calm eye!)
  const handheldAmp = (1.0 - eyeFactor * 0.75) * 0.045;
  const rumbleAmp = wallFury * 0.075;

  const breathX = Math.sin(elapsedSeconds * 0.53) * handheldAmp + Math.sin(elapsedSeconds * 17.3) * rumbleAmp;
  const breathY = Math.cos(elapsedSeconds * 0.41) * handheldAmp * 0.8 + Math.cos(elapsedSeconds * 21.1) * rumbleAmp;

  return {
    px: px + breathX,
    py: py + breathY,
    pz,
    lx,
    ly,
    lz,
    fov
  };
}
