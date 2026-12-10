/* ==================================================================
   The Six Realms — one identity per major.

   Single source of truth for realm names, Arabic names, mottos,
   emblems, palettes, pillars and world themes. Everything in the game
   that names or colours a realm reads from here: UI theming, the major
   picker, loading cards, world-map labels, HUD badges and docs.

   Palettes are sampled from design/references/realm-logos-board.png — the swatch row
   at the foot of each card plus its emblem and heading colours. The
   board itself is DESIGN REFERENCE ONLY: no part of
   that image (or any crop of it) ships in the game. Every emblem and
   pillar icon under src/assets/realms/ is hand-drawn vector art.
   ================================================================== */

/**
 * Palette tokens, same roles in every realm so the UI can theme from
 * them blindly:
 *   ink     deepest background, behind everything
 *   deep    brand shadow / panel tint
 *   primary the realm's main colour — borders, bars, emphasis
 *   accent  secondary colour — highlights, secondary actions
 *   glow    brightest value — gem glow, headings, focus rings
 *   cream   warm parchment used for body text on dark panels
 */
export const REALMS = [
  {
    id: 'ai', key: 'cognara',
    name: 'Cognara', nameAr: 'الذكاء الاصطناعي',
    major: 'Artificial Intelligence', majorAr: 'الذكاء الاصطناعي',
    motto: 'We learn so we can see.',
    world: { name: 'The Cognitive Citadel', style: ['Futuristic', 'Luminous'] },
    emblem: 'Owl with a circuit chip',
    pillars: ['Learning', 'Inference', 'Prediction', 'Autonomy'],
    palette: { ink: '#150E25', deep: '#35207C', primary: '#9E20FB', accent: '#F880ED', soft: '#DBAEF5', glow: '#F096F0', cream: '#F0E7D6' },
    biome: 'snow',
  },
  {
    id: 'cyber', key: 'aegis',
    name: 'Aegis Hold', nameAr: 'الأمن السيبراني',
    major: 'Cyber Security', majorAr: 'الأمن السيبراني',
    motto: 'Trust nothing. Guard everything.',
    world: { name: 'The Secure Fortress', style: ['Fortified', 'Vigilant'] },
    emblem: 'Wolf over a shield with a padlock',
    pillars: ['Protection', 'Identity', 'Defense', 'Detection'],
    palette: { ink: '#191219', deep: '#343A4F', primary: '#E14648', accent: '#9DA3AA', soft: '#C2C7CD', glow: '#FA7864', cream: '#F2DDBC' },
    biome: 'blossom',
  },
  {
    id: 'se', key: 'forgehaven',
    name: 'Forgehaven', nameAr: 'هندسة البرمجيات',
    major: 'Software Engineering', majorAr: 'هندسة البرمجيات',
    motto: 'Build it right. Build it to last.',
    world: { name: 'The Code Forge', style: ['Industrial', 'Creative'] },
    emblem: 'Dragon around a gear marked </>',
    pillars: ['Develop', 'Design', 'Build', 'Maintain'],
    palette: { ink: '#0C172F', deep: '#154288', primary: '#478BD7', accent: '#FAA93E', soft: '#8FBFEA', glow: '#64E6F0', cream: '#E2DDCD' },
    biome: 'forest',
  },
  {
    id: 'cs', key: 'axiom',
    name: 'Axiom', nameAr: 'علوم الحاسب',
    major: 'Computer Science', majorAr: 'علوم الحاسب',
    motto: 'From first principles, all things.',
    world: { name: 'The Arcane Library', style: ['Scholarly', 'Foundational'] },
    emblem: 'Stag with a star above an open book',
    pillars: ['Algorithm', 'Data', 'Structure', 'Computation'],
    palette: { ink: '#1C1814', deep: '#282834', primary: '#FAC86B', accent: '#AA6B32', soft: '#E0B879', glow: '#F0D246', cream: '#F6E2C0' },
    biome: 'castle',
  },
  {
    id: 'ds', key: 'honeyvale',
    name: 'Honeyvale', nameAr: 'علوم البيانات',
    major: 'Data Science', majorAr: 'علوم البيانات',
    motto: 'Every pattern tells a story.',
    world: { name: 'The Pattern Gardens', style: ['Analytical', 'Insightful'] },
    emblem: 'Bee over a honeycomb',
    pillars: ['Analysis', 'Modeling', 'Patterns', 'Insights'],
    palette: { ink: '#011D22', deep: '#095C58', primary: '#47AF86', accent: '#FBBE5A', soft: '#8FD8BC', glow: '#64F0DC', cream: '#F8E2BF' },
    biome: 'desert',
  },
  {
    id: 'cne', key: 'voltreach',
    name: 'Voltreach', nameAr: 'هندسة الحاسب والشبكات',
    major: 'Computer & Network Engineering', majorAr: 'هندسة الحاسب والشبكات',
    motto: 'No node stands alone.',
    world: { name: 'The Network Citadel', style: ['Connected', 'Resilient'] },
    emblem: 'Spider in a network globe',
    pillars: ['Networking', 'Systems', 'Communication', 'Infrastructure'],
    palette: { ink: '#07182A', deep: '#063D6E', primary: '#03BEF1', accent: '#F07E3D', soft: '#7BCCED', glow: '#3CF0FA', cream: '#D1D4CD' },
    biome: 'lagoon',
  },
];

export const realmById = (majorId) => REALMS.find((r) => r.id === majorId) || REALMS[2];
export const realmByKey = (key) => REALMS.find((r) => r.key === key) || REALMS[2];
export const realmByBiome = (biome) => REALMS.find((r) => r.biome === biome) || REALMS[2];

/** CSS custom properties for one realm, applied to :root or any subtree. */
export function realmVars(realm) {
  const p = realm.palette;
  return {
    '--realm-ink': p.ink,
    '--realm-deep': p.deep,
    '--realm-primary': p.primary,
    '--realm-accent': p.accent,
    '--realm-soft': p.soft,
    '--realm-glow': p.glow,
    '--realm-cream': p.cream,
    // derived, so components never have to compute alpha variants themselves
    '--realm-primary-12': hexA(p.primary, 0.12),
    '--realm-primary-24': hexA(p.primary, 0.24),
    '--realm-primary-45': hexA(p.primary, 0.45),
    '--realm-glow-18': hexA(p.glow, 0.18),
    '--realm-glow-35': hexA(p.glow, 0.35),
    '--realm-accent-20': hexA(p.accent, 0.2),
    '--realm-accent-50': hexA(p.accent, 0.5),
    '--realm-deep-55': hexA(p.deep, 0.55),
  };
}

/** #rrggbb + alpha -> rgba() string. */
export function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** Apply a realm's variables to an element (defaults to :root). */
export function applyRealmTheme(realm, target = document.documentElement) {
  const vars = realmVars(realm);
  for (const [k, v] of Object.entries(vars)) target.style.setProperty(k, v);
  if (target === document.documentElement) target.dataset.realm = realm.key;
  return realm;
}
