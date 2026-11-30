import { REALMS, realmById, realmByBiome, applyRealmTheme, realmVars } from '../data/realms.js';

/* ==================================================================
   Realm identity in the DOM: emblems, pillar icons, badges and cards.

   SVGs are imported as raw strings and inlined rather than loaded as
   <img src>. Inlining keeps them inside the bundle (nothing extra to
   fetch under the strict CSP) and lets CSS colour the pillar icons
   through `currentColor`.
   ================================================================== */

import cognaraMark from '../assets/realms/cognara-mark.svg?raw';
import aegisMark from '../assets/realms/aegis-mark.svg?raw';
import forgehavenMark from '../assets/realms/forgehaven-mark.svg?raw';
import axiomMark from '../assets/realms/axiom-mark.svg?raw';
import honeyvaleMark from '../assets/realms/honeyvale-mark.svg?raw';
import voltreachMark from '../assets/realms/voltreach-mark.svg?raw';
import cognara from '../assets/realms/cognara-emblem.svg?raw';
import aegis from '../assets/realms/aegis-emblem.svg?raw';
import forgehaven from '../assets/realms/forgehaven-emblem.svg?raw';
import axiom from '../assets/realms/axiom-emblem.svg?raw';
import honeyvale from '../assets/realms/honeyvale-emblem.svg?raw';
import voltreach from '../assets/realms/voltreach-emblem.svg?raw';

const EMBLEMS = { cognara, aegis, forgehaven, axiom, honeyvale, voltreach };
// Simplified marks for small sizes. The detailed emblems carry gaussian-blur filters and
// a lot of path detail; below ~40px that detail turns to mud and the filters cost more
// than they show, so the HUD badge uses these instead.
const MARKS = {
  cognara: cognaraMark, aegis: aegisMark, forgehaven: forgehavenMark,
  axiom: axiomMark, honeyvale: honeyvaleMark, voltreach: voltreachMark,
};

// 24 pillar icons, keyed "<realmKey>-<pillar lowercased>"
const PILLAR_FILES = import.meta.glob('../assets/realms/pillars/*.svg', { query: '?raw', import: 'default', eager: true });
const PILLARS = {};
for (const [path, svg] of Object.entries(PILLAR_FILES)) {
  PILLARS[path.split('/').pop().replace('.svg', '')] = svg;
}

export { REALMS, realmById, realmByBiome, applyRealmTheme, realmVars };

/**
 * Inline emblem markup for a realm, sized by CSS.
 * @param {boolean} small  use the simplified mark (HUD badge, dense lists)
 */
export function emblem(realm, cls = '', small = false) {
  const svg = (small ? MARKS : EMBLEMS)[realm.key] || '';
  return `<span class="realm-emblem ${cls}" aria-hidden="true">${svg}</span>`;
}

/** Inline pillar icon; inherits colour from its container. */
export function pillarIcon(realm, pillar) {
  return PILLARS[`${realm.key}-${pillar.toLowerCase()}`] || '';
}

/** The four pillars as an icon row. */
export function pillarRow(realm) {
  return `<ul class="realm-pillars" aria-label="${realm.name} pillars">${realm.pillars
    .map((p) => `<li><span class="rp-ico" aria-hidden="true">${pillarIcon(realm, p)}</span><span>${p}</span></li>`)
    .join('')}</ul>`;
}

/** Scope a realm's palette to one element (used for visiting another realm). */
export function scopeRealm(el, realm) {
  for (const [k, v] of Object.entries(realmVars(realm))) el.style.setProperty(k, v);
  el.dataset.realm = realm.key;
  return el;
}

/**
 * A selectable realm card: emblem, name, Arabic name, motto and pillars.
 * Rendered as a real <button> so it is keyboard reachable and announces its
 * pressed state; the crystal silhouette is purely decorative CSS on top.
 */
export function realmCard(realm, { selected = false, attr = 'data-m' } = {}) {
  const v = Object.entries(realmVars(realm)).map(([k, x]) => `${k}:${x}`).join(';');
  return `<button type="button" class="realm-card crystal-sm" ${attr}="${realm.id}" style="${v}"
            aria-pressed="${selected}" data-realm="${realm.key}">
    <span class="rc-glow" aria-hidden="true"></span>
    ${emblem(realm, 'rc-emblem')}
    <span class="rc-text">
      <span class="rc-name">${realm.name}</span>
      <span class="rc-ar" lang="ar" dir="rtl">${realm.nameAr}</span>
      <span class="rc-major">${realm.major}</span>
      <span class="rc-motto">${realm.motto}</span>
    </span>
    <span class="rc-check" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17.5 19 7"/></svg>
    </span>
  </button>`;
}

/** Compact realm badge for the HUD and profile. */
export function realmBadge(realm, { showMotto = false } = {}) {
  return `<span class="realm-badge" data-realm="${realm.key}">
    ${emblem(realm, 'rb-emblem', true)}
    <span class="rb-text"><b>${realm.name}</b><i lang="ar" dir="rtl">${realm.nameAr}</i>${
      showMotto ? `<em>${realm.motto}</em>` : ''
    }</span>
  </span>`;
}
