import * as THREE from 'three';
import { createRng, fbm2D } from './math.js';

/**
 * Generates crisp procedural canvas textures at startup so zero external image requests are needed
 * and GitHub Pages loads instantaneously.
 */
export function createProceduralTextures() {
  return {
    cloudPuff: makeCloudPuffTexture(),
    wheatBlade: makeWheatBladeTexture(),
    rainStreak: makeRainStreakTexture(),
    glowDisc: makeGlowDiscTexture(),
    plasterWall: makePlasterWallTexture(),
    roofShingle: makeRoofShingleTexture(),
    lightningBolt: makeLightningGlowTexture()
  };
}

function makeCloudPuffTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1;
      const ny = (y / size) * 2 - 1;
      // Domain-warped crisp cauliflower cumulonimbus lobes
      const warpX = (fbm2D(x * 0.025 + 1.7, y * 0.025 + 9.2, 3) - 0.5) * 0.42;
      const warpY = (fbm2D(x * 0.025 + 6.4, y * 0.025 + 3.1, 3) - 0.5) * 0.42;
      const r = Math.sqrt((nx + warpX * 0.45) * (nx + warpX * 0.45) + (ny + warpY * 0.45) * (ny + warpY * 0.45));
      const radial = Math.max(0, 1 - r);

      const nMacro = fbm2D(x * 0.028 + warpX * 3.0 + 5.2, y * 0.028 + warpY * 3.0 + 1.9, 5);
      const nMeso = fbm2D(x * 0.068 + 19.4, y * 0.068 + 8.1, 4);
      const nMicro = fbm2D(x * 0.16 + 41.0, y * 0.16 + 13.7, 3);

      // Ridged cauliflower turgid lobes
      const lobe = 1.0 - Math.abs(nMeso * 2.0 - 1.0) * 0.45;
      const billow = Math.pow(radial, 1.2) * (0.48 + 0.72 * nMacro) * lobe * (0.82 + 0.28 * nMicro);
      const alpha = Math.min(1, Math.max(0, (billow - 0.065) * 1.55));

      // Encode rich multi-channel volumetric lighting data:
      // R: Self-shadowed top-down dome luminance
      // G: Rim / silver-lining scattering thickness (thin outer edges = bright)
      // B: Internal turbulent density for lightning subsurface glow
      const domeLight = Math.min(1, Math.max(0, 0.56 + 0.36 * nMacro + 0.16 * lobe - 0.24 * ny));
      const rimScatter = Math.min(1, Math.max(0, (1.0 - alpha * 0.72) * (0.55 + 0.45 * nMicro)));
      const coreDensity = Math.min(1, Math.max(0, nMacro * 0.65 + nMeso * 0.35));

      const idx = (y * size + x) * 4;
      data[idx] = Math.round(domeLight * 255);
      data[idx + 1] = Math.round(rimScatter * 255);
      data[idx + 2] = Math.round(coreDensity * 255);
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeWheatBladeTexture() {
  const w = 64;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Stalk + ripe seed-head + fine awns (whiskers)
  const cx = w * 0.5;

  // Stem from bottom to 72% height
  const stemGrad = ctx.createLinearGradient(0, h, 0, 0);
  stemGrad.addColorStop(0.0, '#6c5a2a');
  stemGrad.addColorStop(0.45, '#b88f3c');
  stemGrad.addColorStop(0.78, '#e5b85c');
  stemGrad.addColorStop(1.0, '#f8d98b');

  ctx.strokeStyle = stemGrad;
  ctx.lineCap = 'round';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(cx, h);
  ctx.quadraticCurveTo(cx + 1.5, h * 0.5, cx, h * 0.22);
  ctx.stroke();

  // Side leaf blade
  ctx.fillStyle = '#a98234';
  ctx.beginPath();
  ctx.moveTo(cx, h * 0.62);
  ctx.quadraticCurveTo(cx + 16, h * 0.46, cx + 22, h * 0.30);
  ctx.quadraticCurveTo(cx + 10, h * 0.45, cx, h * 0.56);
  ctx.fill();

  // Plump golden grain kernels along the ear (top 36% of stalk)
  const rng = createRng(9912);
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const py = h * (0.36 - t * 0.24);
    const side = i % 2 === 0 ? -1 : 1;
    const spread = (1 - Math.abs(t - 0.42) * 1.1) * 7.8;

    // Awns / whiskers shooting upward
    ctx.strokeStyle = 'rgba(252, 224, 152, 0.62)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(cx + side * spread * 0.8, py);
    ctx.lineTo(cx + side * (spread + 6 + rng() * 4), py - 24 - rng() * 12);
    ctx.stroke();

    // Kernel oval
    ctx.save();
    ctx.translate(cx + side * spread * 0.58, py);
    ctx.rotate(side * 0.42);
    const kGrad = ctx.createRadialGradient(-1, -2, 0.5, 0, 0, 7);
    kGrad.addColorStop(0, '#ffe49e');
    kGrad.addColorStop(0.7, '#d9a448');
    kGrad.addColorStop(1, '#8c6222');
    ctx.fillStyle = kGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.2, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRainStreakTexture() {
  const w = 16;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, 'rgba(210, 230, 255, 0)');
  grad.addColorStop(0.35, 'rgba(210, 230, 255, 0.55)');
  grad.addColorStop(0.85, 'rgba(235, 245, 255, 0.95)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, 2.2, h * 0.47, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowDiscTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 244, 218, 0.72)');
  g.addColorStop(0.55, 'rgba(255, 215, 160, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 200, 140, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlasterWallTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm2D(x * 0.08, y * 0.08, 4);
      const grime = Math.max(0, 1 - (y / size) * 0.25);
      const base = (212 + (n - 0.5) * 32) * grime;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.min(255, base * 1.03);
      img.data[idx + 1] = Math.min(255, base * 0.97);
      img.data[idx + 2] = Math.min(255, base * 0.88);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoofShingleTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#4c362c';
  ctx.fillRect(0, 0, size, size);

  const rows = 14;
  const cols = 10;
  const rh = size / rows;
  const cw = size / cols;
  const rng = createRng(4411);

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 0.8 + rng() * 0.35;
      const red = Math.round(92 * shade);
      const green = Math.round(62 * shade);
      const blue = Math.round(52 * shade);
      ctx.fillStyle = `rgb(${red},${green},${blue})`;
      ctx.fillRect(c * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLightningGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(195,225,255,0.65)');
  g.addColorStop(1, 'rgba(130,175,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
