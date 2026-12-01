import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fetchGlb } from './gltfjson.js';
import { addWind, addTranslucency, addRootShade, addMoss } from './nature.js';
import { GFX } from './quality.js';

/* ==================================================================
   Stylized world kit — CC0 Quaternius "Medieval Village MegaKit" and
   "Stylized Nature MegaKit" pieces, packed into two bundles.
   Ours: the per-country palettes (roof/plaster/foliage variants), the
   procedural house assembler, snow-cover + window-glow shading, and
   the instanced scattering.
   ================================================================== */
const BASE = (import.meta.env?.BASE_URL ?? './') + 'assets/kits/';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const tl = new THREE.TextureLoader(); const texCache = new Map();
function tex(n, srgb = true) {
  const k = n + srgb; if (texCache.has(k)) return texCache.get(k);
  const t = tl.load(BASE + 'tex/' + n); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = GFX.aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  texCache.set(k, t); return t;
}
const pieces = new Map(); let ready = null;
export function loadKits() {
  if (ready) return ready;
  ready = Promise.all(['village', 'nature'].map(async (k) => {
    const g = await loader.parseAsync(await fetchGlb(BASE + k + '.gltf.json'), BASE);
    g.scene.updateMatrixWorld(true);
    for (const root of g.scene.children) {
      const inv = root.matrixWorld.clone().invert(); const parts = [];
      root.traverse((o) => { if (!o.isMesh) return; const geo = toFloat(o.geometry); geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a); parts.push({ geo, mat: o.material.name }); });
      pieces.set(root.name, parts);
    }
  }));
  return ready;
}
export const piece = (n) => pieces.get(n) || [];
// meshopt-quantized attributes (normalized int16/int8) can't hold transformed values — expand to float first
function toFloat(src) {
  const geo = new THREE.BufferGeometry(); if (src.index) geo.setIndex(src.index.clone());
  for (const k of ['position', 'normal', 'uv']) { const a = src.attributes[k]; if (!a) continue; const n = a.count, s = a.itemSize, out = new Float32Array(n * s);
    for (let i = 0; i < n; i++) { out[i * s] = a.getX(i); if (s > 1) out[i * s + 1] = a.getY(i); if (s > 2) out[i * s + 2] = a.getZ(i); }
    geo.setAttribute(k, new THREE.BufferAttribute(out, s)); }
  return geo;
}

/* ------------------------------------------------------------------ */
/* Shading helpers                                                      */
/* ------------------------------------------------------------------ */
// Snow settles on up-facing surfaces (world normal), with a noisy edge.
export function addSnow(mat, amount = 0.6) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnowN; varying vec3 vSnowP;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { mat3 nm = mat3(modelMatrix);
          #ifdef USE_INSTANCING
            nm = nm * mat3(instanceMatrix);
          #endif
          vSnowN = normalize(nm * objectNormal);
          vec4 sp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            sp = instanceMatrix * sp;
          #endif
          vSnowP = (modelMatrix * sp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSnowN; varying vec3 vSnowP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float nz = fract(sin(dot(floor(vSnowP.xz*6.0), vec2(12.9898,78.233)))*43758.5453);
          float k = smoothstep(${(1 - amount).toFixed(2)}, ${(1.15 - amount).toFixed(2)}, vSnowN.y + nz*0.12);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93,0.96,1.0), k); }`);
  };
  const key = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => key + 'snow' + amount;
  return mat;
}

/* ------------------------------------------------------------------ */
/* Country themes                                                       */
/* ------------------------------------------------------------------ */
export const THEMES = {
  // Forgehaven — the Code Forge. Soot-dark conifers on a working valley floor.
  forest:  { roof: 'slate', plaster: 'stone', base: 'UnevenBrick', allStone: true, grid: false, corner: 'Corner_Exterior_Brick', glow: 2.0, sssColor: '#7AA8C0', leafTint: '#5A8A8E', leafBoost: 1.5, barkTint: '#3A4258', trees: ['Pine_1', 'Pine_4', 'CommonTree_2', 'DeadTree_3'], leaves: { Leaves_NormalTree: 'Leaves_NormalTree_deep.png' }, under: ['Rock_Medium_1', 'Rock_Medium_3', 'Grass_Wispy_Short'], cover: ['Grass_Wispy_Short', 'Rock_Medium_2'] },
  snow:    { roof: 'slate', plaster: 'sky', base: 'UnevenBrick', grid: true, corner: 'Corner_Exterior_Wood', glow: 2.6, sssColor: '#C08AF0', leafTint: '#B47AF0', leafBoost: 2.9, leafGlow: 0.42, barkTint: '#6A54A8', trees: ['Pine_1', 'Pine_2', 'Pine_3', 'Pine_4', 'Pine_5'], leaves: {}, under: ['Pine_3', 'Rock_Medium_1'] },
  // Honeyvale — the Pattern Gardens. Lush teal-green planting round honey-gold pavilions.
  desert:  { moss: 0.24, roof: 'terracotta', plaster: 'cream', base: null, grid: true, corner: 'Corner_Exterior_Wood', glow: 1.6, sssColor: '#8FE0B8', leafTint: '#6FC8A0', leafBoost: 1.3, trees: ['CommonTree_1', 'CommonTree_2', 'CommonTree_5', 'TwistedTree_3'], leaves: { Leaves_NormalTree: 'Leaves_NormalTree_C.png' }, under: ['Bush_Common_Flowers', 'Flower_3_Group', 'Flower_4_Group', 'Clover_2', 'Plant_1_Big'] },
  // Axiom — the Arcane Library. Dry sage foliage round pale limestone halls.
  castle:  { roof: 'slate', plaster: 'cream', base: 'UnevenBrick', allStone: true, grid: false, corner: 'Corner_Exterior_Brick', glow: 1.8, sssColor: '#E8D08A', leafTint: '#9AA858', leafBoost: 1.35, barkTint: '#7A6A48', trees: ['CommonTree_3', 'CommonTree_4', 'Pine_4', 'CommonTree_2'], leaves: { Leaves_NormalTree: 'Leaves_NormalTree_gold.png' }, under: ['Rock_Medium_3', 'Grass_Wispy_Tall', 'Grass_Common_Short'], cover: ['Grass_Wispy_Short', 'Clover_1'] },
  blossom: { roof: 'slate', plaster: 'stone', base: 'UnevenBrick', allStone: true, grid: false, corner: 'Corner_Exterior_Brick', glow: 1.4, sssColor: '#8E7A6A', leafTint: '#6E8470', leafBoost: 1.25, barkTint: '#4A4248', trees: ['Pine_2', 'Pine_4', 'DeadTree_1', 'DeadTree_3'], leaves: { Leaves_NormalTree: 'Leaves_NormalTree_deep.png' }, under: ['Rock_Medium_2', 'Rock_Medium_3', 'Grass_Wispy_Short'], cover: ['Grass_Wispy_Short', 'Rock_Medium_1'] },
  // Voltreach — the Network Citadel. Salt-washed teal growth on dark basalt islands.
  lagoon:  { roof: 'teal', plaster: 'sky', base: 'UnevenBrick', grid: false, corner: 'Corner_Exterior_Brick', glow: 2.2, floors: 1, sssColor: '#7FE0E8', leafTint: '#4EB8B4', leafBoost: 1.3, barkTint: '#3A4E5E', trees: ['CommonTree_5', 'CommonTree_1'], leaves: { Leaves_NormalTree: 'Leaves_NormalTree_C.png' }, under: ['Plant_1_Big', 'Fern_1', 'Rock_Medium_2'], cover: ['Grass_Wispy_Short', 'Rock_Medium_1'] },
  college: { moss: 0.28, roof: 'slate', plaster: 'cream', base: 'UnevenBrick', grid: true, corner: 'Corner_Exterior_Wood', glow: 0.8, trees: ['CommonTree_1', 'CommonTree_3', 'TwistedTree_2'], leaves: { Leaves_NormalTree: 'Leaves_NormalTree_C.png', Leaves_TwistedTree: 'Leaves_TwistedTree_C.png' }, under: ['Bush_Common_Flowers', 'Fern_1'] },
};

const WHITE = new THREE.Color(1, 1, 1);
const matCache = new Map();
function villageMat(name, th) {
  const k = name + JSON.stringify([th.roof, th.plaster, th.snow, th.glow]); if (matCache.has(k)) return matCache.get(k);
  let m;
  switch (name) {
    case 'MI_RoundTiles': m = new THREE.MeshStandardMaterial({ map: tex(`roof_${th.roof}.jpg`), normalMap: tex('T_RoundTiles_Normal.jpg', false), roughness: 0.82 }); if (th.snow) addSnow(m, 0.5); break;
    case 'MI_Plaster': m = new THREE.MeshStandardMaterial({ map: tex(`plaster_${th.plaster}.jpg`), normalMap: tex('T_Plaster_Normal.jpg', false), roughness: 0.9 }); break;
    case 'MI_WoodTrim': case 'MI_WoodTrim_Wear': m = new THREE.MeshStandardMaterial({ map: tex('T_WoodTrim_BaseColor.jpg'), normalMap: tex('T_WoodTrim_Normal.jpg', false), roughness: 0.8, color: name === 'MI_WoodTrim_Wear' ? '#d8c8b8' : '#ffffff' }); if (th.snow) addSnow(m, 0.35); break;
    case 'MI_RockTrim': m = new THREE.MeshStandardMaterial({ map: tex('T_RockTrim_BaseColor.jpg'), normalMap: tex('T_RockTrim_Normal.jpg', false), roughness: 0.9 }); if (th.snow) addSnow(m, 0.4); break;
    case 'MI_Brick': m = new THREE.MeshStandardMaterial({ map: tex('T_Brick_BaseColor.jpg'), normalMap: tex('T_Brick_Normal.jpg', false), roughness: 0.9 }); break;
    case 'MI_RedBrick': m = new THREE.MeshStandardMaterial({ map: tex('T_RedBrick_BaseColor.jpg'), normalMap: tex('T_Brick_Normal.jpg', false), roughness: 0.9 }); break;
    case 'MI_UnevenBrick': m = new THREE.MeshStandardMaterial({ map: tex('T_UnevenBrick_BaseColor.jpg'), normalMap: tex('T_UnevenBrick_Normal.jpg', false), roughness: 0.92 }); if (th.snow) addSnow(m, 0.4); break;
    case 'MI_MetalOrnaments': m = new THREE.MeshStandardMaterial({ map: tex('T_MetalOrnaments_BaseColor.jpg'), metalness: 0.7, roughness: 0.45 }); break;
    case 'MI_Vine': m = new THREE.MeshStandardMaterial({ map: tex('T_VineLeaf.png'), alphaTest: 0.5, alphaToCoverage: GFX.msaa, side: THREE.DoubleSide, color: '#5a8a3a', roughness: 0.8 }); addTranslucency(m, { amount: 0.8 }); addWind(m, { amount: 0.003, flutter: 0.035 }); break;
    case 'MI_WindowGlass': m = new THREE.MeshStandardMaterial({ color: '#3a2a1e', emissive: '#ffb25a', emissiveIntensity: th.glow, roughness: 0.25, metalness: 0.1 }); break;
    default: m = new THREE.MeshStandardMaterial({ color: '#999', roughness: 0.9 });
  }
  m.envMapIntensity = name === 'MI_MetalOrnaments' ? 1 : 0.5; m.name = name; matCache.set(k, m); return m;
}
function natureMat(name, th, o = {}) {
  const leafFile = th.leaves?.[name]; const tint = o.tint || '#ffffff';
  const k = name + leafFile + th.snow + th.moss + th.leafTint + th.leafBoost + th.leafGlow + th.barkTint + tint + (o.glow || 0); if (matCache.has(k)) return matCache.get(k);
  let m;
  if (/^Leaves|^Flowers|^Grass/.test(name)) {
    const file = leafFile || { Leaves_NormalTree: 'Leaves_NormalTree_C.png', Leaves_TwistedTree: 'Leaves_TwistedTree_C.png', Leaves_Pine: 'Leaf_Pine_C.png', Leaves: 'Leaves.png', Flowers: 'Flowers.png', Grass: 'Grass.png' }[name];
    // A tint alone only darkens: the leaf texture is green, so violet foliage needs the
    // tint pushed past 1 (leafBoost) and, for a luminous realm, a little self-glow.
    const col = th.leafTint && tint === '#ffffff'
      ? new THREE.Color(th.leafTint).multiplyScalar(th.leafBoost ?? 1) : new THREE.Color(tint);
    m = new THREE.MeshStandardMaterial({ map: tex(file), alphaTest: 0.45, alphaToCoverage: GFX.msaa, side: THREE.DoubleSide, roughness: 0.88, color: col, envMapIntensity: 0.45 });
    if (th.leafGlow) { m.emissive = new THREE.Color(th.leafTint); m.emissiveMap = m.map; m.emissiveIntensity = th.leafGlow; }
    addTranslucency(m, { amount: /Grass|Flowers/.test(name) ? 1.0 : 0.85, color: th.sssColor || '#a9d472' });
    addRootShade(m, /Grass|Flowers|Clover/.test(name) ? { height: 0.3, amount: 0.4 } : { height: 0.8, amount: 0.34 });
    addWind(m, { amount: /Grass|Flowers/.test(name) ? 0.075 : 0.0020, stiff: 1, flutter: /Leaves_/.test(name) ? 0.065 : 0 });
    if (th.snow && /Pine|NormalTree/.test(name)) addSnow(m, 0.55);
  } else if (/^Bark/.test(name)) {
    m = new THREE.MeshStandardMaterial({ map: tex(name + '.jpg'), normalMap: tex(name + '_Normal.jpg', false), roughness: 0.9, color: tint === '#ffffff' && th.barkTint ? th.barkTint : tint }); addWind(m, { amount: 0.0007, stiff: 1 });
    if (th.snow) addSnow(m, 0.3); else if (th.moss) addRootShade(m, { height: 1.1, amount: 0.3, color: th.mossColor || '#425c2a' });
  } else if (name === 'Rocks') { m = new THREE.MeshStandardMaterial({ map: tex(th === THEMES.desert ? 'Rocks_Desert_Diffuse.jpg' : 'Rocks_Diffuse.jpg'), roughness: 0.92, color: new THREE.Color(tint).multiplyScalar(th === THEMES.desert ? 1.0 : 1.25) }); if (th.snow) addSnow(m, 0.5); else if (th.moss) addMoss(m, { amount: th.moss, color: th.mossColor || '#5c7f3a' }); }
  else if (name === 'PathRocks') { m = new THREE.MeshStandardMaterial({ map: tex('PathRocks_Diffuse.jpg'), roughness: 0.92, color: new THREE.Color(tint).multiplyScalar(1.2) }); if (th.moss) addMoss(m, { amount: th.moss * 0.7, color: th.mossColor || '#5c7f3a' }); }
  else if (name === 'Mushrooms') { m = new THREE.MeshStandardMaterial({ map: tex('Mushrooms.jpg'), roughness: 0.7 }); if (o.glow) { m.emissive = new THREE.Color('#7ff0e0'); m.emissiveMap = m.map; m.emissiveIntensity = o.glow; } }
  else m = new THREE.MeshStandardMaterial({ color: '#888' });
  matCache.set(k, m); return m;
}
export const kitMaterial = (name, th) => (/^MI_/.test(name) ? villageMat(name, th) : natureMat(name, th));

/* ------------------------------------------------------------------ */
/* House assembler                                                      */
/* ------------------------------------------------------------------ */
// Builds a timber/plaster or stone house on a 2 m grid: W x D footprint, 1–2 storeys, door on +z.
export function kitHouse({ W = 4, D = 6, floors = 2, theme = 'forest', seed = 1, extras = true } = {}) {
  const th = THEMES[theme] || THEMES.forest; const R = mulberry(seed);
  const byMat = new Map(); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  const put = (name, x, y, z, ry = 0, s = 1) => { m4.compose(v.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), one.clone().setScalar(s)); for (const p of piece(name)) { const g = p.geo.clone().applyMatrix4(m4); (byMat.get(p.mat) || byMat.set(p.mat, []).get(p.mat)).push(g); } };
  const wallKind = (f) => (th.allStone || (f === 0 && th.base && R() < 0.75) ? 'UnevenBrick' : 'Plaster');
  const storeys = th.floors ? Math.min(floors, th.floors) : floors;
  for (let f = 0; f < storeys; f++) {
    const y = f * 3.12; const kind = wallKind(f);
    const sides = [[0, D / 2, 0, W, 'front'], [0, -D / 2, Math.PI, W, 'back'], [W / 2, 0, Math.PI / 2, D, 'side'], [-W / 2, 0, -Math.PI / 2, D, 'side']];
    for (const [cx, cz, ry, len, side] of sides) {
      const n = len / 2;
      for (let i = 0; i < n; i++) {
        const t = (i - (n - 1) / 2) * 2; const x = cx + Math.cos(ry) * t, z = cz - Math.sin(ry) * t;
        const door = f === 0 && side === 'front' && i === Math.floor((n - 1) / 2);
        const win = !door && (side !== 'back' || f > 0) && (i + f) % 2 === (side === 'front' ? 1 : 0);
        let name;
        if (door) name = `Wall_${kind}_Door_Round`;
        else if (win) name = kind === 'UnevenBrick' ? (R() < 0.5 ? 'Wall_UnevenBrick_Window_Wide_Round' : 'Wall_UnevenBrick_Window_Thin_Round') : (R() < 0.5 ? 'Wall_Plaster_Window_Wide_Round' : 'Wall_Plaster_Window_Thin_Round');
        else name = kind === 'Plaster' && th.grid && R() < 0.5 ? 'Wall_Plaster_WoodGrid' : `Wall_${kind}_Straight`;
        put(name, x, y, z, ry);
        if (door) put(R() < 0.5 ? 'Door_1_Round' : 'Door_2_Round', x - Math.cos(ry) * 0.52 + Math.sin(ry) * 0.02, y, z + Math.sin(ry) * 0.52 + Math.cos(ry) * 0.02, ry);
        if (win) { const thin = name.includes('Thin'); put(thin ? 'Window_Thin_Round1' : 'Window_Wide_Round1', x, y, z, ry); if (extras && R() < 0.45) put(thin ? 'WindowShutters_Thin_Round_Open' : 'WindowShutters_Wide_Round_Open', x, y, z, ry); }
      }
    }
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) put(th.corner, sx * W / 2, y, sz * D / 2, 0);
    if (f > 0) for (const [cx, cz, ry, len] of sides) for (let i = 0; i < len / 2; i++) { const t = (i - (len / 2 - 1) / 2) * 2; put('Wall_BottomCover', cx + Math.cos(ry) * t, y, cz - Math.sin(ry) * t, ry); }
  }
  const top = storeys * 3.12;
  put(`Roof_RoundTiles_${W}x${D}`, 0, top, 0, 0);
  put(`Roof_Front_Brick${W}`, 0, top, D / 2 - 0.01, 0); put(`Roof_Front_Brick${W}`, 0, top, -D / 2 + 0.01, Math.PI);
  if (extras && R() < 0.7) put(R() < 0.5 ? 'Prop_Chimney' : 'Prop_Chimney2', W / 2 - 0.9, top + 0.4, -D / 4, 0);
  if (extras && !th.snow && theme !== 'desert' && R() < 0.5) put(['Prop_Vine1', 'Prop_Vine2', 'Prop_Vine4'][Math.floor(R() * 3)], -W / 2 - 0.12, top - 0.3, D / 4 * (R() < 0.5 ? 1 : -1), -Math.PI / 2);
  const grp = new THREE.Group();
  for (const [mat, list] of byMat) { const mesh = new THREE.Mesh(mergeGeometries(list), villageMat(mat, th)); mesh.castShadow = mat !== 'MI_WindowGlass'; mesh.receiveShadow = true; grp.add(mesh); list.forEach((g) => g.dispose()); }
  return { group: grp, hw: W / 2 + 0.3, hd: D / 2 + 0.3, height: top + (W === 4 ? 3.7 : W === 6 ? 4.9 : 6) };
}

/* ------------------------------------------------------------------ */
/* Scattering                                                           */
/* ------------------------------------------------------------------ */
// items: [{x,y,z,ry,s}] — one InstancedMesh per material of the piece
// Seed points in clumps rather than evenly. Real undergrowth grows in patches, and an
// even scatter is the single biggest reason a dense forest still reads as sparse: the
// eye sees the regularity before it sees the quantity.
// Returns {x, z, t} where t is 0 at the clump centre and 1 at its edge, so callers can
// make the middle of a patch taller/denser than its fringe.
export function clusterPoints({ rand, clumps = 16, per = [5, 12], spread = 3.5, inner = 8, outer = 50, accept }) {
  const out = [];
  for (let c = 0; c < clumps; c++) {
    const a = rand() * Math.PI * 2, d = inner + Math.pow(rand(), 0.7) * (outer - inner);
    const cx = Math.cos(a) * d, cz = Math.sin(a) * d;
    if (accept && !accept(cx, cz)) continue;
    const n = per[0] + Math.floor(rand() * (per[1] - per[0] + 1));
    for (let i = 0; i < n; i++) {
      const ra = rand() * Math.PI * 2, rr = Math.pow(rand(), 0.55) * spread;
      const x = cx + Math.cos(ra) * rr, z = cz + Math.sin(ra) * rr;
      if (accept && !accept(x, z)) continue;
      out.push({ x, z, t: rr / spread, d: Math.hypot(x, z) });
    }
  }
  return out;
}

export function scatter(name, items, theme = 'forest', { tint, shadow = true, glow = 0 } = {}) {
  const th = THEMES[theme] || THEMES.forest; const grp = new THREE.Group(); if (!items.length) return grp;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (const part of piece(name)) {
    const mat = /^MI_/.test(part.mat) ? villageMat(part.mat, th) : natureMat(part.mat, th, { tint, glow });
    const im = new THREE.InstancedMesh(part.geo, mat, items.length);
    items.forEach((it, i) => { m4.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(it.rx || 0, it.ry || 0, 0)), s.setScalar(it.s || 1)); im.setMatrixAt(i, m4); });
    // Per-instance colour jitter so a stand of trees is not one flat green. three
    // multiplies diffuse by instanceColor automatically once the attribute exists.
    if (/Leaves|Grass|Flowers|Plant|Fern|Bush|Clover/.test(part.mat) || /Leaves|Bush|Fern|Plant|Grass|Clover/.test(name)) {
      const col = new Float32Array(items.length * 3), c = new THREE.Color();
      for (let i = 0; i < items.length; i++) {
        const h = Math.sin((items[i].x * 12.9898 + items[i].z * 78.233 + i) * 0.5) * 0.5 + 0.5;  // stable per position
        c.setHSL(0.33 + (h - 0.5) * 0.045, 0.5 + (h - 0.5) * 0.25, 0.5 + (h - 0.5) * 0.17);
        // keep it a tint, not a recolour: pull most of the way back toward white
        c.lerp(WHITE, 0.62);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      im.instanceColor = new THREE.InstancedBufferAttribute(col, 3);
    }
    im.castShadow = shadow && !/Grass|Flowers/.test(part.mat); im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im);
  }
  return grp;
}
function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
