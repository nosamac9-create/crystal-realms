import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fetchGlb } from '../engine/gltfjson.js';
import { GFX } from '../engine/quality.js';
import { rng } from '../engine/noise.js';

/* ==================================================================
   Realm worlds.

   Each realm's districts are dressed as its world from the identity
   board: Cognara's Cognitive Citadel, Aegis Hold's Secure Fortress,
   and so on. This module owns the landmarks and set dressing that make
   a district read as its realm; terrain, vegetation and lighting stay
   in district.js / biomes.js.

   Two sources of geometry:
   - Landmarks authored in Blender by script (original work, no AI model
     generation) and exported through tools/build_realm_assets.py into
     public/assets/realms/*.gltf.json, loaded with fetchGlb() so nothing
     is fetched from a data: URL.
   - Procedural three.js geometry for everything repeated or varied per
     district, where shipping a mesh would cost more than building it.

   buildRealm() returns a group plus an optional tick(t, dt).
   ================================================================== */

const BASE = (import.meta.env?.BASE_URL ?? './') + 'assets/realms/';
const loader = new GLTFLoader();
const modelCache = new Map();

/** Load a realm landmark, cached. Returns a cloneable THREE.Group. */
export function realmModel(name) {
  if (!modelCache.has(name)) {
    modelCache.set(name, fetchGlb(BASE + name + '.gltf.json')
      .then((ab) => loader.parseAsync(ab, BASE))
      .then((g) => {
        g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        return g.scene;
      })
      .catch((e) => { console.warn('[realm] model', name, 'unavailable:', e.message); return null; }));
  }
  return modelCache.get(name);
}

/* ------------------------------------------------------------------ */
/* Shared materials and helpers                                        */
/* ------------------------------------------------------------------ */
const matCache = new Map();
const cached = (k, make) => { if (!matCache.has(k)) matCache.set(k, make()); return matCache.get(k); };

export const emissive = (color, strength = 1.6) => cached('em' + color + strength, () =>
  new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: strength, roughness: 0.3, metalness: 0 }));

export const glassy = (color, opacity = 0.3) => cached('gl' + color + opacity, () =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, metalness: 0, transmission: 0, transparent: true,
    opacity, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }));

export const stoneMat = (color, rough = 0.85) => cached('st' + color + rough, () =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05, flatShading: true }));

export const metalMat = (color, rough = 0.35) => cached('mt' + color + rough, () =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.85 }));

/* A beam without a falloff map reads as a flat glowing slab, so every beam gets a
   gradient: a soft core across its width, fading in at the top and out at the bottom.
   Painted on a canvas (no fetch, so the CSP is happy). */
const beamTex = () => cached('beamTex', () => {
  const c = document.createElement('canvas'); c.width = 32; c.height = 128;
  const x = c.getContext('2d');
  for (let i = 0; i < 32; i++) {
    const u = (i + 0.5) / 32 * 2 - 1;
    const core = Math.exp(-u * u * 6);              // bright middle, soft edges
    const grd = x.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.14, `rgba(255,255,255,${core})`);
    grd.addColorStop(0.55, `rgba(255,255,255,${core * 0.8})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = grd; x.fillRect(i, 0, 1, 128);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
});

/** Soft additive beam — light shafts, waterfalls of light, laser lines. */
export function beam(color, w, h, opacity = 0.35) {
  const m = cached('bm' + color + opacity, () => new THREE.MeshBasicMaterial({
    color, map: beamTex(), transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
  }));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}

/**
 * Landmarks ship as geometry only — their Blender materials are placeholders — so each
 * realm restates them here, once per model (the clones share these materials).
 * @param {THREE.Object3D} model  the cached scene from realmModel()
 * @param {Object} shade          Blender material name -> () => THREE.Material
 */
export function shadeModel(model, shade) {
  if (!model || model.userData.realmShaded) return model;
  model.traverse((o) => { const f = o.isMesh && shade[o.material?.name]; if (f) o.material = f(); });
  model.userData.realmShaded = true;
  return model;
}

/**
 * Landmark placement. Realm layouts give an x offset from the road rather than a world x,
 * so a winding path cannot shove a landmark into the verge from one chapter to the next.
 * Returns the nearest clear x at that z, walking outwards, or null if there is no room.
 */
export const placer = (ctx) => (z0, dx, r) => {
  const dir = Math.sign(dx) || 1;
  for (let k = 0; k < 7; k++) {
    for (const dz of [0, 7, -7, 14, -14, 22, -22]) {
      const z = z0 + dz;
      const x = ctx.T.pathX(z) + dx + dir * k * 3.5;
      if (Math.abs(x) < 72 && Math.abs(z) < 56 && ctx.free(x, z, r)) return { x, z };
    }
  }
  return null;
};

/**
 * Bake a pile of static pieces that share one material into a single mesh.
 * `parts` is [geometry, x, y, z, rotY?, scale?]. Useful where a realm builds a lot of
 * small fixed geometry (a bookcase, a stone arch): one draw call instead of a dozen.
 */
export function baked(parts, mat, { shadow = true } = {}) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const geos = parts.map(([geo, x, y, z, ry = 0, s = 1, rx = 0]) => {
    m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, 0)), sc.set(s, s, s));
    return geo.clone().applyMatrix4(m4);
  });
  const merged = mergeGeometries(geos, false);
  geos.forEach((gg) => gg.dispose());
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = shadow; mesh.receiveShadow = true;
  return mesh;
}

/** A faceted floating island slab, used by several realms. */
export function floatingSlab(radius, depth, mat, sides = 9) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.96, depth, sides), mat);
  top.castShadow = top.receiveShadow = true; g.add(top);
  const keel = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.94, radius * 1.5, sides), mat);
  keel.position.y = -depth / 2 - radius * 0.75; keel.rotation.x = Math.PI; keel.castShadow = true; g.add(keel);
  return g;
}

/* ==================================================================
   Per-district layouts.

   One entry per district of a realm, cycled by chapter index, so the
   second chapter of a course is laid out differently from the first.
   Landmark entries are [x offset from the road, z, scale]: an offset
   rather than a world x, so a winding path cannot shove a landmark
   into the verge from one chapter to the next.
   ================================================================== */
const VARIANTS = {
  cognara: [
    { marks: [[-30, -17, 1.15], [-26, 14, 0.95], [22, -28, 0.8]], orb: [0, 17, -2], orbR: 1, slabs: 8, falls: 6, pylon: 11 },
    { marks: [[-24, -24, 1.0], [-36, 10, 0.85], [20, 12, 1.1], [-34, -34, 0.7]], orb: [-14, 23, -18], orbR: 0.72, slabs: 11, falls: 8, pylon: 9 },
    { marks: [[-34, 16, 1.3], [-16, -18, 0.9], [26, -32, 0.85]], orb: [10, 13, -26], orbR: 1.25, slabs: 5, falls: 4, pylon: 14 },
  ],
  aegis: [
    // open ward: two bastions flanking the road, one long rampart behind the plaza
    { marks: [[-28, -14, 0.8], [26, 16, 0.65]], wall: { a0: 2.5, a1: 4.4, r: 46 }, gates: 2, beacons: 5, dome: 1 },
    // inner keep: three bastions, a near-closed ring of wall, more checkpoints
    { marks: [[-22, -26, 0.95], [24, -6, 0.7], [-30, 18, 0.6]], wall: { a0: 1.6, a1: 5.2, r: 40 }, gates: 3, beacons: 6, dome: 1.25 },
    // outer watch: one huge bastion, a broken wall, the dome down for repair
    { marks: [[-26, 6, 1.15]], wall: { a0: 3.3, a1: 4.6, r: 52 }, gates: 1, beacons: 4, dome: 0 },
  ],
  axiom: [
    // the reading hall: the library on the left, two long avenues of stacks
    { marks: [[-32, -16, 0.72]], stacks: [[-20, 6, 5, 0.2], [22, -14, 4, -0.3]], lecterns: 4, orrery: 15, arches: [14, -22] },
    // the observatory floor: a smaller library, the orrery low and huge, few stacks
    { marks: [[30, 14, 0.58]], stacks: [[-24, -26, 3, 1.1]], lecterns: 5, orrery: 11, arches: [2] },
    // the deep stacks: library at the far end, stacks everywhere, no orrery
    { marks: [[-26, 24, 0.85]], stacks: [[-18, -10, 6, 0.0], [20, 10, 5, 0.5], [-26, -32, 4, 0.8]], lecterns: 4, orrery: 0, arches: [20, -6, -30] },
  ],
  voltreach: [
    // the uplink: one big relay, a dense node mesh, the hub ring high over the plaza
    { marks: [[-28, -16, 0.85]], nodes: 7, dishes: 3, dishZ: [18, -10, -30], hub: 7 },
    // the exchange: two relays, fewer nodes, a wide hub ring
    { marks: [[-24, 18, 0.65], [26, -22, 0.6]], nodes: 5, dishes: 4, dishZ: [24, 4, -16, -34], hub: 9.5 },
    // the outstation: one relay at the far end, long cable runs, no hub
    { marks: [[30, -28, 0.95]], nodes: 9, dishes: 2, dishZ: [10, -24], hub: 0 },
  ],
  honeyvale: [
    // the orchard terrace: the hive on the left, three big beds, one long histogram
    { marks: [[-30, -18, 0.78]], terraces: [[-19, 10, 6, 3], [21, -8, 5, 2], [-24, -32, 5.5, 3]], pillars: [[14, 22, 9]], trellises: [16, -18] },
    // the survey yard: hive at the far end, many small beds, two histograms
    { marks: [[28, 16, 0.62]], terraces: [[-17, -4, 4, 2], [19, 14, 4, 3], [-22, 26, 4, 2], [17, -28, 4.5, 3]], pillars: [[-16, -26, 7], [15, 2, 6]], trellises: [26, 0, -26] },
    // the long beds: one huge terrace, a single sweeping histogram, no trellis on the road
    { marks: [[-26, 22, 0.9]], terraces: [[18, -16, 8, 4], [-20, -34, 5, 2]], pillars: [[-18, 6, 13]], trellises: [-6] },
  ],
  forgehaven: [
    // the main works: one great foundry, a molten channel down the valley
    { marks: [[-30, -20, 0.95]], gears: 3, vents: 6, channel: [[30, -42], [21, 4], [17, 40]], rails: true },
    // the gear yard: two smaller foundries, a forest of gears, no open channel
    { marks: [[-24, 14, 0.7], [26, -24, 0.62]], gears: 6, vents: 8, channel: null, rails: true },
    // the cooling floor: one foundry banked down, long channel, fewer gears, more steam
    { marks: [[28, 10, 0.85]], gears: 2, vents: 11, channel: [[-30, -44], [-19, -4], [-15, 36]], rails: false },
  ],
};

export const variantFor = (key, index) => {
  const list = VARIANTS[key];
  return list ? list[(index ?? 0) % list.length] : null;
};

/* ==================================================================
   The landmark pass.

   Hero landmarks are placed before the district scatters its houses and
   trees, not after: a foundry needs a 7 m clearing and there is no such
   gap left once eighty trees have claimed one each. district.js calls
   buildRealmLandmarks() early, then buildRealm() for everything else.
   ================================================================== */
const LANDMARK = {
  cognara: {
    model: 'cognara-spire',
    shade: {
      Cognara_Stone: () => stoneMat('#33265C', 0.8),
      Cognara_Trim: () => emissive('#9B5AE0', 0.45),
      // a crystal, not a lamp: saturated body, just enough emission to stay lit at night
      Cognara_Crystal: () => cached('cog-crystal', () => new THREE.MeshStandardMaterial({
        color: '#5E22A8', emissive: '#A451E8', emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.1 })),
    },
    test: (s) => 3 * s, blockR: (s) => 7 * s, phys: (s) => [5 * s, 8], sink: 1.2,
    face: (x, z, R) => R() * Math.PI * 2,
    extra: (m, { ticks }) => ticks.push(() => { m.rotation.y += 0.0012; }),
  },
  aegis: {
    model: 'aegis-bastion',
    shade: {
      Aegis_Stone: () => stoneMat('#2E3038', 0.9),
      Aegis_Trim: () => cached('aeg-trim', () => new THREE.MeshStandardMaterial({
        color: '#8E95A0', roughness: 0.38, metalness: 0.8 })),
      Aegis_Ward: () => emissive('#E14648', 1.1),
      Aegis_Banner: () => cached('aeg-banner', () => new THREE.MeshStandardMaterial({
        color: '#8E1F24', roughness: 0.85, side: THREE.DoubleSide })),
    },
    test: (s) => 5.5 * s, blockR: (s) => 10 * s, phys: (s) => [8 * s, 20], sink: 0.8,
    face: (x, z, R) => Math.atan2(-x, -z) + (R() - 0.5) * 0.4,   // gate towards the plaza
  },
  axiom: {
    model: 'axiom-library',
    shade: {
      Axiom_Stone: () => stoneMat('#C9B98E', 0.88),
      Axiom_Gold: () => cached('ax-gold', () => new THREE.MeshStandardMaterial({
        color: '#FAC86B', roughness: 0.3, metalness: 0.75 })),
      Axiom_Window: () => emissive('#FFE0A0', 0.7),
      Axiom_Wood: () => stoneMat('#6E4A26', 0.9),
    },
    test: (s) => 7 * s, blockR: (s) => 15 * s, phys: (s) => [12 * s, 24], sink: 0.5,
    face: (x, z) => Math.atan2(-x, -z) + Math.PI / 2,            // entrance to the road
  },
  voltreach: {
    model: 'voltreach-relay',
    shade: {
      Volt_Stone: () => stoneMat('#22384E', 0.85),
      Volt_Metal: () => metalMat('#6E7E90', 0.4),
      Volt_Core: () => emissive('#03BEF1', 1.1),
      Volt_Panel: () => cached('vr-panel', () => new THREE.MeshStandardMaterial({
        color: '#8EA2AE', roughness: 0.35, metalness: 0.5 })),
    },
    test: (s) => 5 * s, blockR: (s) => 12 * s, phys: (s) => [7.4 * s, 26], sink: 0.4,
    face: (x, z, R) => R() * Math.PI * 2,
  },
  honeyvale: {
    model: 'honeyvale-hive',
    shade: {
      Hive_Wax: () => stoneMat('#D8A040', 0.75),
      Hive_Wood: () => stoneMat('#51401F', 0.9),
      Hive_Cell: () => emissive('#64F0DC', 0.4),
      Hive_Leaf: () => stoneMat('#3E9A74', 0.85),
    },
    test: (s) => 6 * s, blockR: (s) => 13 * s, phys: (s) => [11 * s, 22], sink: 0.5,
    face: (x, z, R) => R() * Math.PI * 2,
  },
  forgehaven: {
    model: 'forgehaven-foundry',
    shade: {
      Forge_Stone: () => stoneMat('#2B3348', 0.9),
      Forge_Iron: () => metalMat('#5C6880', 0.42),
      Forge_Molten: () => emissive('#FAA93E', 1.5),
      Forge_Copper: () => metalMat('#A9742F', 0.5),
    },
    test: (s) => 7 * s, blockR: (s) => 12 * s, phys: (s) => [9 * s, 16], sink: 0.6,
    face: (x, z) => Math.atan2(-x, -z) + Math.PI / 2,            // furnace mouth to the road
    // the stack breathes: a smoke column that leans towards the camera and pulses
    extra: (m, { g, ticks, x, y, z, s, R }) => {
      const smoke = beam('#8FA6C8', 5 * s, 22 * s, 0.09);
      smoke.position.set(x - 2.4 * s, y + 24 * s, z);
      smoke.renderOrder = 4; g.add(smoke);
      const ph = R() * 6.28;
      ticks.push((t, dt, camera) => {
        if (camera) smoke.lookAt(camera.position.x, smoke.position.y, camera.position.z);
        smoke.material.opacity = 0.07 + Math.abs(Math.sin(t * 0.3 + ph)) * 0.05;
      });
    },
  },
};

export const hasRealmLandmarks = (key) => !!LANDMARK[key];

/** Place a realm's hero landmarks and claim their ground. Call before the scatter. */
export async function buildRealmLandmarks(key, ctx) {
  const L = LANDMARK[key], V = variantFor(key, ctx.index);
  if (!L || !V) return null;
  const model = shadeModel(await realmModel(L.model), L.shade);
  if (!model) return null;
  const g = new THREE.Group(); g.name = 'realm-' + key + '-landmarks';
  const R = rng(ctx.seed + 5);
  const place = placer(ctx);
  const ticks = [];
  let n = 0;
  for (const [dx, z0, s] of V.marks) {
    const at = place(z0, dx, L.test(s));
    if (!at) continue;
    const { x, z } = at, y = ctx.H(x, z);
    n++;
    const m = model.clone(true);
    m.position.set(x, y - (L.sink ?? 0), z);
    m.scale.setScalar(s);
    m.rotation.y = L.face(x, z, R);
    g.add(m);
    const [pr, ph] = L.phys(s);
    ctx.physics.addCylinder(x, y, z, pr, ph);
    ctx.block(x, z, L.blockR(s));
    L.extra?.(m, { g, ticks, x, y, z, s, R });
  }
  if (!n) console.warn('[realm]', key, '— no room for a landmark in this district');
  if (ticks.length) g.userData.tick = (t, dt, camera) => { for (const fn of ticks) fn(t, dt, camera); };
  return g;
}

/* ================================================================== */
/* Cognara — the Cognitive Citadel                                     */
/* Floating platforms, luminous crystal towers, a giant neural orb,     */
/* waterfalls of light.                                                 */
/* ================================================================== */
async function buildCognara(ctx) {
  const { scene, H, low, physics, block, free } = ctx;
  const g = new THREE.Group(); g.name = 'realm-cognara';
  const R = rng(ctx.seed + 11);
  const ticks = [];

  const VIOLET = '#9E20FB', GLOW = '#F096F0', DEEP = '#35207C';
  const V = variantFor('cognara', ctx.index);

  // --- the giant neural orb above the plaza ---
  {
    const orb = new THREE.Group(); orb.scale.setScalar(V.orbR);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), emissive(GLOW, 0.95));
    orb.add(core);
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(5.2, 1),
      new THREE.MeshBasicMaterial({ color: VIOLET, wireframe: true, transparent: true, opacity: 0.55, toneMapped: false }));
    orb.add(shell);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(6.4, 20, 14),
      new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.07,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    orb.add(halo);
    // synapse nodes orbiting the core
    const nodes = [];
    const nodeGeo = new THREE.SphereGeometry(0.34, 10, 8), nodeMat = emissive(GLOW, 1.7);
    for (let i = 0; i < (low ? 10 : 18); i++) {
      const n = new THREE.Mesh(nodeGeo, nodeMat);
      n.userData.a = R() * Math.PI * 2; n.userData.b = R() * Math.PI;
      n.userData.r = 5.4 + R() * 1.6; n.userData.s = 0.25 + R() * 0.45;
      orb.add(n); nodes.push(n);
    }
    const light = new THREE.PointLight(VIOLET, low ? 28 : 58, 70, 2);
    orb.add(light);
    orb.position.set(V.orb[0], H(V.orb[0], V.orb[2]) + V.orb[1], V.orb[2]);
    g.add(orb);
    ticks.push((t) => {
      orb.rotation.y = t * 0.08;
      core.rotation.x = t * 0.15; core.rotation.z = t * 0.1;
      shell.rotation.y = -t * 0.12;
      for (const n of nodes) {
        const a = n.userData.a + t * n.userData.s, b = n.userData.b + t * n.userData.s * 0.6, r = n.userData.r;
        n.position.set(Math.cos(a) * Math.sin(b) * r, Math.cos(b) * r * 0.7, Math.sin(a) * Math.sin(b) * r);
      }
      light.intensity = (low ? 28 : 58) * (0.85 + Math.sin(t * 1.6) * 0.15);
    });
  }

  // --- floating platforms with crystal clusters ---
  {
    const slabMat = stoneMat('#2A2340', 0.7);
    for (let i = 0; i < (low ? Math.ceil(V.slabs / 2) : V.slabs); i++) {
      const a = R() * Math.PI * 2, d = 24 + R() * 34;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      // these hang 9–21 m up, so the ground footprint test does not apply; they only
      // need to stay off the road so they do not roof over the player's walk
      if (Math.abs(x - ctx.T.pathX(z)) < 9) continue;
      const slab = floatingSlab(3.2 + R() * 2.4, 1.1, slabMat, 7);
      const y = H(x, z) + 9 + R() * 12;
      slab.position.set(x, y, z);
      // crystals growing out of the platform
      const n = 2 + Math.floor(R() * 3);
      for (let k = 0; k < n; k++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.34 + R() * 0.3, 1.6 + R() * 2.2, 6), emissive(VIOLET, 1.4));
        c.position.set((R() - 0.5) * 3.4, 1.2, (R() - 0.5) * 3.4);
        c.rotation.z = (R() - 0.5) * 0.3; c.castShadow = true;
        slab.add(c);
      }
      g.add(slab);
      const bob = y, ph = R() * 6.28;
      ticks.push((t) => { slab.position.y = bob + Math.sin(t * 0.35 + ph) * 0.5; slab.rotation.y += 0.0004; });
    }
  }

  // --- waterfalls of light spilling off the platforms ---
  {
    for (let i = 0; i < (low ? Math.ceil(V.falls / 2) : V.falls); i++) {
      const a = R() * Math.PI * 2, d = 22 + R() * 30;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      // keep them off the road — a camera-facing card right over the path fills the screen
      if (Math.abs(z) < 44 && Math.abs(x - ctx.T.pathX(z)) < 11) continue;
      const top = H(x, z) + 12 + R() * 8;
      const fall = beam(GLOW, 1.6 + R() * 1.4, top - H(x, z), 0.26);
      fall.position.set(x, (top + H(x, z)) / 2, z);
      fall.renderOrder = 5;
      g.add(fall);
      const f2 = fall.clone(); f2.rotation.y = Math.PI / 2; g.add(f2);
      ticks.push((t, dt, camera) => { if (camera) { fall.lookAt(camera.position.x, fall.position.y, camera.position.z); f2.rotation.y = fall.rotation.y + Math.PI / 2; } });
    }
  }

  // --- data pylons lining the path ---
  {
    const pylonMat = metalMat('#4A3A6E', 0.45);
    for (let z = 26; z > -40; z -= V.pylon) {
      for (const side of [-1, 1]) {
        const x = ctx.T.pathX(z) + side * 6.2;
        if (!free(x, z, 1.2)) continue;
        const p = new THREE.Group();
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 4.4, 6), pylonMat);
        shaft.position.y = 2.2; shaft.castShadow = true; p.add(shaft);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 6, 20), emissive(GLOW, 2.4));
        ring.position.y = 4.6; ring.rotation.x = Math.PI / 2; p.add(ring);
        const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), emissive(VIOLET, 2.2));
        tip.position.y = 5.2; p.add(tip);
        p.position.set(x, H(x, z), z);
        g.add(p);
        const ph = R() * 6.28;
        ticks.push((t) => { ring.rotation.z = t * 0.6 + ph; tip.rotation.y = t * 0.9; });
      }
    }
  }

  g.userData.tick = (t, dt, camera) => { for (const fn of ticks) fn(t, dt, camera); };
  return g;
}

/* ================================================================== */
/* Aegis Hold — the Secure Fortress                                    */
/* Bastions, rampart walls, firewall curtains, sentry beacons and a     */
/* ward dome over the plaza.                                            */
/* ================================================================== */
async function buildAegis(ctx) {
  const { H, low, physics, block, free } = ctx;
  const g = new THREE.Group(); g.name = 'realm-aegis';
  const R = rng(ctx.seed + 23);
  const ticks = [];
  const place = placer(ctx);

  const EMBER = '#FA7864', CRIMSON = '#E14648', STEEL = '#9DA3AA';
  const V = variantFor('aegis', ctx.index);

  // --- rampart: a curtain wall arc with crenellations and turrets ---
  {
    const wallMat = stoneMat('#33353E', 0.92), capMat = stoneMat('#43454F', 0.85);
    const { a0, a1, r } = V.wall;
    const steps = Math.round((a1 - a0) / 0.14);
    // One instanced draw per part rather than one mesh per bay — a 30-bay wall is
    // otherwise 90 draw calls before anything else in the district is submitted.
    const segGeo = new THREE.BoxGeometry(2.1, 7, 1.6);
    const capGeo = new THREE.BoxGeometry(2.3, 0.5, 2.1);
    const merlon = new THREE.BoxGeometry(1.1, 1.1, 0.8);
    const merlons = [], segs = [], caps = [];
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (a1 - a0);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = H(x, z);
      segs.push([x, y + 3.2, z, -a]);
      caps.push([x, y + 6.9, z, -a]);
      if (i % 2 === 0) merlons.push([x, y + 7.6, z, -a]);
      // every sixth bay becomes a drum turret
      if (i % 6 === 3) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 11, 8), wallMat);
        t.position.set(x, y + 5.5, z); t.castShadow = t.receiveShadow = true; g.add(t);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 3, 8), capMat);
        roof.position.set(x, y + 12.3, z); roof.castShadow = true; g.add(roof);
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), emissive(CRIMSON, 1.6));
        eye.position.set(x, y + 9.4, z); g.add(eye);
        physics.addCylinder(x, y, z, 2.4, 12);
      }
      block(x, z, 3);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    for (const [geo, mat, list, shadow] of [[segGeo, wallMat, segs, true], [capGeo, capMat, caps, false], [merlon, capMat, merlons, true]]) {
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, y, z, ry], i) => { m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), one); im.setMatrixAt(i, m4); });
      im.castShadow = shadow; im.receiveShadow = true; g.add(im);
    }
  }

  // --- firewall checkpoints across the road: posts with a red ward curtain ---
  {
    const postMat = metalMat('#6E737C', 0.4);
    const zs = [20, 2, -16, -32].slice(0, V.gates + 1);
    for (const z of zs) {
      const cx = ctx.T.pathX(z), y = H(cx, z);
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 6.4, 6), postMat);
        p.position.set(cx + side * 5.4, y + 3.2, z); p.castShadow = true; g.add(p);
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), emissive(EMBER, 2));
        lamp.position.set(cx + side * 5.4, y + 6.7, z); g.add(lamp);
        physics.addCylinder(cx + side * 5.4, y, z, 0.5, 6);
      }
      // the curtain: a thin additive sheet you can walk through, scanning top to bottom
      const curtain = beam(CRIMSON, 10.4, 5.6, 0.12);
      curtain.position.set(cx, y + 3.2, z); curtain.renderOrder = 4;
      g.add(curtain);
      const scan = beam(EMBER, 10.4, 0.5, 0.35);
      scan.position.set(cx, y + 3.2, z); scan.renderOrder = 5; g.add(scan);
      const y0 = y + 0.8, span = 5.0, ph = R() * 6.28;
      ticks.push((t) => { scan.position.y = y0 + ((t * 0.9 + ph) % 1) * span; });
      block(cx, z, 3);
    }
  }

  // --- sentry beacons: a mast with a scanning light cone ---
  {
    const mastMat = metalMat('#5A5F68', 0.42);
    const coneGeo = new THREE.ConeGeometry(3.6, 13, 12, 1, true);
    const coneMat = cached('aeg-scan', () => new THREE.MeshBasicMaterial({
      color: EMBER, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    for (let i = 0; i < (low ? 3 : V.beacons); i++) {
      const a = R() * Math.PI * 2, d = 22 + R() * 26;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, 2.2)) continue;
      const y = H(x, z);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.5, 9.5, 6), mastMat);
      mast.position.set(x, y + 4.75, z); mast.castShadow = true; g.add(mast);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 1.5), mastMat);
      head.position.set(x, y + 9.7, z); g.add(head);
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), emissive(EMBER, 2.4));
      lens.position.set(x, y + 9.7, z); g.add(lens);
      // the beam hangs off a pivot at the lamp so the apex stays on the lens as it sweeps
      const pivot = new THREE.Object3D(); pivot.position.set(x, y + 9.7, z); g.add(pivot);
      const tilt = new THREE.Object3D(); tilt.rotation.x = 0.55; pivot.add(tilt);
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.rotation.x = Math.PI; cone.position.set(0, -6.5, 0); cone.renderOrder = 3;
      tilt.add(cone);
      const ph = R() * 6.28;
      ticks.push((t) => { pivot.rotation.y = t * 0.35 + ph; });
      physics.addCylinder(x, y, z, 0.6, 9);
      block(x, z, 2.2);
    }
  }

  // --- the ward dome over the plaza ---
  if (V.dome) {
    const rr = 21 * V.dome;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(rr, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
      cached('aeg-dome', () => new THREE.MeshBasicMaterial({
        color: CRIMSON, wireframe: true, transparent: true, opacity: 0.16,
        depthWrite: false, toneMapped: false, fog: false })));
    dome.position.set(0, H(0, -2) - 1, -2); g.add(dome);
    const skin = new THREE.Mesh(
      new THREE.SphereGeometry(rr * 0.985, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      cached('aeg-domeskin', () => new THREE.MeshBasicMaterial({
        color: EMBER, transparent: true, opacity: 0.05, side: THREE.BackSide,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })));
    skin.position.copy(dome.position); g.add(skin);
    ticks.push((t) => {
      dome.rotation.y = t * 0.02;
      skin.material.opacity = 0.04 + Math.abs(Math.sin(t * 0.5)) * 0.05;
    });
  }

  // --- chevaux de frise: steel barricades scattered off the road ---
  {
    const barMat = metalMat('#787D86', 0.42);
    const geo = new THREE.CylinderGeometry(0.11, 0.11, 3.4, 5);
    const items = [];
    for (let i = 0; i < (low ? 5 : 12); i++) {
      const a = R() * Math.PI * 2, d = 14 + R() * 30;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, 1.4)) continue;
      items.push([x, H(x, z) + 0.9, z, R() * 6.28]);
      block(x, z, 1.4);
    }
    const im = new THREE.InstancedMesh(geo, barMat, items.length * 3);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    items.forEach(([x, y, z, ry], i) => {
      [[0.9, 0], [-0.9, 0], [0, Math.PI / 2]].forEach(([rx, rz], k) => {
        m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one);
        im.setMatrixAt(i * 3 + k, m4);
      });
    });
    im.castShadow = true; if (items.length) g.add(im);
  }

  g.userData.tick = (t, dt, camera) => { for (const fn of ticks) fn(t, dt, camera); };
  return g;
}

/* ================================================================== */
/* Forgehaven — the Code Forge                                         */
/* Foundries, molten channels, drive gears, steam and ember light.      */
/* ================================================================== */
async function buildForgehaven(ctx) {
  const { H, low, physics, block, free, T } = ctx;
  const g = new THREE.Group(); g.name = 'realm-forgehaven';
  const R = rng(ctx.seed + 37);
  const ticks = [];
  const place = placer(ctx);

  const MOLTEN = '#FAA93E', CYAN = '#64E6F0', IRON = '#5C6880';
  const V = variantFor('forgehaven', ctx.index);

  // --- the molten channel: a run of glowing metal cut through the valley ---
  if (V.channel) {
    // a tone-mapped emissive, not an unlit basic: raw #FAA93E reads as a flat yellow decal
    const lava = cached('forge-lava', () => new THREE.MeshStandardMaterial({
      color: '#C25A12', emissive: MOLTEN, emissiveIntensity: 0.9, roughness: 0.5 }));
    const crust = stoneMat('#241C20', 0.95);
    const pts = V.channel.map(([dx, z]) => new THREE.Vector3(T.pathX(z) + dx, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    const steps = low ? 22 : 40;
    const flow = [];
    for (let i = 0; i < steps; i++) {
      const p = curve.getPoint(i / (steps - 1)), q = curve.getPoint(Math.min(1, (i + 1) / (steps - 1)));
      const y = H(p.x, p.z), a = Math.atan2(q.x - p.x, q.z - p.z);
      const len = Math.max(1.4, p.distanceTo(q) * 1.15);
      const bed = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, len), crust);
      bed.position.set(p.x, y - 0.55, p.z); bed.rotation.y = a; bed.receiveShadow = true; flow.push(bed);
      const hot = new THREE.Mesh(new THREE.PlaneGeometry(1.7, len), lava);
      hot.rotation.x = -Math.PI / 2; hot.rotation.z = -a;
      hot.position.set(p.x, y + 0.26, p.z); flow.push(hot);
      if (i % 5 === 0) {
        const l = new THREE.PointLight(MOLTEN, 9, 16, 2);
        l.position.set(p.x, y + 1.2, p.z); g.add(l);
        const ph = R() * 6.28;
        ticks.push((t) => { l.intensity = 7 + Math.sin(t * 1.3 + ph) * 3; });
      }
      block(p.x, p.z, 3);
    }
    flow.forEach((m) => g.add(m));
  }

  // --- drive gears: half-buried wheels turning against each other ---
  {
    const rim = metalMat('#6A748C', 0.4), hub = metalMat('#A9742F', 0.5);
    for (let i = 0; i < (low ? Math.ceil(V.gears / 2) : V.gears); i++) {
      const a = R() * Math.PI * 2, d = 18 + R() * 30;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, 4)) continue;
      const rr = 3.4 + R() * 3.2, y = H(x, z);
      const wheel = new THREE.Group();
      const teeth = Math.round(rr * 3.4);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.8, Math.max(14, teeth)), rim);
      body.rotation.x = Math.PI / 2; body.castShadow = true; wheel.add(body);
      const tooth = new THREE.BoxGeometry(0.72, 0.72, 0.84);
      const im = new THREE.InstancedMesh(tooth, rim, teeth);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      for (let k = 0; k < teeth; k++) {
        const ta = (k / teeth) * Math.PI * 2;
        m4.compose(v.set(Math.cos(ta) * (rr + 0.36), Math.sin(ta) * (rr + 0.36), 0), q.setFromEuler(e.set(0, 0, ta)), one);
        im.setMatrixAt(k, m4);
      }
      im.castShadow = true; wheel.add(im);
      for (let k = 0; k < 3; k++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(rr * 1.9, 0.34, 0.5), rim);
        spoke.rotation.z = (k / 3) * Math.PI; wheel.add(spoke);
      }
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.3, rr * 0.3, 1.3, 10), hub);
      axle.rotation.x = Math.PI / 2; wheel.add(axle);
      wheel.position.set(x, y + rr * 0.55, z);
      wheel.rotation.y = R() * Math.PI;
      g.add(wheel);
      physics.addCylinder(x, y, z, rr * 0.5, rr);
      block(x, z, rr + 1);
      const spin = (R() < 0.5 ? -1 : 1) * (0.1 + R() * 0.15) * (4 / rr);
      ticks.push((t) => { body.rotation.y = t * spin; im.rotation.z = t * spin; wheel.children.forEach((c, k) => { if (k >= 2 && k <= 4) c.rotation.z = (k - 2) / 3 * Math.PI + t * spin; }); });
    }
  }

  // --- steam vents: a puff of pressure every few seconds ---
  {
    for (let i = 0; i < (low ? 4 : V.vents); i++) {
      const a = R() * Math.PI * 2, d = 12 + R() * 34;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, 1.2)) continue;
      const y = H(x, z);
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.9, 8), metalMat('#6A748C', 0.45));
      nozzle.position.set(x, y + 0.4, z); nozzle.castShadow = true; g.add(nozzle);
      const puff = beam('#B8CCE6', 2.2, 5.5, 0.0);
      puff.position.set(x, y + 3.0, z); puff.renderOrder = 4; g.add(puff);
      const ph = R() * 7;
      ticks.push((t, dt, camera) => {
        if (camera) puff.lookAt(camera.position.x, puff.position.y, camera.position.z);
        const k = (t * 0.35 + ph) % 1;
        puff.material.opacity = Math.max(0, Math.sin(k * Math.PI) * 0.22);
        puff.scale.set(0.6 + k * 1.3, 0.5 + k * 1.1, 1);
        puff.position.y = y + 1.6 + k * 3.2;
      });
      block(x, z, 1.2);
    }
  }

  // --- conveyor rails lining the road, with cargo crates riding them ---
  if (V.rails) {
    const railMat = metalMat('#525C72', 0.45), crateMat = stoneMat('#3A4258', 0.8);
    for (const side of [-1, 1]) {
      const zs = [];
      for (let z = 28; z > -42; z -= 2.4) zs.push(z);
      const posts = [], rails = [];
      for (const z of zs) {
        const x = T.pathX(z) + side * 6.6;
        posts.push([x, H(x, z) + 0.9, z]);
        rails.push([x, H(x, z) + 1.8, z, -Math.atan2(T.pathX(z - 2.4) - T.pathX(z), 2.4)]);
      }
      const pg = new THREE.CylinderGeometry(0.14, 0.18, 1.8, 5);
      const rg = new THREE.BoxGeometry(1.1, 0.22, 2.6);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      const pim = new THREE.InstancedMesh(pg, railMat, posts.length);
      posts.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); pim.setMatrixAt(i, m4); });
      pim.castShadow = true; g.add(pim);
      const rim2 = new THREE.InstancedMesh(rg, railMat, rails.length);
      rails.forEach(([x, y, z, ry], i) => { m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), one); rim2.setMatrixAt(i, m4); });
      rim2.castShadow = true; g.add(rim2);
      // one crate crawling the length of the rail
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.6), crateMat);
      crate.castShadow = true; g.add(crate);
      const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.1, 0.3), emissive(MOLTEN, 1.6));
      g.add(glowStrip);
      const speed = 3.2 + R() * 1.4, dir = side;
      ticks.push((t) => {
        const z = 28 - ((t * speed + (side > 0 ? 18 : 0)) % 70);
        const x = T.pathX(z) + side * 6.6;
        crate.position.set(x, H(x, z) + 2.45, z);
        crate.rotation.y = dir * 0.1;
        glowStrip.position.set(x, H(x, z) + 1.95, z);
      });
    }
  }

  // --- anvil and spark forge at the plaza edge ---
  {
    const ax = T.pathX(6) + 7.5, az = 6, ay = H(ax, az);
    if (free(ax, az, 2)) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.3, 1.1, 8), stoneMat('#2B3348', 0.9));
      base.position.set(ax, ay + 0.55, az); base.castShadow = true; g.add(base);
      const anvil = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.7, 0.9), metalMat('#4A5468', 0.35));
      anvil.position.set(ax, ay + 1.45, az); anvil.castShadow = true; g.add(anvil);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.1, 8), metalMat('#4A5468', 0.35));
      horn.rotation.z = -Math.PI / 2; horn.position.set(ax + 1.4, ay + 1.45, az); g.add(horn);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.5), emissive(MOLTEN, 2.4));
      glow.position.set(ax - 0.4, ay + 1.82, az); g.add(glow);
      const spark = new THREE.PointLight(MOLTEN, 10, 12, 2);
      spark.position.set(ax, ay + 2.2, az); g.add(spark);
      ticks.push((t) => {
        const beat = Math.pow(Math.max(0, Math.sin(t * 2.2)), 8);
        spark.intensity = 4 + beat * 26;
        glow.material.emissiveIntensity = 1.6 + beat * 2.4;
      });
      physics.addCylinder(ax, ay, az, 1.3, 2);
      block(ax, az, 2.4);
    }
  }

  g.userData.tick = (t, dt, camera) => { for (const fn of ticks) fn(t, dt, camera); };
  return g;
}

/* ================================================================== */
/* Axiom — the Arcane Library                                          */
/* Open-air stacks, drifting tomes, lecterns, a great orrery and stone  */
/* archways over the scholars' road.                                    */
/* ================================================================== */
async function buildAxiom(ctx) {
  const { H, low, physics, block, free, T } = ctx;
  const g = new THREE.Group(); g.name = 'realm-axiom';
  const R = rng(ctx.seed + 41);
  const ticks = [];

  const GOLD = '#FAC86B', GLOW = '#F0D246', BRONZE = '#AA6B32';
  const V = variantFor('axiom', ctx.index);

  const stone = stoneMat('#C9B98E', 0.88), pale = stoneMat('#E0D3AC', 0.8);
  const gold = cached('ax-gold', () => new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, metalness: 0.75 }));
  const wood = stoneMat('#6E4A26', 0.9);

  // --- the stacks: avenues of open-air bookcases ---
  // A bookcase is a dozen fixed boxes; built as separate meshes, three rows of them
  // cost more draw calls than everything else in the district put together. The case
  // is baked into one mesh per material and only the books stay instanced.
  {
    const shelfGeo = new THREE.BoxGeometry(1.1, 0.22, 4.2);
    const uprightGeo = new THREE.BoxGeometry(0.26, 7.6, 4.4);
    const bookGeo = new THREE.BoxGeometry(0.9, 0.9, 3.8);
    const bookMats = ['#8E3A2E', '#2E4A6E', '#5A6E34'].map((c) => stoneMat(c, 0.95));
    for (const [dx, z0, len, rot] of V.stacks) {
      const x = T.pathX(z0) + dx, z = z0;
      if (!free(x, z, 3.5)) continue;
      const row = new THREE.Group();
      const n = low ? Math.ceil(len / 2) : len;
      const casePieces = [], books = [];
      for (let i = 0; i < n; i++) {
        const ox = (i - (n - 1) / 2) * 3.0;
        for (let f = 0; f < 5; f++) {
          casePieces.push([shelfGeo, ox, 0.9 + f * 1.45, 0]);
          if (R() < 0.84) books.push([ox + (R() - 0.5) * 0.2, 1.35 + f * 1.45, (R() - 0.5) * 0.3, Math.floor(R() * bookMats.length), 0.4 + R() * 0.55]);
        }
        casePieces.push([uprightGeo, ox + 1.5, 3.9, 0]);
      }
      row.add(baked(casePieces, wood));
      const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler();
      for (let k = 0; k < bookMats.length; k++) {
        const mine = books.filter((b) => b[3] === k);
        if (!mine.length) continue;
        const bim = new THREE.InstancedMesh(bookGeo, bookMats[k], mine.length);
        mine.forEach(([ox, oy, oz, , sc], i) => { m4.compose(v.set(ox, oy, oz), q.setFromEuler(e.set(0, 0, 0)), new THREE.Vector3(sc, 0.62, 0.86)); bim.setMatrixAt(i, m4); });
        row.add(bim);
      }
      const cap = new THREE.Mesh(new THREE.BoxGeometry(n * 3.0 + 0.6, 0.3, 4.8), pale);
      cap.position.y = 7.9; cap.castShadow = true; row.add(cap);
      row.position.set(x, H(x, z), z); row.rotation.y = rot;
      g.add(row);
      physics.addBox(x, H(x, z), z, n * 1.5, 7.9, 2.4);
      block(x, z, Math.max(4, n * 1.6));
    }
  }

  // --- lecterns with an open book and a tome circling overhead ---
  // Six meshes per lectern became thirty draw calls; they are all identical, so posts,
  // desks, pages and the flying tomes are each one instanced draw for the whole set.
  {
    const spots = [];
    for (let i = 0; i < (low ? 3 : V.lecterns); i++) {
      const a = R() * Math.PI * 2, d = 12 + R() * 28;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, 1.6)) continue;
      const y = H(x, z);
      spots.push({ x, y, z, ph: R() * 6.28, rr: 2.2 + R() * 1.4, sp: 0.5 + R() * 0.4 });
      // only every other lectern carries a real light; the rest read from the lit page
      if (spots.length % 2 === 1) { const l = new THREE.PointLight(GLOW, 6, 9, 2); l.position.set(x, y + 2.2, z); g.add(l); }
      physics.addCylinder(x, y, z, 0.5, 1.6);
      block(x, z, 1.8);
    }
    if (spots.length) {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      const put = (geo, mat, place, shadow = false) => {
        const im = new THREE.InstancedMesh(geo, mat, spots.length);
        spots.forEach((sp, i) => { place(sp, i); im.setMatrixAt(i, m4); });
        im.castShadow = shadow; g.add(im); return im;
      };
      put(new THREE.CylinderGeometry(0.16, 0.34, 1.5, 8), wood,
        (sp) => m4.compose(v.set(sp.x, sp.y + 0.75, sp.z), q.setFromEuler(e.set(0, 0, 0)), one), true);
      put(new THREE.BoxGeometry(1.3, 0.12, 0.9), wood,
        (sp) => m4.compose(v.set(sp.x, sp.y + 1.55, sp.z), q.setFromEuler(e.set(-0.35, 0, 0)), one), true);
      put(new THREE.PlaneGeometry(1.1, 0.75), emissive('#FFF4D2', 0.55),
        (sp) => m4.compose(v.set(sp.x, sp.y + 1.64, sp.z + 0.04), q.setFromEuler(e.set(-Math.PI / 2 - 0.35, 0, 0)), one));
      // the tomes: one instanced cover and one instanced pair of pages, re-posed per frame
      const coverIm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.12, 0.5), stoneMat('#8E3A2E', 0.9), spots.length);
      const pageGeo = mergeGeometries([
        new THREE.PlaneGeometry(0.62, 0.46).rotateX(-Math.PI / 2).rotateY(0.4).translate(0.33, 0.07, 0),
        new THREE.PlaneGeometry(0.62, 0.46).rotateX(-Math.PI / 2).rotateY(-0.4).translate(-0.33, 0.07, 0),
      ], false);
      const pageIm = new THREE.InstancedMesh(pageGeo, emissive('#FFF4D2', 0.3), spots.length);
      g.add(coverIm, pageIm);
      ticks.push((t) => {
        spots.forEach((sp, i) => {
          const aa = sp.ph + t * sp.sp;
          v.set(sp.x + Math.cos(aa) * sp.rr, sp.y + 3.1 + Math.sin(t * 1.3 + sp.ph) * 0.3, sp.z + Math.sin(aa) * sp.rr);
          m4.compose(v, q.setFromEuler(e.set(Math.sin(t * 4 + sp.ph) * 0.2, -aa, 0.2)), one);
          coverIm.setMatrixAt(i, m4); pageIm.setMatrixAt(i, m4);
        });
        coverIm.instanceMatrix.needsUpdate = true; pageIm.instanceMatrix.needsUpdate = true;
      });
    }
  }

  // --- the great orrery: nested rings and planets over the plaza ---
  if (V.orrery) {
    const o = new THREE.Group();
    const sun = new THREE.Mesh(new THREE.IcosahedronGeometry(1.5, 1), emissive(GLOW, 1.1));
    o.add(sun);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 12),
      cached('ax-halo', () => new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.08,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
    o.add(halo);
    const arms = [];
    for (let i = 0; i < 4; i++) {
      const rr = 3.6 + i * 2.3;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.09, 5, 30), gold);
      ring.rotation.x = Math.PI / 2 + (R() - 0.5) * 0.7; ring.rotation.z = R() * Math.PI; o.add(ring);
      const arm = new THREE.Group(); arm.rotation.copy(ring.rotation);
      const planet = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34 + i * 0.1, 1), stoneMat(['#8E3A2E', '#2E6E6A', '#6E4A26', '#4A4E7A'][i], 0.7));
      planet.position.x = rr; arm.add(planet);
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(rr, 0.06, 0.06), gold);
      spoke.position.x = rr / 2; arm.add(spoke);
      o.add(arm); arms.push([arm, 0.18 / (i + 1) + 0.05]);
    }
    o.position.set(0, H(0, -2) + V.orrery, -2);
    g.add(o);
    const light = new THREE.PointLight(GLOW, 26, 42, 2); o.add(light);
    ticks.push((t) => {
      sun.rotation.y = t * 0.2; o.rotation.y = t * 0.03;
      for (const [arm, sp] of arms) arm.rotateOnAxis(new THREE.Vector3(0, 0, 1), sp * 0.016);
      light.intensity = 22 + Math.sin(t * 0.7) * 5;
    });
  }

  // --- stone archways spanning the road, carved with the realm's pillars ---
  // Eight meshes per arch, baked down to three: stone, pale trim, and the keystone,
  // which has to stay separate because it turns.
  {
    const pierGeo = new THREE.BoxGeometry(1.5, 7.2, 1.8);
    const blockGeo = new THREE.BoxGeometry(2.1, 0.5, 2.4);
    const spanGeo = new THREE.BoxGeometry(11.0, 1.2, 2.0);
    const friezeGeo = new THREE.BoxGeometry(11.2, 0.26, 2.2);
    for (const z of V.arches) {
      const cx = T.pathX(z), y = H(cx, z);
      const arch = new THREE.Group();
      arch.add(baked([
        [pierGeo, -4.6, 3.6, 0], [pierGeo, 4.6, 3.6, 0], [spanGeo, 0, 8.2, 0],
      ], stone));
      arch.add(baked([
        [blockGeo, -4.6, 0.25, 0], [blockGeo, 4.6, 0.25, 0],
        [blockGeo, -4.6, 7.35, 0], [blockGeo, 4.6, 7.35, 0],
      ], pale, { shadow: false }));
      arch.add(baked([[friezeGeo, 0, 8.95, 0]], gold, { shadow: false }));
      for (const side of [-1, 1]) physics.addBox(cx + side * 4.6, y, z, 0.75, 7.2, 0.9);
      const key = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), emissive(GLOW, 1.2));
      key.position.y = 9.5; arch.add(key);
      arch.position.set(cx, y, z);
      g.add(arch);
      const ph = R() * 6.28;
      ticks.push((t) => { key.rotation.y = t * 0.5 + ph; });
      block(cx, z, 5);
    }
  }

  // --- scattered reading stones and stacked tomes on the ground ---
  {
    const bookMats = ['#8E3A2E', '#2E4A6E', '#5A6E34'].map((c) => stoneMat(c, 0.95));
    const geo = new THREE.BoxGeometry(1.1, 0.22, 0.8);
    const piles = [];
    for (let i = 0; i < (low ? 6 : 16); i++) {
      const a = R() * Math.PI * 2, d = 10 + R() * 34;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!free(x, z, 1)) continue;
      const n = 2 + Math.floor(R() * 4);
      for (let k = 0; k < n; k++) piles.push([x + (R() - 0.5) * 0.3, H(x, z) + 0.12 + k * 0.23, z + (R() - 0.5) * 0.3, R() * 6.28, Math.floor(R() * 3)]);
      block(x, z, 1);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    for (let k = 0; k < bookMats.length; k++) {
      const mine = piles.filter((p) => p[4] === k);
      if (!mine.length) continue;
      const im = new THREE.InstancedMesh(geo, bookMats[k], mine.length);
      mine.forEach(([x, y, z, ry], i) => { m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), one); im.setMatrixAt(i, m4); });
      g.add(im);
    }
  }

  g.userData.tick = (t, dt, camera) => { for (const fn of ticks) fn(t, dt, camera); };
  return g;
}

/* ================================================================== */
/* Honeyvale — the Pattern Gardens                                     */
/* Hex terraces, honeycomb trellises, reading pillars that stand like   */
/* a histogram, data blossoms and drifting pollen lights.               */
/* ================================================================== */
async function buildHoneyvale(ctx) {
  const { H, low, physics, block, free, T } = ctx;
  const g = new THREE.Group(); g.name = 'realm-honeyvale';
  const R = rng(ctx.seed + 53);
  const ticks = [];

  const HONEY = '#FBBE5A', TEAL = '#64F0DC', LEAF = '#47AF86';
  const V = variantFor('honeyvale', ctx.index);

  const wax = stoneMat('#D8A040', 0.75), wood = stoneMat('#51401F', 0.9);
  const soil = stoneMat('#6E5A32', 0.95), leaf = stoneMat('#3E9A74', 0.85);

  /** A hexagonal planting terrace: a wax rim, dark soil and a crop of blossoms. */
  const terrace = (x, z, radius, tiers) => {
    const y = H(x, z), t = new THREE.Group();
    for (let i = 0; i < tiers; i++) {
      const rr = radius * (1 - i * 0.22);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.5, 6), wax);
      rim.position.y = 0.25 + i * 0.45; rim.castShadow = rim.receiveShadow = true; t.add(rim);
      const bed = new THREE.Mesh(new THREE.CylinderGeometry(rr * 0.92, rr * 0.92, 0.5, 6), soil);
      bed.position.y = 0.38 + i * 0.45; t.add(bed);
    }
    // blossoms in a hex grid on the top bed — the realm's "every pattern tells a story"
    const bloomGeo = new THREE.ConeGeometry(0.2, 0.5, 6);
    const stemGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.55, 4);
    const pts = [];
    const top = radius * (1 - (tiers - 1) * 0.22) * 0.8;
    for (let q = -4; q <= 4; q++) {
      for (let r2 = -4; r2 <= 4; r2++) {
        const px = (q + r2 / 2) * 0.72, pz = r2 * 0.62;
        if (Math.hypot(px, pz) > top) continue;
        pts.push([px, 0.38 + (tiers - 1) * 0.45 + 0.25, pz]);
      }
    }
    const m4 = new THREE.Matrix4();
    const bim = new THREE.InstancedMesh(bloomGeo, emissive(HONEY, 0.3), pts.length);
    const sim = new THREE.InstancedMesh(stemGeo, leaf, pts.length);
    pts.forEach(([px, py, pz], i) => {
      m4.makeTranslation(px, py + 0.55, pz); bim.setMatrixAt(i, m4);
      m4.makeTranslation(px, py + 0.28, pz); sim.setMatrixAt(i, m4);
    });
    t.add(bim, sim);
    t.position.set(x, y, z);
    g.add(t);
    physics.addCylinder(x, y, z, radius * 0.95, 0.45 * tiers);
    block(x, z, radius + 1.5);
    return t;
  };

  // --- terraces along the valley ---
  const place = placer(ctx);
  const beds = [];
  for (const [dx, z0, rad, tiers] of V.terraces) {
    const at = place(z0, dx, rad * 0.85);
    if (!at) continue;
    terrace(at.x, at.z, rad, tiers);
    beds.push(at);
  }

  // --- pattern pillars: hex columns standing like a histogram ---
  {
    const geo = new THREE.CylinderGeometry(0.85, 0.9, 1, 6);
    for (const [dx, z0, n] of V.pillars) {
      const items = [];
      for (let i = 0; i < n; i++) {
        const x = T.pathX(z0) + dx + i * 2.1;
        const zz = z0 + Math.sin(i * 0.7) * 1.2;
        if (!free(x, zz, 1)) continue;
        // heights follow a smooth distribution — a chart you can walk along
        const h = 1.4 + Math.exp(-Math.pow((i - n / 2) / (n * 0.3), 2)) * 5.6;
        items.push([x, H(x, zz) + h / 2, zz, h]);
        block(x, zz, 1.1);
        physics.addCylinder(x, H(x, zz), zz, 0.9, h);
      }
      if (!items.length) continue;
      const im = new THREE.InstancedMesh(geo, wax, items.length);
      const cap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 6), emissive(TEAL, 0.9), items.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3();
      items.forEach(([x, y, z, h], i) => {
        m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, 0, 0)), new THREE.Vector3(1, h, 1)); im.setMatrixAt(i, m4);
        m4.compose(v.set(x, y + h / 2 + 0.1, z), q.setFromEuler(e.set(0, 0, 0)), new THREE.Vector3(1, 1, 1)); cap.setMatrixAt(i, m4);
      });
      im.castShadow = im.receiveShadow = true;
      g.add(im, cap);
    }
  }

  // --- honeycomb trellises arching over the road ---
  {
    const barGeo = new THREE.BoxGeometry(0.22, 0.22, 1.5);
    for (const z of V.trellises) {
      const cx = T.pathX(z), y = H(cx, z);
      const arch = new THREE.Group();
      const bars = [], cells = [];
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 6.0, 6), wood);
        post.position.set(side * 5.0, 3.0, 0); post.castShadow = true; arch.add(post);
        physics.addCylinder(cx + side * 5.0, y, z, 0.3, 6);
      }
      // a lattice of hexagons across the span
      for (let i = -3; i <= 3; i++) {
        for (let k = 0; k < 2; k++) {
          const hx = i * 1.5 + (k ? 0.75 : 0), hy = 6.3 + k * 1.3;
          for (let e2 = 0; e2 < 6; e2++) {
            const a = (e2 / 6) * Math.PI * 2 + Math.PI / 6;
            const a2 = ((e2 + 1) / 6) * Math.PI * 2 + Math.PI / 6;
            const mx = hx + (Math.cos(a) + Math.cos(a2)) * 0.37;
            const my = hy + (Math.sin(a) + Math.sin(a2)) * 0.37;
            bars.push([mx, my, 0, a + Math.PI / 2]);
          }
          if (R() < 0.45) cells.push([hx, hy, 0]);
        }
      }
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
      const bim = new THREE.InstancedMesh(barGeo, wood, bars.length);
      bars.forEach(([bx, by, bz, rz], i) => { m4.compose(v.set(bx, by, bz), q.setFromEuler(e3.set(Math.PI / 2, 0, rz)), one); bim.setMatrixAt(i, m4); });
      bim.castShadow = true; arch.add(bim);
      if (cells.length) {
        const cim = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 6), emissive(HONEY, 0.8), cells.length);
        cells.forEach(([hx, hy], i) => { m4.compose(v.set(hx, hy, 0), q.setFromEuler(e3.set(Math.PI / 2, 0, 0)), one); cim.setMatrixAt(i, m4); });
        arch.add(cim);
      }
      const beam2 = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.34, 0.9), wood);
      beam2.position.y = 6.0; beam2.castShadow = true; arch.add(beam2);
      arch.position.set(cx, y, z);
      g.add(arch);
      block(cx, z, 5);
    }
  }

  // --- pollen lights drifting over the beds ---
  {
    const geo = new THREE.SphereGeometry(0.11, 6, 5);
    const mat = emissive(TEAL, 2.2);
    const n = low ? 24 : 54;
    const im = new THREE.InstancedMesh(geo, mat, n);
    const seeds = [];
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = 8 + R() * 36;
      seeds.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: 0, r: 1.4 + R() * 2.6, s: 0.3 + R() * 0.6, p: R() * 6.28 });
      seeds[i].y = H(seeds[i].x, seeds[i].z) + 1.4 + R() * 2.4;
    }
    const m4 = new THREE.Matrix4();
    ticks.push((t) => {
      seeds.forEach((s, i) => {
        const a = s.p + t * s.s;
        m4.makeTranslation(s.x + Math.cos(a) * s.r, s.y + Math.sin(t * 0.8 + s.p) * 0.5, s.z + Math.sin(a) * s.r);
        im.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true;
    });
    g.add(im);
  }

  // --- bee paths: light ribbons arcing between the terraces ---
  {
    const mat = cached('hv-path', () => new THREE.LineBasicMaterial({
      color: HONEY, transparent: true, opacity: 0.35, toneMapped: false }));
    const spots = beds.map(({ x, z }) => new THREE.Vector3(x, H(x, z) + 2, z));
    for (let i = 0; i + 1 < spots.length; i++) {
      const a = spots[i], c = spots[i + 1];
      const mid = a.clone().lerp(c, 0.5); mid.y += 7;
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(
        new THREE.QuadraticBezierCurve3(a, mid, c).getPoints(28)), mat);
      g.add(line);
      // a courier light running the arc
      const bee = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), emissive(HONEY, 2.4));
      g.add(bee);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, c), ph = R();
      ticks.push((t) => { bee.position.copy(curve.getPoint((t * 0.12 + ph) % 1)); });
    }
  }

  g.userData.tick = (t, dt, camera) => { for (const fn of ticks) fn(t, dt, camera); };
  return g;
}

/* ================================================================== */
/* Voltreach — the Network Citadel                                     */
/* Relay towers wired together by cables carrying packets of light, a   */
/* hub ring over the plaza, dish arrays and marker buoys in the lagoon. */
/* ================================================================== */
async function buildVoltreach(ctx) {
  const { H, low, physics, block, free, T } = ctx;
  const g = new THREE.Group(); g.name = 'realm-voltreach';
  const R = rng(ctx.seed + 67);
  const ticks = [];
  const place = placer(ctx);

  const CYAN = '#03BEF1', GLOW = '#3CF0FA', EMBER = '#F07E3D';
  const V = variantFor('voltreach', ctx.index);

  const hull = stoneMat('#22384E', 0.85), steel = metalMat('#6E7E90', 0.4);

  // --- node pylons: short masts that terminate the cable network ---
  const nodes = [];
  {
    for (let i = 0; i < (low ? 4 : V.nodes); i++) {
      const a = R() * Math.PI * 2, d = 16 + R() * 30;
      const at = free(Math.cos(a) * d, Math.sin(a) * d, 2.4)
        ? { x: Math.cos(a) * d, z: Math.sin(a) * d } : null;
      if (!at) continue;
      const { x, z } = at, y = H(x, z);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 1.0, 8), hull);
      base.position.set(x, y + 0.5, z); base.castShadow = base.receiveShadow = true; g.add(base);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 7.2, 6), steel);
      mast.position.set(x, y + 4.4, z); mast.castShadow = true; g.add(mast);
      for (let k = 0; k < 3; k++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62 - k * 0.1, 0.07, 5, 16), emissive(CYAN, 1.3));
        ring.position.set(x, y + 3.2 + k * 1.6, z); ring.rotation.x = Math.PI / 2; g.add(ring);
        const ph = R() * 6.28;
        ticks.push((t) => { ring.scale.setScalar(1 + Math.sin(t * 2 + ph + k) * 0.08); });
      }
      const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.55), emissive(GLOW, 1.6));
      head.position.set(x, y + 8.4, z); g.add(head);
      ticks.push((t) => { head.rotation.y = t * 0.7; });
      nodes.push(new THREE.Vector3(x, y + 8.4, z));
      physics.addCylinder(x, y, z, 1.4, 8);
      block(x, z, 2.6);
    }
  }

  // --- the cable network: catenaries between nodes, packets running the wires ---
  {
    const cableMat = cached('vr-cable', () => new THREE.LineBasicMaterial({
      color: '#4E6880', transparent: true, opacity: 0.8 }));
    const packetGeo = new THREE.SphereGeometry(0.22, 7, 6);
    const packetMat = emissive(GLOW, 2.6);
    const links = [];
    // link every node to its two nearest neighbours — a mesh network, not a chain
    for (let i = 0; i < nodes.length; i++) {
      const order = nodes.map((n, j) => [j, n.distanceTo(nodes[i])]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]);
      for (const [j] of order.slice(0, 2)) if (i < j || !links.some(([p, q]) => p === j && q === i)) links.push([i, j]);
    }
    const seen = new Set();
    for (const [i, j] of links) {
      const k = Math.min(i, j) + ':' + Math.max(i, j);
      if (seen.has(k)) continue; seen.add(k);
      const a = nodes[i], c = nodes[j];
      const mid = a.clone().lerp(c, 0.5); mid.y -= a.distanceTo(c) * 0.16;   // sag
      const curve = new THREE.QuadraticBezierCurve3(a, mid, c);
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(18)), cableMat));
      const packet = new THREE.Mesh(packetGeo, packetMat);
      g.add(packet);
      const ph = R(), sp = 0.1 + R() * 0.1, dir = R() < 0.5 ? 1 : -1;
      ticks.push((t) => {
        const u = ((t * sp + ph) % 1);
        packet.position.copy(curve.getPoint(dir > 0 ? u : 1 - u));
      });
    }
  }

  // --- the hub ring: a broken torus of segments turning over the plaza ---
  if (V.hub) {
    const hub = new THREE.Group();
    const seg = new THREE.BoxGeometry(2.6, 0.5, 1.1);
    const n = 10;
    const parts = [];
    for (let i = 0; i < n; i++) {
      if (i % 4 === 3) continue;                         // gaps: the ring is never closed
      const m = new THREE.Mesh(seg, hull);
      const a = (i / n) * Math.PI * 2;
      m.position.set(Math.cos(a) * V.hub, 0, Math.sin(a) * V.hub);
      m.rotation.y = -a; m.castShadow = true; hub.add(m);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.3), emissive(CYAN, 1.5));
      lamp.position.set(Math.cos(a) * V.hub, -0.3, Math.sin(a) * V.hub);
      lamp.rotation.y = -a; hub.add(lamp);
      parts.push(m);
    }
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 1), emissive(GLOW, 0.9));
    hub.add(core);
    const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(2.9, 1),
      new THREE.MeshBasicMaterial({ color: CYAN, wireframe: true, transparent: true, opacity: 0.4, toneMapped: false }));
    hub.add(cage);
    // spokes from the core out to the ring
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(V.hub, 0.12, 0.12), steel);
      spoke.position.set(Math.cos(a) * V.hub / 2, 0, Math.sin(a) * V.hub / 2);
      spoke.rotation.y = -a; hub.add(spoke);
    }
    hub.position.set(0, H(0, -2) + 14, -2);
    g.add(hub);
    const light = new THREE.PointLight(CYAN, 34, 50, 2); hub.add(light);
    ticks.push((t) => {
      hub.rotation.y = t * 0.1; core.rotation.x = t * 0.2; cage.rotation.y = -t * 0.25;
      light.intensity = 28 + Math.sin(t * 1.1) * 7;
    });
  }

  // --- dish arrays: ground stations pointed at the sky ---
  {
    for (let i = 0; i < (low ? 2 : V.dishes); i++) {
      const at = place(V.dishZ[i % V.dishZ.length], (i % 2 ? 1 : -1) * (13 + R() * 10), 3);
      if (!at) continue;
      const { x, z } = at, y = H(x, z);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.5, 8), hull);
      pad.position.set(x, y + 0.25, z); pad.receiveShadow = true; g.add(pad);
      const pivot = new THREE.Object3D(); pivot.position.set(x, y + 1.8, z); g.add(pivot);
      const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.5, 2.6, 6), steel);
      mount.position.set(x, y + 1.3, z); mount.castShadow = true; g.add(mount);
      const d = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 0.6, 1.0, 14, 1, true), steel);
      d.rotation.x = Math.PI / 2 - 0.5; d.position.set(0, 1.1, 0); d.castShadow = true;
      const face = new THREE.Mesh(new THREE.CircleGeometry(2.3, 14), emissive(CYAN, 0.45));
      face.rotation.x = Math.PI / 2 - 0.5 + Math.PI; face.position.set(0, 1.35, 0.3);
      pivot.add(d, face);
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.2, 5), steel);
      horn.rotation.x = Math.PI / 2 - 0.5; horn.position.set(0, 1.6, 0.6); pivot.add(horn);
      const ph = R() * 6.28;
      ticks.push((t) => { pivot.rotation.y = Math.sin(t * 0.14 + ph) * 1.1; });
      physics.addCylinder(x, y, z, 2.6, 3);
      block(x, z, 3.4);
    }
  }

  // --- marker buoys blinking out in the water ---
  {
    const B = ctx.biome === 'lagoon' ? 0.45 : null;
    if (B !== null) {
      const buoyGeo = new THREE.ConeGeometry(0.55, 1.8, 7);
      const lampGeo = new THREE.SphereGeometry(0.26, 7, 6);
      for (let i = 0; i < (low ? 5 : 12); i++) {
        const a = R() * Math.PI * 2, d = 34 + R() * 26;
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (H(x, z) > B - 0.1) continue;                 // only where there is water
        const body = new THREE.Mesh(buoyGeo, i % 3 === 0 ? emissive(EMBER, 0.5) : hull);
        body.position.set(x, B + 0.6, z); g.add(body);
        const lamp = new THREE.Mesh(lampGeo, emissive(i % 3 === 0 ? EMBER : GLOW, 2.2));
        lamp.position.set(x, B + 1.6, z); g.add(lamp);
        const ph = R() * 6.28;
        ticks.push((t) => {
          const bob = Math.sin(t * 1.1 + ph) * 0.18;
          body.position.y = B + 0.6 + bob; lamp.position.y = B + 1.6 + bob;
          lamp.scale.setScalar(0.7 + Math.pow(Math.max(0, Math.sin(t * 1.6 + ph)), 6) * 0.8);
        });
      }
    }
  }

  // --- cable ducts along the road, with a status light every few metres ---
  {
    const duct = new THREE.BoxGeometry(0.9, 0.3, 2.4);
    const lampGeo = new THREE.BoxGeometry(0.34, 0.1, 0.34);
    const ducts = [], lamps = [];
    for (const side of [-1, 1]) {
      for (let z = 28; z > -42; z -= 2.4) {
        const x = T.pathX(z) + side * 4.0;
        ducts.push([x, H(x, z) + 0.12, z]);
        if ((Math.round(z) / 2.4) % 3 === 0) lamps.push([x, H(x, z) + 0.3, z]);
      }
    }
    const m4 = new THREE.Matrix4();
    const dim = new THREE.InstancedMesh(duct, hull, ducts.length);
    ducts.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); dim.setMatrixAt(i, m4); });
    dim.receiveShadow = true; g.add(dim);
    if (lamps.length) {
      const lim = new THREE.InstancedMesh(lampGeo, emissive(GLOW, 1.8), lamps.length);
      lamps.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); lim.setMatrixAt(i, m4); });
      g.add(lim);
    }
  }

  g.userData.tick = (t, dt, camera) => { for (const fn of ticks) fn(t, dt, camera); };
  return g;
}

/* ==================================================================
   Realm architecture.

   A realm listed here replaces the medieval village kit entirely: its
   districts get buildings built by realmBuilding() instead of
   kitHouse(), because a timber cottage cannot read as a Cognitive
   Citadel no matter how it is tinted. district.js asks hasRealmArch()
   and skips the kit loop when it is true.
   ================================================================== */
const ARCH = {
  /** Cognara: a luminous crystal hall — faceted tower, glowing bands, floating cap. */
  cognara({ W, D, F, seed }) {
    const r = rng(seed);
    const g = new THREE.Group();
    const shellMat = stoneMat('#2A2444', 0.55);
    const hw = Math.max(W, D) * 0.34, ht = 5 + F * 3.6;
    // faceted body
    const body = new THREE.Mesh(new THREE.CylinderGeometry(hw * 0.78, hw, ht, 6), shellMat);
    body.position.y = ht / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    // glowing bands between floors
    for (let i = 1; i <= F; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(hw * 0.9, 0.07, 6, 20), emissive('#C06AF0', 1.1));
      band.position.y = (ht / (F + 1)) * i; band.rotation.x = Math.PI / 2; g.add(band);
    }
    // window slits — small and per-floor. Full-height bars at this emissive strength
    // read as glowing slabs rather than windows.
    for (let f = 0; f < F; f++) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + f * 0.26;
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.34), emissive('#F0A0FF', 1.2));
        w.position.set(Math.cos(a) * hw * 0.84, 2.2 + f * 3.0, Math.sin(a) * hw * 0.84);
        w.rotation.y = -a; g.add(w);
      }
    }
    // crystal roof
    const cap = new THREE.Mesh(new THREE.ConeGeometry(hw * 0.92, 3.8 + r() * 1.8, 6), emissive('#7A18C8', 0.55));
    cap.position.y = ht + 1.7; cap.castShadow = true; g.add(cap);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), emissive('#F096F0', 1.8));
    tip.position.y = ht + 4.1; g.add(tip);
    return { group: g, hw, hd: hw, height: ht };
  },

  /** Aegis Hold: a blockhouse — battered stone, arrow slits, battlements, a banner. */
  aegis({ W, D, F, seed }) {
    const r = rng(seed);
    const g = new THREE.Group();
    const wall = stoneMat('#383A44', 0.92), trim = stoneMat('#4C4F5A', 0.85);
    const hw = W * 0.5 + 0.4, hd = D * 0.5 + 0.4, ht = 3.6 + F * 2.9;
    // battered base, then the shaft
    const base = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.2, 1.1, hd * 2.2), trim);
    base.position.y = 0.55; base.receiveShadow = true; g.add(base);
    const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, ht, hd * 2), wall);
    body.position.y = 1.1 + ht / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    // arrow slits, warded
    for (let f = 0; f < F; f++) {
      for (const [nx, nz, w, d] of [[0, 1, hw, hd], [0, -1, hw, hd], [1, 0, hd, hw], [-1, 0, hd, hw]]) {
        for (const k of [-0.45, 0.45]) {
          const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.16), emissive('#E14648', 0.55));
          s.position.set(nx ? nx * (hw + 0.02) : w * 2 * k * 0.5, 2.3 + f * 2.7, nz ? nz * (hd + 0.02) : d * 2 * k * 0.5);
          if (nx) s.position.z = hd * 2 * k * 0.5; else s.position.x = hw * 2 * k * 0.5;
          g.add(s);
        }
      }
    }
    // machicolated band + battlements
    const band = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.3, 0.6, hd * 2.3), trim);
    band.position.y = 1.1 + ht + 0.3; band.castShadow = true; g.add(band);
    const topY = 1.1 + ht + 0.6;
    const mer = new THREE.BoxGeometry(0.8, 0.9, 0.8);
    const spots = [];
    for (let i = -Math.floor(hw); i <= Math.floor(hw); i += 1.4) { spots.push([i, hd * 1.08], [i, -hd * 1.08]); }
    for (let i = -Math.floor(hd); i <= Math.floor(hd); i += 1.4) { spots.push([hw * 1.08, i], [-hw * 1.08, i]); }
    const im = new THREE.InstancedMesh(mer, wall, spots.length);
    const m4 = new THREE.Matrix4();
    spots.forEach(([x, z], i) => { m4.makeTranslation(x, topY + 0.45, z); im.setMatrixAt(i, m4); });
    im.castShadow = true; g.add(im);
    // a crimson banner down one wall, and a watch brazier on the roof
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.42, ht * 0.5),
      cached('arch-aeg-banner', () => new THREE.MeshStandardMaterial({ color: '#79191E', roughness: 0.9, side: THREE.DoubleSide })));
    banner.position.set(hw * 0.44, 1.1 + ht * 0.66, hd + 0.03); g.add(banner);
    const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.26, 0.6, 8), trim);
    brazier.position.set(hw * 0.6, topY + 0.3, hd * 0.6); g.add(brazier);
    const fire = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), emissive('#FA7864', 2.2 + r() * 0.6));
    fire.position.set(hw * 0.6, topY + 0.75, hd * 0.6); g.add(fire);
    return { group: g, hw, hd, height: ht };
  },

  /** Voltreach: a node station — a drum on stilts, panel windows, a dish and an aerial. */
  voltreach({ W, D, F, seed }) {
    const r = rng(seed);
    const g = new THREE.Group();
    const hull = stoneMat('#22384E', 0.85), steel = metalMat('#6E7E90', 0.4);
    const rad = Math.max(W, D) * 0.44, ht = 3.2 + F * 2.4;
    // stilts and deck — these stations stand in the shallows
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 2.6, 6), steel);
      leg.position.set(Math.cos(a) * rad * 0.82, -0.6, Math.sin(a) * rad * 0.82);
      leg.castShadow = true; g.add(leg);
    }
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.18, rad * 1.14, 0.42, 10), hull);
    deck.position.y = 0.7; deck.receiveShadow = deck.castShadow = true; g.add(deck);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.92, rad, ht, 10), hull);
    body.position.y = 0.9 + ht / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    // panel windows in bands, and a lit band between floors
    const panelGeo = new THREE.BoxGeometry(0.9, 0.8, 0.16);
    const panels = [];
    for (let f = 0; f < Math.max(1, F); f++) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + (f % 2 ? Math.PI / 8 : 0);
        panels.push([Math.cos(a) * rad * 0.97, 1.9 + f * 2.3, Math.sin(a) * rad * 0.97, -a]);
      }
    }
    const pim = new THREE.InstancedMesh(panelGeo, emissive('#03BEF1', 0.6), panels.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    panels.forEach(([x, y, z, ry], i) => { m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry + Math.PI / 2, 0)), one); pim.setMatrixAt(i, m4); });
    g.add(pim);
    const band = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.02, 0.09, 5, 20), emissive('#3CF0FA', 1.1));
    band.rotation.x = Math.PI / 2; band.position.y = 0.9 + ht * 0.52; g.add(band);
    // roof deck, rail, dish and aerial
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.14, rad * 1.14, 0.3, 10), hull);
    roof.position.y = 0.9 + ht + 0.15; roof.castShadow = true; g.add(roof);
    const rail = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.08, 0.05, 5, 20), steel);
    rail.rotation.x = Math.PI / 2; rail.position.y = 0.9 + ht + 0.9; g.add(rail);
    const mount = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.2, 6), steel);
    mount.position.set(rad * 0.4, 0.9 + ht + 0.75, 0); g.add(mount);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.3, 0.5, 12, 1, true), steel);
    dish.rotation.set(Math.PI / 2 - 0.6, 0, 0); dish.position.set(rad * 0.4, 0.9 + ht + 1.6, 0);
    dish.castShadow = true; g.add(dish);
    const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.4, 5), steel);
    aerial.position.set(-rad * 0.4, 0.9 + ht + 2.0, 0); g.add(aerial);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), emissive('#F07E3D', 2 + r() * 0.6));
    tip.position.set(-rad * 0.4, 0.9 + ht + 3.8, 0); g.add(tip);
    return { group: g, hw: rad, hd: rad, height: ht };
  },

  /** Honeyvale: a garden pavilion — a hex drum of comb under a tiered roof, on a planter. */
  honeyvale({ W, D, F, seed }) {
    const r = rng(seed);
    const g = new THREE.Group();
    const wax = stoneMat('#D8A040', 0.75), wood = stoneMat('#51401F', 0.9);
    const soil = stoneMat('#6E5A32', 0.95), leaf = stoneMat('#3E9A74', 0.85);
    const rad = Math.max(W, D) * 0.46, ht = 3.0 + F * 2.4;
    // planter base the pavilion grows out of
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.35, rad * 1.4, 0.8, 6), wax);
    bed.position.y = 0.4; bed.receiveShadow = true; g.add(bed);
    const dirt = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.26, rad * 1.26, 0.8, 6), soil);
    dirt.position.y = 0.5; g.add(dirt);
    // comb drum
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.9, rad, ht, 6), wax);
    body.position.y = 0.8 + ht / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    // hex cell windows, two rows, offset like real comb
    const cellGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.3, 6);
    const cells = [];
    for (let row = 0; row < Math.max(2, F); row++) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + (row % 2 ? Math.PI / 6 : 0);
        cells.push([Math.cos(a) * rad * 0.95, 1.6 + row * 2.1, Math.sin(a) * rad * 0.95, a]);
      }
    }
    const cim = new THREE.InstancedMesh(cellGeo, emissive('#FBBE5A', 0.45), cells.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    cells.forEach(([cx, cy, cz, a], i) => { m4.compose(v.set(cx, cy, cz), q.setFromEuler(e.set(Math.PI / 2, 0, -a + Math.PI / 2)), one); cim.setMatrixAt(i, m4); });
    g.add(cim);
    // tiered roof: two hex cones with a gallery between them
    const eaves = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.26, rad * 1.26, 0.22, 6), wood);
    eaves.position.y = 0.8 + ht; eaves.castShadow = true; g.add(eaves);
    const roof1 = new THREE.Mesh(new THREE.ConeGeometry(rad * 1.22, ht * 0.5, 6), wax);
    roof1.position.y = 0.8 + ht + ht * 0.25 + 0.1; roof1.castShadow = true; g.add(roof1);
    const roof2 = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.82, ht * 0.5, 6), wax);
    roof2.position.y = roof1.position.y + ht * 0.4; roof2.castShadow = true; g.add(roof2);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.9, 6), emissive('#64F0DC', 1.2 + r() * 0.5));
    finial.position.y = roof2.position.y + ht * 0.3 + 0.4; g.add(finial);
    // a climbing vine up one face
    const vineGeo = new THREE.SphereGeometry(0.3, 6, 5);
    const vim = new THREE.InstancedMesh(vineGeo, leaf, 9);
    for (let i = 0; i < 9; i++) { m4.makeTranslation(rad * 0.98 + (i % 2) * 0.12, 0.9 + i * 0.6, (i % 3 - 1) * 0.3); vim.setMatrixAt(i, m4); }
    g.add(vim);
    return { group: g, hw: rad, hd: rad, height: ht };
  },

  /** Axiom: a scholar's hall — limestone, a colonnade, arched windows, a gilded cupola. */
  axiom({ W, D, F, seed }) {
    const r = rng(seed);
    const g = new THREE.Group();
    const stone = stoneMat('#C9B98E', 0.88), pale = stoneMat('#E0D3AC', 0.8);
    const gold = cached('ax-gold', () => new THREE.MeshStandardMaterial({ color: '#FAC86B', roughness: 0.3, metalness: 0.75 }));
    const hw = W * 0.5 + 0.4, hd = D * 0.5 + 0.4, ht = 4.2 + F * 3.0;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.3, 0.7, hd * 2.3), pale);
    plinth.position.y = 0.35; plinth.receiveShadow = true; g.add(plinth);
    const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, ht, hd * 2), stone);
    body.position.y = 0.7 + ht / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    // a colonnade across the road face
    const cols = Math.max(3, Math.round(hw));
    const colGeo = new THREE.CylinderGeometry(0.26, 0.3, ht * 0.78, 10);
    const cim = new THREE.InstancedMesh(colGeo, pale, cols);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < cols; i++) {
      m4.makeTranslation((i / (cols - 1) - 0.5) * hw * 1.8, 0.7 + ht * 0.39, hd + 0.75);
      cim.setMatrixAt(i, m4);
    }
    cim.castShadow = true; g.add(cim);
    const porch = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.1, 0.4, 2.0), pale);
    porch.position.set(0, 0.7 + ht * 0.78, hd + 0.75); porch.castShadow = true; g.add(porch);
    // arched windows, warm from the reading lamps inside
    for (let f = 0; f < F; f++) {
      for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        for (const k of [-0.5, 0.5]) {
          const w = new THREE.Mesh(new THREE.BoxGeometry(nx ? 0.2 : 0.9, 1.6, nx ? 0.9 : 0.2), emissive('#FFE0A0', 0.5));
          w.position.set(nx ? nx * (hw + 0.02) : hw * 2 * k * 0.5, 2.3 + f * 3.0, nz ? nz * (hd + 0.02) : hd * 2 * k * 0.5);
          g.add(w);
        }
      }
    }
    // cornice, low pitched roof and a gilded cupola
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.2, 0.4, hd * 2.2), pale);
    cornice.position.y = 0.7 + ht + 0.2; cornice.castShadow = true; g.add(cornice);
    const band = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.24, 0.14, hd * 2.24), gold);
    cornice.add(band); band.position.y = 0.3;
    const rise = hd * 0.5, pitch = Math.atan2(rise, hd);
    for (const sz of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.1, 0.24, hd / Math.cos(pitch) + 0.4), stone);
      slope.position.set(0, 0.7 + ht + 0.4 + rise / 2, sz * hd * 0.5);
      slope.rotation.x = -sz * pitch; slope.castShadow = true; g.add(slope);
    }
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(hw * 0.32, hw * 0.32, 1.2, 10), pale);
    drum.position.y = 0.7 + ht + 0.4 + rise + 0.5; drum.castShadow = true; g.add(drum);
    const cupola = new THREE.Mesh(new THREE.SphereGeometry(hw * 0.34, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), gold);
    cupola.position.y = drum.position.y + 0.6; g.add(cupola);
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), emissive('#F0D246', 1.4 + r() * 0.5));
    finial.position.y = cupola.position.y + hw * 0.34 + 0.3; g.add(finial);
    return { group: g, hw, hd, height: ht };
  },

  /** Forgehaven: a workshop — brick shell, steel roof, a glowing furnace door, a flue. */
  forgehaven({ W, D, F, seed }) {
    const r = rng(seed);
    const g = new THREE.Group();
    const brick = stoneMat('#303A52', 0.9), steel = metalMat('#5C6880', 0.45), copper = metalMat('#A9742F', 0.5);
    const hw = W * 0.5 + 0.4, hd = D * 0.5 + 0.4, ht = 3.4 + F * 2.6;
    const body = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, ht, hd * 2), brick);
    body.position.y = ht / 2; body.castShadow = body.receiveShadow = true; g.add(body);
    // a pitched sheet-steel roof: two slopes meeting on a ridge along the long axis
    const rise = hd * 0.62, pitch = Math.atan2(rise, hd);
    for (const sz of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.18, 0.26, hd / Math.cos(pitch) + 0.5), steel);
      slope.position.set(0, ht + rise / 2, sz * hd * 0.5);
      slope.rotation.x = -sz * pitch;
      slope.castShadow = true; g.add(slope);
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.2, 0.26, 0.4), copper);
    ridge.position.y = ht + rise; g.add(ridge);
    // gable ends: a triangle of brick closing each end of the ridge
    const tri = new THREE.Shape();
    tri.moveTo(-hd, 0); tri.lineTo(hd, 0); tri.lineTo(0, rise); tri.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.3, bevelEnabled: false });
    gableGeo.translate(0, 0, -0.15);
    for (const sx of [-1, 1]) {
      const gable = new THREE.Mesh(gableGeo, brick);
      gable.rotation.y = Math.PI / 2;
      gable.position.set(sx * hw, ht, 0); gable.castShadow = true; g.add(gable);
    }
    // furnace door: a tall arch of molten light on the road side
    const door = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.62, ht * 0.46, 0.3), emissive('#D97A1E', 0.5));
    door.position.set(0, ht * 0.32, hd + 0.08); g.add(door);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.0, 0.36, 0.5), steel);
    lintel.position.set(0, ht * 0.62, hd + 0.12); g.add(lintel);
    // shuttered windows and a band of rivets
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 0.18), emissive('#64E6F0', 0.7));
      w.position.set(sx * hw * 0.62, ht * 0.74, hd + 0.04); g.add(w);
    }
    const band = new THREE.Mesh(new THREE.BoxGeometry(hw * 2.06, 0.22, hd * 2.06), copper);
    band.position.y = ht * 0.5; g.add(band);
    // flue stack with an ember cap
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, ht * 0.9 + 2, 6), brick);
    flue.position.set(hw * 0.52, ht + hd * 0.4 + (ht * 0.9 + 2) / 2 - 0.6, -hd * 0.45);
    flue.castShadow = true; g.add(flue);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.4, 6), steel);
    cap.position.set(hw * 0.52, flue.position.y + (ht * 0.9 + 2) / 2 + 0.2, -hd * 0.45); g.add(cap);
    const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 6), emissive('#FAA93E', 2 + r() * 0.8));
    ember.position.set(hw * 0.52, cap.position.y + 0.26, -hd * 0.45); g.add(ember);
    return { group: g, hw, hd, height: ht };
  },
};

/* ==================================================================
   Per-district time of day.

   Districts of one realm share its palette but not its hour, so the
   second chapter of a course does not look like a re-run of the first.
   Values are deltas on top of REAL[biome] in biomes.js.
   ================================================================== */
const MOODS = {
  cognara: [
    {},                                                                   // violet dusk (the realm's base hour)
    { sky: { elevation: 3, azimuth: 288, turbidity: 5.4 }, exposure: 0.93, fog: ['#2A1A4E', 0.0104] },  // deep night
    { sky: { elevation: 14, azimuth: 206, rayleigh: 2.6 }, exposure: 1.08, fog: ['#4A3178', 0.0082] },  // first light
  ],
  aegis: [
    {},                                                                   // overcast watch (base hour)
    { sky: { elevation: 4, azimuth: 96, turbidity: 9, tint: '#A48A94', exposure: 0.42 }, exposure: 1.08, fog: ['#2E222A', 0.0072] },  // storm night
    { sky: { elevation: 15, azimuth: 150, turbidity: 5, tint: '#D8BCB2' }, exposure: 1.06, fog: ['#4C4048', 0.0076] }, // cold morning
  ],
  forgehaven: [
    {},                                                                   // forge dusk (base hour)
    { sky: { elevation: 2, azimuth: 330, turbidity: 7, tint: '#6E86BC', exposure: 0.3 }, exposure: 1.06, fog: ['#141E36', 0.0082] },  // night shift
    { sky: { elevation: 19, azimuth: 86, turbidity: 4, tint: '#A8BCDC', exposure: 0.46 }, exposure: 1.0, fog: ['#2A3C58', 0.0056] },  // cold-start morning
  ],
  axiom: [
    {},                                                                   // long parchment afternoon (base hour)
    { sky: { elevation: 6, azimuth: 262, turbidity: 6, tint: '#E0A878', exposure: 0.34 }, exposure: 1.04, fog: ['#6E5438', 0.0052] },  // lamplit evening
    { sky: { elevation: 34, azimuth: 110, turbidity: 3, tint: '#E8E2C8', exposure: 0.44 }, exposure: 0.98, fog: ['#C6C2A0', 0.0028] }, // pale study morning
  ],
  honeyvale: [
    {},                                                                   // high clear day (base hour)
    { sky: { elevation: 15, azimuth: 96, turbidity: 3.4, tint: '#D8E4B8', exposure: 0.38 }, exposure: 1.0, fog: ['#B2CE9E', 0.0042] },  // honey morning
    { sky: { elevation: 6, azimuth: 252, turbidity: 5, tint: '#D8C090', exposure: 0.3 }, exposure: 1.04, fog: ['#8A9A7A', 0.005] },     // lantern dusk
  ],
  voltreach: [
    {},                                                                   // clear signal day (base hour)
    { sky: { elevation: 3, azimuth: 298, turbidity: 4, tint: '#4E80B8', exposure: 0.22 }, exposure: 1.1, fog: ['#123A54', 0.0056] },  // night traffic
    { sky: { elevation: 11, azimuth: 92, turbidity: 5, tint: '#C8A890', exposure: 0.3 }, exposure: 1.0, fog: ['#6E6E78', 0.0044] },   // orange dawn
  ],
};

/** Time-of-day override for one district, or null for the realm's default hour. */
export function realmMood(key, index) {
  const list = MOODS[key];
  return list ? list[index % list.length] : null;
}

const BUILDERS = {
  cognara: buildCognara, aegis: buildAegis, forgehaven: buildForgehaven,
  axiom: buildAxiom, honeyvale: buildHoneyvale, voltreach: buildVoltreach,
};

/** Does this realm replace the village kit with its own architecture? */
export const hasRealmArch = (key) => !!ARCH[key];

/** One realm building. Mirrors kitHouse()'s return shape: { group, hw, hd }. */
export function realmBuilding(realmKey, opts) {
  return ARCH[realmKey](opts);
}

/**
 * Dress a district in its realm's world.
 * @returns {Promise<THREE.Group|null>} group with an optional userData.tick
 */
export async function buildRealm(realmKey, ctx) {
  const fn = BUILDERS[realmKey];
  if (!fn) return null;
  try {
    return await fn(ctx);
  } catch (e) {
    console.warn('[realm] world build failed for', realmKey, e);
    return null;
  }
}

export const hasRealmWorld = (key) => !!BUILDERS[key];
