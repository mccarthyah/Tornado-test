// Deterministic math, procedural noise, and terrain heightfield for Hollow Vale

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
export function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

// Seeded Mulberry32 PRNG for reproducible wheat, cottages, trees, and clouds
export function createRng(seed = 739124) {
  let s = seed >>> 0;
  return function rand() {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast 2D value noise + FBM
function hash2(ix, iy) {
  let n = ix * 374761393 + iy * 668265263;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function noise2D(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);

  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

export function fbm2D(x, y, octaves = 4) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2D(x * freq, y * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return val / norm;
}

/**
 * World layout coordinates:
 * - Camera / Bystander sanctuary ridge: around (x: 0, z: +44), elevation ~ +9.6 m
 * - Foreground golden wheat slopes: z from +38 down to -18
 * - Winding dirt country lane: curves from (x: -9, z: +44) through wheat to village center (x: -4, z: -64)
 * - Village of Hollow Vale: nestled in a gentle basin around (x: -8..+24, z: -48..-96)
 * - Distant western-to-eastern storm corridor: z around -88 to -115 (passes over the valley & overhead canopy,
 *   while the violent funnel/debris vortex tracks safely across the far plain z ~ -108, x: -240 -> +240,
 *   and the colossal rotating supercell eye canopy expands right above the entire valley so Act IV puts us
 *   breathtakingly inside the calm cathedral eye!)
 */

export function roadCenterX(z) {
  return (
    -4.5 +
    Math.sin(z * 0.042 + 0.5) * 9.5 +
    Math.cos(z * 0.018) * 4.0
  );
}

export function streamCenterX(z) {
  return 24.0 + Math.sin(z * 0.031 - 0.8) * 14.0;
}

export function getTerrainHeight(x, z) {
  // Foreground sanctuary ridge (z > 24): rises smoothly so the bystander overlooks the entire valley
  const ridgeFactor = smoothstep(8, 46, z);
  const promontoryShape = Math.exp(-((x - 1.5) * (x - 1.5)) / 950) * Math.exp(-((z - 45) * (z - 45)) / 620);
  const ridgeHeight = ridgeFactor * 7.8 + promontoryShape * 2.8;

  // Gentle rolling agricultural swells across the wheat valley
  const rolling =
    (fbm2D(x * 0.014 + 11.3, z * 0.014 - 4.7, 4) - 0.5) * 6.4 +
    Math.sin(x * 0.024) * Math.cos(z * 0.021) * 1.4;

  // Gentle valley dip around village (z ~ -68)
  const villageBasin = -2.2 * Math.exp(-((x - 4) * (x - 4)) / 3600 - ((z + 68) * (z + 68)) / 2400);

  // Far backdrop hills pushed out beyond the massive wedge-tornado plain (z < -480) so the 10x-wider wedge base touches down cleanly in full view!
  const farHillsFactor = smoothstep(-460, -780, z);
  const farHills =
    farHillsFactor *
    (12.0 + 22.0 * fbm2D(x * 0.006 + 3.1, z * 0.006 + 8.4, 4));

  // Subtle road carving
  const dxRoad = Math.abs(x - roadCenterX(z));
  const roadCarve = -0.32 * (1.0 - smoothstep(1.6, 4.2, dxRoad)) * (1.0 - farHillsFactor);

  // Shallow meadow creek depression on the east side
  const dxStream = Math.abs(x - streamCenterX(z));
  const streamCarve = -1.35 * (1.0 - smoothstep(1.8, 6.5, dxStream)) * (1.0 - ridgeFactor * 0.8);

  return ridgeHeight + rolling * (1.0 - promontoryShape * 0.65) + villageBasin + farHills + roadCarve + streamCarve;
}

export function getTerrainNormal(x, z, outVec3) {
  const eps = 0.6;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  outVec3.set(hL - hR, 2 * eps, hD - hU).normalize();
  return outVec3;
}
