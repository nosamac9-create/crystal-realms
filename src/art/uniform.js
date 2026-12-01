import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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

/** The pleated skirt of the female cut. */
function makeSkirt(P) {
  const g = new THREE.Group();
  const len = 0.3, top = 0.105, bot = 0.17;
  const geo = new THREE.CylinderGeometry(top, bot, len, 40, 4, true);
  geo.translate(0, -len / 2, 0);
  const a = geo.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
    const ang = Math.atan2(x, z), t = -y / len;
    const f = 1 + Math.sin(ang * 14) * 0.055 * (0.25 + t);   // the pleats
    a.setXYZ(i, x * f, y, z * f);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, cloth('#232B40', { side: THREE.DoubleSide, roughness: 0.88 }));
  m.castShadow = true; g.add(m);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.172, 0.172, 0.016, 40, 1, true), trim(P.primary));
  hem.position.y = -len + 0.008; g.add(hem);
  return g;
}

/* ------------------------------------------------------------------ */
/* The design                                                           */
/* ------------------------------------------------------------------ */
// One part set per body type, so the cut is identical across the whole college.
const PARTS = {
  m: ['Male_Ranger_Body', 'Male_Ranger_Arms', 'Male_Ranger_Legs', 'Male_Ranger_Feet_Boots'],
  f: ['Female_Ranger_Body', 'Female_Ranger_Arms', 'Female_Ranger_Legs', 'Female_Ranger_Feet'],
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
 * @param {object} api  { attach, bone, sex, root } from buildHuman
 * @returns {{cape: THREE.Object3D|null}} pieces the animator should drive
 */
export function dressUniform(realmKey, { attach, bone, sex, makeCape }) {
  const realm = realmByKey(realmKey);
  const P = realm.palette;
  const out = { cape: null };

  attach(bone('neck_01'), makeCollarAndTie(P, sex), new THREE.Vector3(0, 0.02, 0.005));
  attach(bone('spine_03'), makeBadge(realm), new THREE.Vector3(sex === 'f' ? -0.066 : -0.074, 0.155, sex === 'f' ? 0.112 : 0.118));
  attach(bone('pelvis'), makeBuckle(P), new THREE.Vector3(0, 0.055, 0));
  for (const [b, s] of [['lowerarm_l', -1], ['lowerarm_r', 1]]) {
    attach(bone(b), makeCuff(P), new THREE.Vector3(s * 0.11, -0.01, 0));
  }
  if (sex === 'f') attach(bone('pelvis'), makeSkirt(P), new THREE.Vector3(0, 0.02, 0));

  // the cape: realm primary outside, accent collar, reusing the existing cloth sim hook
  // the board's capes are deep and sober with bright trim, not a block of realm colour
  const cape = makeCape(P.deep, { collar: P.primary, edge: P.glow, full: true });
  if (attach(bone('spine_03'), cape, new THREE.Vector3(0, 0.14, -0.06))) out.cape = cape.userData.pivot;
  return out;
}

/** Every realm key, for the lineup tooling. */
export const REALM_KEYS = REALMS.map((r) => r.key);
