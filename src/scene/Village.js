import * as THREE from 'three';
import {
  createRng,
  getTerrainHeight,
  roadCenterX,
  streamCenterX,
  lerp
} from '../utils/math.js';

/**
 * Builds the pastoral village of Hollow Vale nestled in the valley beyond the golden wheat:
 * - Stone church with bell tower, spire & stained-glass rose window
 * - Traditional wooden windmill on the western knoll with wind-driven sails
 * - 11 half-timbered plastered cottages & barns with stone chimneys, warm glowing windows & hearth smoke
 * - Stone bridge spanning the meadow creek
 * - Wooden split-rail fences & street lanterns lining the winding dirt lane
 * - Swaying cypress, oak & poplar trees framing the fields
 */
export function createVillage(textures) {
  const group = new THREE.Group();
  const rng = createRng(88421);

  // Shared physically based architectural materials (with normal + roughness + IBL reflections!)
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    normalMap: textures.plasterNormal || null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.plasterRoughness || null,
    roughness: 0.88,
    metalness: 0.02
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall || null,
    normalMap: textures.stoneWallNormal || null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.stoneWallRoughness || null,
    color: '#b8b0a4',
    roughness: 0.90,
    metalness: 0.04
  });

  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timberWood || null,
    normalMap: textures.timberNormal || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.timberRoughness || null,
    color: '#9e8268',
    roughness: 0.86,
    metalness: 0.03
  });

  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roofShingle,
    normalMap: textures.roofShingleNormal || null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: textures.roofShingleRoughness || null,
    roughness: 0.74,
    metalness: 0.05
  });

  const slateRoofMat = new THREE.MeshStandardMaterial({
    map: textures.slateRoof || null,
    normalMap: textures.slateRoofNormal || null,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.slateRoofRoughness || null,
    color: '#96a2b2',
    roughness: 0.56,
    metalness: 0.14
  });

  // Emissive warm amber window & lantern material (dynamically brightens as storm darkens the sky!)
  const windowMat = new THREE.MeshStandardMaterial({
    color: '#ffcf86',
    emissive: new THREE.Color('#ff9b38'),
    emissiveIntensity: 1.2,
    roughness: 0.25
  });

  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: '#ffe6b3',
    emissive: new THREE.Color('#ffaa44'),
    emissiveIntensity: 2.0,
    roughness: 0.15
  });

  // 1. Stone Parish Church with Bell Tower & Spire (heart of the village)
  const churchX = 4.5;
  const churchZ = -70.0;
  const church = buildChurch(
    churchX,
    churchZ,
    { stoneMat, slateRoofMat, timberMat, windowMat }
  );
  group.add(church);

  // 2. Heritage Grain Windmill on the gentle western rise overlooking the village
  const millX = -29.0;
  const millZ = -62.0;
  const windmill = buildWindmill(
    millX,
    millZ,
    { plasterMat, stoneMat, timberMat, roofMat, windowMat, fabricNormal: textures.fabricNormal, fabricRoughness: textures.fabricRoughness }
  );
  group.add(windmill.group);

  // 3. Clustered Village Cottages & Timber Barns with Chimney Smoke Origins
  const cottageSpecs = [
    { x: -8.5, z: -58.0, w: 5.4, d: 4.2, h: 3.1, rot: 0.22, smoke: true },
    { x: 1.8, z: -56.5, w: 4.8, d: 3.9, h: 2.9, rot: -0.35, smoke: true },
    { x: 12.2, z: -61.5, w: 5.8, d: 4.4, h: 3.2, rot: -0.18, smoke: true },
    { x: -14.8, z: -67.5, w: 6.2, d: 4.6, h: 3.3, rot: 0.42, smoke: false },
    { x: -4.2, z: -76.5, w: 5.2, d: 4.1, h: 3.0, rot: -0.12, smoke: true },
    { x: 15.0, z: -73.0, w: 6.8, d: 5.0, h: 3.6, rot: 0.28, smoke: true },
    { x: -18.5, z: -79.0, w: 7.5, d: 5.2, h: 3.8, rot: 0.08, smoke: false }, // Timber grain barn
    { x: 7.5, z: -83.5, w: 5.4, d: 4.3, h: 3.1, rot: -0.44, smoke: true },
    { x: -10.5, z: -87.0, w: 5.0, d: 4.0, h: 2.9, rot: 0.31, smoke: false },
    { x: 20.5, z: -66.0, w: 4.6, d: 3.8, h: 2.8, rot: -0.52, smoke: true },
    // Lone shepherd's stone hut mid-valley near the lane
    { x: -14.5, z: -26.0, w: 4.2, d: 3.5, h: 2.6, rot: 0.36, smoke: true }
  ];

  const smokeSources = [];
  for (const spec of cottageSpecs) {
    const built = buildCottage(spec, {
      plasterMat,
      stoneMat,
      timberMat,
      roofMat,
      windowMat
    });
    group.add(built.group);
    if (spec.smoke && built.chimneyTop) {
      smokeSources.push(built.chimneyTop);
    }
  }

  // Warm village point light to cast golden glow onto roofs & cobbles in dark storm acts
  const villageWarmLight = new THREE.PointLight('#ff9d42', 18, 52, 1.6);
  villageWarmLight.position.set(2.5, getTerrainHeight(2.5, -68) + 5.5, -68);
  group.add(villageWarmLight);

  // 4. Arched Stone Bridge where country lane / footpath crosses near the stream
  const bridgeZ = -60.0;
  const bridgeX = streamCenterX(bridgeZ);
  group.add(buildStoneBridge(bridgeX, bridgeZ, stoneMat, lanternGlassMat));

  // 5. Split-rail wooden fences & warm post lanterns along the winding country road
  const roadProps = buildRoadFencesAndLanterns(timberMat, lanternGlassMat, textures.glowDisc);
  group.add(roadProps.group);

  // 6. Chimney Smoke Particle System (bends horizontally in strong storm gusts, rises vertically inside the calm eye!)
  const chimneySmoke = buildChimneySmoke(smokeSources, textures.cloudPuff);
  group.add(chimneySmoke.points);

  // 7. Wind-swaying Trees (Poplars, Oaks & Cypresses along hedgerows, stream & village)
  const trees = buildTrees(rng, textures);
  group.add(trees.group);

  // 8. Harvest Hay-Bales & Rustic Wooden Farm Carts scattered across the valley parcels!
  group.add(buildHarvestProps(rng, timberMat, stoneMat));

  return {
    group,
    update(state, elapsed, dt) {
      // Glow windows & lanterns warmly as dusk/storm deepens
      const glow = state.lanternGlow;
      windowMat.emissiveIntensity = 0.55 + glow * 2.15;
      lanternGlassMat.emissiveIntensity = 0.8 + glow * 2.8;
      villageWarmLight.intensity = glow * 28 * (0.45 + state.stormPresence * 0.85);
      roadProps.update(glow, elapsed);

      // Spin windmill sails faster in outflow gusts, calming gracefully inside the Eye
      windmill.update(state.windStrength, dt);

      // Update chimney hearth smoke
      chimneySmoke.update(state, elapsed, dt);

      // Update wind-bent trees
      trees.update(state, elapsed);
    }
  };
}

function buildCottage(spec, mats) {
  const g = new THREE.Group();
  const baseH = getTerrainHeight(spec.x, spec.z);
  g.position.set(spec.x, baseH - 0.25, spec.z);
  g.rotation.y = spec.rot;

  const { w, d, h } = spec;

  // Stone foundation plinth
  const found = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.7, d + 0.25), mats.stoneMat);
  found.position.y = 0.35;
  found.castShadow = true;
  found.receiveShadow = true;
  g.add(found);

  // Main plastered walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.plasterMat);
  body.position.y = 0.7 + h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Half-timber corner posts, horizontal plates, diagonal braces & wooden front door
  const postGeo = new THREE.BoxGeometry(0.18, h + 0.05, 0.18);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, mats.timberMat);
      post.position.set(sx * (w * 0.5), 0.7 + h * 0.5, sz * (d * 0.5));
      g.add(post);
    }
  }
  const beamFront = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.14, 0.14), mats.timberMat);
  beamFront.position.set(0, 0.7 + h * 0.96, d * 0.5 + 0.01);
  g.add(beamFront);
  const midBelt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.10, 0.11, 0.12), mats.timberMat);
  midBelt.position.set(0, 0.7 + h * 0.34, d * 0.5 + 0.01);
  g.add(midBelt);

  // Arched plank door facing front
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.72, 0.08), mats.timberMat);
  door.position.set(0, 0.7 + 0.86, d * 0.5 + 0.02);
  g.add(door);

  // Pitched gable roof (extruded prism) + clay ridge-beam cap
  const roofH = h * 0.68;
  const roofShape = new THREE.Shape();
  const overhang = 0.42;
  roofShape.moveTo(-(d * 0.5 + overhang), 0);
  roofShape.lineTo(d * 0.5 + overhang, 0);
  roofShape.lineTo(0, roofH);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: w + overhang * 2,
    bevelEnabled: false
  });
  roofGeo.rotateY(Math.PI * 0.5);
  roofGeo.translate(-(w * 0.5 + overhang), 0.7 + h, 0);

  const roof = new THREE.Mesh(roofGeo, mats.roofMat);
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(w + overhang * 2 + 0.08, 0.16, 0.22), mats.roofMat);
  ridgeCap.position.set(0, 0.7 + h + roofH, 0);
  g.add(ridgeCap);

  // Glowing cottage windows with muntin mullions & shutters on front, back, and sides
  const winGeo = new THREE.PlaneGeometry(0.68, 0.82);
  const shutterGeo = new THREE.BoxGeometry(0.24, 0.86, 0.05);
  const mullionV = new THREE.BoxGeometry(0.05, 0.84, 0.05);
  const mullionH = new THREE.BoxGeometry(0.70, 0.05, 0.05);
  const winPositions = [
    { x: -w * 0.27, y: 0.7 + h * 0.58, z: d * 0.5 + 0.02, ry: 0, shutters: true },
    { x: w * 0.27, y: 0.7 + h * 0.58, z: d * 0.5 + 0.02, ry: 0, shutters: true },
    { x: -w * 0.22, y: 0.7 + h * 0.58, z: -(d * 0.5 + 0.02), ry: Math.PI, shutters: false },
    { x: w * 0.5 + 0.02, y: 0.7 + h * 0.58, z: 0, ry: Math.PI * 0.5, shutters: false }
  ];
  for (const wp of winPositions) {
    const winGroup = new THREE.Group();
    winGroup.position.set(wp.x, wp.y, wp.z);
    winGroup.rotation.y = wp.ry;

    const wm = new THREE.Mesh(winGeo, mats.windowMat);
    winGroup.add(wm);
    winGroup.add(new THREE.Mesh(mullionV, mats.timberMat));
    winGroup.add(new THREE.Mesh(mullionH, mats.timberMat));

    if (wp.shutters) {
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(shutterGeo, mats.timberMat);
        sh.position.set(side * 0.48, 0, 0.02);
        winGroup.add(sh);
      }
    }
    g.add(winGroup);
  }

  // Stone chimney
  const chimX = w * 0.28;
  const chimZ = -d * 0.18;
  const chimH = h + roofH + 0.9;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.68, chimH, 0.68), mats.stoneMat);
  chimney.position.set(chimX, 0.7 + chimH * 0.5, chimZ);
  chimney.castShadow = true;
  g.add(chimney);

  const chimneyTop = new THREE.Vector3(chimX, 0.7 + chimH + 0.1, chimZ);
  chimneyTop.applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.rot);
  chimneyTop.add(g.position);

  return { group: g, chimneyTop };
}

function buildChurch(x, z, mats) {
  const g = new THREE.Group();
  const y = getTerrainHeight(x, z);
  g.position.set(x, y - 0.3, z);
  g.rotation.y = -0.18;

  // Nave
  const naveW = 7.4;
  const naveD = 13.5;
  const naveH = 5.8;
  const nave = new THREE.Mesh(new THREE.BoxGeometry(naveW, naveH, naveD), mats.stoneMat);
  nave.position.y = naveH * 0.5;
  nave.castShadow = true;
  nave.receiveShadow = true;
  g.add(nave);

  // Steep slate nave roof
  const rShape = new THREE.Shape();
  rShape.moveTo(-(naveW * 0.5 + 0.45), 0);
  rShape.lineTo(naveW * 0.5 + 0.45, 0);
  rShape.lineTo(0, 4.4);
  rShape.closePath();
  const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: naveD + 0.8, bevelEnabled: false });
  rGeo.translate(0, naveH, -(naveD * 0.5 + 0.4));
  const naveRoof = new THREE.Mesh(rGeo, mats.slateRoofMat);
  naveRoof.castShadow = true;
  g.add(naveRoof);

  // Tall Bell Tower at the southern/front end facing the ridge
  const towW = 4.2;
  const towH = 14.5;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(towW, towH, towW), mats.stoneMat);
  tower.position.set(0, towH * 0.5, naveD * 0.5 - 1.2);
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  // Octagonal / Four-sided slender Spire
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.65, 9.2, 8), mats.slateRoofMat);
  spire.position.set(0, towH + 4.6, naveD * 0.5 - 1.2);
  spire.castShadow = true;
  g.add(spire);

  // Tall arched stained-glass windows along nave & rose window on tower
  const rose = new THREE.Mesh(new THREE.CircleGeometry(1.05, 16), mats.windowMat);
  rose.position.set(0, 9.4, naveD * 0.5 + 0.92);
  g.add(rose);

  const tallWinGeo = new THREE.PlaneGeometry(0.85, 2.5);
  for (let i = -1; i <= 1; i++) {
    for (const side of [-1, 1]) {
      const tw = new THREE.Mesh(tallWinGeo, mats.windowMat);
      tw.position.set(side * (naveW * 0.5 + 0.03), 3.3, i * 3.4 - 1.2);
      tw.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      g.add(tw);
    }
  }

  return g;
}

function buildWindmill(x, z, mats) {
  const g = new THREE.Group();
  const y = getTerrainHeight(x, z);
  g.position.set(x, y - 0.2, z);
  g.rotation.y = 0.35; // Facing toward the ridge & prevailing west wind

  // Stone base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.7, 2.6, 12), mats.stoneMat);
  base.position.y = 1.3;
  base.castShadow = true;
  g.add(base);

  // Tapered octagonal mill tower
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 3.15, 8.8, 8), mats.plasterMat);
  tower.position.y = 2.6 + 4.4;
  tower.castShadow = true;
  g.add(tower);

  // Conical cap
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.45, 2.8, 10), mats.roofMat);
  cap.position.y = 2.6 + 8.8 + 1.4;
  cap.castShadow = true;
  g.add(cap);

  // Small warm miller's window
  const mw = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), mats.windowMat);
  mw.position.set(0, 5.6, 2.82);
  g.add(mw);

  // Rotating 4-blade Lattice Sails Hub
  const hub = new THREE.Group();
  hub.position.set(0, 10.4, 2.45);

  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.4, 8), mats.timberMat);
  axle.rotation.x = Math.PI * 0.5;
  hub.add(axle);

  const sailClothMat = new THREE.MeshStandardMaterial({
    color: '#e6dcc5',
    normalMap: mats.fabricNormal || null,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: mats.fabricRoughness || null,
    roughness: 0.85,
    side: THREE.DoubleSide
  });

  for (let i = 0; i < 4; i++) {
    const armGroup = new THREE.Group();
    armGroup.rotation.z = (i * Math.PI) / 2;

    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 7.2, 0.2), mats.timberMat);
    spar.position.y = 3.6;
    spar.castShadow = true;
    armGroup.add(spar);

    // Wooden lattice cross-rungs along each sail arm
    for (let r = 0; r < 6; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.06), mats.timberMat);
      rung.position.set(0.68, 1.6 + r * 0.96, 0.02);
      rung.rotation.y = 0.18;
      armGroup.add(rung);
    }

    const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 5.8), sailClothMat);
    sail.position.set(0.75, 4.1, 0.04);
    sail.rotation.y = 0.18;
    sail.castShadow = true;
    armGroup.add(sail);

    hub.add(armGroup);
  }

  g.add(hub);

  return {
    group: g,
    update(windStrength, dt) {
      hub.rotation.z -= (0.45 + windStrength * 2.15) * dt;
    }
  };
}

function buildStoneBridge(x, z, stoneMat, lanternMat) {
  const g = new THREE.Group();
  const y = getTerrainHeight(x, z);
  g.position.set(x, y + 0.15, z);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.75, 3.6), stoneMat);
  deck.position.y = 0.95;
  deck.castShadow = true;
  g.add(deck);

  for (const sz of [-1.6, 1.6]) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.75, 0.38), stoneMat);
    parapet.position.set(0, 1.55, sz);
    parapet.castShadow = true;
    g.add(parapet);
  }

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.6, 0.22), stoneMat);
  post.position.set(-3.4, 2.3, 1.6);
  g.add(post);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lanternMat);
  lamp.position.set(-3.4, 3.15, 1.6);
  g.add(lamp);

  return g;
}

function buildRoadFencesAndLanterns(timberMat, lanternMat, glowTex) {
  const g = new THREE.Group();
  const sprites = [];

  // Wooden fence posts & rails curving down from near the bystander sanctuary ridge toward the village
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 1.15, 6);
  const railGeo = new THREE.BoxGeometry(0.07, 0.09, 3.3);

  let prevX = null;
  let prevY = null;
  let prevZ = null;

  for (let z = 40; z >= -52; z -= 3.2) {
    const rx = roadCenterX(z) - 2.65;
    const ry = getTerrainHeight(rx, z);

    const post = new THREE.Mesh(postGeo, timberMat);
    post.position.set(rx, ry + 0.52, z);
    post.castShadow = true;
    g.add(post);

    if (prevX !== null) {
      const mx = (rx + prevX) * 0.5;
      const my = (ry + prevY) * 0.5 + 0.82;
      const mz = (z + prevZ) * 0.5;
      const rail = new THREE.Mesh(railGeo, timberMat);
      rail.position.set(mx, my, mz);
      rail.lookAt(rx, ry + 0.82, z);
      g.add(rail);
    }

    // Place warm iron/wood road lanterns every ~16m leading the eye to the village
    if (Math.abs(z % 16) < 3.2 && z < 36) {
      const lx = roadCenterX(z) + 2.85;
      const ly = getTerrainHeight(lx, z);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.9, 6), timberMat);
      pole.position.set(lx, ly + 1.45, z);
      g.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.08), timberMat);
      arm.position.set(lx - 0.28, ly + 2.82, z);
      g.add(arm);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), lanternMat);
      bulb.position.set(lx - 0.54, ly + 2.6, z);
      g.add(bulb);

      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ffae4a',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.5
      });
      const halo = new THREE.Sprite(spriteMat);
      halo.position.set(lx - 0.54, ly + 2.6, z);
      halo.scale.set(2.8, 2.8, 1);
      g.add(halo);
      sprites.push(halo);
    }

    prevX = rx;
    prevY = ry;
    prevZ = z;
  }

  return {
    group: g,
    update(glow, elapsed) {
      for (let i = 0; i < sprites.length; i++) {
        const flicker = 0.92 + 0.08 * Math.sin(elapsed * 7.3 + i * 2.1);
        sprites[i].material.opacity = glow * 0.65 * flicker;
      }
    }
  };
}

function buildChimneySmoke(sources, puffTex) {
  const puffsPerSource = 14;
  const total = sources.length * puffsPerSource;

  const positions = new Float32Array(total * 3);
  const ages = new Float32Array(total);
  const srcIndex = new Uint16Array(total);

  for (let i = 0; i < total; i++) {
    srcIndex[i] = i % Math.max(1, sources.length);
    ages[i] = (i / total) % 1.0;
    if (sources.length > 0) {
      const s = sources[srcIndex[i]];
      positions[i * 3] = s.x;
      positions[i * 3 + 1] = s.y;
      positions[i * 3 + 2] = s.z;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aAge', new THREE.BufferAttribute(ages, 1));

  const mat = new THREE.PointsMaterial({
    map: puffTex,
    size: 4.5,
    color: '#cfc8be',
    transparent: true,
    opacity: 0.24,
    depthWrite: false
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  return {
    points,
    update(state, elapsed, dt) {
      if (sources.length === 0) return;
      const windPush = state.windStrength * (1.0 - state.eyeFactor * 0.85);
      const posAttr = geo.attributes.position;

      for (let i = 0; i < total; i++) {
        ages[i] += dt * (0.14 + windPush * 0.12);
        if (ages[i] >= 1.0) {
          ages[i] -= 1.0;
          const s = sources[srcIndex[i]];
          posAttr.setXYZ(i, s.x, s.y, s.z);
        } else {
          const x = posAttr.getX(i) + windPush * 4.8 * dt + Math.sin(elapsed + i) * 0.25 * dt;
          const y = posAttr.getY(i) + lerp(2.2, 0.9, Math.min(1, windPush)) * dt;
          const z = posAttr.getZ(i) + Math.cos(elapsed * 0.7 + i) * 0.25 * dt;
          posAttr.setXYZ(i, x, y, z);
        }
      }
      posAttr.needsUpdate = true;
      mat.opacity = 0.22 * (1.0 - state.rainIntensity * 0.55);
    }
  };
}

function buildTrees(rng, textures) {
  const group = new THREE.Group();
  const maxTrees = 185;

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 2.5, 7);
  trunkGeo.translate(0, 1.25, 0);

  // Sculpted organic foliage crown with irregular botanical lobes
  const crownGeo = new THREE.IcosahedronGeometry(2.15, 2);
  const cPos = crownGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const vz = cPos.getZ(i);
    const lobe = 0.84 + 0.28 * Math.sin(vx * 1.9 + vy * 1.4) * Math.cos(vz * 1.8 - vy * 1.1);
    cPos.setXYZ(i, vx * lobe, vy * 1.42 * lobe + 3.6, vz * lobe);
  }
  crownGeo.computeVertexNormals();

  const trunkMat = new THREE.MeshStandardMaterial({
    map: textures?.timberWood || null,
    normalMap: textures?.timberNormal || null,
    color: '#6b5340',
    roughness: 0.92
  });
  const crownUniforms = {
    uTime: { value: 0 },
    uWind: { value: 0.25 }
  };

  const crownMat = new THREE.MeshStandardMaterial({
    map: textures?.foliageLeaf || null,
    color: '#9db580',
    roughness: 0.84
  });

  crownMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = crownUniforms.uTime;
    shader.uniforms.uWind = crownUniforms.uWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         uniform float uWind;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
         float hFactor = smoothstep(1.2, 5.5, transformed.y);
         float gust = sin(uTime * (2.2 + uWind * 3.0) + instPos.x * 0.12 + instPos.z * 0.1) * 0.5 + 0.5;
         transformed.x += uWind * (0.45 + 0.75 * gust) * hFactor * 1.35;
         transformed.z += sin(uTime * 4.5 + instPos.y) * uWind * 0.22 * hFactor;`
      );
  };

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, maxTrees);
  trunkInst.castShadow = true;
  crownInst.castShadow = true;
  crownInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  let placed = 0;

  for (let i = 0; i < maxTrees * 4 && placed < maxTrees; i++) {
    let x, z;
    const mode = rng();
    if (mode < 0.35) {
      // Creekside gallery trees
      z = -125 + rng() * 135;
      x = streamCenterX(z) + (rng() > 0.5 ? 1 : -1) * (4.2 + rng() * 6.0);
    } else if (mode < 0.7) {
      // Village & orchard perimeter
      const ang = rng() * Math.PI * 2;
      const rad = 18 + rng() * 38;
      x = 2 + Math.cos(ang) * rad * 1.3;
      z = -70 + Math.sin(ang) * rad;
    } else {
      // Distant hedgerows & flank hills (avoid blocking camera view center right in front of bystander)
      x = (rng() > 0.5 ? 1 : -1) * (26 + rng() * 135);
      z = -140 + rng() * 172;
    }

    // Keep immediate bystander sightline cone clear
    if (z > 24 && Math.abs(x) < 18) continue;
    if (Math.abs(x - roadCenterX(z)) < 4.2) continue;

    const y = getTerrainHeight(x, z);
    const scaleXZ = 0.75 + rng() * 0.7;
    // Some tall slender Italian cypresses / poplars mixed with broad oaks
    const isPoplar = rng() < 0.38;
    const scaleY = isPoplar ? (1.45 + rng() * 0.85) : (0.85 + rng() * 0.55);

    dummy.position.set(x, y - 0.2, z);
    dummy.rotation.y = rng() * Math.PI * 2;
    dummy.scale.set(isPoplar ? scaleXZ * 0.62 : scaleXZ, scaleY, isPoplar ? scaleXZ * 0.62 : scaleXZ);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(placed, dummy.matrix);
    crownInst.setMatrixAt(placed, dummy.matrix);

    // Subtle autumn/evening olive-gold foliage variation
    colorTmp.setHSL(0.24 + (rng() - 0.5) * 0.06, 0.35 + rng() * 0.16, 0.44 + rng() * 0.18);
    crownInst.setColorAt(placed, colorTmp);

    placed++;
  }

  trunkInst.count = placed;
  crownInst.count = placed;
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;

  group.add(trunkInst);
  group.add(crownInst);

  return {
    group,
    update(state, elapsed) {
      crownUniforms.uTime.value = elapsed;
      crownUniforms.uWind.value = state.windStrength * (1.0 - state.eyeFactor * 0.78);
    }
  };
}

/**
 * Rolled Golden Harvest Hay-Bales & Rustic Wooden Farm Carts scattered across the valley fields!
 */
function buildHarvestProps(rng, timberMat, stoneMat) {
  const g = new THREE.Group();

  const hayMat = new THREE.MeshStandardMaterial({
    color: '#c69844',
    roughness: 0.94,
    metalness: 0.01
  });

  const baleGeo = new THREE.CylinderGeometry(0.76, 0.76, 1.38, 16);
  baleGeo.rotateZ(Math.PI * 0.5);

  const baleCoords = [
    [-22.5, -18.0, 0.4], [-25.0, -21.5, 1.1], [-19.2, -34.0, -0.3],
    [18.5, -22.0, 0.8], [24.2, -28.5, -0.5], [31.0, -44.0, 0.2],
    [-34.0, -46.0, 1.3], [-41.0, -52.0, -0.6], [28.0, -56.0, 0.9],
    [-12.0, -44.5, 0.5], [14.5, -38.0, -0.8], [-28.0, -72.0, 0.3],
    [35.0, -70.0, -0.4], [-46.0, -32.0, 0.7], [42.0, -34.0, 1.2],
    [-8.5, 12.5, 0.6], [15.5, 16.0, -0.4]
  ];

  for (const [bx, bz, rot] of baleCoords) {
    const by = getTerrainHeight(bx, bz);
    const bale = new THREE.Mesh(baleGeo, hayMat);
    bale.position.set(bx, by + 0.68, bz);
    bale.rotation.y = rot;
    bale.castShadow = true;
    bale.receiveShadow = true;
    g.add(bale);
  }

  // Two rustic wooden harvest carts parked beside the shepherd's hut & grain barn
  const cartSpots = [
    { x: -11.2, z: -24.8, ry: 0.55 },
    { x: -13.5, z: -76.5, ry: -0.42 }
  ];
  for (const cs of cartSpots) {
    const cart = new THREE.Group();
    const cy = getTerrainHeight(cs.x, cs.z);
    cart.position.set(cs.x, cy, cs.z);
    cart.rotation.y = cs.ry;

    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.55, 2.35), timberMat);
    bed.position.y = 0.78;
    bed.castShadow = true;
    cart.add(bed);

    // Loaded golden hay mound inside cart
    const load = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), hayMat);
    load.scale.set(0.95, 0.62, 1.38);
    load.position.y = 1.12;
    cart.add(load);

    // Spoked wooden wheels
    for (const sx of [-0.78, 0.78]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 8, 16), timberMat);
      wheel.rotation.y = Math.PI * 0.5;
      wheel.position.set(sx, 0.54, 0);
      wheel.castShadow = true;
      cart.add(wheel);
    }

    // Shafts resting forward on ground
    for (const sx of [-0.45, 0.45]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.45, 6), timberMat);
      shaft.rotation.x = Math.PI * 0.42;
      shaft.position.set(sx, 0.46, 1.65);
      cart.add(shaft);
    }
    g.add(cart);
  }

  // Stone village well on the green commons near the church
  const wx = 1.2;
  const wz = -63.5;
  const wy = getTerrainHeight(wx, wz);
  const well = new THREE.Group();
  well.position.set(wx, wy, wz);
  const wellWall = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.84, 0.85, 14, 1, true), stoneMat);
  wellWall.position.y = 0.42;
  wellWall.castShadow = true;
  well.add(wellWall);
  const wellRim = new THREE.Mesh(new THREE.TorusGeometry(0.80, 0.09, 8, 16), stoneMat);
  wellRim.rotation.x = Math.PI * 0.5;
  wellRim.position.y = 0.85;
  well.add(wellRim);
  for (const sx of [-0.68, 0.68]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), timberMat);
    p.position.set(sx, 1.45, 0);
    well.add(p);
  }
  const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.68, 4), timberMat);
  wellRoof.rotation.y = Math.PI * 0.25;
  wellRoof.position.y = 2.38;
  wellRoof.castShadow = true;
  well.add(wellRoof);
  g.add(well);

  return g;
}
