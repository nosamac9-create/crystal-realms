import * as THREE from 'three';
import { makeCrystal } from '../art/crystal.js';

/* The profile corner of the house: the wardrobe with its mirror door, the spot
   the player stands on while editing, the close-up camera and the realm
   crystal that floats beside them. */

const WARDROBE = { x: -4.28, z: 0 };
// the player stands here with their back to the mirror, facing the camera
const STAND = new THREE.Vector3(-2.75, 0, 0);
const CAMERA_FROM = new THREE.Vector3(STAND.x + 3.7, 1.3, 0.85);
const CAMERA_AT = new THREE.Vector3(STAND.x, 1.02, 0);
const FAR_CAMERA_FROM = CAMERA_AT.clone().lerp(CAMERA_FROM, 1.45);
// below this width the editor is a sheet under the character (same number as in ui/profile-editor.css)
const SMALL_SCREEN = 1040;
const isSmall = () => innerWidth <= SMALL_SCREEN;
const CAMERA_FOV = 42;
const CARD_HALF_WIDTH = 100;
const GLOW_OFFSET = new THREE.Vector3(0.3, 0.3, 0);
// the crystal floats a little in front of the player, towards the camera
const CRYSTAL_FORWARD = 0.35;

function colourCrystal(crystal, realm) {
  const gem = crystal.children[0].material;
  gem.color.set(realm.palette.primary);
  gem.emissive.set(realm.palette.glow);
  gem.emissiveIntensity = 0.9;
}

// The knowledge crystal without its pedestal, in the realm's own colours.
function realmCrystal(realm) {
  const crystal = makeCrystal(90, { scale: 0.3 });
  crystal.children.forEach((part, i) => { part.visible = i < 4; });
  colourCrystal(crystal, realm);
  return crystal;
}

/**
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @param {object} options.realm  the player's realm
 * @param {(name: string) => THREE.Object3D} options.prop  from loadHouseProps()
 */
export function createProfileCorner({ scene, realm, prop }) {
  const wardrobe = prop('Wardrobe');
  wardrobe.position.set(WARDROBE.x, 0, WARDROBE.z);
  wardrobe.rotation.y = Math.PI / 2;
  const crystal = realmCrystal(realm);
  crystal.visible = false;
  // a spot aimed at the player, so the light does not glare in the mirror behind them
  const glow = new THREE.SpotLight(realm.palette.glow, 0, 4, 0.6, 0.8, 1.8);
  glow.target.position.set(STAND.x, 1.2, STAND.z);
  scene.add(wardrobe, crystal, glow, glow.target);

  let card = null, roomBeside = null;
  const point = new THREE.Vector3(), spot = new THREE.Vector3();

  // The crystal floats on the camera's right of the player, at shoulder height.
  // How far to the side depends on how much room the panels leave on screen.
  function findCrystalSpot() {
    const distance = (isSmall() ? FAR_CAMERA_FROM : CAMERA_FROM).distanceTo(CAMERA_AT) - CRYSTAL_FORWARD;
    const pixelsPerMetre = innerHeight / (2 * distance * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2)));
    const room = isSmall() ? innerWidth / 2 - 40 : roomBeside() - CARD_HALF_WIDTH;
    const side = THREE.MathUtils.clamp(room / pixelsPerMetre, 0.55, 0.95);
    spot.set(STAND.x + CRYSTAL_FORWARD, 1.05, -side);
  }

  // Keep the summary card under the crystal on screen.
  function placeCard(camera) {
    point.copy(spot).setY(spot.y - 0.12).project(camera);
    card.style.setProperty('--crystal-x', `${((point.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px`);
    card.style.setProperty('--crystal-y', `${((-point.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px`);
  }

  return {
    // walk up to the wardrobe and press E
    usable: { pos: new THREE.Vector3(WARDROBE.x + 1.1, 0, WARDROBE.z), r: 1.6, verb: 'Edit profile', label: 'Wardrobe mirror' },
    block: { x: WARDROBE.x + 0.3, z: WARDROBE.z, hw: 0.36, hd: 0.78 },
    isOpen: () => !!card,
    /**
     * Start editing: the player steps in front of the mirror and the crystal appears.
     * @param {HTMLElement} summaryCard  the card to keep under the crystal
     * @param {() => number} freeRoom  pixels from the middle of the screen to the right panel
     */
    open(hero, summaryCard, freeRoom) {
      card = summaryCard; roomBeside = freeRoom;
      this.stand(hero);
      crystal.visible = true;
      glow.intensity = 3;
    },
    close() {
      card = null;
      crystal.visible = false;
      glow.intensity = 0;
    },
    /** After a change of major: the crystal and its light take the new realm's colours. */
    setRealm(newRealm) {
      colourCrystal(crystal, newRealm);
      glow.color.set(newRealm.palette.glow);
    },
    /** Put a character on the editing spot, facing the camera. */
    stand(hero) {
      hero.position.copy(STAND);
      hero.rotation.y = Math.atan2(CAMERA_FROM.x - STAND.x, CAMERA_FROM.z - STAND.z);
    },
    /** Where the camera should be while editing. On a small screen it stands back and the player sits in the top half. */
    view() {
      if (!isSmall()) return { from: CAMERA_FROM, at: CAMERA_AT, shiftX: 0, shiftY: 0 };
      return { from: FAR_CAMERA_FROM, at: CAMERA_AT, shiftX: 0, shiftY: innerHeight * 0.25 };
    },
    update(camera, time) {
      if (!card) return;
      findCrystalSpot();
      crystal.position.copy(spot);
      crystal.position.y += Math.sin(time * 1.6) * 0.05;
      crystal.rotation.y = time * 0.7;
      glow.position.copy(spot).add(GLOW_OFFSET);
      placeCard(camera);
    },
  };
}
