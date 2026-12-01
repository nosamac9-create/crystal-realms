import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ClothRig, skinPanel } from './cloth.js';
import { realmById, realmByBiome, realmByKey, REALMS } from '../data/realms.js';
import cognaraMark from '../assets/realms/cognara-mark.svg?raw';
import aegisMark from '../assets/realms/aegis-mark.svg?raw';
import forgehavenMark from '../assets/realms/forgehaven-mark.svg?raw';
import axiomMark from '../assets/realms/axiom-mark.svg?raw';
import honeyvaleMark from '../assets/realms/honeyvale-mark.svg?raw';
import voltreachMark from '../assets/realms/voltreach-mark.svg?raw';

/* ==================================================================
   The academy uniform.

   Every player and every student NPC wears the same thing: a navy
   high-collared coat over a pale shirt, charcoal trousers (a pleated
   skirt for the female cut), tall boots, and a flowing cape. Only the
   colours change — tie, collar edge, lapels, cuffs, belt, cape and the
   house badge all take the wearer's realm palette from data/realms.js.

   The cloth is CC0 Quaternius geometry (the same garment parts the rest
   of the cast uses) with our own recoloured maps; everything that
   carries a realm colour is our own geometry, built here. That is what
   lets six realms share one pair of textures.
   ================================================================== */

const MARKS = {
  cognara: cognaraMark, aegis: aegisMark, forgehaven: forgehavenMark,
  axiom: axiomMark, honeyvale: honeyvaleMark, voltreach: voltreachMark,
};

/* ------------------------------------------------------------------ */
/* The house badge                                                      */
/* ------------------------------------------------------------------ */
/**
 * Paint a realm's 32px mark onto a canvas by replaying its SVG through Path2D.
 *
 * Drawing it rather than loading it keeps the badge legible up close without
 * going near an <img src="data:..."> — the whole asset pipeline here avoids
 * data: URLs, and a Path2D replay needs no network, no decode and no CSP
 * exception. The marks only use <path>, <rect> and <circle>, so the parser
 * below only has to understand those three.
 */
const badgeTextures = new Map();
function badgeTexture(realmKey) {
  if (badgeTextures.has(realmKey)) return badgeTextures.get(realmKey);
  const svg = MARKS[realmKey];
  const S = 256, VB = 48;              // the marks are all drawn in a 48-unit box
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.scale(S / VB, S / VB);

  if (svg) {
    const paint = (el) => {
      const at = (n) => (el.match(new RegExp(`${n}="([^"]*)"`)) || [])[1];
      const fill = at('fill'), stroke = at('stroke'), sw = parseFloat(at('stroke-width') || 1);
      let p = null;
      if (el.startsWith('<path')) p = new Path2D(at('d'));
      else if (el.startsWith('<rect')) {
        p = new Path2D();
        const [x, y, w, h, r] = ['x', 'y', 'width', 'height', 'rx'].map((k) => parseFloat(at(k) || 0));
        p.roundRect(x, y, w, h, r || 0);
      } else if (el.startsWith('<circle')) {
        p = new Path2D();
        p.arc(parseFloat(at('cx')), parseFloat(at('cy')), parseFloat(at('r')), 0, Math.PI * 2);
      }
      if (!p) return;
      if (fill && fill !== 'none') { g.fillStyle = fill; g.fill(p); }
      if (stroke && stroke !== 'none') { g.strokeStyle = stroke; g.lineWidth = sw; g.stroke(p); }
    };
    for (const m of svg.matchAll(/<(?:path|rect|circle)\b[^>]*?\/?>/g)) paint(m[0]);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  badgeTextures.set(realmKey, t);
  return t;
}

/* ------------------------------------------------------------------ */
/* Uniform pieces — our geometry, tinted per realm                      */
/* ------------------------------------------------------------------ */
const cloth = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, metalness: 0, ...o });
const trim = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.45 });

/** Standing academy collar with a realm-coloured edge, and the tie beneath it. */
function makeCollarAndTie(P, sex) {
  const g = new THREE.Group();
  const navy = cloth('#1A2238', { roughness: 0.88 });
  // the collar: a short open cone round the neck, cut away at the front
  const arc = Math.PI * 1.58;
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.07, 0.062, 22, 1, true, Math.PI / 2 - arc / 2, arc), navy);
  col.position.y = 0.014; g.add(col);
  const edge = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0845, 0.0845, 0.013, 22, 1, true, Math.PI / 2 - arc / 2, arc), trim(P.primary));
  edge.position.y = 0.042; g.add(edge);
  // piping down the coat's front seam, curving forward with the chest
  for (const s of [-1, 1]) {
    const pipe = new THREE.BoxGeometry(0.009, 0.1, 0.007, 1, 5, 1);
    pipe.translate(0, -0.05, 0);
    const pp = pipe.attributes.position;
    for (let i = 0; i < pp.count; i++) {
      const t = -pp.getY(i) / 0.1;
      pp.setZ(i, pp.getZ(i) + t * 0.036);
      pp.setX(i, pp.getX(i) + t * s * 0.016);
    }
    pipe.computeVertexNormals();
    const m = new THREE.Mesh(pipe, trim(P.accent));
    m.position.set(s * 0.03, -0.012, 0.072); g.add(m);
  }
  // the tie: a knot and a tapered blade down the chest
  const knot = new THREE.Mesh(new RoundedBoxGeometry(0.021, 0.019, 0.013, 2, 0.005), cloth(P.primary, { roughness: 0.65 }));
  knot.position.set(0, -0.018, 0.077); g.add(knot);
  const blade = new THREE.BoxGeometry(0.024, 0.125, 0.008, 1, 6, 1);
  blade.translate(0, -0.0625, 0);
  const bp = blade.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const t = -bp.getY(i) / 0.125;
    bp.setX(i, bp.getX(i) * (1 - t * 0.35) * (t > 0.92 ? 0.2 : 1));
    bp.setZ(i, bp.getZ(i) + t * 0.042);   // the chest falls away forward, so the tie must too
  }
  blade.computeVertexNormals();
  const tie = new THREE.Mesh(blade, cloth(P.primary, { roughness: 0.62 }));
  tie.position.set(0, -0.03, 0.077); tie.rotation.x = -0.08; g.add(tie);
  // one accent stripe across the tie, the way a house tie is banded
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.009, 0.01), cloth(P.accent, { roughness: 0.6 }));
  band.position.set(0, -0.082, 0.1); band.rotation.set(-0.08, 0, 0.32); g.add(band);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/** The house badge: a small shield plaque on the chest carrying the realm's mark. */
function makeBadge(realm) {
  const g = new THREE.Group();
  const P = realm.palette;
  // a rim of house metal round a dark plate, so the mark reads rather than the plaque
  const rim = new THREE.Mesh(new RoundedBoxGeometry(0.044, 0.05, 0.006, 2, 0.006), trim(P.accent));
  g.add(rim);
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.037, 0.043, 0.007, 2, 0.005), cloth(P.ink, { roughness: 0.55 }));
  plate.position.z = 0.001; g.add(plate);
  const map = badgeTexture(realm.key);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.033, 0.033), new THREE.MeshStandardMaterial({
    map, transparent: true, roughness: 0.45, metalness: 0.15,
    emissive: new THREE.Color(P.glow), emissiveIntensity: 0.3, emissiveMap: map,
  }));
  face.position.z = 0.0055; g.add(face);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/** Cuff bands on both forearms. */
function makeCuff(P) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.047, 0.024, 14, 1, true), trim(P.primary));
  g.add(band);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.008, 14, 1, true), trim(P.accent));
  edge.position.y = -0.018; g.add(edge);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/** Waist belt with a realm-coloured buckle. */
// The Ranger coat already carries two leather belts of its own, so the uniform adds
// only the house buckle over them rather than a third strap.
function makeBuckle(P) {
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new RoundedBoxGeometry(0.054, 0.044, 0.014, 2, 0.006), trim(P.accent));
  plate.position.set(0, 0, 0.112); g.add(plate);
  const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.013), new THREE.MeshStandardMaterial({
    color: P.primary, emissive: P.glow, emissiveIntensity: 0.7, roughness: 0.3 }));
  stud.position.set(0, 0, 0.122); g.add(stud);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/* ------------------------------------------------------------------ */
/* The pleated skirt                                                    */
/* ------------------------------------------------------------------ */
// One closed ring with the pleats modelled into the geometry, skinned to the
// pelvis and both thighs. The strand-cloth skirt before it could be pushed
// apart between columns, which opened a slit down the front; a single welded
// mesh with smoothly varying weights cannot open anywhere, in any pose. The
// hem follows the near leg enough that a stride reads through the cloth.
// Duplicated ring positions give the trim bands a hard edge, not a gradient.
const SKIRT_T = [0, 0.25, 0.5, 0.68, 0.78, 0.78, 0.86, 0.86, 0.94, 0.94, 1];
const SKIRT_TRIM = new Set([5, 6, 9, 10]);         // ring indices in realm colour

function makeSkirt(P, bone) {
  const pelvis = bone('pelvis'), tl = bone('thigh_l'), tr = bone('thigh_r'), knee = bone('calf_l');
  if (!pelvis || !tl || !tr || !knee) return null;
  const pw = new THREE.Vector3().setFromMatrixPosition(pelvis.matrixWorld);
  const kneeY = new THREE.Vector3().setFromMatrixPosition(knee.matrixWorld).y;
  const sideL = Math.sign(new THREE.Vector3().setFromMatrixPosition(tl.matrixWorld).x - pw.x) || 1;
  const SEG = 48, PLEATS = 12;
  const topY = pw.y + 0.05, hemY = kneeY + 0.055;   // waist, to just above the knee
  const R0 = 0.14, R1 = 0.215;
  const grey = new THREE.Color('#515A6B'), band = new THREE.Color(P.primary);
  const pos = [], col = [], si = [], sw = [], idx = [];
  for (let c = 0; c < SEG; c++) {
    const a = (c / SEG) * Math.PI * 2;
    // the pleats: a triangle wave on the radius, deeper toward the hem
    const saw = Math.abs(((a * PLEATS) / (Math.PI * 2)) % 1 - 0.5) * 2 - 0.5;
    for (let r = 0; r < SKIRT_T.length; r++) {
      const t = SKIRT_T[r];
      // widens quickly at the top so the hips sit inside it, then eases to the hem
      const rad = (R0 + (R1 - R0) * Math.pow(t, 0.72)) * (1 + saw * 0.085 * (0.25 + 0.75 * t));
      // more room in front than behind: that is where the stride swings the thigh
      const oz = Math.cos(a) > 0 ? 1.13 : 1.04;
      pos.push(pw.x + Math.sin(a) * rad, topY + (hemY - topY) * t, pw.z - 0.012 + Math.cos(a) * rad * oz);
      const cc = SKIRT_TRIM.has(r) ? band : grey; col.push(cc.r, cc.g, cc.b);
      // waist on the pelvis; toward the hem the near thigh pulls, gently — at high
      // thigh weight the hem wraps each leg and rides up the forward one, so the
      // legs stay a minority share and the skirt swings as a bell. Continuous
      // weights round the ring are what make it tear-proof.
      const sl = 0.5 + 0.5 * Math.sin(a) * sideL;
      // the front panel follows the legs hardest — a sprinting knee lifts straight
      // through it otherwise; the back stays calmer so it hangs like cloth
      const amp = 0.45 + 0.21 * Math.max(0, Math.cos(a));
      const wl = t * sl * amp, wr = t * (1 - sl) * amp;
      si.push(0, 1, 2, 0); sw.push(1 - wl - wr, wl, wr, 0);
    }
  }
  const NR = SKIRT_T.length;
  for (let c = 0; c < SEG; c++) {
    const A = c * NR, B = ((c + 1) % SEG) * NR;
    for (let r = 0; r < NR - 1; r++) idx.push(A + r, B + r, B + r + 1, A + r, B + r + 1, A + r + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(idx); geo.computeVertexNormals();
  // wind the faces outward, whichever way the loop above happened to go
  const nrm = geo.attributes.normal; let facing = 0;
  for (let i = 0; i < nrm.count; i++) {
    facing += nrm.getX(i) * (pos[i * 3] - pw.x) + nrm.getZ(i) * (pos[i * 3 + 2] - pw.z);
  }
  if (facing < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t2 = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t2; }
    geo.setIndex(idx); geo.computeVertexNormals();
  }
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.86, metalness: 0.02,
  }));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  // The geometry is authored in world space at build time, so the bind matrix is
  // identity: with the default 'attached' bind mode three.js recomputes
  // bindMatrixInverse from the mesh's world matrix every frame, which cancels the
  // model transform and leaves pure bone-space deformation — root motion included.
  mesh.bind(new THREE.Skeleton([pelvis, tl, tr]), new THREE.Matrix4());
  return mesh;
}

/** Stocking shell materials: the leg, then its realm-trimmed welt. */
export function stockingMats(realmKey) {
  const P = realmByKey(realmKey).palette;
  return [
    new THREE.MeshStandardMaterial({ color: '#15171E', roughness: 0.62, metalness: 0.05 }),
    new THREE.MeshStandardMaterial({ color: P.primary, roughness: 0.48, metalness: 0.3,
      emissive: new THREE.Color(P.glow), emissiveIntensity: 0.1 }),
  ];
}

/* ------------------------------------------------------------------ */
/* The cape                                                            */
/* ------------------------------------------------------------------ */
// Nine strands along a shoulder arc, three joints each, so it wraps the
// shoulders and falls in folds instead of hanging as one flat panel. Gold edging
// all the way round, as on the board, with a thin line of realm light inside it.
const CAPE_RINGS = [0, 0.3, 0.8, 1.4, 2.0, 2.5, 2.78, 2.78, 2.92, 2.92, 3.0];
const GOLD = '#C7A357';

function makeCapePanel(P) {
  const N = 9, SEG = 0.33, SPAN = Math.PI * 1.46, FOLD = 0.05;
  const az = (i) => Math.PI + ((i / (N - 1)) - 0.5) * SPAN;     // PI = centre back
  // the odd strands stand a little proud, so the cape falls in folds rather than
  // as one smooth cone
  const rad = (i) => 0.135 + Math.sin((i / (N - 1)) * Math.PI) * 0.058 + (i % 2 ? 0.014 : 0);
  const rig = new ClothRig({
    count: N, links: 3, segLen: SEG,
    anchor: (i) => new THREE.Vector3(Math.sin(az(i)) * rad(i),
      -0.012 - Math.sin((i / (N - 1)) * Math.PI) * 0.028, Math.cos(az(i)) * rad(i)),
    // down, drifting outward and back so the hem clears the heels
    dir: (i, k) => {
      const out = [0.07, 0.12, 0.18][k] + (i === 0 || i === N - 1 ? 0.04 : 0);
      return new THREE.Vector3(Math.sin(az(i)) * out, -1, Math.cos(az(i)) * out - 0.05 * k);
    },
    stiffness: 0.1, damping: 0.88, gravity: -9, margin: FOLD,
  });
  // thin columns hugging both front edges so the gold border stays a border; a
  // valley between every pair of strands gives the cape its hanging folds
  const columns = [{ strand: 0, blend: 0 }, { strand: 0, blend: 0.08 }];
  for (let i = 0; i < N - 1; i++) {
    if (i > 0) columns.push({ strand: i, blend: 0 });
    columns.push({ strand: i, blend: 0.5, radial: -FOLD });
  }
  columns.push({ strand: N - 2, blend: 0.92 }, { strand: N - 2, blend: 1 });
  const last = columns.length - 1;
  const body = new THREE.Color(P.deep), gold = new THREE.Color(GOLD), glow = new THREE.Color(P.glow);
  const geo = skinPanel(rig, {
    columns, rings: CAPE_RINGS,
    // gold down both front edges and round the hem, with a line of realm light inside it
    color: (c, r) => (c <= 1 || c >= last - 1 || r >= 9 ? gold : r >= 7 ? glow : body),
  });
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.78, metalness: 0.12,
  });
  // the lining is a lift of the realm colour, not the realm colour: a full-strength
  // primary on the inside turns the whole cape that colour as soon as it opens
  lineCape(mat, new THREE.Color(P.primary).lerp(new THREE.Color('#0B1120'), 0.68));
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return { rig, mesh };
}

/** Tint the inside of the cape, the way the board's capes show a lighter lining. */
function lineCape(mat, color) {
  const c = new THREE.Color(color);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLining = { value: c };
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform vec3 uLining;\nvoid main() {')
      .replace('#include <color_fragment>',
        '#include <color_fragment>\n\tif (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, uLining, 0.72);');
  };
  mat.customProgramCacheKey = () => 'capeLining' + c.getHexString();
  return mat;
}

/** The static mantle the cape hangs from: a yoke over the shoulders and a clasp. */
function makeMantle(P) {
  const g = new THREE.Group();
  const prof = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; prof.push(new THREE.Vector2(0.1 + t * 0.075, 0.035 - t * 0.085)); }
  const geo = new THREE.LatheGeometry(prof, 28, Math.PI * 0.33, Math.PI * 1.34);
  const yoke = new THREE.Mesh(geo, cloth(P.deep, { side: THREE.DoubleSide, roughness: 0.8 }));
  g.add(yoke);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.009, 6, 26, Math.PI * 1.34),
    trim(GOLD));
  edge.rotation.set(Math.PI / 2, 0, -Math.PI * 0.33 - Math.PI * 1.34 + Math.PI / 2);
  edge.position.y = 0.033; g.add(edge);
  // the clasp at the throat, a house gem in a gold ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.006, 8, 18), trim(GOLD));
  ring.position.set(0, 0.012, 0.108); g.add(ring);
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), new THREE.MeshStandardMaterial({
    color: P.primary, emissive: new THREE.Color(P.glow), emissiveIntensity: 0.9,
    roughness: 0.2, metalness: 0.4, flatShading: true }));
  gem.scale.z = 0.5; gem.position.set(0, 0.012, 0.11); g.add(gem);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/* ------------------------------------------------------------------ */
/* The design                                                           */
/* ------------------------------------------------------------------ */
// One part set per body type. The male cut is coat, sleeves, trousers and tall
// boots; the female cut from the board is the same jacket over a pleated skirt,
// so it carries no trousers at all — bare legs are cut from the base character
// and the stockings are built onto them (see legPieces in human.js).
const PARTS = {
  m: ['Male_Ranger_Body', 'Male_Ranger_Arms', 'Male_Ranger_Legs', 'Male_Ranger_Feet_Boots'],
  f: ['Female_Ranger_Body', 'Female_Ranger_Arms', 'Female_Peasant_Feet'],
};

/**
 * The academy uniform for one wearer.
 * @param {string} realmKey  which realm's colours (cognara, aegis, ...)
 * @param {object} opts      sex, skin, hair, hairColor, scale — the things a player picks
 */
export function academyDesign(realmKey, { sex = 'm', skin = 'warm', hair, hairColor = '#241812', scale } = {}) {
  const realm = realmByKey(realmKey);
  return {
    sex,
    parts: PARTS[sex] || PARTS.m,
    // the cloth maps are shared; `uniform` is what tells buildHuman to add the layers
    pal: { Ranger: 'academy_coat', Peasant: 'academy_trouser' },
    skin,
    hair: hair || (sex === 'f' ? 'Hair_Long' : 'Hair_SimpleParted'),
    hairColor,
    uniform: realm.key,
    bareLegs: sex === 'f',
    scale,
  };
}

/** The same uniform, chosen by major id (the player's own realm) or by biome (NPCs). */
export const uniformForMajor = (majorId, opts) => academyDesign(realmById(majorId).key, opts);
export const uniformForBiome = (biome, opts) => academyDesign(realmByBiome(biome).key, opts);

/* ------------------------------------------------------------------ */
/* Assembly hook, called from buildHuman                                */
/* ------------------------------------------------------------------ */
/**
 * Hang the uniform's own layers on an assembled body.
 * @param {string} realmKey
 * @param {object} api  { attach, bone, sex, host } from buildHuman
 * @returns {{rigs: ClothRig[]}} the simulated garments the animator should step
 */
export function dressUniform(realmKey, { attach, bone, sex, host }) {
  const realm = realmByKey(realmKey);
  const P = realm.palette;
  const rigs = [];

  attach(bone('neck_01'), makeCollarAndTie(P, sex), new THREE.Vector3(0, 0.02, 0.005));
  attach(bone('spine_03'), makeBadge(realm), new THREE.Vector3(sex === 'f' ? -0.066 : -0.074, 0.155, sex === 'f' ? 0.112 : 0.118));
  attach(bone('pelvis'), makeBuckle(P), new THREE.Vector3(0, 0.055, 0));
  for (const [b, s] of [['lowerarm_l', -1], ['lowerarm_r', 1]]) {
    attach(bone(b), makeCuff(P), new THREE.Vector3(s * 0.11, -0.01, 0));
  }

  // A simulated garment hangs its bones off the body, and its skin lives next to
  // the rest of the character's meshes — attach() places the rig, host holds the mesh.
  const wear = ({ rig, mesh }, boneName, offset) => {
    if (!attach(bone(boneName), rig.root, offset)) return;
    host.add(mesh);
    rig.bind(mesh);
    rigs.push(rig);
  };
  if (sex === 'f') {
    const skirt = makeSkirt(P, bone);
    if (skirt) host.add(skirt);
  }
  attach(bone('spine_03'), makeMantle(P), new THREE.Vector3(0, 0.18, -0.005));
  wear(makeCapePanel(P), 'spine_03', new THREE.Vector3(0, 0.185, -0.01));
  return { rigs };
}

/** Every realm key, for the lineup tooling. */
export const REALM_KEYS = REALMS.map((r) => r.key);
