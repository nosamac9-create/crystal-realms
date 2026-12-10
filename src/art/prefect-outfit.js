import * as THREE from 'three';
import { realmByKey } from '../data/realms.js';
import { trim, GOLD, makeBadge, makeBuckle } from './uniform.js';
import { makeCapelet, keepUpright } from './outfit-parts.js';
import { glowTexture } from './companion.js';

/* The Hint Guide's outfit: a senior prefect.
   The body underneath is CC0 Quaternius clothing tinted in the realm's
   soft colour. Our own geometry on top: a short realm cape, the house
   badge and buckle from the uniform, and the crystal lantern. */

/** A small lantern with a glowing realm crystal inside. Hints are light. */
function makeLantern(P) {
  const g = new THREE.Group();
  const frame = trim(GOLD);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 6, 18), frame);
  g.add(ring);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.05, 4), frame);
  cap.position.y = -0.052; cap.rotation.y = Math.PI / 4; g.add(cap);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.11, 4, 1, true), new THREE.MeshStandardMaterial({
    color: P.glow, emissive: P.glow, emissiveIntensity: 0.5, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = -0.132; glass.rotation.y = Math.PI / 4; g.add(glass);
  for (let i = 0; i < 4; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.115, 5), frame);
    const a = i * Math.PI / 2;
    post.position.set(Math.cos(a) * 0.046, -0.132, Math.sin(a) * 0.046);
    post.rotation.set(Math.sin(a) * 0.09, 0, -Math.cos(a) * 0.09);
    g.add(post);
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.036, 0.016, 4), frame);
  base.position.y = -0.196; base.rotation.y = Math.PI / 4; g.add(base);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), new THREE.MeshBasicMaterial({ color: P.glow, toneMapped: false }));
  core.scale.y = 1.6; core.position.y = -0.135; g.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: P.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 }));
  halo.scale.setScalar(0.5); halo.position.y = -0.135; g.add(halo);
  g.userData.swing = 0.12;
  g.userData.core = core; g.userData.halo = halo;
  return g;
}

/**
 * Hang the prefect's layers on an assembled body.
 * @param {object} api  { attach, bone, scale, realm } from buildHuman
 * @returns {{lantern, settle}} settle(root, time) runs every frame after the animation
 */
export function dressPrefect({ attach, bone, scale, realm }) {
  const R = realmByKey(realm), P = R.palette;
  // attach() keeps things at world size, so a small wearer needs small pieces
  const wear = (boneName, piece, x, y, z) => {
    attach(bone(boneName), piece, new THREE.Vector3(x, y, z).multiplyScalar(scale));
    piece.scale.multiplyScalar(scale);
    return piece;
  };
  wear('spine_03', makeCapelet({ color: P.primary, edge: P.accent, drop: 0.16, reach: 0.125 }), 0, 0.175, -0.035);
  wear('spine_03', makeBadge(R), -0.066, 0.1, 0.125);
  wear('pelvis', makeBuckle(P), 0, 0.055, 0);
  const lantern = wear('hand_r', makeLantern(P), 0.01, -0.07, 0.04);
  const upperArm = bone('upperarm_r'), forearm = bone('lowerarm_r');
  const settle = (root, time) => {
    // raise the lantern arm, so the light is held up in front of her
    upperArm.rotateX(0.25);
    forearm.rotateX(1.45);
    keepUpright(lantern, root, time);
  };
  return { lantern, settle };
}
