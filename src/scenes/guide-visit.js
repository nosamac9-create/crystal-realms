import * as THREE from 'three';
import gsap from 'gsap';
import { makeGuide } from '../art/guides.js';
import { makeShimmer } from '../art/shimmer.js';
import { realmByKey } from '../data/realms.js';
import { reducedMotion } from '../engine/quality.js';

/* Guides that come to the player in a 3D scene.
   The guide arrives in a crystal shimmer, stands next to the player,
   faces them and gestures while the dialogue is open, then leaves.
   Both guides are built with the scene and only shown or hidden here,
   so nothing has to load when the player presses Hint. */

const TUTOR_SHIMMER = '#FFE3A8';
const UP = new THREE.Vector3(0, 1, 0);
// a guide already this close to the player just turns to them
const ALREADY_BESIDE = 3.5;

const faceTo = (who, point) => { who.rotation.y = Math.atan2(point.x - who.position.x, point.z - who.position.z); };

/**
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @param {string} options.realmKey  the realm of this place (colours of the Hint Guide)
 * @param {THREE.Group} [options.tutor]  a Tutor Guide that already stands in the scene
 * @param {(x: number, z: number) => number} [options.ground]  ground height at a point
 * @returns {{ guides, arrive, leave, update }}
 */
export function createGuideVisits({ scene, realmKey, tutor, ground = () => 0 }) {
  const guides = { tutor: tutor || makeGuide('tutor'), hint: makeGuide('hint', realmKey) };
  const tutorHome = tutor ? { position: tutor.position.clone(), turn: tutor.rotation.y } : null;
  const shimmerColour = { tutor: TUTOR_SHIMMER, hint: realmByKey(realmKey).palette.glow };
  const shimmer = makeShimmer();
  let visit = null;
  for (const guide of Object.values(guides)) {
    if (guide !== tutor) { guide.visible = false; scene.add(guide); }
  }
  scene.add(shimmer);

  // At the player's side as the camera sees it, and one step further away so the guide's face shows.
  function spotBeside(player, camera) {
    const away = new THREE.Vector3().subVectors(player.position, camera.position).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(away, UP);
    const spot = player.position.clone().addScaledVector(side, 1.2).addScaledVector(away, 0.5);
    spot.y = ground(spot.x, spot.z);
    return spot;
  }

  // Where the camera can stand to see both of them above the dialogue box.
  function viewOf(player, guide, camera) {
    const middle = player.position.clone().lerp(guide.position, 0.5);
    const back = new THREE.Vector3().subVectors(camera.position, middle).setY(0).normalize();
    // looking along the line between them, one hides the other, so step round to the side
    const between = new THREE.Vector3().subVectors(guide.position, player.position).setY(0).normalize();
    const side = new THREE.Vector3().crossVectors(between, UP);
    if (Math.abs(back.dot(side)) < 0.75) {
      back.copy(side).multiplyScalar(back.dot(side) < 0 ? -1 : 1).addScaledVector(between, -0.45).normalize();
    }
    const from = middle.clone().addScaledVector(back, 5.0);
    from.y = Math.max(middle.y + 1.6, ground(from.x, from.z) + 0.8);
    // aim low, so the two of them stand in the top half of the screen
    return { from, lookAt: middle.clone().add(new THREE.Vector3(0, 0.12, 0)) };
  }

  function appear(guide, kind, spot) {
    guide.position.copy(spot);
    guide.visible = true;
    if (reducedMotion()) return;
    shimmer.userData.play(spot, shimmerColour[kind]);
    gsap.fromTo(guide.scale, { x: 0.6, y: 0.6, z: 0.6 }, { x: 1, y: 1, z: 1, duration: 0.4, ease: 'back.out(2)' });
  }

  function disappear(guide, kind) {
    if (!reducedMotion()) shimmer.userData.play(guide.position, shimmerColour[kind]);
    if (guide === tutor) guide.position.copy(tutorHome.position);
    else guide.visible = false;
  }

  /**
   * Bring a guide to the player.
   * @returns {{ from: THREE.Vector3, lookAt: THREE.Vector3 }} a camera view of the two of them
   */
  function arrive(kind, player, camera) {
    leave();
    const guide = guides[kind];
    const stays = guide.visible && guide.position.distanceTo(player.position) < ALREADY_BESIDE;
    if (!stays) appear(guide, kind, spotBeside(player, camera));
    visit = { kind, guide, player, playerTurn: player.rotation.y, stays };
    faceTo(guide, player.position);
    faceTo(player, guide.position);
    guide.userData.talking = true;
    return viewOf(player, guide, camera);
  }

  /** Send the visiting guide away and turn the player back. */
  function leave() {
    if (!visit) return;
    const { kind, guide, player, playerTurn, stays } = visit;
    visit = null;
    guide.userData.talking = false;
    player.rotation.y = playerTurn;
    if (!stays) disappear(guide, kind);
    if (guide === tutor) guide.rotation.y = tutorHome.turn;
  }

  /** Call every frame: plays the shimmer. */
  function update(dt) { shimmer.userData.update(dt); }

  return { guides, arrive, leave, update };
}
