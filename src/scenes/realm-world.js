import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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

/** A faceted floating island slab, used by several realms. */
export function floatingSlab(radius, depth, mat, sides = 9) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.96, depth, sides), mat);
  top.castShadow = top.receiveShadow = true; g.add(top);
  const keel = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.94, radius * 1.5, sides), mat);
  keel.position.y = -depth / 2 - radius * 0.75; keel.rotation.x = Math.PI; keel.castShadow = true; g.add(keel);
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

  // Each district of the realm gets a different citadel layout: where the spires stand,
  // how high the neural orb hangs, how much of the sky is taken by floating ground.
  // Spire x is an offset from the road, not a world x, so a winding path cannot push a
  // landmark into the verge (or out of the district) from one chapter to the next.
  const V = [
    { spires: [[-30, -17, 1.15], [-26, 14, 0.95], [22, -28, 0.8]], orb: [0, 17, -2], orbR: 1, slabs: 8, falls: 6, pylon: 11 },
    { spires: [[-24, -24, 1.0], [-36, 10, 0.85], [20, 12, 1.1], [-34, -34, 0.7]], orb: [-14, 23, -18], orbR: 0.72, slabs: 11, falls: 8, pylon: 9 },
    { spires: [[-34, 16, 1.3], [-16, -18, 0.9], [26, -32, 0.85]], orb: [10, 13, -26], orbR: 1.25, slabs: 5, falls: 4, pylon: 14 },
  ][(ctx.index ?? 0) % 3];

  /** Nearest clear spot to (x,z), walking outwards from the road. null if there is none. */
  const place = (z, dx, r) => {
    const dir = Math.sign(dx) || 1;
    for (let k = 0; k < 7; k++) {
      const x = ctx.T.pathX(z) + dx + dir * k * 3.5;
      if (Math.abs(x) < 78 && free(x, z, r)) return x;
    }
    return null;
  };

  // --- hero spires, modelled in Blender ---
  // Tested against the spire's own footprint, not its silhouette: these are the district's
  // landmarks, so the scatter moves for them (block() below) rather than the reverse.
  const spire = await realmModel('cognara-spire');
  let spires = 0;
  if (spire) {
    // The model ships geometry only; its Blender materials are placeholders, so the realm
    // shading is applied here once (the clones below share these materials).
    if (!spire.userData.realmShaded) {
      const SHADE = {
        Cognara_Stone: () => stoneMat('#33265C', 0.8),
        Cognara_Trim: () => emissive('#9B5AE0', 0.45),
        // a crystal, not a lamp: saturated body, just enough emission to stay lit at night
        Cognara_Crystal: () => cached('cog-crystal', () => new THREE.MeshStandardMaterial({
          color: '#5E22A8', emissive: '#A451E8', emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.1 })),
      };
      spire.traverse((o) => { const f = o.isMesh && SHADE[o.material?.name]; if (f) o.material = f(); });
      spire.userData.realmShaded = true;
    }
    for (const [dx, z, s] of V.spires) {
      const x = place(z, dx, 3 * s);
      if (x === null) continue;
      spires++;
      const m = spire.clone(true);
      m.position.set(x, H(x, z) - 1.2, z);
      m.scale.setScalar(s);
      m.rotation.y = R() * Math.PI * 2;
      g.add(m);
      physics.addCylinder(x, H(x, z), z, 5 * s, 8);
      block(x, z, 7 * s);
      // a slow orbit on the rings sells the "luminous, futuristic" read
      ticks.push((t) => { m.rotation.y += 0.0012; });
    }
    if (!spires) console.warn('[realm] cognara: no room for a spire in this district');
  }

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
};

/** Time-of-day override for one district, or null for the realm's default hour. */
export function realmMood(key, index) {
  const list = MOODS[key];
  return list ? list[index % list.length] : null;
}

const BUILDERS = { cognara: buildCognara };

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
