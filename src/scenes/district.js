import * as THREE from 'three';
import gsap from 'gsap';
import { makeParticles } from '../engine/particles.js';
import { lightShafts } from '../engine/atmosphere.js';
import { createPhysics } from '../engine/physics.js';
import { rng, makeNoise2D } from '../engine/noise.js';
import { BIOMES, REAL, terrainFns, splatFn } from './biomes.js';
import { RealTerrain, terrainMaterial, makeSkyRig, makeRealWater, makeIce, mountainRing, palmGeometry, palmInstances, cactusGeometry, makeGrass, makeFlowers, rockGeometries, rockInstances, rockMaterial, texturesReady, wind } from '../engine/nature.js';
import { realHouse, realKeep, realWalls, lanterns, realMesa, MAT } from '../art/buildings.js';
import { preloadHumans, buildHuman, playerDesign, VILLAGER_POOL } from '../art/human.js';
import { makeVillager, makeMonster, villagerIds } from '../art/npc.js';
import { makeGuide, preloadGuides } from '../art/guides.js';
import { createGuideVisits } from './guide-visit.js';
import { warmGuidePortraits } from '../art/portrait.js';
import { companionForBiome, preloadCompanions } from '../art/companion.js';
import { makeCrystal, makeBossGate, makeQuestMarker } from '../art/crystal.js';
import { disposeScene } from '../engine/renderer.js';
import { loadKits, kitHouse, scatter, clusterPoints, THEMES } from '../engine/kit.js';
import { GFX, softShadow } from '../engine/quality.js';
import { buildRealm, buildRealmLandmarks, hasRealmWorld, hasRealmLandmarks, hasRealmArch, realmBuilding, realmMood } from './realm-world.js';
import { realmByBiome } from '../data/realms.js';
import { loadLibraryProps } from '../art/library-props.js';

/* A walkable district: one chapter of a course, dressed in its country's landscape. */
export async function createDistrict({ engine, input, biome, chapter, crystals, quests, profile, bossOpen, labelsEl, hooks }) {
  labelsEl = labelsEl.appendChild(document.createElement('div'));
  const B = BIOMES[biome];
  // Districts of the same realm run at different hours (see realmMood) so chapter 2 does
  // not read as a re-run of chapter 1; everything else about the look stays the realm's.
  const mood = realmMood(realmByBiome(biome).key, chapter.index);
  const X = mood
    ? { ...REAL[biome], sky: { ...REAL[biome].sky, ...mood.sky }, fog: mood.fog ?? REAL[biome].fog,
        exposure: REAL[biome].exposure * (mood.exposure ?? 1) }
    : REAL[biome];
  const low = engine.quality === 'low';
  const kitsP = loadKits();
  // the player wears their own realm's uniform wherever they are; the students wear
  // the uniform of the realm whose district this is
  const playerFit = playerDesign(profile.body, profile.major);
  const humansP = Promise.all([preloadHumans([playerFit, ...villagerIds(biome)]), preloadGuides(realmByBiome(biome).key),
    preloadCompanions([realmByBiome(biome).key])]);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 2600);
  scene.fog = new THREE.FogExp2(X.fog[0], X.fog[1]);
  engine.renderer.toneMappingExposure = X.exposure;
  const sky = makeSkyRig(engine.renderer, scene, X.sky);
  const clouds = new THREE.Object3D(); clouds.userData.tick = () => {};

  // lights
  const hemi = new THREE.HemisphereLight(X.hemi[0], X.hemi[1], X.hemi[2]); scene.add(hemi);
  const sun = new THREE.DirectionalLight(X.sun[0], X.sun[1]);
  const sd = sky.userData.sunDir.clone(); if (sd.y < 0.12) sd.y = 0.12; sd.normalize();
  softShadow(sun, { radius: low ? 2 : 3.5, samples: low ? 4 : 8, normalBias: 0.05 });
  // The sun follows the player, so the frustum only has to cover what is on screen.
  const ext = low ? 30 : 24;
  const sc = sun.shadow.camera; sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 1; sc.far = 200;
  scene.add(sun, sun.target);

  // terrain
  const T = terrainFns(biome, 7 + chapter.index * 13);
  const terrain = new RealTerrain({ size: 190, seg: low ? 130 : 190, height: T.height, splat: splatFn(biome, T, 7 + chapter.index * 13), material: terrainMaterial(X.layers) });
  scene.add(terrain.mesh);
  const H = (x, z) => terrain.heightAt(x, z);
  const physics = await createPhysics();
  physics.addTerrain(terrain);

  // far mountains (same ground material family, snow above the snow line)
  const mN = makeNoise2D(5 + chapter.index);
  const mMat = terrainMaterial({ base: { map: X.mountains.base, normal: 'dirt_n.jpg', scale: 9, tint: X.mountains.tint }, alt: { map: 'snow.jpg', normal: 'snow_n.jpg', scale: 9, tint: '#f4f8ff', rough: 0.7 }, path: X.layers.path, cliff: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 14, tint: X.layers.cliff.tint } }, { macro: 0.25, aerial: [120, 420, X.aerial ?? 0.55], fogDensity: X.mountainFog ?? 0.0026 });
  const mtn = mountainRing({ radius: 120, width: 240, height: X.mountains.height, snowLine: X.mountains.snowLine, material: mMat, noise: (x, z) => mN(x, z), seed: chapter.index }); mtn.name = 'mountains'; scene.add(mtn);

  if (X.water) { const w = makeRealWater({ size: 600, y: B.water.y, color: X.water.color, sunDir: sd, sunColor: X.sun[0], low }); scene.add(w); }
  if (biome === 'snow') scene.add(makeIce({ x: 24, z: 6, y: H(24, 6) + 0.9, radius: 11.5 }));

  /* ---------- layout ---------- */
  const R = rng(31 + chapter.index);
  const blocked = []; // circles kept clear of trees
  const block = (x, z, r) => blocked.push([x, z, r]);
  const free = (x, z, r = 1) => blocked.every(([bx, bz, br]) => Math.hypot(x - bx, z - bz) > br + r) && Math.abs(x - T.pathX(z)) > 4.2 + r;
  const spawn = new THREE.Vector3(T.pathX(36), 0, 36); spawn.y = H(spawn.x, spawn.z);
  const gatePos = new THREE.Vector3(T.pathX(-44), 0, -44); gatePos.y = H(gatePos.x, gatePos.z);
  block(spawn.x, spawn.z, 7); block(gatePos.x, gatePos.z, 9); block(0, -2, 20);
  const wet = (x, z) => (B.water && !B.water.frozen && H(x, z) < B.water.y + 0.25) || (biome === 'snow' && Math.hypot(x - 24, z - 6) < 13);

  // crystal garden: concepts arranged in a ring around the plaza, linked by prerequisite threads
  const crystalObjs = [];
  const n = crystals.length;
  crystals.forEach((c, i) => {
    const left = i % 2 === 0, k = Math.floor(i / 2), per = Math.ceil(n / 2);
    const span = Math.PI * 0.62, a0 = left ? Math.PI * 0.69 : -Math.PI * 0.31;
    const a = a0 + (per > 1 ? (k / (per - 1)) * span : span / 2);
    const rr = 12.5;
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr - 2;
    const obj = makeCrystal(c.m, { dim: c.dim, locked: c.locked, scale: 1.45 });
    obj.position.set(x, H(x, z), z); scene.add(obj);
    physics.addCylinder(x, obj.position.y, z, 1.3, 0.6);
    crystalObjs.push({ ...c, obj });
  });
  // prerequisite threads — faint light filaments
  const threadMat = new THREE.LineBasicMaterial({ color: '#fff1c8', transparent: true, opacity: 0.35 });
  for (const c of crystalObjs) for (const pid of c.pre || []) {
    const p = crystalObjs.find((x) => x.id === pid); if (!p) continue;
    const a = p.obj.position.clone().setY(p.obj.position.y + 1.9), b = c.obj.position.clone().setY(c.obj.position.y + 1.9);
    const mid = a.clone().lerp(b, 0.5); mid.y += 1.4;
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(24)), threadMat));
  }
  // plaza well (stone + water)
  const wellY = H(0, -2);
  const well = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.9, 28, 1, true), MAT.stone('#b0a898')); well.position.set(0, wellY + 0.45, -2); well.castShadow = well.receiveShadow = true; scene.add(well);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 10, 32), MAT.stone('#c8c0b0')); rim.rotation.x = Math.PI / 2; rim.position.set(0, wellY + 0.9, -2); scene.add(rim);
  const wellTop = new THREE.Mesh(new THREE.CircleGeometry(1.05, 28), new THREE.MeshPhysicalMaterial({ color: '#1a3a44', roughness: 0.05, metalness: 0, clearcoat: 1, emissive: '#2a8aa0', emissiveIntensity: 0.25 })); wellTop.rotation.x = -Math.PI / 2; wellTop.position.set(0, wellY + 0.7, -2); scene.add(wellTop);
  physics.addCylinder(0, wellY, -2, 1.3, 0.45);

  // boss gate
  const gate = makeBossGate(); gate.position.copy(gatePos); gate.lookAt(spawn.x, gatePos.y, spawn.z); scene.add(gate);
  gate.userData.setOpen(bossOpen);
  physics.addBox(gatePos.x - 2.4, gatePos.y, gatePos.z, 0.6, 3, 0.6); physics.addBox(gatePos.x + 2.4, gatePos.y, gatePos.z, 0.6, 3, 0.6);

  // waystone back to the world map: a carved standing stone with a glowing rune ring
  const way = new THREE.Group();
  const stoneG = new THREE.CylinderGeometry(0.45, 0.75, 3.2, 7, 4); { const a = stoneG.attributes.position; const r2 = rng(9); for (let i = 0; i < a.count; i++) { const k = 1 + (r2() - 0.5) * 0.08; a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * k); } stoneG.computeVertexNormals(); }
  const stone = new THREE.Mesh(stoneG, MAT.rock('#b8b4b0', 3)); stone.position.y = 1.6; stone.castShadow = true; way.add(stone);
  const rune = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 40), new THREE.MeshStandardMaterial({ color: '#9ff0ff', emissive: '#6fe0ff', emissiveIntensity: 2.2 })); rune.position.y = 3.6; way.add(rune);
  const wayPos = spawn.clone().add(new THREE.Vector3(-5.5, 0, 2.5)); wayPos.y = H(wayPos.x, wayPos.z); way.position.copy(wayPos); scene.add(way);
  physics.addCylinder(wayPos.x, wayPos.y, wayPos.z, 0.8, 1.6);

  // Realm landmarks come first: a foundry needs a 7 m clearing, and there is no such gap
  // left once the houses and eighty trees have each claimed one.
  const realm = realmByBiome(biome);
  const realmCtx = { scene, H, low, physics, block, free, T, X, biome, index: chapter.index, seed: 31 + chapter.index * 7 };
  const landmarks = hasRealmLandmarks(realm.key) ? await buildRealmLandmarks(realm.key, realmCtx) : null;
  if (landmarks) scene.add(landmarks);

  // Buildings along the path. Realms with their own architecture (see realm-world.js)
  // replace the medieval kit entirely; the rest still assemble kit houses per theme.
  await kitsP;
  const libraryProp = await loadLibraryProps(realm);
  const realmArch = hasRealmArch(realm.key) ? realm.key : null;
  const houseSpots = [[-13, 18, 0.5], [14, 14, -0.6], [-16, -14, 0.9], [16, -18, -0.9], [-24, 4, 1.4], [24, 2, -1.4]];
  const libSpot = [-15, -1, Math.PI / 2];
  const builtHouses = [];
  [...houseSpots.slice(0, biome === 'lagoon' ? 5 : 6), libSpot].forEach(([x, z, ry], i) => {
    const isLib = i === Math.min(biome === 'lagoon' ? 5 : 6, houseSpots.length);
    const style = (biome === 'castle' && i === 0) || isLib && biome !== 'desert' && biome !== 'lagoon' && biome !== 'blossom' ? 'stone' : X.houseStyle;
    const sizes = [[4, 6, 2], [6, 8, 1], [4, 4, 2], [6, 6, 2], [4, 8, 1], [6, 8, 2]];
    const [W, D, F] = isLib ? [8, 10, 2] : sizes[(i + chapter.index) % sizes.length];
    const h = realmArch
      ? realmBuilding(realmArch, { W, D, F, seed: i * 13 + chapter.index * 7 + 3 })
      : kitHouse({ W, D, floors: F, theme: biome, seed: i * 13 + chapter.index * 7 + 3 });
    const grp = h.group;
    const yy = Math.min(H(x - 2, z - 2), H(x + 2, z + 2), H(x, z), H(x - 2, z + 2), H(x + 2, z - 2)) - 0.05;
    grp.position.set(x, yy, z); grp.rotation.y = ry;
    scene.add(grp); grp.updateMatrixWorld(true); builtHouses.push({ grp, x, z, isLib, doorZ: h.hd + PORCH });
    physics.addBox(x, yy, z, h.hw, 2, h.hd, ry);
    if (isLib) {
      // the ground can be higher at the door than under the building, so the doorway is lifted to meet it
      const front = grp.localToWorld(new THREE.Vector3(0, 0, h.hd + PORCH + 0.6));
      const lift = Math.min(1.6, Math.max(0, H(front.x, front.z) - yy - 0.1));
      addLibraryEntrance(grp, libraryProp, h.hd + PORCH, lift);
      const porch = grp.localToWorld(new THREE.Vector3(0, 0, h.hd + PORCH / 2));
      physics.addBox(porch.x, yy, porch.z, 2.1, 2, PORCH / 2 + 0.1, ry);
    }
    block(x, z, Math.max(h.hw, h.hd) * 1.6);
  });
  const library = builtHouses.find((b) => b.isLib);

  if (B.keep) {
    const k2 = realKeep(); k2.group.scale.setScalar(1.7); k2.group.position.set(T.pathX(-66), H(T.pathX(-66), -66) - 1, -66); scene.add(k2.group);
    scene.add(realWalls(H, { radius: 54, skip: [Math.PI / 2, -Math.PI / 2] }));
    const k = realKeep(); k.group.position.set(34, H(34, -30) - 0.5, -30); k.group.rotation.y = -0.6; scene.add(k.group); physics.addBox(34, k.group.position.y, -30, 7, 6, 6, -0.6); block(34, -30, 14);
  }
  if (B.bigTree) {
    const t = scatter('TwistedTree_2', [{ x: -30, y: H(-30, -26) - 0.3, z: -26, ry: 0.4, s: 1.25 }], biome);
    scene.add(t); physics.addCylinder(-30, H(-30, -26), -26, 1.4, 4); block(-30, -26, 10);
    const pl = new THREE.PointLight('#ff9ac0', 30, 30, 1.6); pl.position.set(-30, H(-30, -26) + 8, -26); scene.add(pl);
  }
  if (B.mesas) for (let i = 0; i < 7; i++) { const a = R() * Math.PI * 2, d = 44 + R() * 20; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 6)) continue; const ms = realMesa(i + 4, 5 + R() * 4, 9 + R() * 10, '#d8946a'); ms.mesh.position.set(x, H(x, z) - 0.8, z); scene.add(ms.mesh); physics.addCylinder(x, ms.mesh.position.y, z, ms.radius, 6); block(x, z, ms.radius + 2); }

  // trees (stylized kit, instanced per piece)
  const treeItems = [];
  const target = (low ? 46 : 78) * (X.treeDensity ?? 1);
  let tries = 0;
  while (treeItems.length < target && tries < 5000) {
    tries++;
    const a = R() * Math.PI * 2, d = (biome === 'forest' ? 11 : 16) + Math.pow(R(), 0.8) * 60;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 1.05;
    if (!free(x, z, 2)) continue;
    if (wet(x, z)) continue;
    const h = H(x, z);
    treeItems.push({ x, y: h - 0.2, z, ry: R() * 6.28, s: 0.85 + R() * 0.35, d });
    if (d < 50) physics.addCylinder(x, h, z, 0.45, 2);
    block(x, z, 2.2);
  }
  if (X.palms) {
    const vs = [0, 1, 2].map((v) => palmGeometry(40 + v * 7, 7.5 + v));
    scene.add(palmInstances(vs, treeItems));
  } else {
    // stylized kit trees, chosen per country (THEMES in engine/kit.js)
    const TH = THEMES[biome]; const per = TH.trees.map(() => []);
    treeItems.forEach((it, i) => per[i % TH.trees.length].push({ ...it, s: it.s * (TH.trees[i % TH.trees.length].startsWith('Twisted') ? 0.62 : TH.trees[i % TH.trees.length].startsWith('Dead') ? 0.55 : 1.15) }));
    // near trees cast shadows; the distant ring does not (saves a second foliage pass)
    TH.trees.forEach((name, k) => { scene.add(scatter(name, per[k].filter((t) => t.d < 34), biome)); scene.add(scatter(name, per[k].filter((t) => t.d >= 34), biome, { shadow: false })); });
  }
  if (X.cactus) {
    const cm = new THREE.MeshStandardMaterial({ color: '#58784a', roughness: 0.75 });
    const geos = [0, 1, 2].map((v) => cactusGeometry(70 + v * 5));
    const items = []; for (let i = 0; i < 40; i++) { const a = R() * 6.28, d = 12 + R() * 50, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!free(x, z, 1)) continue; items.push({ x, y: H(x, z) - 0.1, z, ry: R() * 6 }); block(x, z, 1); if (d < 50) physics.addCylinder(x, H(x, z), z, 0.4, 2); }
    geos.forEach((g, k) => { const list = items.filter((_, i) => i % 3 === k); const im = new THREE.InstancedMesh(g, cm, list.length); const m4 = new THREE.Matrix4(); list.forEach((it, i) => { m4.makeRotationY(it.ry); m4.setPosition(it.x, it.y, it.z); im.setMatrixAt(i, m4); }); im.castShadow = im.receiveShadow = true; scene.add(im); });
  }
  // Undergrowth. Grown in clumps rather than sprinkled evenly, and layered: the kit's
  // per-country mix plus a shared ground-cover layer (grass tufts, clover, small plants)
  // that fills the gaps between them. Everything stays inside ~52 units of the plaza, so
  // the density costs nothing at distance.
  {
    const TH = THEMES[biome];
    const UNDER = TH.under.concat(TH.cover || (biome === 'desert' ? ['Grass_Wispy_Short', 'Plant_7'] : biome === 'snow' ? ['Rock_Medium_2'] : ['Grass_Common_Short', 'Grass_Common_Tall', 'Clover_1', 'Plant_1', 'Grass_Wispy_Tall']));
    const items = UNDER.map(() => []);
    const scaleOf = (n) => (/Fern/.test(n) ? 0.32 : /Pine/.test(n) ? 0.35 : /Mushroom/.test(n) ? 0.9 : /Flower/.test(n) ? 0.42 : /Plant_1_Big/.test(n) ? 0.5 : /Plant/.test(n) ? 0.38 : /Clover/.test(n) ? 0.5 : /Grass/.test(n) ? 0.5 : /Rock/.test(n) ? 0.6 : 0.75);
    const ok = (x, z) => free(x, z, 0.8) && !wet(x, z);
    const pts = clusterPoints({ rand: R, clumps: low ? 15 : 30, per: low ? [4, 9] : [7, 15], spread: 3.6, inner: 7, outer: 48, accept: ok });
    pts.forEach((p, i) => {
      const k = i % UNDER.length;
      // middle of a clump grows taller than its fringe
      items[k].push({ x: p.x, y: H(p.x, p.z) - 0.05, z: p.z, ry: R() * 6.28, s: scaleOf(UNDER[k]) * (0.6 + (1 - p.t) * 0.5 + R() * 0.35) });
    });
    UNDER.forEach((n, k) => scene.add(scatter(n, items[k], biome, { shadow: /Bush|Rock|Mushroom/.test(n) })));
  }

  // Hero trees: a few oversized trees close to the path, to frame the walk. Placed off
  // to alternating sides so the path reads as a corridor through the wood.
  if (!X.palms && biome !== 'desert') {
    const TH = THEMES[biome]; const heroes = TH.trees.map(() => []);
    let side = 1;
    for (let z = 28; z > -40; z -= 9 + R() * 5) {
      side = -side;
      const x = T.pathX(z) + side * (6.5 + R() * 3.5);
      if (!free(x, z, 3)) continue;
      const k = Math.floor(R() * TH.trees.length);
      heroes[k].push({ x, y: H(x, z) - 0.3, z, ry: R() * 6.28, s: (TH.trees[k].startsWith('Twisted') ? 1.1 : 1.9) + R() * 0.35 });
      block(x, z, 3); physics.addCylinder(x, H(x, z), z, 0.7, 3);
    }
    TH.trees.forEach((n, k) => scene.add(scatter(n, heroes[k], biome)));
  }

  // Fallen logs: dead-tree pieces laid on their side. The kit has no log, but a dead
  // trunk rotated onto X reads as one, and reuses geometry already in the bundle.
  {
    const logs = [];
    for (let i = 0; i < (low ? 3 : 7); i++) {
      const a = R() * 6.28, d = 14 + R() * 34, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, 2.5) || wet(x, z)) continue;
      logs.push({ x, y: H(x, z) + 0.35, z, rx: Math.PI / 2 + (R() - 0.5) * 0.15, ry: R() * 6.28, s: 0.5 + R() * 0.3 });
      block(x, z, 2.2);
    }
    const bySpecies = [[], []]; logs.forEach((l, i) => bySpecies[i % 2].push(l));
    ['DeadTree_2', 'DeadTree_4'].forEach((n, k) => scene.add(scatter(n, bySpecies[k], biome)));
  }
  // forest: rings of softly glowing mushrooms under the trees
  if (biome === 'forest') { const ms = []; treeItems.filter((t) => t.d < 45).forEach((t, i) => { if (i % 2) return; for (let k = 0; k < 4; k++) { const a = R() * 6.28, r = 1.2 + R() * 1.4; ms.push({ x: t.x + Math.cos(a) * r, y: H(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r) - 0.02, z: t.z + Math.sin(a) * r, ry: R() * 6, s: 0.45 + R() * 0.5 }); } }); scene.add(scatter('Mushroom_Common', ms, biome, { shadow: false, glow: 0.55 })); }
  // rocks (kit boulders)
  const rItems = [[], [], []];
  { // boulders come in outcrops, with smaller stones gathered around the big ones
    const pts = clusterPoints({ rand: R, clumps: low ? 7 : 13, per: [2, 5], spread: 2.6, inner: 9, outer: 62, accept: (x, z) => free(x, z, 0.6) });
    pts.forEach((p, n) => {
      const s = (0.25 + Math.pow(R(), 2) * 1.1) * (1 - p.t * 0.45);
      rItems[n % 3].push({ x: p.x, y: H(p.x, p.z) - 0.15 * s, z: p.z, ry: R() * 6, rx: (R() - 0.5) * 0.2, s });
      if (s > 0.6 && p.d < 50) physics.addCylinder(p.x, H(p.x, p.z), p.z, s * 1.3, s * 0.8);
    });
  }
  rItems.forEach((list, k) => scene.add(scatter('Rock_Medium_' + (k + 1), list, biome, { tint: X.rockTint })));
  // stepping stones along the path
  { const st = []; for (let z = 30; z > -44; z -= 1.3) { if (R() < 0.6) continue; const side = R() < 0.5 ? -1 : 1, x = T.pathX(z) + side * (2.2 + R() * 0.8); st.push({ x, y: H(x, z) - 0.02, z, ry: R() * 6, s: 0.6 + R() * 0.4 }); }
    const per = [[], [], []]; st.forEach((p, i) => per[i % 3].push(p)); ['RockPath_Round_Small_1', 'RockPath_Round_Small_2', 'RockPath_Round_Small_3'].forEach((n, k) => scene.add(scatter(n, per[k], biome, { shadow: false, tint: '#d8cbb8' }))); }
  // loose pebbles gathering along the path verges
  { const pb = [[], [], []];
    for (let z = 32; z > -46; z -= 0.8) {
      if (R() < 0.45) continue;
      const side = R() < 0.5 ? -1 : 1, x = T.pathX(z) + side * (2.6 + R() * 1.9);
      pb[Math.floor(R() * 3)].push({ x, y: H(x, z) - 0.03, z, ry: R() * 6, rx: (R() - 0.5) * 0.3, s: 0.25 + R() * 0.45 });
    }
    ['Pebble_Round_1', 'Pebble_Round_3', 'Pebble_Square_2'].forEach((n, k) => scene.add(scatter(n, pb[k], biome, { shadow: false, tint: X.rockTint })));
  }
  // grass + flowers
  if (X.grass) {
    const pts = []; const cnt = Math.round((low ? 7000 : 15000) * X.grass.dens);
    for (let i = 0; i < cnt * 2 && pts.length < cnt; i++) {
      const a = R() * 6.28, d = 3 + Math.sqrt(R()) * 52, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(x - T.pathX(z)) < 2.4 && Math.hypot(x, z) < 64) continue; if (Math.hypot(x, z + 2) < 7.8) continue; if (wet(x, z)) continue;
      if (blocked.some(([bx, bz, br]) => br > 3 && Math.hypot(x - bx, z - bz) < br * 0.5)) continue;
      pts.push({ x, y: H(x, z) - 0.03, z, ry: R() * 6.28, s: 0.8 + R() * 0.6, v: R() });
    }
    scene.add(await makeGrass(pts, { tint: X.grass.tint }));
    if (X.flowers.length) {
      const fl = []; for (let i = 0; i < (low ? 260 : 520); i++) { const a = R() * 6.28, d = 5 + R() * 45, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x - T.pathX(z)) < 2.6 || Math.hypot(x, z + 2) < 8 || wet(x, z)) continue; fl.push({ x, y: H(x, z) - 0.02, z, ry: R() * 6, s: 0.7 + R() * 0.6, k: X.flowers[Math.floor(R() * X.flowers.length)] }); }
      scene.add(makeFlowers(fl, { glow: X.glowFlowers || 0 }));
    }
  }

  // lanterns along the path
  const lanItems = [];
  for (let z = 30; z > -42; z -= 9) { const x = T.pathX(z) + (z % 18 === 0 ? 3.2 : -3.2); lanItems.push({ x, y: H(x, z), z, ry: z % 18 === 0 ? Math.PI : 0 }); }
  scene.add(lanterns(lanItems, X.lamp));
  if (biome === 'blossom' || biome === 'snow' || biome === 'desert') lanItems.filter((_, i) => i % 2 === 0).forEach((l) => { const pl = new THREE.PointLight(X.lamp ?? '#ffb86a', 6, 10, 2); pl.position.set(l.x + Math.cos(l.ry) * 0.55, l.y + 1.95, l.z - Math.sin(l.ry) * 0.55); scene.add(pl); });

  // ---- realm world: the landmarks and set dressing that make this district read as
  // its realm (Cognara's citadel, Aegis Hold's fortress, ...). Terrain, vegetation and
  // lighting stay above; this layer is purely what the realm builds on top.
  let realmWorld = null;
  if (hasRealmWorld(realm.key)) {
    realmWorld = await buildRealm(realm.key, realmCtx);
    if (realmWorld) scene.add(realmWorld);
  }

  // biome extras — skipped where the realm dresses the district itself (a camp fire has
  // no place in a Cognitive Citadel)
  if (biome === 'lagoon') addBridges(scene, H);
  if (biome === 'snow' && !realmWorld) addCampfire(scene, new THREE.Vector3(6, H(6, 12), 12), physics);
  if (biome === 'forest') addRuneStones(scene, H, R);

  // particles
  const parts = makeParticles({ ...B.particles, count: Math.round(B.particles.count * 0.6), box: [80, 34, 80], size: B.particles.kind === 'snow' ? 0.3 : B.particles.kind === 'dust' ? 0.2 : 0.4 });
  scene.add(parts);
  // fireflies in the wood; in Aegis Hold the same drift of lights reads as embers
  const flies = biome === 'forest' || biome === 'blossom'
    ? makeParticles({ kind: 'fireflies', color: biome === 'blossom' ? '#FA7864' : '#fff2a0', count: biome === 'blossom' ? 90 : 140, box: [60, 10, 60], size: 0.3 })
    : null;
  if (flies) scene.add(flies);
  // pollen catching the low sun, and mist pooling low over the ground
  const pollen = makeParticles({ kind: 'pollen', color: '#ffe9b8', color2: '#fff6dc', count: low ? 70 : 170, box: [60, 14, 60], size: 0.17, seed: 21 });
  scene.add(pollen);
  const mistCfg = X.mist || { color: '#c0d0c4', opacity: 0.28, height: 1.6 };
  const mist = makeParticles({ kind: 'mist', color: mistCfg.color, count: low ? 40 : 90, box: [110, 5, 110], size: 5.2, seed: 33 });
  mist.material.uniforms.size.value *= 1.0; mist.material.opacity = 1;
  scene.add(mist);
  // light shafts, leaning along the sun
  const shaftCfg = X.shafts || { color: '#ffd9a0', count: 6, opacity: 0.09 };
  const shafts = lightShafts({ sunDir: sd, color: shaftCfg.color, count: low ? 2 : Math.max(4, shaftCfg.count - 2), opacity: shaftCfg.opacity * 1.2, radius: 18, height: 20, seed: 5 + chapter.index });
  scene.add(shafts);

  /* ---------- characters ---------- */
  await humansP;
  const player = buildHuman({ design: playerFit, scarf: profile.equipped?.includes('scarf') ? '#a8432e' : null, cape: profile.equipped?.includes('cape') ? '#2c3e5c' : null, hat: profile.equipped?.includes('hat') });
  scene.add(player);
  const ctl = physics.createCharacter(spawn);
  player.position.copy(spawn);
  const pAnim = player.userData.anim;

  // the realm's own animal spirit, in place of the old wisp
  const hint = companionForBiome(biome); hint.scale.setScalar(1.5); scene.add(hint);
  const tutor = makeGuide('tutor'); const tutorPos = new THREE.Vector3(4.5, 0, -6); tutorPos.y = H(4.5, -6);
  const lect = lectern(); lect.position.copy(tutorPos).add(new THREE.Vector3(0, 0, 0.9)); lect.rotation.y = Math.PI; scene.add(lect);
  tutor.position.copy(tutorPos); tutor.userData.baseY = tutorPos.y; tutor.rotation.y = Math.atan2(spawn.x - tutorPos.x, spawn.z - tutorPos.z); lect.rotation.y = tutor.rotation.y; lect.position.copy(tutorPos).add(new THREE.Vector3(Math.sin(tutor.rotation.y) * 0.75, 0, Math.cos(tutor.rotation.y) * 0.75)); scene.add(tutor);
  physics.addCylinder(tutorPos.x, tutorPos.y, tutorPos.z, 0.5, 1);
  const realmKey = realmByBiome(biome).key;
  const visits = createGuideVisits({ scene, realmKey, tutor, ground: H });
  warmGuidePortraits(realmKey);

  // quest villagers (main + two side) and ambient villagers
  const qSpots = [[-6, 14], [8, 8], [-8, -12]];
  const villagers = [];
  quests.forEach((q, i) => {
    const v = makeVillager(biome, i); const [x, z] = qSpots[i]; v.position.set(x, H(x, z), z);
    v.lookAt(spawn.x, v.position.y, spawn.z); scene.add(v);
    const mk = makeQuestMarker(q.kind); mk.userData.baseY = 2.25; v.add(mk); mk.position.y = 2.25;
    physics.addCylinder(x, v.position.y, z, 0.45, 1);
    villagers.push({ v, q, marker: mk, home: new THREE.Vector3(x, 0, z) });
  });
  const ambient = [];
  for (let i = 0; i < 3; i++) {
    const v = makeVillager(biome, i + 5); const x = -4 + i * 9, z = 22 - i * 16; v.position.set(x, H(x, z), z); scene.add(v);
    ambient.push({ v, t: R() * 10, home: new THREE.Vector3(x, 0, z), target: new THREE.Vector3(x, 0, z), wait: R() * 4 });
  }
  await texturesReady();

  /* ---------- interactables ---------- */
  const interact = [];
  crystalObjs.forEach((c) => interact.push({ pos: c.obj.position, r: 2.6, label: `${c.name} — ${c.locked ? 'locked' : c.m + '%'}`, verb: 'Inspect', action: () => hooks.onCrystal(c) }));
  villagers.forEach((x) => { const it = { pos: x.v.position, r: 2.6, verb: 'Talk', get label() { return x.q ? (x.q.kind === 'main' ? 'Main quest' : 'Side quest') : 'Villager'; }, action: () => { x.v.userData.anim.play('wave', 1.2); faceTo(x.v, player.position); hint.userData.cheer?.(1.5); if (x.q) hooks.onQuest(x.q); } }; interact.push(it); });
  interact.push({ pos: tutorPos, r: 3, label: 'Tutor Guide', verb: 'Ask', action: () => { hint.userData.cheer?.(1.5); hooks.onTutor(); } });
  interact.push({ pos: gatePos, r: 4.5, label: bossOpen ? 'Boss gate — open' : 'Boss gate — sealed', verb: bossOpen ? 'Enter' : 'Inspect', action: () => hooks.onBoss() });
  interact.push({ pos: wayPos, r: 3, label: 'Waystone — world map', verb: 'Travel', action: () => hooks.onMap() });
  // the library door: press E in front of it, or just walk into it
  const libraryDoor = library.grp.localToWorld(new THREE.Vector3(0, 0, library.doorZ + 1.4)); libraryDoor.y = H(libraryDoor.x, libraryDoor.z);
  let doorArmed = true;
  interact.push({ pos: libraryDoor, r: 2.6, label: 'Course library', verb: 'Enter', action: () => hooks.onLibrary() });

  /* ---------- labels (HTML) ---------- */
  labelsEl.innerHTML = '';
  const tags = [];
  const addTag = (obj, html, cls = '', dy = 3.2) => { const el = document.createElement('div'); el.className = 'tag3d ' + cls; el.innerHTML = html; labelsEl.appendChild(el); tags.push({ obj, el, dy }); return el; };
  crystalObjs.forEach((c) => addTag(c.obj, `<b>${c.name}</b><span class="pct">${c.locked ? 'Locked' : c.m + '%'}</span>${c.dim ? '<i>dimming</i>' : ''}`, c.dim ? 'dim' : c.locked ? 'locked' : '', 3.1));
  addTag(gate, bossOpen ? '<b>Boss gate</b><i>Open</i>' : '<b>Boss gate</b><i>Restore every crystal to open</i>', 'gate', 8.6);
  addTag(way, '<b>Waystone</b><i>World map</i>', '', 4.4);
  addTag(library.grp, '<b>Course library</b>', 'lib', 7.5);

  /* ---------- camera rig ---------- */
  let yaw = 0, pitch = 0.26, dist = 6.8, vy = 0, grounded = true;
  const camTarget = new THREE.Vector3();
  const tmp = new THREE.Vector3(), compTo = new THREE.Vector3();
  camera.position.copy(spawn).add(new THREE.Vector3(0, 4, 8));
  let near = null;
  let cutscene = null;

  // tap on a villager / crystal on touch devices: interact if close
  const tapToUse = () => { if (near) near.action(); };
  input.onTap = tapToUse;

  // Coming back from the library: stand a few steps outside its door, facing away from it.
  function stepOutOfLibrary() {
    const outside = library.grp.localToWorld(new THREE.Vector3(0, 0, library.doorZ + 3.4));
    outside.y = H(outside.x, outside.z);
    player.position.copy(outside); ctl.teleport(outside);
    player.rotation.y = library.grp.rotation.y;
    doorArmed = false;
  }

  const stage = {
    scene, camera, physics, exposure: X.exposure, grade: X.grade,
    update(dt, t) {
      // camera input
      const L = input.consumeLook();
      yaw -= L.dx * 0.005; pitch = Math.min(1.05, Math.max(-0.05, pitch + L.dy * 0.004));
      dist = Math.min(13, Math.max(3, dist + input.consumeZoom() * 0.6));
      // movement
      const ax = cutscene ? { x: 0, y: 0, run: false } : input.axis();
      const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const speed = ax.run ? 6.0 : 3.4;
      const move = fwd.multiplyScalar(ax.y).add(right.multiplyScalar(ax.x));
      const mv = move.length();
      if (mv > 0.01) { move.normalize().multiplyScalar(speed * Math.min(1, mv)); const ang = Math.atan2(move.x, move.z); let d = ang - player.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); player.rotation.y += d * Math.min(1, dt * 12); }
      if (!cutscene && input.consumeJump() && grounded) { vy = 8.5; grounded = false; }
      vy -= 22 * dt; if (grounded && vy < -2) vy = -2;
      const res = ctl.move({ x: move.x * dt, y: vy * dt, z: move.z * dt });
      if (res.grounded && vy <= 0) { grounded = true; vy = -1; } else if (!res.grounded) grounded = false;
      player.position.set(res.x, res.y, res.z);
      physics.step(dt);
      pAnim.update(dt, { speed: mv > 0.01 ? speed * Math.min(1, mv) : 0, grounded });
      player.userData.rig.blob.visible = grounded;

      // camera follow
      camTarget.lerp(tmp.copy(player.position).add(new THREE.Vector3(Math.cos(yaw) * 0.7, 1.65, -Math.sin(yaw) * 0.7)), Math.min(1, dt * 10));
      const cp = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist).add(camTarget);
      const gh = H(cp.x, cp.z) + 0.8; if (cp.y < gh) cp.y = gh;
      if (!cutscene) { camera.position.lerp(cp, Math.min(1, dt * 8)); camera.lookAt(camTarget); }

      // sun & shadows follow player
      sun.position.copy(player.position).add(sd.clone().multiplyScalar(60)); sun.target.position.copy(player.position);

      // ambient life
      sky.userData.tick(t); wind.uTime.value = t;
      parts.userData.tick(t, player.position); flies?.userData.tick(t, player.position);
      pollen.userData.tick(t, player.position);
      mist.userData.tick(t, tmp.set(player.position.x, H(player.position.x, player.position.z) + (mistCfg.height || 1.6), player.position.z));
      shafts.userData.tick(t, camera, player.position);
      realmWorld?.userData.tick?.(t, dt, camera);
      landmarks?.userData.tick?.(t, dt, camera);
      scene.traverse((o) => { if (o.userData.tick && o !== sky && o !== clouds && o !== parts && o !== flies && o !== pollen && o !== mist && o !== shafts && o !== realmWorld && o !== landmarks && o !== hint && o.userData.kind !== 'anim') o.userData.tick(t, dt); });
      {
        // the companion keeps station beside the player: ground animals walk at the
        // player's shoulder, fliers hold a little higher and circle
        const fly = hint.userData.flies;
        const orbit = fly ? 1.25 : 1.05, hgt = fly ? 1.95 : 0;
        compTo.copy(player.position).add(tmp.set(Math.cos(t * 0.8) * orbit, hgt + (fly ? Math.sin(t * 2) * 0.12 : 0), Math.sin(t * 0.8) * orbit));
        if (!fly) compTo.y = H(compTo.x, compTo.z) + hint.userData.stand * hint.scale.y;
        const prev = tmp.copy(hint.position);
        hint.position.lerp(compTo, Math.min(1, dt * 3));
        const moved = hint.position.distanceTo(prev) / Math.max(1e-4, dt);
        if (moved > 0.15) hint.rotation.y += (Math.atan2(hint.position.x - prev.x, hint.position.z - prev.z) - hint.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        hint.userData.tick(t, dt, { speed: moved });
      }
      villagers.forEach(({ v }) => v.userData.anim.update(dt, { speed: 0, talking: false }));
      ambient.forEach((a) => {
        a.wait -= dt; const p = a.v.position;
        if (a.wait <= 0 && p.distanceTo(tmp.set(a.target.x, p.y, a.target.z)) < 0.3) { a.target.set(a.home.x + (Math.random() - 0.5) * 8, 0, a.home.z + (Math.random() - 0.5) * 8); a.wait = 2 + Math.random() * 4; }
        const dir = tmp.set(a.target.x - p.x, 0, a.target.z - p.z); const dd = dir.length();
        let sp = 0; if (a.wait <= 0 && dd > 0.3) { dir.normalize(); p.x += dir.x * 1.4 * dt; p.z += dir.z * 1.4 * dt; a.v.rotation.y = Math.atan2(dir.x, dir.z); sp = 1.4; }
        p.y = H(p.x, p.z); a.v.userData.anim.update(dt, { speed: sp });
      });
      rune.rotation.y = t; rune.position.y = 3.6 + Math.sin(t * 2) * 0.1;
      visits.update(dt);

      // nearest interactable
      near = null; let best = 1e9;
      for (const it of interact) { const d = it.pos.distanceTo(player.position); if (d < it.r && d < best) { best = d; near = it; } }
      hooks.onNear(near);
      if (input.keys.has('e') && near && !stage._eLatch) { stage._eLatch = true; near.action(); }
      if (!input.keys.has('e')) stage._eLatch = false;
      // walking right up to the library door takes the player inside
      const atDoor = library.grp.worldToLocal(tmp.copy(player.position));
      if (atDoor.z > library.doorZ + 2.6 || Math.abs(atDoor.x) > 2.6) doorArmed = true;
      else if (doorArmed && !cutscene && Math.abs(atDoor.x) < 0.9 && atDoor.z < library.doorZ + 0.75) { doorArmed = false; hooks.onLibrary(); }

      // labels
      const w = innerWidth, h = innerHeight;
      for (const tg of tags) {
        const p = tmp.copy(tg.obj.position); p.y += tg.dy * (tg.obj.scale?.y || 1);
        const dd = p.distanceTo(camera.position);
        p.project(camera);
        const vis = p.z < 1 && dd < 38;
        tg.el.style.display = vis ? '' : 'none';
        if (vis) { tg.el.style.transform = `translate(-50%,-100%) translate(${(p.x * 0.5 + 0.5) * w}px, ${(-p.y * 0.5 + 0.5) * h}px) scale(${Math.max(0.65, Math.min(1, 14 / dd))})`; }
      }
      if (cutscene) cutscene(dt, t);
      if (window.__cam) { camera.position.set(...window.__cam[0]); camera.lookAt(...window.__cam[1]); }
    },
    // compass heading for the HUD (degrees) + quest bearings
    heading() { return ((-yaw * 180) / Math.PI + 360 * 4) % 360; },
    bearings() {
      const out = [];
      const pp = player.position;
      for (const { v, q } of villagers) if (q) out.push({ kind: q.kind, ang: (Math.atan2(v.position.x - pp.x, -(v.position.z - pp.z)) * 180) / Math.PI });
      out.push({ kind: 'gate', ang: (Math.atan2(gatePos.x - pp.x, -(gatePos.z - pp.z)) * 180) / Math.PI });
      return out;
    },
    player, playerAnim: pAnim, villagers, crystals: crystalObjs, gate, tutor, realmKey,
    // Off while the player is inside the library, on again when they step back out.
    setActive(on) {
      labelsEl.style.display = on ? '' : 'none';
      input.onTap = on ? tapToUse : null;
      if (on) stepOutOfLibrary();
    },
    // A guide comes to the player while a dialogue is open. Returns the function that sends them away.
    summonGuide(kind) {
      const view = visits.arrive(kind, player, camera);
      const before = cutscene;
      cutscene = () => { camera.position.lerp(view.from, 0.08); camera.lookAt(view.lookAt); };
      return () => { visits.leave(); cutscene = before; };
    },
    celebrate() { pAnim.play('cheer', 1.8); hint.userData.cheer?.(2.2); },
    // Crystal duel / boss: spawn a monster in front of the player and frame it
    spawnMonster({ boss = false } = {}) {
      const tint = { forest: '#e0a84a', snow: '#8ac8f0', desert: '#f08040', castle: '#e05a40', blossom: '#f08ab0', lagoon: '#5ae0d0' }[biome];
      const m = makeMonster({ tint, boss });
      const f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const pos = boss ? gatePos.clone().add(new THREE.Vector3(0, 0, 9).applyAxisAngle(new THREE.Vector3(0, 1, 0), gate.rotation.y)) : player.position.clone().add(f.multiplyScalar(6.5));
      pos.y = H(pos.x, pos.z); m.position.copy(pos); m.lookAt(player.position.x, pos.y, player.position.z); scene.add(m);
      if (boss) { player.position.copy(pos.clone().add(new THREE.Vector3(0, 0, 8).applyAxisAngle(new THREE.Vector3(0, 1, 0), gate.rotation.y))); ctl.teleport(player.position); }
      faceTo(player, m.position);
      gsap.from(m.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.8, ease: 'back.out(2)' });
      const back = new THREE.Vector3().subVectors(player.position, m.position).setY(0).normalize();
      const side = new THREE.Vector3(-back.z, 0, back.x);
      const camPos = player.position.clone().add(back.clone().multiplyScalar(boss ? 7 : 5.2)).add(side.multiplyScalar(1.4)).add(new THREE.Vector3(0, boss ? 2.4 : 1.9, 0));
      const lookAt = m.position.clone().lerp(player.position, 0.3).add(new THREE.Vector3(0, boss ? -0.6 : -0.9, 0));
      hint.visible = false;
      cutscene = () => { camera.position.lerp(camPos, 0.08); camera.lookAt(lookAt); };
      return {
        monster: m,
        hit() { pAnim.play('cast', 0.6); gsap.fromTo(m.position, { x: m.position.x + (Math.random() - 0.5) * 0.6 }, { x: m.position.x, duration: 0.5, ease: 'elastic.out(1,0.3)' }); gsap.to(m.scale, { x: '-=0.08', y: '-=0.08', z: '-=0.08', duration: 0.3 }); shardBurst(m.position, 10); },
        miss() { pAnim.play('hit', 0.6); gsap.fromTo(m.scale, { x: m.scale.x * 1.12, y: m.scale.y * 1.12, z: m.scale.z * 1.12 }, { x: m.scale.x, y: m.scale.y, z: m.scale.z, duration: 0.5 }); },
        defeat() { gsap.to(m.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.7, ease: 'back.in(2)', onComplete: () => scene.remove(m) }); shardBurst(m.position, 40); pAnim.play('cheer', 1.8); },
        end() { cutscene = null; hint.visible = true; if (m.parent) scene.remove(m); },
      };
    },
    // physical crystal shards (Rapier) for restores and hits
    burst(pos, n = 30) { shardBurst(pos, n); },
    refreshCrystal(id, m, dim) {
      const c = crystalObjs.find((x) => x.id === id); if (!c) return;
      c.obj.userData.setMastery(m, dim); c.m = m; c.dim = dim;
      const tg = tags.find((x) => x.obj === c.obj); if (tg) { tg.el.className = 'tag3d ' + (dim ? 'dim' : ''); tg.el.innerHTML = `<b>${c.name}</b><span class="pct">${m}%</span>${dim ? '<i>dimming</i>' : ''}`; }
      shardBurst(c.obj.position, 24); gsap.fromTo(c.obj.scale, { x: 1.3, y: 1.3, z: 1.3 }, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'elastic.out(1,0.4)' });
    },
    openGate() { gate.userData.setOpen(true); const gi = interact.find((x) => x.pos === gatePos); if (gi) { gi.label = 'Boss gate — open'; gi.verb = 'Enter'; } const tg = tags.find((x) => x.obj === gate); if (tg) tg.el.innerHTML = '<b>Boss gate</b><i>Open</i>'; },
    setQuests(qs) {
      villagers.forEach((x, i) => {
        const q = qs[i]; x.v.remove(x.marker);
        if (!q) { x.q = null; return; }
        x.q = q; const mk = makeQuestMarker(q.kind); mk.userData.baseY = 2.25; mk.position.y = 2.25; x.v.add(mk); x.marker = mk;
      });
    },
    dispose() { input.onTap = null; labelsEl.remove(); physics.dispose(); sky.userData.dispose?.(); disposeScene(scene); },
  };

  // shards use real physics bodies
  const shardGeo = new THREE.OctahedronGeometry(0.16, 0); shardGeo.scale(1, 1.7, 1);
  const shardMat = new THREE.MeshStandardMaterial({ color: '#7ff6ee', emissive: '#4fe0e0', emissiveIntensity: 1.6, flatShading: true });
  const shards = [];
  function shardBurst(pos, count) {
    for (let i = 0; i < count; i++) {
      const b = physics.addBall({ x: pos.x + (Math.random() - 0.5), y: pos.y + 1.5 + Math.random(), z: pos.z + (Math.random() - 0.5) }, 0.14, { x: (Math.random() - 0.5) * 8, y: 4 + Math.random() * 6, z: (Math.random() - 0.5) * 8 });
      const m = new THREE.Mesh(shardGeo, shardMat); scene.add(m); shards.push({ b, m, life: 3 + Math.random() * 2 });
    }
  }
  const baseUpdate = stage.update;
  stage.update = (dt, t) => {
    baseUpdate(dt, t);
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i]; s.life -= dt; const p = s.b.position(), q = s.b.rotation();
      s.m.position.set(p.x, p.y, p.z); s.m.quaternion.set(q.x, q.y, q.z, q.w); s.m.scale.setScalar(Math.min(1, s.life));
      if (s.life <= 0) { scene.remove(s.m); s.b.remove(); shards.splice(i, 1); }
    }
  };
  return stage;
}

function faceTo(obj, p) { obj.rotation.y = Math.atan2(p.x - obj.position.x, p.z - obj.position.z); }

// The library's front: a stone porch with the door we modelled, two steps and a sign over it.
// The porch stands out from the wall so it looks the same on every realm's building.
const PORCH = 1.2;
function addLibraryEntrance(building, prop, doorZ, lift) {
  const entrance = new THREE.Group();
  entrance.position.set(0, lift, doorZ);
  for (const name of ['LibraryPorch', 'LibraryDoor']) entrance.add(prop(name));
  const steps = prop('LibrarySteps'); steps.position.set(0, -0.2, 0.3); entrance.add(steps);
  addSign(entrance, 'Library', -0.08, 4.5);
  // a warm light over the doorway, so it can be found in the darker realms
  const doorLight = new THREE.PointLight('#ffc98a', 7, 9, 1.6);
  doorLight.position.set(0, 3.2, 1.5);
  entrance.add(doorLight);
  building.add(entrance);
}
function addSign(grp, text, hd = 2.2, height = 3.2) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#5a3e2a'); gr.addColorStop(1, '#3e2a1c'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(20,10,4,${0.08 + Math.random() * 0.1})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * 256; g.moveTo(0, y); g.bezierCurveTo(300, y + 8, 700, y - 8, 1024, y + 4); g.stroke(); }
  g.strokeStyle = '#c9a45a'; g.lineWidth = 6; g.strokeRect(18, 18, 988, 220);
  g.fillStyle = '#e8cf8a'; g.font = '600 120px "Cormorant Garamond", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 134);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = GFX.aniso;
  const m = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, 0.08), [MAT.timber('#4a3424'), MAT.timber('#4a3424'), MAT.timber('#4a3424'), MAT.timber('#4a3424'), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), MAT.timber('#4a3424')]);
  m.position.set(0, height, hd + 0.12); m.castShadow = true; grp.add(m);
}
function lectern() {
  const g = new THREE.Group(); const wood = MAT.planks('#7a5a3e');
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.05, 0.22), wood); post.position.y = 0.52; g.add(post);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.5), wood); foot.position.y = 0.04; g.add(foot);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.5), wood); top.position.set(0, 1.08, 0); top.rotation.x = -0.35; g.add(top);
  const book = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 0.36), new THREE.MeshStandardMaterial({ color: '#efe6d0', roughness: 0.9 })); book.position.set(0, 1.13, 0.01); book.rotation.x = -0.35; g.add(book);
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.03, 0.4), new THREE.MeshStandardMaterial({ color: '#5a1e1e', roughness: 0.7 })); cover.position.set(0, 1.105, 0.01); cover.rotation.x = -0.35; g.add(cover);
  g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
  return g;
}
function addBridges(scene, H) {
  const plank = new THREE.BoxGeometry(1.7, 0.1, 0.36), planks = MAT.planks('#a8885e'), rope = MAT.timber('#6a4a2e');
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6, r0 = 14, r1 = 44;
    const items = [];
    for (let d = r0; d < r1; d += 0.42) { const x = Math.cos(a) * d, z = Math.sin(a) * d; items.push({ x, y: Math.max(H(x, z), 0.9) + 0.12 + Math.sin(((d - r0) / (r1 - r0)) * Math.PI) * 0.35, z, ry: -a + Math.PI / 2 + (Math.random() - 0.5) * 0.06 }); }
    const im = new THREE.InstancedMesh(plank, planks, items.length);
    items.forEach((it, i) => { m4.compose(new THREE.Vector3(it.x, it.y, it.z), q.setFromEuler(new THREE.Euler(0, it.ry, 0)), new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, m4); });
    im.castShadow = im.receiveShadow = true; scene.add(im);
    // posts + rope rails
    for (const sd of [-1, 1]) {
      const pts = [];
      for (let i = 0; i < items.length; i += 6) { const it = items[i]; const ox = Math.cos(a + Math.PI / 2) * 0.85 * sd, oz = Math.sin(a + Math.PI / 2) * 0.85 * sd; const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.6, 8), rope); post.position.set(it.x + ox, it.y + 0.3, it.z + oz); post.castShadow = true; scene.add(post); pts.push(new THREE.Vector3(it.x + ox, it.y + 0.95, it.z + oz)); }
      if (pts.length > 1) scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 6, 0.025, 6), rope));
    }
    // signal towers at bridge ends (network links)
    for (const d of [r0 - 2, r1 + 2]) {
      const x = Math.cos(a) * d, z = Math.sin(a) * d, y = H(x, z);
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 6, 10), rope); tw.position.set(x, y + 3, z); tw.castShadow = true; scene.add(tw);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffd0a0', emissive: '#ff8a3a', emissiveIntensity: 2.5 })); lamp.position.set(x, y + 6.1, z);
      lamp.userData.tick = (t) => (lamp.material.emissiveIntensity = 1 + Math.max(0, Math.sin(t * 3 + d)) * 3); scene.add(lamp);
    }
  }
}
function addCampfire(scene, pos, physics) {
  const g = new THREE.Group(); g.position.copy(pos);
  const logM = MAT.timber('#4a3424');
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.2, 10), logM); l.rotation.set(Math.PI / 2 - 0.35, (i / 6) * Math.PI * 2, 0); l.position.y = 0.22; l.castShadow = true; g.add(l); }
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 1), MAT.rock('#8a8a90', 1)); st.position.set(Math.cos(a) * 0.8, 0.08, Math.sin(a) * 0.8); st.scale.y = 0.6; g.add(st); }
  // flame: additive billboards
  const fc = document.createElement('canvas'); fc.width = 64; fc.height = 128; const fg = fc.getContext('2d');
  const gr = fg.createRadialGradient(32, 92, 2, 32, 80, 60); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.25, 'rgba(255,180,80,0.9)'); gr.addColorStop(0.6, 'rgba(255,90,20,0.45)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); fg.fillStyle = gr; fg.beginPath(); fg.ellipse(32, 80, 26, 48, 0, 0, Math.PI * 2); fg.fill();
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
  const flames = [];
  for (let i = 0; i < 4; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.set(0.7, 1.3, 1); sp.position.set((Math.random() - 0.5) * 0.25, 0.75, (Math.random() - 0.5) * 0.25); g.add(sp); flames.push(sp); }
  const light = new THREE.PointLight('#ff9a4a', 14, 14, 1.8); light.position.y = 1.0; light.castShadow = false; g.add(light);
  g.userData.tick = (t) => { flames.forEach((f, i) => { f.scale.set(0.6 + Math.sin(t * 9 + i) * 0.08, 1.1 + Math.sin(t * 13 + i * 2) * 0.25, 1); f.material.rotation = Math.sin(t * 3 + i) * 0.15; }); light.intensity = 12 + Math.sin(t * 17) * 2.5; };
  scene.add(g); physics.addCylinder(pos.x, pos.y, pos.z, 0.8, 0.5);
}
function addRuneStones(scene, H, R) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4, d = 20 + R() * 6, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const geo = new THREE.BoxGeometry(1.0, 2.4, 0.6, 3, 6, 2); const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const yy = p.getY(k); p.setX(k, p.getX(k) * (1 - Math.max(0, yy) * 0.18) + (R() - 0.5) * 0.06); p.setZ(k, p.getZ(k) + (R() - 0.5) * 0.05); } geo.computeVertexNormals();
    const s = new THREE.Mesh(geo, MAT.rock('#9a9a8a', 2)); s.position.set(x, H(x, z) + 1.0, z); s.rotation.set((R() - 0.5) * 0.12, a, (R() - 0.5) * 0.1); s.castShadow = true; scene.add(s);
    const rune = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.2, 24), new THREE.MeshStandardMaterial({ color: '#9fe6ff', emissive: '#5fd0ff', emissiveIntensity: 1.8 })); rune.position.set(x, H(x, z) + 1.3, z); rune.lookAt(0, rune.position.y, 0); rune.translateZ(0.32); scene.add(rune);
  }
}
