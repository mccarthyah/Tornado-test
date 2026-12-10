import * as THREE from 'three';
import { createRng, fbm2D, clamp } from './math.js';

/**
 * Generates high-resolution, physically based procedural PBR textures, height-derived normal maps,
 * roughness maps, botanical sprites, and PMREM IBL environment reflection maps at startup so zero
 * external network assets are needed and GitHub Pages loads instantaneously.
 */
export function createProceduralTextures(renderer) {
  const plaster = makePlasterPBR();
  const shingle = makeRoofShinglePBR();
  const slate = makeSlateRoofPBR();
  const stone = makeStoneMasonryPBR();
  const timber = makeWeatheredTimberPBR();
  const soil = makeSoilMicroPBR();
  const fabric = makeWovenFabricPBR();

  const maxAniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const tiledMaps = [
    plaster.map, plaster.normalMap, plaster.roughnessMap,
    shingle.map, shingle.normalMap, shingle.roughnessMap,
    slate.map, slate.normalMap, slate.roughnessMap,
    stone.map, stone.normalMap, stone.roughnessMap,
    timber.map, timber.normalMap, timber.roughnessMap,
    soil.map, soil.normalMap, soil.roughnessMap,
    fabric.normalMap, fabric.roughnessMap
  ];
  for (const t of tiledMaps) {
    if (t) t.anisotropy = maxAniso;
  }

  return {
    cloudPuff: makeCloudPuffTexture(),
    wheatBlade: makeWheatBladeTexture(maxAniso),
    wildflowerCluster: makeWildflowerTexture(maxAniso),
    foliageLeaf: makeFoliageClusterTexture(),
    rainStreak: makeRainStreakTexture(),
    glowDisc: makeGlowDiscTexture(),
    lightningBolt: makeLightningGlowTexture(),
    plasterWall: plaster.map,
    plasterNormal: plaster.normalMap,
    plasterRoughness: plaster.roughnessMap,
    roofShingle: shingle.map,
    roofShingleNormal: shingle.normalMap,
    roofShingleRoughness: shingle.roughnessMap,
    slateRoof: slate.map,
    slateRoofNormal: slate.normalMap,
    slateRoofRoughness: slate.roughnessMap,
    stoneWall: stone.map,
    stoneWallNormal: stone.normalMap,
    stoneWallRoughness: stone.roughnessMap,
    timberWood: timber.map,
    timberNormal: timber.normalMap,
    timberRoughness: timber.roughnessMap,
    groundMicro: soil.map,
    groundNormal: soil.normalMap,
    groundRoughness: soil.roughnessMap,
    fabricNormal: fabric.normalMap,
    fabricRoughness: fabric.roughnessMap,
    envMap: renderer ? makeAtmosphericPMREM(renderer) : null
  };
}

/**
 * Converts a scalar heightfield Float32Array [0..1] into a crisp tangent-space normal map + roughness map!
 */
function buildNormalAndRoughnessFromHeight(heightField, size, normalStrength = 2.6, baseRough = 0.78, roughContrast = 0.25, repeat = 1) {
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d');
  const nImg = nCtx.createImageData(size, size);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = heightField[ym * size + xm];
      const tc = heightField[ym * size + x];
      const tr = heightField[ym * size + xp];
      const ml = heightField[y * size + xm];
      const mc = heightField[y * size + x];
      const mr = heightField[y * size + xp];
      const bl = heightField[yp * size + xm];
      const bc = heightField[yp * size + x];
      const br = heightField[yp * size + xp];

      // Sobel filter for smooth, artifact-free surface tangents
      const dx = (tr + 2.0 * mr + br - (tl + 2.0 * ml + bl)) * normalStrength;
      const dy = (bl + 2.0 * bc + br - (tl + 2.0 * tc + tr)) * normalStrength;
      const nz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + nz * nz);

      const nx = -dx * invLen * 0.5 + 0.5;
      const ny = -dy * invLen * 0.5 + 0.5;
      const nzb = nz * invLen * 0.5 + 0.5;

      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round(nx * 255);
      nImg.data[idx + 1] = Math.round(ny * 255);
      nImg.data[idx + 2] = Math.round(nzb * 255);
      nImg.data[idx + 3] = 255;

      const rough = clamp(baseRough + (0.5 - mc) * roughContrast, 0.08, 0.99);
      const rb = Math.round(rough * 255);
      rImg.data[idx] = rb;
      rImg.data[idx + 1] = rb;
      rImg.data[idx + 2] = rb;
      rImg.data[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(nCanvas);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  for (const t of [normalMap, roughnessMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.needsUpdate = true;
  }
  return { normalMap, roughnessMap };
}

/**
 * Generates a realistic golden-dusk + storm-horizon Image-Based Lighting (IBL) PMREM environment map
 * so wet stone, brass lanterns, glass windows, slate roofs, and puddles catch authentic sky reflections!
 */
function makeAtmosphericPMREM(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const domeGeo = new THREE.SphereGeometry(50, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 zenith = vec3(0.10, 0.19, 0.36);
        vec3 westAmber = vec3(0.96, 0.56, 0.28);
        vec3 stormSlate = vec3(0.14, 0.20, 0.28);
        vec3 groundBounce = vec3(0.18, 0.14, 0.08);

        float horiz = pow(1.0 - clamp(abs(d.y), 0.0, 1.0), 3.0);
        float westBias = smoothstep(-0.6, 0.9, -d.x);
        vec3 horizCol = mix(stormSlate, westAmber, westBias);
        vec3 sky = mix(zenith, horizCol, horiz);

        // Warm low solar lobe in WSW
        vec3 sunDir = normalize(vec3(-0.90, 0.16, -0.36));
        float sunGlow = pow(max(dot(d, sunDir), 0.0), 18.0);
        sky += vec3(1.4, 0.88, 0.44) * sunGlow;

        vec3 col = d.y >= 0.0 ? sky : mix(groundBounce, horizCol * 0.45, pow(1.0 + d.y, 3.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));
  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  domeGeo.dispose();
  domeMat.dispose();
  return rt.texture;
}

/**
 * Tileable periodic noise helper so repeating PBR textures have zero visible seams!
 */
function tileFbm(u, v, freq, octaves = 4, seed = 0) {
  // Sample 4D-like torus / wrapped blend for seamless tiling
  const x = u * freq;
  const y = v * freq;
  const n00 = fbm2D(x + seed, y + seed, octaves);
  const n10 = fbm2D(x - freq + seed, y + seed, octaves);
  const n01 = fbm2D(x + seed, y - freq + seed, octaves);
  const n11 = fbm2D(x - freq + seed, y - freq + seed, octaves);
  const bx = u * u * (3 - 2 * u);
  const by = v * v * (3 - 2 * v);
  return (n00 * (1 - bx) + n10 * bx) * (1 - by) + (n01 * (1 - bx) + n11 * bx) * by;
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
      // Multi-scale domain-warped cauliflower cumulonimbus lobes with crisp anvil/cumulus boiling edges
      const warpX = (fbm2D(x * 0.025 + 1.7, y * 0.025 + 9.2, 4) - 0.5) * 0.46;
      const warpY = (fbm2D(x * 0.025 + 6.4, y * 0.025 + 3.1, 4) - 0.5) * 0.46;
      const r = Math.sqrt((nx + warpX * 0.45) * (nx + warpX * 0.45) + (ny + warpY * 0.45) * (ny + warpY * 0.45));
      const radial = Math.max(0, 1 - r);

      const nMacro = fbm2D(x * 0.028 + warpX * 3.2 + 5.2, y * 0.028 + warpY * 3.2 + 1.9, 5);
      const nMeso = fbm2D(x * 0.074 + 19.4, y * 0.074 + 8.1, 4);
      const nMicro = fbm2D(x * 0.19 + 41.0, y * 0.19 + 13.7, 3);

      // Crisp cellular cauliflower ridge folds
      const lobe = 1.0 - Math.abs(nMeso * 2.0 - 1.0) * 0.52;
      const microCrisp = 0.78 + 0.34 * nMicro;
      const billow = Math.pow(radial, 1.15) * (0.46 + 0.76 * nMacro) * lobe * microCrisp;
      const alpha = clamp((billow - 0.058) * 1.62, 0, 1);

      // R: Self-shadowed top-down dome luminance + crevice ambient occlusion
      // G: Multi-scattering silver-lining optical thickness
      // B: Internal hail/lightning core density
      const domeLight = clamp(0.54 + 0.38 * nMacro + 0.20 * lobe - 0.26 * ny, 0, 1);
      const rimScatter = clamp((1.0 - alpha * 0.68) * (0.52 + 0.48 * nMicro), 0, 1);
      const coreDensity = clamp(nMacro * 0.62 + nMeso * 0.38, 0, 1);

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

/**
 * Multi-stalk botanical wheat cluster texture (3 varied ripe golden wheat stalks + flag leaves + fine awns)
 * so every instanced card looks like a rich natural clump of heirloom bearded wheat!
 */
function makeWheatBladeTexture(aniso = 4) {
  const w = 128;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const rng = createRng(99124);
  const stalks = [
    { baseX: w * 0.30, topX: w * 0.22, headStart: 0.46, headEnd: 0.16, scale: 0.88, tint: -0.06 },
    { baseX: w * 0.50, topX: w * 0.51, headStart: 0.40, headEnd: 0.09, scale: 1.04, tint: 0.04 },
    { baseX: w * 0.70, topX: w * 0.79, headStart: 0.48, headEnd: 0.18, scale: 0.92, tint: 0.0 }
  ];

  for (const s of stalks) {
    // Slender nodes & golden culm stem
    const stemGrad = ctx.createLinearGradient(0, h, 0, 0);
    stemGrad.addColorStop(0.0, '#4f421f');
    stemGrad.addColorStop(0.32, '#8d6e2d');
    stemGrad.addColorStop(0.68, '#cfa24a');
    stemGrad.addColorStop(1.0, '#f6d686');

    ctx.strokeStyle = stemGrad;
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.2 * s.scale;
    ctx.beginPath();
    ctx.moveTo(s.baseX, h);
    ctx.quadraticCurveTo((s.baseX + s.topX) * 0.5 + (rng() - 0.5) * 6, h * 0.54, s.topX, h * s.headStart);
    ctx.stroke();

    // Graceful arching flag leaves
    for (const dir of [-1, 1]) {
      if (rng() < 0.25) continue;
      const leafY = h * (0.54 + rng() * 0.22);
      const leafX = s.baseX + (s.topX - s.baseX) * (1 - leafY / h);
      ctx.fillStyle = dir > 0 ? '#a88134' : '#93702b';
      ctx.beginPath();
      ctx.moveTo(leafX, leafY);
      ctx.quadraticCurveTo(leafX + dir * 20 * s.scale, leafY - 36, leafX + dir * 30 * s.scale, leafY - 12);
      ctx.quadraticCurveTo(leafX + dir * 15 * s.scale, leafY - 24, leafX, leafY + 9);
      ctx.fill();
    }

    // Plump overlapping spikelet kernels + long sunlit awns (whiskers)
    const kernels = 15;
    for (let i = 0; i < kernels; i++) {
      const t = i / (kernels - 1);
      const py = h * (s.headStart - t * (s.headStart - s.headEnd));
      const px = s.topX + (s.baseX - s.topX) * 0.08 * (1 - t);
      const side = i % 2 === 0 ? -1 : 1;
      const spread = (1 - Math.abs(t - 0.45) * 1.15) * 7.6 * s.scale;

      // Translucent sunlit beard awns
      ctx.strokeStyle = 'rgba(255, 232, 168, 0.72)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(px + side * spread * 0.7, py);
      ctx.quadraticCurveTo(
        px + side * (spread + 5),
        py - 18,
        px + side * (spread + 8 + rng() * 5),
        py - 34 - rng() * 18
      );
      ctx.stroke();

      // Individual shaded spikelet grain with glume crease
      ctx.save();
      ctx.translate(px + side * spread * 0.56, py);
      ctx.rotate(side * 0.38);
      const kGrad = ctx.createRadialGradient(-1.2, -2.2, 0.4, 0, 0, 7.5 * s.scale);
      kGrad.addColorStop(0.0, '#ffebb0');
      kGrad.addColorStop(0.55, '#dfa84b');
      kGrad.addColorStop(1.0, '#7c531b');
      ctx.fillStyle = kGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.8 * s.scale, 6.8 * s.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Meadow wildflower & tall fescue grass cluster (scarlet field poppies, white chamomile, cornflowers & meadow grass)
 * for naturalistic European countryside road verges, stream banks, and ridge foreground!
 */
function makeWildflowerTexture(aniso = 4) {
  const w = 128;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const rng = createRng(7182);

  // Lush meadow grass blades
  for (let i = 0; i < 22; i++) {
    const bx = 18 + rng() * (w - 36);
    const lean = (rng() - 0.5) * 44;
    const topY = h * (0.28 + rng() * 0.42);
    const gGrad = ctx.createLinearGradient(0, h, 0, topY);
    gGrad.addColorStop(0, '#233118');
    gGrad.addColorStop(0.6, '#465d2b');
    gGrad.addColorStop(1, '#758b42');
    ctx.strokeStyle = gGrad;
    ctx.lineWidth = 2.4 + rng() * 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, h);
    ctx.quadraticCurveTo(bx + lean * 0.45, (h + topY) * 0.5, bx + lean, topY);
    ctx.stroke();
  }

  // Scarlet field poppies & white oxeye daisies
  const blossoms = [
    { x: 36, y: 54, r: 12, type: 'poppy' },
    { x: 88, y: 44, r: 13, type: 'poppy' },
    { x: 62, y: 74, r: 9, type: 'daisy' },
    { x: 28, y: 92, r: 8, type: 'daisy' },
    { x: 98, y: 84, r: 8.5, type: 'cornflower' }
  ];

  for (const b of blossoms) {
    // Slender flower stem
    ctx.strokeStyle = '#3c5224';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + (b.x - w * 0.5) * 0.45, h);
    ctx.quadraticCurveTo(b.x, (h + b.y) * 0.55, b.x, b.y);
    ctx.stroke();

    if (b.type === 'poppy') {
      for (let p = 0; p < 4; p++) {
        const ang = (p * Math.PI) / 2 + 0.3;
        ctx.save();
        ctx.translate(b.x + Math.cos(ang) * b.r * 0.35, b.y + Math.sin(ang) * b.r * 0.28);
        const pGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, b.r);
        pGrad.addColorStop(0, '#a81812');
        pGrad.addColorStop(0.55, '#e33424');
        pGrad.addColorStop(1, '#ff6448');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(0, 0, b.r * 0.68, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#1b1412';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'daisy') {
      ctx.fillStyle = '#f6f2e8';
      for (let p = 0; p < 10; p++) {
        const ang = (p * Math.PI * 2) / 10;
        ctx.save();
        ctx.translate(b.x + Math.cos(ang) * b.r * 0.55, b.y + Math.sin(ang) * b.r * 0.45);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.ellipse(0, 0, b.r * 0.44, b.r * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#e8ad38';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#5c84d6';
      for (let p = 0; p < 7; p++) {
        const ang = (p * Math.PI * 2) / 7;
        ctx.beginPath();
        ctx.arc(b.x + Math.cos(ang) * b.r * 0.42, b.y + Math.sin(ang) * b.r * 0.38, b.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich oak/cypress foliage leaf-cluster alpha map so trees have crisp organic leafy silhouettes!
 */
function makeFoliageClusterTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(3318);

  // Paint overlapping sunlit & shaded botanical leaves
  for (let i = 0; i < 190; i++) {
    const r = Math.pow(rng(), 0.65) * (size * 0.43);
    const ang = rng() * Math.PI * 2;
    const lx = size * 0.5 + Math.cos(ang) * r;
    const ly = size * 0.5 + Math.sin(ang) * r;
    const shade = 0.62 + (1 - ly / size) * 0.42 + (rng() - 0.5) * 0.24;
    const rv = Math.round(clamp(68 * shade, 18, 150));
    const gv = Math.round(clamp(92 * shade, 28, 175));
    const bv = Math.round(clamp(44 * shade, 12, 95));

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rng() * Math.PI * 2);
    ctx.fillStyle = `rgb(${rv},${gv},${bv})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7 + rng() * 9, 13 + rng() * 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Weathered European lime-plaster wall PBR set (albedo + height-derived normal + roughness)
 */
function makePlasterPBR() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const trowel = tileFbm(u, v, 7.0, 4, 3.1);
      const grain = tileFbm(u, v, 28.0, 3, 14.7);
      const dampBase = 1.0 - Math.pow(v, 2.6) * 0.22;
      const microCrack = Math.abs(tileFbm(u, v, 12.0, 3, 41.2) - 0.5) < 0.012 ? -0.22 : 0.0;

      const h = clamp(0.5 + (trowel - 0.5) * 0.55 + (grain - 0.5) * 0.30 + microCrack, 0, 1);
      heights[y * size + x] = h;

      const base = (218 + (trowel - 0.5) * 28 + (grain - 0.5) * 14 + microCrack * 75) * dampBase;
      const idx = (y * size + x) * 4;
      img.data[idx] = clamp(Math.round(base * 1.03), 0, 255);
      img.data[idx + 1] = clamp(Math.round(base * 0.97), 0, 255);
      img.data[idx + 2] = clamp(Math.round(base * 0.87), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(heights, size, 2.2, 0.86, 0.18, 1);
  return { map, normalMap, roughnessMap };
}

/**
 * Hand-laid weathered terracotta / clay roof shingle PBR set
 */
function makeRoofShinglePBR() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rng = createRng(4411);

  const rows = 12;
  const cols = 10;
  const tileTints = new Float32Array(rows * cols * 2);
  for (let i = 0; i < tileTints.length; i++) tileTints[i] = rng();

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = Math.floor(v * rows);
    const rowFrac = (v * rows) % 1.0;
    const stag = (row % 2) * 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const colFloat = (u * cols + stag) % cols;
      const col = Math.floor(colFloat);
      const colFrac = colFloat % 1.0;

      const tSeed = tileTints[(row * cols + col) * 2];
      const mossSeed = tileTints[(row * cols + col) * 2 + 1];

      // Overlapping curved clay tile profile + mortar gap
      const edgeGapX = Math.min(colFrac, 1.0 - colFrac);
      const mortarMask = edgeGapX < 0.055 || rowFrac < 0.07 ? 0.0 : 1.0;
      const tileOverlapSlope = 0.35 + rowFrac * 0.55;
      const camber = Math.sin(colFrac * Math.PI) * 0.18;
      const grain = tileFbm(u, v, 32.0, 3, 8.4) * 0.12;

      const h = clamp(mortarMask * (tileOverlapSlope + camber) + grain, 0, 1);
      heights[y * size + x] = h;

      const shade = (0.72 + tSeed * 0.36) * (0.65 + 0.42 * h);
      let r = 122 * shade;
      let g = 68 * shade;
      let b = 50 * shade;

      // Subtle golden-olive lichen patches on weathered tiles
      const lichen = mossSeed > 0.76 ? clamp((tileFbm(u, v, 18.0, 3, 21.0) - 0.52) * 3.2, 0, 0.65) : 0;
      r = r * (1 - lichen) + 104 * lichen;
      g = g * (1 - lichen) + 112 * lichen;
      b = b * (1 - lichen) + 56 * lichen;

      const idx = (y * size + x) * 4;
      img.data[idx] = clamp(Math.round(r), 0, 255);
      img.data[idx + 1] = clamp(Math.round(g), 0, 255);
      img.data[idx + 2] = clamp(Math.round(b), 0, 255);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;

  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(heights, size, 3.6, 0.72, 0.26, 2);
  return { map, normalMap, roughnessMap };
}

/**
 * Chiselled slate church roof shingle PBR set (catches wet storm specular sheen!)
 */
function makeSlateRoofPBR() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rng = createRng(8123);

  const rows = 14;
  const cols = 12;
  const tints = new Float32Array(rows * cols);
  for (let i = 0; i < tints.length; i++) tints[i] = rng();

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const row = Math.floor(v * rows);
    const rf = (v * rows) % 1.0;
    const stag = (row % 2) * 0.5;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cf = (u * cols + stag) % cols;
      const col = Math.floor(cf);
      const cFrac = cf % 1.0;
      const gap = Math.min(cFrac, 1 - cFrac) < 0.045 || rf < 0.06 ? 0.12 : 1.0;
      const flake = tileFbm(u, v, 26.0, 3, 55.0) * 0.18;
      const h = clamp(gap * (0.45 + rf * 0.42 + flake), 0, 1);
      heights[y * size + x] = h;

      const s = (0.82 + tints[row * cols + col] * 0.28) * (0.68 + 0.4 * h);
      const idx = (y * size + x) * 4;
      img.data[idx] = clamp(Math.round(48 * s), 0, 255);
      img.data[idx + 1] = clamp(Math.round(57 * s), 0, 255);
      img.data[idx + 2] = clamp(Math.round(69 * s), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(heights, size, 3.2, 0.54, 0.28, 3);
  return { map, normalMap, roughnessMap };
}

/**
 * Coursed Rural Fieldstone / Limestone Masonry PBR set (for church, sanctuary ridge outcrop, bridge & cottage foundations)
 */
function makeStoneMasonryPBR() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  const rng = createRng(6029);

  const courses = 8;
  const blocksPerCourse = 5;
  const blockSeeds = new Float32Array(courses * blocksPerCourse * 2);
  for (let i = 0; i < blockSeeds.length; i++) blockSeeds[i] = rng();

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const warpV = v + (tileFbm(0.5, v, 6.0, 2, 11.2) - 0.5) * 0.03;
    const cIdx = ((Math.floor(warpV * courses) % courses) + courses) % courses;
    const rFrac = (((warpV * courses) % 1.0) + 1.0) % 1.0;
    const stag = (cIdx % 2) * 0.47 + blockSeeds[cIdx * 2] * 0.15;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warpU = u + (tileFbm(u, v, 8.0, 2, 19.8) - 0.5) * 0.035;
      const bf = (((warpU + stag) * blocksPerCourse) % blocksPerCourse + blocksPerCourse) % blocksPerCourse;
      const bIdx = Math.floor(bf);
      const cFrac = bf % 1.0;

      const bTone = blockSeeds[(cIdx * blocksPerCourse + bIdx) * 2];
      const bWarm = blockSeeds[(cIdx * blocksPerCourse + bIdx) * 2 + 1];

      // Beveled stone block cushion + recessed lime mortar joints
      const dx = Math.min(cFrac, 1.0 - cFrac);
      const dy = Math.min(rFrac, 1.0 - rFrac);
      const joint = Math.min(dx * 5.2, dy * 6.5);
      const stoneMask = clamp((joint - 0.24) * 2.8, 0, 1);
      const rockRough = tileFbm(u, v, 22.0, 4, 31.4);
      const h = clamp(stoneMask * (0.58 + rockRough * 0.42) + (1 - stoneMask) * 0.14, 0, 1);
      heights[y * size + x] = h;

      // Blend warm limestone & cool weathered fieldstone with recessed sandy mortar
      const stoneBase = (102 + bTone * 38) * (0.72 + rockRough * 0.42);
      const sr = stoneBase * (1.02 + bWarm * 0.08);
      const sg = stoneBase * (0.97 + bWarm * 0.03);
      const sb = stoneBase * (0.88 - bWarm * 0.04);

      const mr = 142;
      const mg = 135;
      const mb = 122;

      const idx = (y * size + x) * 4;
      img.data[idx] = clamp(Math.round(mr * (1 - stoneMask) + sr * stoneMask), 0, 255);
      img.data[idx + 1] = clamp(Math.round(mg * (1 - stoneMask) + sg * stoneMask), 0, 255);
      img.data[idx + 2] = clamp(Math.round(mb * (1 - stoneMask) + sb * stoneMask), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(heights, size, 4.2, 0.86, 0.22, 2);
  return { map, normalMap, roughnessMap };
}

/**
 * Aged Hand-Hewn Oak Timber PBR set (wood grain + knots + checks)
 */
function makeWeatheredTimberPBR() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = tileFbm(u, v, 5.0, 3, 73.1) * 0.18;
      const rings = Math.sin((u * 18.0 + warp * 9.0) * Math.PI * 2) * 0.5 + 0.5;
      const fiber = tileFbm(u * 3.0, v * 0.5, 24.0, 3, 91.4);
      const h = clamp(0.35 + rings * 0.35 + fiber * 0.30, 0, 1);
      heights[y * size + x] = h;

      const lum = 0.65 + rings * 0.28 + (fiber - 0.5) * 0.25;
      const idx = (y * size + x) * 4;
      img.data[idx] = clamp(Math.round(74 * lum), 0, 255);
      img.data[idx + 1] = clamp(Math.round(50 * lum), 0, 255);
      img.data[idx + 2] = clamp(Math.round(35 * lum), 0, 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(heights, size, 2.8, 0.84, 0.20, 1);
  return { map, normalMap, roughnessMap };
}

/**
 * Micro-detail Loam, Pebbles & Grass-Clump Ground PBR set (tiled across the 3D terrain so close-up ground has crisp relief!)
 */
function makeSoilMicroPBR() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const clods = tileFbm(u, v, 10.0, 4, 105.2);
      const grit = tileFbm(u, v, 34.0, 3, 142.8);
      const h = clamp(clods * 0.65 + grit * 0.35, 0, 1);
      heights[y * size + x] = h;

      // Neutral mid-grey detail albedo so it multiplies cleanly with Terrain vertex colors!
      const shade = Math.round(clamp(198 + (h - 0.5) * 86, 120, 255));
      const idx = (y * size + x) * 4;
      img.data[idx] = shade;
      img.data[idx + 1] = Math.round(shade * 0.99);
      img.data[idx + 2] = Math.round(shade * 0.96);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(220, 95);
  map.colorSpace = THREE.SRGBColorSpace;
  const { normalMap, roughnessMap } = buildNormalAndRoughnessFromHeight(heights, size, 3.0, 0.88, 0.24, 220);
  roughnessMap.repeat.set(220, 95);
  normalMap.repeat.set(220, 95);
  return { map, normalMap, roughnessMap };
}

/**
 * Heavy Woven Wool / Waxed-Canvas Cloth Normal & Roughness Map (for the bystander's coat, scarf, hat & windmill sails!)
 */
function makeWovenFabricPBR() {
  const size = 128;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const warp = Math.sin(u * 48.0 * Math.PI * 2) * 0.5 + 0.5;
      const weft = Math.sin(v * 48.0 * Math.PI * 2) * 0.5 + 0.5;
      const twill = ((x + y) % 4) / 4.0;
      const nap = tileFbm(u, v, 16.0, 3, 211.0);
      heights[y * size + x] = clamp(warp * 0.28 + weft * 0.28 + twill * 0.20 + nap * 0.24, 0, 1);
    }
  }
  return buildNormalAndRoughnessFromHeight(heights, size, 1.9, 0.84, 0.16, 6);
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
  grad.addColorStop(0.32, 'rgba(215, 234, 255, 0.52)');
  grad.addColorStop(0.86, 'rgba(240, 248, 255, 0.96)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, 2.0, h * 0.47, 0, 0, Math.PI * 2);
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
  g.addColorStop(0.20, 'rgba(255, 244, 218, 0.72)');
  g.addColorStop(0.55, 'rgba(255, 212, 152, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 195, 130, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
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
