import { el, esc } from './dom.js';
import { GUIDES } from '../art/guides.js';
import { guidePortrait } from '../art/portrait.js';
import { REALMS, realmById } from '../data/realms.js';
import { state } from '../state.js';

const FACE_PIXELS = 128;

/** The realm a guide should dress for: the 3D place's realm, or the player's own. */
export const guideRealmKey = (stage) => stage?.realmKey || realmById(state().profile.major).key;

// One equal stripe per realm, for the Tutor's plate: he teaches all six.
function sixRealmStripe() {
  const step = 100 / REALMS.length;
  const stops = REALMS.map((realm, i) => `${realm.palette.primary} ${i * step}% ${(i + 1) * step}%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

/**
 * A guide's portrait in a rounded frame, with their name plate under it.
 * @param {'tutor'|'hint'} kind
 * @param {string} realmKey  the realm the player is in
 */
export function guidePlate(kind, realmKey) {
  const guide = GUIDES[kind];
  const plate = el(`<figure class="guide-plate ${kind}">
    <div class="guide-frame"><div class="guide-picture"></div></div>
    <figcaption><b>${esc(guide.name)}</b><span>${esc(guide.role)}</span><i class="guide-stripe"></i></figcaption>
  </figure>`);
  plate.querySelector('.guide-picture').appendChild(guidePortrait(kind, realmKey));
  if (kind === 'tutor') plate.style.setProperty('--guide-stripe', sixRealmStripe());
  return plate;
}

/** A small round portrait, for the notes a guide leaves inside a panel. */
export function guideFace(kind, realmKey) {
  const face = el(`<span class="guide-face ${kind}"></span>`);
  face.appendChild(guidePortrait(kind, realmKey, FACE_PIXELS));
  return face;
}

/**
 * HTML for a note from a guide: small portrait, name, then the text.
 * Call fillGuideSlots() on the parent after inserting it.
 * @param {'tutor'|'hint'} kind
 * @param {string} body  the note's own HTML
 * @param {string} [extra]  HTML shown at the end of the heading, such as a chip
 */
export const guideNote = (kind, body, extra = '') => `<div class="guide-note ${kind}">
  <div class="guide-note-head"><i data-guide-face="${kind}"></i><b>${esc(GUIDES[kind].name)}</b>${extra}</div>${body}</div>`;

/** Put the portraits into every data-guide-face and data-guide-plate slot inside an element. */
export function fillGuideSlots(container, realmKey) {
  for (const slot of container.querySelectorAll('[data-guide-face]')) slot.replaceWith(guideFace(slot.dataset.guideFace, realmKey));
  for (const slot of container.querySelectorAll('[data-guide-plate]')) slot.replaceWith(guidePlate(slot.dataset.guidePlate, realmKey));
}
