import { buildHuman, preloadHumans } from './human.js';
import { realmByKey } from '../data/realms.js';
import { IVORY } from './tutor-outfit.js';

/* The two guides.
   Tutor Guide: a senior academy master. He teaches every realm, so his
   robe carries all six realm colours and never changes.
   Hint Guide: a young prefect with a crystal lantern. Her outfit
   and lantern take the colours of the realm the player is in.
   Bodies, heads, hair and animation are CC0 Quaternius parts; the
   outfits are our own geometry. */

// What the game calls each guide. Change a name here and it changes everywhere.
export const GUIDES = {
  tutor: { name: 'Tutor Guide', role: 'Academy master' },
  hint: { name: 'Hint Guide', role: 'Senior prefect' },
};

const TUTOR = {
  // no legs or feet parts: the robe reaches the ground and covers them
  sex: 'm', parts: ['Male_Peasant_Body', 'Male_Peasant_Arms'],
  pal: { Peasant: 'academy_shirt' }, tint: IVORY, skin: 'light',
  hair: 'Hair_Beard', hairColor: '#D6D2CA', hat: true, guide: 'tutor', scale: 1.06,
};

function hintDesign(realmKey) {
  const realm = realmByKey(realmKey);
  return {
    sex: 'f', parts: ['Female_Peasant_Body', 'Female_Peasant_Arms', 'Female_Ranger_Legs', 'Female_Ranger_Feet'],
    pal: { Peasant: 'academy_shirt', Ranger: 'academy_coat' }, tint: realm.palette.soft, skin: 'warm',
    hair: 'Hair_Buns', hairColor: '#5A3420', guide: 'prefect', realm: realm.key, scale: 0.88,
  };
}

/** The character design for a guide. The Tutor ignores the realm. */
export const guideDesign = (kind, realmKey) => (kind === 'tutor' ? TUTOR : hintDesign(realmKey));

/** Load both guides before a scene starts, so they can appear at once. */
export const preloadGuides = (realmKey) => preloadHumans([guideDesign('tutor'), guideDesign('hint', realmKey)]);

// The gestures each guide uses while talking: calm for the master, lively for the prefect.
const TALK = { tutor: ['present', 'yes'], hint: ['wave', 'present', 'cheer'] };

/**
 * Build a guide. It must have been preloaded.
 * @param {'tutor'|'hint'} kind
 * @param {string} realmKey  the realm the player is in (used by the Hint Guide)
 * @returns {THREE.Group} with userData.tick(time, dt) and userData.talking
 */
export function makeGuide(kind, realmKey) {
  const guide = buildHuman({ design: guideDesign(kind, realmKey) });
  const anim = guide.userData.anim, worn = guide.userData.rig.guide;
  let untilGesture = 0.4, turn = 0;
  guide.userData.kind = kind;
  guide.userData.talking = false;
  guide.userData.tick = (time, dt = 0.016) => {
    // a guide waiting out of sight does not need animating
    if (!guide.visible) return;
    untilGesture -= dt;
    if (guide.userData.talking && untilGesture <= 0 && !anim.oneShot) {
      anim.play(TALK[kind][turn++ % TALK[kind].length]);
      untilGesture = kind === 'tutor' ? 5 : 3.2;
    }
    anim.update(dt, { speed: 0 });
    if (worn?.staff) worn.staff.userData.gems.rotation.y = time * 0.8;
    if (worn?.lantern) worn.lantern.userData.halo.scale.setScalar(0.5 + Math.sin(time * 3.1) * 0.05);
  };
  return guide;
}
