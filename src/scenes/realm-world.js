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
export const placer = (ctx) => (z, dx, r) => {
  const dir = Math.sign(dx) || 1;
  for (let k = 0; k < 7; k++) {
    const x = ctx.T.pathX(z) + dx + dir * k * 3.5;
    if (Math.abs(x) < 78 && ctx.free(x, z, r)) return x;
  }
  return null;
};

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

  const place = placer(ctx);

  // --- hero spires, modelled in Blender ---
  // Tested against the spire's own footprint, not its silhouette: these are the district's
  // landmarks, so the scatter moves for them (block() below) rather than the reverse.
  const spire = shadeModel(await realmModel('cognara-spire'), {
    Cognara_Stone: () => stoneMat('#33265C', 0.8),
    Cognara_Trim: () => emissive('#9B5AE0', 0.45),
    // a crystal, not a lamp: saturated body, just enough emission to stay lit at night
    Cognara_Crystal: () => cached('cog-crystal', () => new THREE.MeshStandardMaterial({
      color: '#5E22A8', emissive: '#A451E8', emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.1 })),
  });
  let spires = 0;
  if (spire) {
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

  const V = [
    // open ward: two bastions flanking the road, one long rampart behind the plaza
    { bastions: [[-28, -14, 0.8], [26, 16, 0.65]], wall: { a0: 2.5, a1: 4.4, r: 46 }, gates: 2, beacons: 5, dome: 1 },
    // inner keep: three bastions, a near-closed ring of wall, more checkpoints
    { bastions: [[-22, -26, 0.95], [24, -6, 0.7], [-30, 18, 0.6]], wall: { a0: 1.6, a1: 5.2, r: 40 }, gates: 3, beacons: 6, dome: 1.25 },
    // outer watch: one huge bastion, a broken wall, the dome down for repair
    { bastions: [[-26, 6, 1.15]], wall: { a0: 3.3, a1: 4.6, r: 52 }, gates: 1, beacons: 4, dome: 0 },
  ][(ctx.index ?? 0) % 3];

  // --- bastion watchtowers, modelled in Blender ---
  const bastion = shadeModel(await realmModel('aegis-bastion'), {
    Aegis_Stone: () => stoneMat('#2E3038', 0.9),
    Aegis_Trim: () => cached('aeg-trim', () => new THREE.MeshStandardMaterial({
      color: '#8E95A0', roughness: 0.38, metalness: 0.8 })),
    Aegis_Ward: () => emissive(CRIMSON, 1.1),
    Aegis_Banner: () => cached('aeg-banner', () => new THREE.MeshStandardMaterial({
      color: '#8E1F24', roughness: 0.85, side: THREE.DoubleSide })),
  });
  let built = 0;
  if (bastion) {
    for (const [dx, z, s] of V.bastions) {
      const x = place(z, dx, 7 * s);
      if (x === null) continue;
      built++;
      const m = bastion.clone(true);
      m.position.set(x, H(x, z) - 0.8, z);
      m.scale.setScalar(s);
      m.rotation.y = Math.atan2(-x, -z) + (R() - 0.5) * 0.4;   // gate faces the plaza
      g.add(m);
      physics.addCylinder(x, H(x, z), z, 8 * s, 20);
      block(x, z, 10 * s);
    }
    if (!built) console.warn('[realm] aegis: no room for a bastion in this district');
  }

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
};

/** Time-of-day override for one district, or null for the realm's default hour. */
export function realmMood(key, index) {
  const list = MOODS[key];
  return list ? list[index % list.length] : null;
}

const BUILDERS = { cognara: buildCognara, aegis: buildAegis };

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
