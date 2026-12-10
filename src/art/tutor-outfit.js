import * as THREE from 'three';
import { REALMS } from '../data/realms.js';
import { cloth, trim, GOLD } from './uniform.js';
import { makeCapelet, keepUpright, plantStaff } from './outfit-parts.js';

/* The Tutor Guide's outfit: a senior master's long robe.
   The body underneath is the CC0 Quaternius peasant outfit. Everything
   here is our own geometry: the robe skirt, bell sleeves, mantle, the
   stole and hem that carry all six realm colours, and the crystal staff. */

export const IVORY = '#E6DCC6';
const SLATE = '#262B3D';
const WOOD = '#4E3826';
const TAU = Math.PI * 2;

const realmCloth = (color) => cloth(color, { emissive: color, emissiveIntensity: 0.22, roughness: 0.7 });

const SKIRT = { length: 1.02, waist: 0.17, hem: 0.44 };
const skirtRadius = (down) => SKIRT.waist + (SKIRT.hem - SKIRT.waist) * down;

// Folds that get deeper toward the hem, and a waist that is flatter front to back.
function pleat(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const down = -p.getY(i) / SKIRT.length;
    const fold = 1 + Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * 10) * 0.055 * down;
    p.setX(i, p.getX(i) * fold);
    p.setZ(i, p.getZ(i) * fold * (0.8 + 0.1 * down));
  }
  geo.computeVertexNormals();
  return geo;
}

// One ring of the skirt between two heights (0 = waist, 1 = hem).
function skirtBand(from, to, material, { start = 0, sweep = TAU, lift = 0, rows = 1 } = {}) {
  const geo = new THREE.CylinderGeometry(skirtRadius(from) + lift, skirtRadius(to) + lift,
    (to - from) * SKIRT.length, Math.round(48 * sweep / TAU), rows, true, start, sweep);
  geo.translate(0, -(from + to) / 2 * SKIRT.length, 0);
  return new THREE.Mesh(pleat(geo), material);
}

/** The long skirt of the robe, with a hem band split into the six realm colours. */
function makeRobeSkirt() {
  const g = new THREE.Group();
  g.add(skirtBand(0, 1, cloth(IVORY, { side: THREE.DoubleSide }), { rows: 8 }));
  g.add(skirtBand(0.86, 0.885, trim(GOLD), { lift: 0.004 }));
  REALMS.forEach((realm, i) => {
    g.add(skirtBand(0.89, 0.975, realmCloth(realm.palette.primary), { start: i * TAU / 6, sweep: TAU / 6, lift: 0.004 }));
  });
  const cord = new THREE.Mesh(new THREE.TorusGeometry(SKIRT.waist + 0.004, 0.012, 8, 32), trim(GOLD));
  cord.rotation.x = Math.PI / 2; cord.scale.y = 0.8;
  g.add(cord);
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/** A wide sleeve that opens toward the wrist and hangs longer at the back. */
function makeBellSleeve() {
  const LENGTH = 0.27;
  const geo = new THREE.CylinderGeometry(0.06, 0.125, LENGTH, 18, 5, true);
  geo.translate(0, -LENGTH / 2, 0);
  const p = geo.attributes.position, colours = [];
  const ivory = new THREE.Color(IVORY), gold = new THREE.Color(GOLD);
  for (let i = 0; i < p.count; i++) {
    const down = -p.getY(i) / LENGTH;
    const back = Math.max(0, -p.getZ(i) / 0.125);
    p.setY(i, p.getY(i) - down * down * back * 0.13);
    colours.push(...(down > 0.9 ? gold : ivory).toArray());
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }));
  mesh.castShadow = true;
  return mesh;
}

// How far forward the stole sits at a given distance below the collar:
// flat down the chest, then out along the slope of the skirt.
const stoleForward = (d) => (d < 0.42 ? d * 0.05 : 0.021 + (d - 0.42) * 0.27);

function stolePiece(from, to, material) {
  const geo = new THREE.BoxGeometry(0.062, to - from, 0.01, 1, 4, 1);
  geo.translate(0, -(from + to) / 2, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + stoleForward(-p.getY(i)));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, material);
}

/** The master's stole: two bands down the front, three realm colours on each. */
function makeStole() {
  const g = new THREE.Group();
  const gold = trim(GOLD), slate = cloth(SLATE);
  [-1, 1].forEach((side, s) => {
    const band = new THREE.Group();
    band.position.x = side * 0.068;
    band.add(stolePiece(0, 0.3, slate));
    REALMS.slice(s * 3, s * 3 + 3).forEach((realm, i) => {
      const top = 0.3 + i * 0.17;
      band.add(stolePiece(top, top + 0.02, gold));
      band.add(stolePiece(top + 0.02, top + 0.17, realmCloth(realm.palette.primary)));
    });
    band.add(stolePiece(0.81, 0.85, gold));
    g.add(band);
  });
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

/** A tall staff with a pale crystal on top and one small gem for each realm. */
function makeStaff() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 1.84, 8), cloth(WOOD, { roughness: 0.7 }));
  shaft.position.y = 0.07; g.add(shaft);
  for (const y of [-0.82, 0.02, 0.9]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.035, 10), trim(GOLD));
    ring.position.y = y; g.add(ring);
  }
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 24), trim(GOLD));
  cradle.position.y = 1.07; g.add(cradle);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), new THREE.MeshPhysicalMaterial({
    color: '#FFF6E0', emissive: '#FFE9B8', emissiveIntensity: 1.1, roughness: 0.1, clearcoat: 1, flatShading: true }));
  crystal.scale.y = 1.9; crystal.position.y = 1.08; g.add(crystal);
  const gems = new THREE.Group();
  gems.position.y = 1.07;
  REALMS.forEach((realm, i) => {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.017, 0), new THREE.MeshStandardMaterial({
      color: realm.palette.primary, emissive: realm.palette.glow, emissiveIntensity: 1.2, roughness: 0.2, flatShading: true }));
    gem.position.set(Math.cos(i * TAU / 6) * 0.11, 0, Math.sin(i * TAU / 6) * 0.11);
    gem.scale.y = 1.6;
    gems.add(gem);
  });
  g.add(gems);
  g.userData.gems = gems;
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

const DOWN = new THREE.Vector3(0, -1, 0);

// Point a sleeve from the elbow to the hand, as the arm is posed right now.
function sleeveOn(bone, side) {
  const elbow = bone('lowerarm_' + side).getWorldPosition(new THREE.Vector3());
  const hand = bone('hand_' + side).getWorldPosition(new THREE.Vector3());
  const holder = new THREE.Group();
  const sleeve = makeBellSleeve();
  sleeve.quaternion.setFromUnitVectors(DOWN, hand.sub(elbow).normalize());
  holder.add(sleeve);
  return holder;
}

// where the staff stands, just outside the hem, and how far its origin is up the shaft
const STAFF_FOOT = new THREE.Vector3(0.44, 0, 0.17);
const STAFF_LENGTH = 0.86;

/**
 * Hang the robe on an assembled body.
 * @param {object} api  { attach, bone } from buildHuman
 * @returns {{staff, settle}} settle(root, time) runs every frame after the animation
 */
export function dressTutor({ attach, bone }) {
  const skirt = makeRobeSkirt(), staff = makeStaff();
  attach(bone('pelvis'), skirt, new THREE.Vector3(0, 0.12, 0.035));
  for (const side of ['l', 'r']) attach(bone('lowerarm_' + side), sleeveOn(bone, side), new THREE.Vector3(0, 0.03, 0));
  attach(bone('spine_03'), makeStole(), new THREE.Vector3(0, 0.18, 0.105));
  attach(bone('spine_03'), makeCapelet({ color: SLATE, drop: 0.2, reach: 0.16, depth: 0.88 }), new THREE.Vector3(0, 0.18, 0));
  attach(bone('middle_01_l'), staff, new THREE.Vector3());
  const upperArm = bone('upperarm_l'), forearm = bone('lowerarm_l');
  const settle = (root, time) => {
    // hold the staff arm out and bent, so the hand rests on the shaft clear of the robe
    upperArm.rotateZ(0.45);
    forearm.rotateX(0.55);
    keepUpright(skirt, root, time);
    plantStaff(staff, root, STAFF_FOOT, STAFF_LENGTH);
  };
  return { staff, settle };
}
