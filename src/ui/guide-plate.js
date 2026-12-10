import { el, esc } from './dom.js';
import { GUIDES } from '../art/guides.js';
import { guidePortrait } from '../art/portrait.js';
import { REALMS } from '../data/realms.js';

// One equal stripe per realm, for the Tutor's plate: he teaches all six.
function sixRealmStripe() {
  const step = 100 / REALMS.length;
  const stops = REALMS.map((realm, i) => `${realm.palette.primary} ${i * step}% ${(i + 1) * step}%`);
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

/**
 * A guide's portrait in a crystal frame, with their name plate under it.
 * @param {'tutor'|'hint'} kind
 * @param {string} realmKey  the realm the player is in
 */
export function guidePlate(kind, realmKey) {
  const guide = GUIDES[kind];
  const plate = el(`<figure class="guide-plate ${kind}">
    <div class="guide-frame"><div class="guide-gem"></div></div>
    <figcaption><b>${esc(guide.name)}</b><span>${esc(guide.role)}</span><i class="guide-stripe"></i></figcaption>
  </figure>`);
  plate.querySelector('.guide-gem').appendChild(guidePortrait(kind, realmKey));
  if (kind === 'tutor') plate.style.setProperty('--guide-stripe', sixRealmStripe());
  return plate;
}
