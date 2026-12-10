import * as THREE from 'three';
import { cloth, trim, GOLD } from './uniform.js';

// Pieces the two guides share. Same cloth and trim materials as the academy uniform.

/**
 * A short cape over the shoulders, open at the throat.
 * @param {string} color  the cloth
 * @param {number} drop   how far it hangs below the neck
 * @param {number} reach  how far it spreads over the shoulders
 * @param {number} depth  front-to-back size as a share of the width
 */
export function makeCapelet({ color, drop = 0.18, reach = 0.15, depth = 0.62, edge = GOLD }) {
  const g = new THREE.Group(), shape = new THREE.Group();
  g.add(shape);
  const GAP = Math.PI * 0.07;
  // a quarter circle: flat over the shoulders, hanging straight down at the rim
  const profile = [];
  for (let i = 0; i <= 8; i++) {
    const turn = (i / 8) * Math.PI / 2;
    profile.push(new THREE.Vector2(0.085 + reach * Math.sin(turn), 0.04 - drop * (1 - Math.cos(turn))));
  }
  const yoke = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 32, GAP, Math.PI * 2 - GAP * 2),
    cloth(color, { side: THREE.DoubleSide, roughness: 0.8 }));
  shape.add(yoke);
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.085 + reach, 0.008, 6, 40, Math.PI * 2 - GAP * 2), trim(edge));
  rim.rotation.set(Math.PI / 2, 0, GAP + Math.PI / 2);
  rim.position.y = 0.04 - drop;
  shape.add(rim);
  // shoulders are wider than they are deep
  shape.scale.z = depth;
  g.traverse((m) => m.isMesh && (m.castShadow = true));
  return g;
}

const parentTurn = new THREE.Quaternion(), rootTurn = new THREE.Quaternion(), swing = new THREE.Quaternion();
const SIDE = new THREE.Vector3(0, 0, 1);
const spot = new THREE.Vector3(), rootSpot = new THREE.Vector3();

/**
 * Keep a carried thing hanging straight while the hand that holds it moves.
 * obj.userData.swing makes it rock a little, like a lantern on its ring.
 */
export function keepUpright(obj, root, time) {
  obj.parent.getWorldQuaternion(parentTurn);
  root.getWorldQuaternion(rootTurn);
  obj.quaternion.copy(parentTurn).invert().multiply(rootTurn);
  if (obj.userData.swing) obj.quaternion.multiply(swing.setFromAxisAngle(SIDE, Math.sin(time * 2.3) * obj.userData.swing));
}

const UP = new THREE.Vector3(0, 1, 0), lean = new THREE.Vector3();

/**
 * Stand a staff on the ground and lean it to pass through the hand that holds it.
 * The foot stays put, so when the hand gestures the staff tips with it.
 * @param {THREE.Vector3} foot  where the staff stands, in the wearer's space
 * @param {number} length       from the foot to the staff's own origin
 */
export function plantStaff(staff, root, foot, length) {
  const hand = staff.parent.getWorldPosition(spot);
  const base = root.localToWorld(rootSpot.copy(foot));
  lean.subVectors(hand, base).normalize();
  staff.parent.getWorldQuaternion(parentTurn);
  staff.quaternion.copy(parentTurn).invert().multiply(swing.setFromUnitVectors(UP, lean));
  staff.position.copy(staff.parent.worldToLocal(base.addScaledVector(lean, length)));
}
