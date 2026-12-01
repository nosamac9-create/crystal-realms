import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fetchGlb } from '../engine/gltfjson.js';
import { GFX } from '../engine/quality.js';
import { dressUniform, uniformForMajor, uniformForBiome, stockingMats } from './uniform.js';
import { updateChain } from './cloth.js';

/* ==================================================================
   Crystal Realms characters — stylized, hand-designed explorers.
   Third-party CC0 inputs (Quaternius): Universal Base Characters (heads,
   eyes, brows, hair), Modular Character Outfits – Fantasy (garment parts),
   Universal Animation Library 1 & 2 (motion).
   Our own work: the character designs (part mixes, palettes, skin tones,
   hair colours, accessories), head-onto-outfit assembly, the animation
   state machine and the gesture mapping below.
   ================================================================== */
const BASE = (import.meta.env?.BASE_URL ?? './') + 'assets/chars/';
const TEX = BASE + 'tex/';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const texLoader = new THREE.TextureLoader();
const cache = { glb: new Map(), tex: new Map(), heads: new Map(), hair: new Map(), legs: new Map(), clips: null };

function tex(name, srgb = true) {
  const k = name + srgb; if (cache.tex.has(k)) return cache.tex.get(k);
  const p = new Promise((res) => texLoader.load(TEX + name, (t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = GFX.aniso; res(t); }, undefined, () => res(null)));
  cache.tex.set(k, p); return p;
}
function part(name) { if (!cache.glb.has(name)) cache.glb.set(name, fetchGlb(BASE + name + '.gltf.json').then((ab) => loader.parseAsync(ab, BASE))); return cache.glb.get(name); }

/* ------------------------------------------------------------------ */
/* Character designs                                                    */
/* ------------------------------------------------------------------ */
// Each design picks garment parts, outfit palettes, a skin tone, a hairstyle + colour and accessories.
export const DESIGNS = {
  // Kept for the dev lineup (?lineup) and as the pre-uniform reference. The game
  // dresses players and students through academyDesign() in art/uniform.js.
  wayfarer_m: { sex: 'm', parts: ['Male_Ranger_Body', 'Male_Ranger_Arms', 'Male_Peasant_Legs', 'Male_Ranger_Feet_Boots', 'Male_Ranger_Acc_Pauldron'], pal: { Ranger: 'ranger_wayfarer', Peasant: 'peasant_indigo' }, skin: 'warm', hair: 'Hair_SimpleParted', hairColor: '#3a2418', scarf: '#c2512f', pendant: true, satchel: true },
  // Player — "Wayfarer" (female): teal corset and warm linen blouse, rust-red ranger trousers, tall boots, copper hair, teal scarf, crystal pendant.
  wayfarer_f: { sex: 'f', parts: ['Female_Peasant_Body', 'Female_Peasant_Arms', 'Female_Ranger_Legs', 'Female_Ranger_Feet', 'Female_Ranger_Acc_Pauldrons'], pal: { Peasant: 'peasant_wayfarer', Ranger: 'ranger_ember' }, skin: 'olive', hair: 'Hair_Long', hairColor: '#8a3a1c', scarf: '#d39a3a', pendant: true, satchel: true },
  // Escape-room partners
  mate_m: { sex: 'm', parts: ['Male_Peasant_Body', 'Male_Peasant_Arms', 'Male_Ranger_Legs', 'Male_Ranger_Feet_Boots'], pal: { Peasant: 'peasant_olive', Ranger: 'ranger_frost' }, skin: 'deep', hair: 'Hair_Buzzed', hairColor: '#1a1410', scarf: '#d8a640', pendant: true },
  mate_f: { sex: 'f', parts: ['Female_Ranger_Body', 'Female_Ranger_Arms', 'Female_Peasant_Legs', 'Female_Peasant_Feet'], pal: { Ranger: 'ranger_lagoon', Peasant: 'peasant_wine' }, skin: 'light', hair: 'Hair_Buns', hairColor: '#2a1a12', pendant: true },
  // Tutor Guide — an elder scholar with a silver beard, mantle and mortarboard.
  tutor: { sex: 'm', parts: ['Male_Peasant_Body', 'Male_Peasant_Arms', 'Male_Peasant_Legs', 'Male_Peasant_Feet'], pal: { Peasant: 'peasant_wine' }, skin: 'light', hair: 'Hair_Beard', hairColor: '#c8c4bc', cape: '#1f2733', hat: true, scale: 1.02 },
};
// Student NPCs: the same academy uniform as the player, in the realm whose district
// they are standing in. Only the things a person is allowed to differ in — body type,
// skin, hair, height — vary from one to the next.
const HAIR = { f: ['Hair_Long', 'Hair_Buns', 'Hair_BuzzedFemale'], m: ['Hair_SimpleParted', 'Hair_Buzzed', 'Hair_Beard'] };
const HAIRCOL = ['#241812', '#38241A', '#1A1410', '#4A2E1E', '#2A1A12', '#5A4038'];
const SKINS = ['warm', 'deep', 'light', 'olive'];
export function villagerDesign(biome, i) {
  const sex = (i * 7 + biome.length) % 2 ? 'f' : 'm';
  return uniformForBiome(biome, {
    sex,
    skin: SKINS[(i * 3 + biome.length) % 4],
    hair: HAIR[sex][i % 3],
    hairColor: HAIRCOL[(i * 5 + biome.length) % HAIRCOL.length],
    scale: 0.96 + ((i * 37) % 7) * 0.01,
  });
}

/**
 * The player, in their own realm's uniform. Body type, skin tone and hair stay the
 * player's choice; the uniform does not.
 * @param {'m'|'f'} body
 * @param {string} majorId  the realm the player belongs to
 */
export function playerDesign(body, majorId, opts = {}) {
  return uniformForMajor(majorId, { sex: body === 'f' ? 'f' : 'm', ...opts });
}

/** An escape-room partner: a fellow student, so the same uniform and realm. */
export function mateDesign(body, majorId, i = 0) {
  return uniformForMajor(majorId, {
    sex: body === 'f' ? 'f' : 'm',
    skin: SKINS[(i + 2) % 4], hair: HAIR[body === 'f' ? 'f' : 'm'][(i + 1) % 3],
    hairColor: HAIRCOL[(i + 3) % HAIRCOL.length], scale: 0.99,
  });
}

// compatibility with older call sites
export const PLAYER_AVATAR = { m: 'wayfarer_m', f: 'wayfarer_f' };
export const MATE_AVATAR = { m: 'mate_m', f: 'mate_f' };
export const TUTOR_AVATAR = 'tutor';
export const VILLAGER_POOL = [];

/* ------------------------------------------------------------------ */
/* Materials and character shading                                      */
/* ------------------------------------------------------------------ */
// Soft wrap lighting + a warm subsurface tint for skin. Lambert falls to black
// right at the terminator, which makes faces look like plastic; wrapping the
// falloff past 90 degrees and tinting what it adds is the cheap stand-in for
// light scattering under skin. Only the difference against plain lambert is
// added, so lit areas are untouched and nothing is double-counted.
function addSkinShading(mat, { wrap = 0.45, tint = '#d98a6a', amount = 0.55 } = {}) {
  const prev = mat.onBeforeCompile;
  const c = new THREE.Color(tint);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uSkinTint = { value: c };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSkinTint;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {
          vec3 skL = normalize(directionalLights[0].direction);
          float ndl = dot(normal, skL);
          float wrapped = max(0.0, (ndl + ${wrap.toFixed(3)}) / ${(1 + wrap).toFixed(3)});
          float extra = max(0.0, wrapped - max(0.0, ndl)) * ${amount.toFixed(3)};
          reflectedLight.directDiffuse += directionalLights[0].color * uSkinTint * extra * diffuseColor.rgb;
        }
        #endif`);
  };
  const key = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => key + 'skin' + wrap + amount + tint;
  return mat;
}

// Soft rim light so characters separate from the background. Mostly driven by the
// key light, so it reads as the sun catching an edge rather than as a permanent
// outline, with a small constant term to keep silhouettes legible in shadow.
function addRimLight(mat, { amount = 0.5, power = 2.6, color = '#ffd9a8', ambient = 0.18 } = {}) {
  const prev = mat.onBeforeCompile;
  const c = new THREE.Color(color);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uRimCol = { value: c };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimCol;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          float rim = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
          rim = pow(rim, ${power.toFixed(2)});
          float key = ${ambient.toFixed(3)};
          #if NUM_DIR_LIGHTS > 0
            key += (1.0 - ${ambient.toFixed(3)}) * max(0.0, dot(normal, normalize(directionalLights[0].direction)) * 0.5 + 0.5);
          #endif
          reflectedLight.indirectDiffuse += uRimCol * (rim * key * ${amount.toFixed(3)});
        }`);
  };
  const key = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => key + 'rim' + amount + power + color + ambient;
  return mat;
}

/* ------------------------------------------------------------------ */
const matCache = new Map();
async function material(srcName, d) {
  const sex = d.sex;
  let key, make;
  if (/Ranger/.test(srcName)) { const p = d.pal.Ranger || 'ranger_wayfarer'; key = 'R' + p; make = async () => Promise.resolve(new THREE.MeshStandardMaterial({ map: await tex(p + '.jpg'), normalMap: await tex('T_Ranger_Normal.jpg', false), roughnessMap: await tex('T_Ranger_ORM.jpg', false), metalnessMap: await tex('T_Ranger_ORM.jpg', false), aoMap: null, roughness: 1, metalness: 1 })).then((m) => addRimLight(m, { amount: 0.42 })); }
  else if (/Peasant/.test(srcName)) { const p = d.pal.Peasant || 'peasant_base'; key = 'P' + p; make = async () => Promise.resolve(new THREE.MeshStandardMaterial({ map: await tex(p + '.jpg'), normalMap: await tex('T_Peasant_Normal.jpg', false), roughnessMap: await tex('T_Peasant_ORM.jpg', false), metalnessMap: await tex('T_Peasant_ORM.jpg', false), roughness: 1, metalness: 1 })).then((m) => addRimLight(m, { amount: 0.42 })); }
  else if (/Regular/.test(srcName)) { key = 'S' + sex + d.skin; make = async () => addRimLight(addSkinShading(new THREE.MeshStandardMaterial({ map: await tex(`skin_${sex}_${d.skin}.jpg`), normalMap: await tex(sex === 'f' ? 'T_Regular_Female_Normal.jpg' : 'T_Regular_Male_Normal.jpg', false), roughness: 0.62 })), { amount: 0.45 }); }
  else if (/Superhero/i.test(srcName)) { key = 'H' + sex + d.skin; make = async () => addRimLight(addSkinShading(new THREE.MeshStandardMaterial({ map: await tex(`head_${sex}_${d.skin}.jpg`), normalMap: await tex(sex === 'f' ? 'T_Superhero_Female_Normal.jpg' : 'T_Superhero_Male_Normal.jpg', false), roughness: 0.55 }), { amount: 0.62 }), { amount: 0.5 }); }
  else if (/Eye/.test(srcName)) { key = 'E'; make = async () => new THREE.MeshPhysicalMaterial({ map: await tex('T_Eye_Brown.jpg'), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }); }
  else if (/Hair/.test(srcName)) { const n = /Hair_2/.test(srcName) ? 2 : 1; key = 'Hair' + n + d.hairColor; make = async () => addRimLight(new THREE.MeshStandardMaterial({ map: await tex(`T_Hair_${n}_BaseColor.jpg`), normalMap: await tex(`T_Hair_${n}_Normal.jpg`, false), color: new THREE.Color(d.hairColor).multiplyScalar(1.9), roughness: 0.5, side: THREE.DoubleSide }), { amount: 0.55, power: 2.2 }); }
  else { key = 'X' + srcName; make = async () => new THREE.MeshStandardMaterial({ color: '#888', roughness: 0.8 }); }
  if (!matCache.has(key)) matCache.set(key, make());
  return matCache.get(key);
}

/* ------------------------------------------------------------------ */
/* Head (cut from the base character) + hair placement                  */
/* ------------------------------------------------------------------ */
const HEAD_BONES = new Set(['Head', 'neck_01']);
async function headPieces(sex) {
  if (cache.heads.has(sex)) return cache.heads.get(sex);
  const p = part(sex === 'f' ? 'Superhero_Female_FullBody' : 'Superhero_Male_FullBody').then((g) => {
    const out = []; g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const names = o.skeleton.bones.map((b) => b.name);
      const geo = o.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, idx = geo.index.array;
      const body = /superhero/i.test(o.name) || /Superhero/i.test(o.material.name);
      const w = (v) => { let s = 0; for (let k = 0; k < 4; k++) if (HEAD_BONES.has(names[si.getComponent(v, k)])) s += sw.getComponent(v, k); return s; };
      let ng = geo;
      if (body) { const keep = []; for (let i = 0; i < idx.length; i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2]; if (w(a) > 0.5 && w(b) > 0.5 && w(c) > 0.5) keep.push(a, b, c); } ng = geo.clone(); ng.setIndex(keep); }
      out.push({ geo: ng, matName: o.material.name, names, inv: o.skeleton.boneInverses, bindMatrix: o.bindMatrix.clone() });
    });
    const head = g.scene.getObjectByName('Head');
    return { pieces: out, headWorld: head.matrixWorld.clone() };
  });
  cache.heads.set(sex, p); return p;
}
/* ------------------------------------------------------------------ */
/* Bare legs + stockings, cut from the same base character              */
/* ------------------------------------------------------------------ */
// The female uniform wears a skirt, so it needs legs rather than trousers. Rather
// than add a model, the legs are cut out of the base character the head already
// comes from (the same trick headPieces() uses, one bone set down), and the
// stockings are that same cut pushed out along its normals — a shell that shares
// the legs' vertices and skin weights, so it can never clip them in any pose.
const LEG_BONES = new Set(['thigh_l', 'calf_l', 'foot_l', 'ball_l', 'ball_leaf_l',
  'thigh_r', 'calf_r', 'foot_r', 'ball_r', 'ball_leaf_r']);

function stockingShell(geo, keep, mesh) {
  // The leg axis, in the geometry's own space. gltfpack quantises skinned positions
  // and compensates in the inverse bind matrices rather than in the node transform
  // (a skinned node's transform is ignored), so a bone's rest position here comes
  // from inverting its bind matrix — the mesh's own matrix would be a factor of
  // ~16000 out.
  const slot = new Map(mesh.skeleton.bones.map((b, i) => [b.name, i]));
  const m4 = new THREE.Matrix4();
  const restOf = (name) => new THREE.Vector3().setFromMatrixPosition(
    m4.copy(mesh.skeleton.boneInverses[slot.get(name)]).invert());
  const hip = restOf('thigh_l'), toe = restOf('foot_l');
  const axis = toe.clone().sub(hip); const legLen = axis.length(); axis.normalize();
  // Opaque tights covering the whole leg cut, hip included — the reference point
  // sits above the thigh joint so no triangle of the cut is left bare. Anything
  // short of that shows skin the moment the skirt swings. The welt stays at the
  // old thigh-high line, as a band on the tights.
  const top = hip.clone().addScaledVector(axis, -legLen * 0.12);
  const lift = legLen * 0.009, bandAt = legLen * 0.27, bandEnd = legLen * 0.33;

  const P = geo.attributes.position, N = geo.attributes.normal;
  const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight;
  const depth = new Float32Array(P.count); const v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    depth[i] = v.fromBufferAttribute(P, i).sub(top).dot(axis);
  }
  const map = new Map(); const pos = [], nor = [], si = [], sw = [];
  const vid = (i) => {
    if (map.has(i)) return map.get(i);
    const id = map.size; map.set(i, id);
    v.fromBufferAttribute(N, i).normalize();
    pos.push(P.getX(i) + v.x * lift, P.getY(i) + v.y * lift, P.getZ(i) + v.z * lift);
    nor.push(v.x, v.y, v.z);
    for (let k = 0; k < 4; k++) { si.push(SI.getComponent(i, k)); sw.push(SW.getComponent(i, k)); }
    return id;
  };
  const body = [], band = [];
  for (let t = 0; t < keep.length; t += 3) {
    const [a, b, c] = [keep[t], keep[t + 1], keep[t + 2]];
    if (depth[a] < 0 || depth[b] < 0 || depth[c] < 0) continue;
    const inBand = (d) => d > bandAt && d < bandEnd;
    const tri = (inBand(depth[a]) && inBand(depth[b]) && inBand(depth[c])) ? band : body;
    tri.push(vid(a), vid(b), vid(c));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.setIndex(body.concat(band));
  g.addGroup(0, body.length, 0);          // the stocking
  g.addGroup(body.length, band.length, 1); // its realm-trimmed welt
  return g;
}

// The female uniform's jacket ends at the waist. The Ranger coat carries its own
// coat-skirt and quilted front flaps below the belt, and over the pleated skirt
// they read as an open slit with leg behind it — so for the female cut they are
// cut off the body mesh. Same bind-matrix trick as the tights: the geometry is
// quantised and its scale lives in the inverse bind matrices.
function croppedBody(name) {
  const key = name + ':waist';
  if (!cache.glb.has(key)) cache.glb.set(key, part(name).then((g) => {
    const scene = SkeletonUtils.clone(g.scene);
    scene.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const names = o.skeleton.bones.map((b) => b.name);
      if (!names.includes('pelvis')) return;
      const m4 = new THREE.Matrix4();
      const restOf = (n) => new THREE.Vector3().setFromMatrixPosition(
        m4.copy(o.skeleton.boneInverses[names.indexOf(n)]).invert());
      const pelvisY = restOf('pelvis').y;
      const cut = pelvisY - (pelvisY - restOf('calf_l').y) * 0.05;   // just under the belt
      const LOWER = new Set(['pelvis', 'thigh_l', 'thigh_r', 'calf_l', 'calf_r']);
      const P = o.geometry.attributes.position, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight;
      // only triangles that are both below the cut AND ride the lower body go — in
      // the bind pose the hands can hang below the waist, and they must survive
      const low = (v) => {
        if (P.getY(v) >= cut) return false;
        let w = 0;
        for (let k = 0; k < 4; k++) if (LOWER.has(names[SI.getComponent(v, k)])) w += SW.getComponent(v, k);
        return w > 0.6;
      };
      const idx = o.geometry.index.array, keep = [];
      for (let i = 0; i < idx.length; i += 3) {
        if (low(idx[i]) && low(idx[i + 1]) && low(idx[i + 2])) continue;
        keep.push(idx[i], idx[i + 1], idx[i + 2]);
      }
      const ng = o.geometry.clone(); ng.setIndex(keep);
      o.geometry = ng;
    });
    return { scene };
  }));
  return cache.glb.get(key);
}

async function legPieces(sex) {
  if (cache.legs.has(sex)) return cache.legs.get(sex);
  const p = part(sex === 'f' ? 'Superhero_Female_FullBody' : 'Superhero_Male_FullBody').then((g) => {
    g.scene.updateMatrixWorld(true);
    let out = null;
    g.scene.traverse((o) => {
      if (out || !o.isSkinnedMesh || !/Superhero/i.test(o.material.name)) return;
      const names = o.skeleton.bones.map((b) => b.name);
      const geo = o.geometry, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, idx = geo.index.array;
      const w = (v) => { let s = 0; for (let k = 0; k < 4; k++) if (LEG_BONES.has(names[si.getComponent(v, k)])) s += sw.getComponent(v, k); return s; };
      const keep = [];
      // 0.3 puts the seam up at the hip, where the skirt covers it even at full stride
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i], b = idx[i + 1], c = idx[i + 2];
        if (w(a) > 0.3 && w(b) > 0.3 && w(c) > 0.3) keep.push(a, b, c);
      }
      const legs = geo.clone(); legs.setIndex(keep);
      out = { legs, stocking: stockingShell(geo, keep, o), matName: o.material.name,
        names, inv: o.skeleton.boneInverses, bindMatrix: o.bindMatrix.clone() };
    });
    return out;
  });
  cache.legs.set(sex, p); return p;
}

async function hairPieces(sex, hair) {
  const k = sex + hair; if (cache.hair.has(k)) return cache.hair.get(k);
  const p = Promise.all([part(hair), headPieces(sex)]).then(([g, h]) => {
    g.scene.updateMatrixWorld(true); const inv = h.headWorld.clone().invert(); const out = [];
    g.scene.traverse((o) => { if (o.isMesh) out.push({ geo: o.geometry, matName: o.material.name, local: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) }); });
    return out;
  });
  cache.hair.set(k, p); return p;
}

/* ------------------------------------------------------------------ */
/* Animation library                                                    */
/* ------------------------------------------------------------------ */
async function clips() {
  if (cache.clips) return cache.clips;
  cache.clips = (async () => {
    const { b64 } = await (await fetch(BASE + 'anims.json')).json();
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const buf = bytes.buffer;
    const hl = new DataView(buf).getUint32(0, true);
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); const data = 4 + hl; const out = {};
    for (const c of meta.clips) {
      const times = new Float32Array(c.n); for (let i = 0; i < c.n; i++) times[i] = i / meta.fps;
      const tracks = [];
      for (const [name, kind, len, off] of c.tracks) {
        const comp = kind === 'q' ? 4 : 3; const raw = new Int16Array(buf, data + off, len * comp);
        const k = kind === 'q' ? 1 / 32767 : 1 / parseInt(kind.slice(1));
        const v = new Float32Array(raw.length); for (let i = 0; i < raw.length; i++) v[i] = raw[i] * k;
        const tt = len === 1 ? new Float32Array([0]) : times;
        tracks.push(kind === 'q' ? new THREE.QuaternionKeyframeTrack(name, tt, v) : new THREE.VectorKeyframeTrack(name, tt, v));
      }
      out[c.name] = new THREE.AnimationClip(c.name, c.dur, tracks);
    }
    return out;
  })();
  return cache.clips;
}

/* ------------------------------------------------------------------ */
/* Assembly                                                             */
/* ------------------------------------------------------------------ */
const ready = new Map(); let clipLib = null;
function designOf(spec) {
  if (typeof spec === 'string') return DESIGNS[spec];
  if (spec.design) return spec.design;
  if (typeof spec.avatar === 'string') return DESIGNS[spec.avatar];
  if (spec.avatar) return spec.avatar;          // a design object passed as `avatar`
  return spec.parts ? spec : null;
}
export async function preloadHumans(list) {
  const ds = list.filter(Boolean).map((x) => (typeof x === 'string' ? DESIGNS[x] : x)).filter(Boolean);
  clipLib = await clips();
  await Promise.all(ds.map(async (d) => {
    const key = JSON.stringify(d); if (ready.has(key)) return;
    const [parts, head, hair, legs] = await Promise.all([Promise.all(d.parts.map((p, i) => (d.bareLegs && i === 0 ? croppedBody(p) : part(p)))), headPieces(d.sex), d.hair ? hairPieces(d.sex, d.hair) : null, d.bareLegs ? legPieces(d.sex) : null]);
    const mats = {};
    const names = new Set(); parts.forEach((g) => g.scene.traverse((o) => o.isMesh && names.add(o.material.name))); head.pieces.forEach((p) => names.add(p.matName)); (hair || []).forEach((h) => names.add(h.matName));
    if (legs) names.add(legs.matName);
    await Promise.all([...names].map(async (n) => (mats[n] = await material(n, d))));
    ready.set(key, { d, parts, head, hair, legs, mats });
  }));
}

function assemble(entry) {
  const { d, parts, head, hair, legs, mats } = entry;
  const armature = SkeletonUtils.clone(parts[0].scene);
  let skel = null; armature.traverse((o) => { if (o.isSkinnedMesh) { skel ??= o.skeleton; o.material = mats[o.material.name] || o.material; } });
  const byName = new Map(skel.bones.map((b) => [b.name, b]));
  // find the bones' common parent to hang the extra meshes on
  const host = skel.bones[0].parent || armature;
  const addSkinned = (geo, mat, names, inv, bindMatrix) => {
    const sm = new THREE.SkinnedMesh(geo, mat); sm.frustumCulled = false; sm.castShadow = true; sm.receiveShadow = true;
    host.add(sm); sm.bind(new THREE.Skeleton(names.map((n) => byName.get(n) || skel.bones[0]), inv), bindMatrix); return sm;
  };
  for (const g of parts.slice(1)) g.scene.traverse((o) => { if (o.isSkinnedMesh) addSkinned(o.geometry, mats[o.material.name], o.skeleton.bones.map((b) => b.name), o.skeleton.boneInverses, o.bindMatrix); });
  for (const p of head.pieces) addSkinned(p.geo, mats[p.matName], p.names, p.inv, p.bindMatrix);
  if (legs) {
    addSkinned(legs.legs, mats[legs.matName], legs.names, legs.inv, legs.bindMatrix);
    addSkinned(legs.stocking, stockingMats(d.uniform), legs.names, legs.inv, legs.bindMatrix);
  }
  const headBone = byName.get('Head');
  if (hair && headBone) {
    // hair was modelled in the base pose; keep its offset from the head bone, undoing the bone's world scale
    for (const h of hair) { const m = new THREE.Mesh(h.geo, mats[h.matName]); m.castShadow = true; m.matrixAutoUpdate = false; m.matrix.copy(h.local); headBone.add(m); }
  }
  armature.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  return { armature, skel, byName, host };
}

/* ------------------------------------------------------------------ */
/* Accessories (our designs)                                            */
/* ------------------------------------------------------------------ */
const cloth = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.92, metalness: 0, ...o });
function attach(root, bone, obj, worldOffset) {
  if (!bone) return null; root.updateMatrixWorld(true);
  const bw = bone.matrixWorld.clone(); const rq = new THREE.Quaternion(); root.matrixWorld.decompose(new THREE.Vector3(), rq, new THREE.Vector3());
  const bp = new THREE.Vector3().setFromMatrixPosition(bw);
  const want = new THREE.Matrix4().compose(bp.add(worldOffset.clone().applyQuaternion(rq)), rq, new THREE.Vector3(1, 1, 1));
  new THREE.Matrix4().copy(bw).invert().multiply(want).decompose(obj.position, obj.quaternion, obj.scale);
  bone.add(obj); return obj;
}
function makeScarf(color) {
  // a soft knitted cowl hugging the neck, with one long tail trailing down the back (it lifts when running)
  const g = new THREE.Group(); const knit = cloth(color, { roughness: 0.96, side: THREE.DoubleSide });
  const prof = []; for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push(new THREE.Vector2(0.07 + Math.sin(t * Math.PI) * 0.02 + (1 - t) * 0.018, -0.04 + t * 0.075)); }
  const cg = new THREE.LatheGeometry(prof, 36); const a = cg.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), ang = Math.atan2(x, z); const f = 1 + Math.sin(ang * 7 + y * 40) * 0.05; a.setXYZ(i, x * f * 1.1, y - Math.max(0, Math.cos(ang)) * 0.012, z * f * (z > 0 ? 1.22 : 1.08)); }
  cg.computeVertexNormals(); const cowl = new THREE.Mesh(cg, knit); g.add(cowl);
  const tail = new THREE.Group(); tail.position.set(0.03, -0.02, -0.085); g.add(tail);
  const tg = new THREE.BoxGeometry(0.085, 0.42, 0.012, 1, 12, 1); tg.translate(0, -0.21, 0); const p = tg.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = -p.getY(i) / 0.42; p.setZ(i, p.getZ(i) - Math.sin(t * 1.6) * 0.05 - t * 0.03); p.setX(i, p.getX(i) * (1 - t * 0.2) + Math.sin(t * 5) * 0.008); }
  tg.computeVertexNormals(); tail.add(new THREE.Mesh(tg, knit));
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.03, 0.014), cloth(new THREE.Color(color).multiplyScalar(0.75))); fringe.position.set(0, -0.43, -0.065); tail.add(fringe);
  g.traverse((m) => m.isMesh && (m.castShadow = true)); g.userData.tail = tail; return g;
}
function makePendant() {
  const g = new THREE.Group(); const metal = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.9, roughness: 0.3 });
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.05, 5), metal); chain.position.y = -0.025; g.add(chain);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.012, 8), metal); cap.position.y = -0.055; g.add(cap);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), new THREE.MeshPhysicalMaterial({ color: '#8ff4ea', emissive: '#2fc8c0', emissiveIntensity: 1.4, roughness: 0.08, clearcoat: 1, flatShading: true }));
  gem.scale.y = 1.7; gem.position.y = -0.09; g.add(gem);
  return g;
}
function makeSatchel() {
  const g = new THREE.Group(); const leather = new THREE.MeshStandardMaterial({ color: '#6a4228', roughness: 0.72 }), dark = new THREE.MeshStandardMaterial({ color: '#4e3020', roughness: 0.7 });
  const bag = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.14, 0.07, 3, 0.025), leather); g.add(bag);
  const flap = new THREE.Mesh(new RoundedBoxGeometry(0.175, 0.075, 0.078, 3, 0.02), dark); flap.position.set(0, 0.04, 0.003); g.add(flap);
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 6, 12), new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.9, roughness: 0.3 })); buckle.position.set(0, 0.012, 0.043); g.add(buckle);
  const vial = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.035, 4, 8), new THREE.MeshPhysicalMaterial({ color: '#9ff0e6', emissive: '#3fd8d0', emissiveIntensity: 0.8, roughness: 0.1, transparent: true, opacity: 0.85 })); vial.position.set(0.095, 0.02, 0); g.add(vial);
  g.traverse((m) => m.isMesh && (m.castShadow = true)); return g;
}
function makeCape(color, { collar = null, edge = null, full = false } = {}) {
  const g = new THREE.Group();
  // `full` is the academy cut: wider across the shoulders and round the back, so it
  // reads as a cape rather than two straps hanging at the sides.
  const len = full ? 1.2 : 1.12, top = full ? 0.235 : 0.17, bot = full ? 0.46 : 0.31,
    arc = Math.PI * (full ? 1.02 : 0.62);
  const geo = new THREE.CylinderGeometry(top, bot, len, 28, 10, true, Math.PI - arc / 2, arc); geo.translate(0, -len / 2, 0);
  const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), t = -y / len; const ang = Math.atan2(x, z); const f = 1 + Math.sin(ang * 9) * 0.07 * t; a.setXYZ(i, x * f, y, z * f - t * 0.04); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, cloth(color, { side: THREE.DoubleSide, roughness: 0.85 })); m.castShadow = true;
  const pivot = new THREE.Group(); pivot.add(m); g.add(pivot);
  const col = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 24, Math.PI), cloth(collar || color, { roughness: 0.85 })); col.rotation.set(Math.PI / 2, 0, Math.PI); col.position.set(0, 0.01, -0.02); g.add(col);
  if (edge) {
    // a thin band of realm light along the hem, so the cape reads as academy issue
    const hem = new THREE.Mesh(
      new THREE.CylinderGeometry(bot * 1.004, bot * 1.004, 0.035, 28, 1, true, Math.PI - arc / 2, arc),
      new THREE.MeshStandardMaterial({ color: edge, emissive: edge, emissiveIntensity: 0.3, roughness: 0.5, side: THREE.DoubleSide }));
    hem.position.y = -len + 0.016; pivot.add(hem);
  }
  g.userData.pivot = pivot; return g;
}
function makeScholarHat() {
  const g = new THREE.Group(); const dark = new THREE.MeshStandardMaterial({ color: '#1d2430', roughness: 0.85 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.112, 0.08, 24), dark); g.add(cap);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.014, 0.3), dark); board.position.y = 0.045; board.rotation.y = Math.PI / 4; g.add(board);
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.6, roughness: 0.4 })); btn.position.y = 0.056; g.add(btn);
  const tas = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.012, 0.12, 6), new THREE.MeshStandardMaterial({ color: '#c9a24a', roughness: 0.6 })); tas.position.set(0.15, 0, 0); g.add(tas);
  g.traverse((m) => m.isMesh && (m.castShadow = true)); return g;
}

/* ------------------------------------------------------------------ */
/* Animator — locomotion blend + one-shot gestures                      */
/* ------------------------------------------------------------------ */
// gesture name used by the game -> clip in the library (+ how long it plays)
const GESTURE = { wave: ['interact', 2.0], cheer: ['dance', 2.2], sad: ['no', 2.6], think: ['fold', 3.2], cast: ['spell', 0.9], hit: ['hit', 0.6], clap: ['yes', 1.8], thoughtful: ['fold', 4.5], present: ['talk', 4], look: ['idle', 2], yes: ['yes', 1.8], no: ['no', 2.4], pickup: ['pickup', 1.2], open: ['chest', 2.2] };
export class HumanAnimator {
  constructor(root, lib) {
    this.mixer = new THREE.AnimationMixer(root); this.lib = lib; this.base = {}; this.w = {};
    for (const k of ['idle', 'talk', 'walk', 'jog', 'sprint', 'jumpLoop']) { const a = this.mixer.clipAction(lib[k]); a.play(); a.setEffectiveWeight(0); this.base[k] = a; this.w[k] = 0; }
    this.base.idle.time = Math.random() * lib.idle.duration; this.w.idle = 1; this.base.idle.setEffectiveWeight(1);
    this.oneShot = null; this.shot = null; this.shotW = 0; this.speed = 0; this.phase = Math.random(); this.wasAir = false;
  }
  setExpression() {}
  play(name, dur) {
    const [k, len] = GESTURE[name] || [name, dur || 1.6]; const clip = this.lib[k]; if (!clip) return;
    if (this.shot) this.shot.fadeOut(0.2);
    const a = this.mixer.clipAction(clip); a.reset(); a.setLoop(THREE.LoopRepeat); a.play();
    this.shot = a; this.oneShot = { name, t: 0, dur: Math.max(dur || 0, len) }; this.shotW = 0;
  }
  update(dt, { speed = 0, grounded = true, talking = false } = {}) {
    this.speed += (speed - this.speed) * Math.min(1, dt * 10); const v = this.speed;
    const T = { idle: 0, talk: 0, walk: 0, jog: 0, sprint: 0, jumpLoop: 0 };
    if (!grounded) T.jumpLoop = 1;
    else if (v < 0.12) { if (talking) T.talk = 1; else T.idle = 1; }
    else if (v < 2.0) { const k = Math.min(1, v / 0.5); T.walk = k; T.idle = 1 - k; }
    else if (v < 4.6) { const k = Math.min(1, (v - 2.0) / 0.9); T.jog = k; T.walk = 1 - k; }
    else { const k = Math.min(1, (v - 4.6) / 0.9); T.sprint = k; T.jog = 1 - k; }
    // locomotion cycles share one phase so blends never fight; natural speeds: walk 1.35, jog 3.3, sprint 6.0 m/s
    const L = this.lib, dom = T.sprint > 0.5 ? 'sprint' : T.jog > 0.5 ? 'jog' : 'walk';
    const nat = { walk: 1.35, jog: 3.3, sprint: 6.0 }[dom]; const rate = Math.min(1.6, Math.max(0.6, v / nat));
    if (v > 0.05) this.phase = (this.phase + (dt * rate) / L[dom].duration) % 1;
    for (const k of ['walk', 'jog', 'sprint']) { this.base[k].time = this.phase * L[k].duration; this.base[k].setEffectiveTimeScale(0); }
    let shotTarget = 0;
    if (this.oneShot) { this.oneShot.t += dt; shotTarget = this.oneShot.t < this.oneShot.dur ? 1 : 0; if (v > 1.5) shotTarget *= 0.3; if (this.oneShot.t >= this.oneShot.dur + 0.3) { this.shot.stop(); this.shot = null; this.oneShot = null; } }
    this.shotW += (shotTarget - this.shotW) * Math.min(1, dt * 7);
    const k = Math.min(1, dt * 8), base = 1 - (this.shot ? this.shotW : 0);
    for (const n in T) { this.w[n] += (T[n] - this.w[n]) * k; this.base[n].setEffectiveWeight(this.w[n] * base); }
    if (this.shot) this.shot.setEffectiveWeight(this.shotW);
    this.mixer.update(dt);
    if (this.post) this.post(dt, v);
  }
}

/* ------------------------------------------------------------------ */
/* Builder                                                               */
/* ------------------------------------------------------------------ */
let blobTex;
function blobTexture() {
  if (blobTex) return blobTex; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); blobTex = new THREE.CanvasTexture(c); return blobTex;
}
// spec: design key | { design: obj } | { avatar: key } | design object;
// extra { scarf, cape, hat, scale } override the design's accessories
export function buildHuman(spec = {}) {
  const base = designOf(spec) || DESIGNS.wayfarer_m;
  const d = typeof spec === 'object' && !spec.parts ? { ...base, ...(spec.scarf !== undefined ? { scarf: spec.scarf ?? base.scarf } : {}), ...(spec.cape ? { cape: spec.cape } : {}), ...(spec.hat ? { hat: true } : {}), ...(spec.scale ? { scale: spec.scale } : {}) } : base;
  const entry = ready.get(JSON.stringify(base));
  const root = new THREE.Group(); root.name = 'human';
  if (!entry || !clipLib) { console.warn('character not preloaded'); root.userData.anim = { play() {}, update() {}, setExpression() {}, oneShot: null }; root.userData.rig = { blob: new THREE.Object3D() }; return root; }
  const { armature, byName, host } = assemble(entry);
  const inner = new THREE.Group(); inner.add(armature); inner.scale.setScalar(d.scale || 1); root.add(inner);
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.6 }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02; blob.renderOrder = -1; root.add(blob);
  const anim = new HumanAnimator(armature, clipLib);
  anim.mixer.update(0); root.updateMatrixWorld(true);
  const rig = { blob, inner };
  const B = (n) => byName.get(n);
  // The academy uniform: its collar, tie, badge, cuffs, belt, skirt and cape are our
  // own geometry, tinted from the wearer's realm. Everything below it is the shared cut.
  if (d.uniform) {
    const u = dressUniform(d.uniform, {
      attach: (bone, obj, off) => attach(root, bone, obj, off),
      bone: B, sex: d.sex, host,
    });
    if (u.rigs.length) rig.cloth = u.rigs;
  }
  if (d.scarf) { const s = makeScarf(d.scarf); if (attach(root, B('neck_01'), s, new THREE.Vector3(0, 0.03, 0.01))) rig.scarf = s.userData.tail; }
  if (d.pendant) attach(root, B('spine_03'), makePendant(), new THREE.Vector3(0, d.scarf ? 0.13 : 0.16, d.sex === 'f' ? 0.13 : 0.14));
  if (d.satchel) { const sb = makeSatchel(); attach(root, B('pelvis'), sb, new THREE.Vector3(d.sex === 'f' ? -0.15 : -0.17, -0.04, -0.12)); sb.rotateY(-Math.PI / 2.2); }
  if (d.cape) { const c = makeCape(d.cape); if (attach(root, B('spine_03'), c, new THREE.Vector3(0, 0.14, -0.06))) rig.cape = c.userData.pivot; }
  if (d.hat) attach(root, B('Head'), makeScholarHat(), new THREE.Vector3(0, 0.2, -0.005));
  // Collision volumes the simulated garments are pushed out of: the hips so the
  // skirt sits on them, each thigh and shin so it never passes through a stride.
  // Radii are deliberately a touch under the body: a garment anchored inside one of
  // these can never satisfy it, and the solver would shake the garment to pieces
  // trying. The thigh capsules start a fifth of the way down for the same reason —
  // their top is the hip, which the skirt is supposed to sit on.
  let colliders = null, legBones = null;
  if (rig.cloth) {
    legBones = ['pelvis', 'spine_01', 'neck_01', 'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'].map(B);
    if (legBones.some((b) => !b)) legBones = null;
    else colliders = [
      { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.095 },   // hips
      { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.100 },   // torso, for the cape
      { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.092 },   // thigh l
      { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.066 },   // shin l
      { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.092 },   // thigh r
      { a: new THREE.Vector3(), b: new THREE.Vector3(), r: 0.066 },   // shin r
    ];
  }
  const syncColliders = () => {
    for (const b of legBones) updateChain(b);
    const P = (i, c, k) => c[k].setFromMatrixPosition(legBones[i].matrixWorld);
    P(0, colliders[0], 'a'); P(1, colliders[0], 'b');
    P(1, colliders[1], 'a'); P(2, colliders[1], 'b');
    for (const [hip, knee, ankle, thigh, shin] of [[3, 4, 5, 2, 3], [6, 7, 8, 4, 5]]) {
      P(hip, colliders[thigh], 'a'); P(knee, colliders[thigh], 'b');
      colliders[thigh].a.lerp(colliders[thigh].b, 0.2);
      P(knee, colliders[shin], 'a'); P(ankle, colliders[shin], 'b');
    }
  };
  let t = 0;
  const wind = new THREE.Vector3();
  anim.post = (dt, v) => {
    t += dt;
    if (rig.scarf) { rig.scarf.rotation.x = 0.32 + Math.min(1.0, v * 0.2) + Math.sin(t * 7) * 0.05 * (0.3 + Math.min(1, v / 3)); rig.scarf.rotation.z = Math.sin(t * 2.3) * 0.06; }
    if (rig.cape) rig.cape.rotation.x = -(0.05 + Math.min(0.6, v * 0.09) + Math.sin(t * 3) * 0.03);
    // `__cloth = false` from the console freezes every garment sim, for A/B profiling
    if (rig.cloth && window.__cloth !== false) {
      if (legBones) syncColliders();
      // a breath of air so cloth is never perfectly still, stronger as you run
      const g = 0.5 + Math.min(2.4, v * 0.5);
      wind.set(Math.sin(t * 1.7) * g, Math.sin(t * 2.6 + 1.1) * g * 0.4, Math.cos(t * 1.3) * g);
      for (const c of rig.cloth) c.update(dt, { colliders, wind });
    }
  };
  root.userData.anim = anim; root.userData.rig = rig; root.userData.design = d;
  return root;
}
