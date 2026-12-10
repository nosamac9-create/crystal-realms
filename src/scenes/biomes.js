import * as THREE from 'three';
import { makeNoise2D, fbm, smooth } from '../engine/noise.js';
import * as P from '../art/props.js';
import { realmByBiome } from '../data/realms.js';

// One landscape per realm. Names and identity live in data/realms.js; this file holds
// only the look of the land. `name` is the realm's world theme (e.g. 'The Code Forge').
export const BIOMES = {
  forest: {
    name: realmByBiome('forest').world.name, majorId: 'se',
    sky: { top: '#6fb7e8', horizon: '#ffd9c2', bottom: '#f6c9b8', sun: '#fff0c8', sunDir: [0.5, 0.35, -1] },
    fog: ['#f6d8c6', 60, 230], hemi: ['#ffe9d6', '#5a7a3a', 1.15], sun: ['#fff1d6', 2.6],
    ground: { low: '#4f9a4a', high: '#7cbf4a', path: '#b5703e', cliff: '#8a6a4a', accent: '#a3c94a' },
    leaves: ['#3f9a6a', '#58b47a', '#2f8a6a', '#f2a33a', '#f6cf4a', '#e8703a'], bark: '#6e4529',
    trees: ['forest', 'forest', 'round'], house: 'cottage', particles: { kind: 'leaves', color: '#f2a33a', color2: '#e8583a', count: 500 },
    flowers: ['#ffd45a', '#ff8fb8', '#ffffff', '#8fd6ff'], grass: '#5fae4a', rock: '#9a8f80', mountains: ['#6a9a7a', '#8ab08a', '#a8c0a0'], water: null,
  },
  snow: {
    name: realmByBiome('snow').world.name, majorId: 'ai',
    sky: { top: '#4a7fc8', horizon: '#ffd7b0', bottom: '#dfe9f8', sun: '#ffe2b0', sunDir: [-0.4, 0.18, -1] },
    fog: ['#dbe6f6', 60, 230], hemi: ['#e6f0ff', '#8aa0c0', 1.25], sun: ['#ffe6c8', 2.3],
    ground: { low: '#eef4fb', high: '#ffffff', path: '#c9b8a8', cliff: '#8a9ab8', accent: '#d6e6f8' },
    leaves: ['#2f6b5a', '#3a7d66', '#285a4e'], bark: '#5a3a24', snowCap: '#ffffff',
    trees: ['pine', 'pine'], house: 'longhouse', particles: { kind: 'snow', color: '#ffffff', count: 1100 },
    flowers: ['#7ac0ff'], grass: null, rock: '#8a9ab8', mountains: ['#9ab0d8', '#b8c8e8', '#7f9ac8'], mountainSnow: '#ffffff', water: { frozen: true, y: 0.05 },
  },
  desert: {
    name: realmByBiome('desert').world.name, majorId: 'ds',
    sky: { top: '#5EC0D8', horizon: '#DFF4E2', bottom: '#CDEEDC', sun: '#FFF4CC', sunDir: [0.6, 0.35, -1] },
    fog: ['#A8D4C2', 65, 240], hemi: ['#DFF6EE', '#2E5A42', 1.15], sun: ['#FFF0C8', 2.8],
    ground: { low: '#6FB88E', high: '#A8E0B4', path: '#F6D898', cliff: '#9A9A68', accent: '#FBBE5A' },
    leaves: ['#47AF86', '#6FC8A0', '#2E8A68'], bark: '#6A5A34',
    trees: ['round', 'round', 'forest'], house: 'round', particles: { kind: 'dust', color: '#FBE4A8', count: 320 },
    flowers: ['#FBBE5A', '#64F0DC', '#F8E2BF'], grass: '#4FA87C', rock: '#C8C090', mountains: ['#6FA888', '#8AC0A0', '#548A70'], water: null,
  },
  castle: {
    name: realmByBiome('castle').world.name, majorId: 'cs',
    sky: { top: '#7FA8D8', horizon: '#F6E6C0', bottom: '#EADCBA', sun: '#FFF0CC', sunDir: [0.3, 0.4, -1] },
    fog: ['#C8B488', 60, 235], hemi: ['#F0E4C4', '#5A4E34', 1.1], sun: ['#FFECC6', 2.6],
    ground: { low: '#C2B486', high: '#D8C79A', path: '#F2E2BE', cliff: '#B0A078', accent: '#E0C56E' },
    leaves: ['#6E8A4A', '#86A05A', '#C8A64A'], bark: '#5A4A30',
    trees: ['round', 'round', 'pine'], house: 'stone', particles: { kind: 'leaves', color: '#F6E2C0', color2: '#F0D246', count: 240 },
    flowers: ['#F0D246'], grass: '#8A8A4E', rock: '#CCBE96', mountains: ['#A8976C', '#BCAA80', '#8E7E58'], water: null, keep: true,
  },
  blossom: {
    name: realmByBiome('blossom').world.name, majorId: 'cyber',
    sky: { top: '#3A3038', horizon: '#C96A52', bottom: '#8A6A68', sun: '#FFB08A', sunDir: [0.2, 0.2, -1], stars: 0.6 },
    fog: ['#3A2E33', 50, 210], hemi: ['#A3ADBE', '#241C22', 1.0], sun: ['#FFB08A', 2.4],
    ground: { low: '#4E505C', high: '#5E6068', path: '#8E8E9A', cliff: '#42424E', accent: '#7A5A52' },
    leaves: ['#4A5A4E', '#3A4A42', '#54604E'], bark: '#3E383E', cap: '#8E1F24',
    trees: ['pine', 'pine', 'round'], house: 'stone', particles: { kind: 'petals', color: '#FA7864', color2: '#8E6A62', count: 320 },
    flowers: ['#E14648'], grass: '#4E5A4A', rock: '#6E707C', mountains: ['#3E3E4A', '#4E4E5C', '#32323E'], water: null,
  },
  lagoon: {
    name: realmByBiome('lagoon').world.name, majorId: 'cne',
    sky: { top: '#1E6AA8', horizon: '#9FD8EE', bottom: '#8CCCE2', sun: '#E8F6FF', sunDir: [0.4, 0.45, -1] },
    fog: ['#2E6686', 70, 250], hemi: ['#9FDCF4', '#0B2438', 1.2], sun: ['#E8F6FF', 2.8],
    ground: { low: '#44607A', high: '#5E7E96', path: '#8AB6CE', cliff: '#36506A', accent: '#03BEF1' },
    leaves: ['#2E9A96', '#3EB4A8', '#1E7A7A'], bark: '#3A4E5E',
    trees: ['palm', 'palm', 'round'], house: 'stilt', particles: { kind: 'spray', color: '#9FE4FF', count: 260 },
    flowers: ['#3CF0FA', '#F07E3D'], grass: '#2E8A86', rock: '#5E7E96', mountains: ['#3A5670', '#4A6884', '#2E465E'], water: { y: 0.45, deep: '#063D6E', shallow: '#3CF0FA' }, islands: true,
  },
};

// Terrain shape per biome: a flattened play area with a path running south→north to the boss gate.
export function terrainFns(biome, seed = 7) {
  const B = BIOMES[biome];
  const n = makeNoise2D(seed), n2 = makeNoise2D(seed + 11);
  const pathX = (z) => Math.sin(z * 0.06) * 7 + Math.sin(z * 0.023 + 1) * 4;
  const height = (x, z) => {
    const d = Math.hypot(x, z * 0.85);
    let h = fbm(n, x * 0.025, z * 0.025, 4) * 4.5 * (0.2 + 0.8 * smooth(10, 30, Math.hypot(x, z + 2)));
    const rim = smooth(42, 78, d);
    h += rim * (8 + fbm(n2, x * 0.03, z * 0.03, 3) * 10);
    const pd = Math.abs(x - pathX(z));
    h -= smooth(5, 0, pd) * 0.6 * (1 - rim);
    if (biome === 'lagoon') {
      // islands with channels: water around the central ring
      const ring = Math.abs(d - 26);
      h = 1.6 + fbm(n, x * 0.04, z * 0.04, 3) * 1.2 - smooth(5, 9, ring) * 0.0;
      if (d > 50) h -= smooth(50, 64, d) * 4.5;
      const sn = Math.abs(Math.sin(Math.atan2(z, x) * 3));
      if (d > 15 && d < 46) h -= smooth(0.34, 0.12, sn) * 3.4 * smooth(15, 20, d);
      h -= smooth(0.2, -0.9, fbm(n2, x * 0.05, z * 0.05, 2)) * 2.2 * smooth(14, 22, d) * smooth(3, 7, pd);
      h += smooth(70, 90, d) * 10;
    }
    if (biome === 'snow') {
      // frozen lake to the east
      const ld = Math.hypot(x - 24, z - 6);
      h -= smooth(13, 6, ld) * 1.2;
    }
    return h;
  };
  const C = (hex) => new THREE.Color(hex);
  const g = B.ground, low = C(g.low), high = C(g.high), path = C(g.path), cliff = C(g.cliff), acc = C(g.accent);
  const color = (out, x, z, h, slope) => {
    const v = fbm(n2, x * 0.12, z * 0.12, 2);
    out.copy(low).lerp(high, Math.min(1, Math.max(0, 0.5 + v * 0.8)));
    if (Math.abs(v) > 0.55) out.lerp(acc, 0.35);
    const pd = Math.abs(x - pathX(z));
    if (pd < 2.6 && Math.hypot(x, z) < 62 && biome !== 'lagoon') out.lerp(path, 0.55 - pd * 0.12);
    if (slope > 0.45) out.lerp(cliff, Math.min(1, (slope - 0.45) * 2.5));
    if (biome === 'lagoon' && h < 1.0) out.copy(C('#f0dcaa'));
    if (biome === 'snow' && h > 9) out.lerp(C('#ffffff'), 0.6);
    out.offsetHSL(0, 0, (Math.sin(x * 12.9 + z * 78.2) * 0.5) * 0.03);
  };
  return { height, color, pathX };
}

// Tree builders by name
export function treeGeo(type, seed, B) {
  const pal = { bark: B.bark, leaves: B.leaves, snow: B.snowCap, cap: B.cap };
  switch (type) {
    case 'forest': return P.forestTree(seed, pal);
    case 'pine': return P.pineTree(seed, pal);
    case 'round': return P.roundTree(seed, pal);
    case 'acacia': return P.acaciaTree(seed, pal);
    case 'blossom': return P.blossomTree(seed, pal);
    case 'mushroom': return P.giantMushroom(seed, pal);
    case 'palm': return P.palmTree(seed, pal);
    case 'cactus': return P.cactus(seed);
    default: return P.roundTree(seed, pal);
  }
}

/* ------------------------------------------------------------------ */
/* Realistic look per world: sky/sun, fog, ground layers, vegetation.   */
/* ------------------------------------------------------------------ */
/**
 * The college glade — the sunlit wood behind the title and setup screens. It is campus,
 * not a realm, so it keeps the golden-hour forest look that Forgehaven's districts gave
 * up when they became the Code Forge. studio.js reads this, never REAL.forest.
 */
export const GLADE = {
  sky: { elevation: 10, azimuth: 118, turbidity: 3.2, rayleigh: 1.5, mie: 0.006, clouds: 0.4, envIntensity: 1.0, groundColor: '#3d4a2a' },
  sun: ['#ffcf8a', 4.0], hemi: ['#9fc8dc', '#46582c', 0.6], fog: ['#9db5a2', 0.0092], exposure: 1.0, aerial: 0.8,
  grade: { sat: 1.2, contrast: 1.06, vignette: 0.36, lift: [0.0, 0.016, 0.032], gain: [1.07, 1.01, 0.93] },
  shafts: { color: '#ffd9a0', count: 7, opacity: 0.1 }, mist: { color: '#b9cdbb', opacity: 0.3, height: 1.6 },
  layers: { base: { map: 'grass2.jpg', normal: 'grass_n.jpg', scale: 3.2, tint: '#d8f0a0', nStr: 0.5 }, alt: { map: 'dirt.jpg', normal: 'dirt_n.jpg', scale: 3.5, tint: '#d8c0a0' }, path: { map: 'cobble.jpg', normal: 'cobble_n.jpg', scale: 1.25, tint: '#f4dcc0', rough: 0.85, nStr: 0.9 }, cliff: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 7, tint: '#a8a090' } },
  grass: { tint: ['#88b050', '#5e8a3a'], dens: 1 }, flowers: [0, 2, 3],
  rockTint: '#c8c0b0', mountains: { height: 110, snowLine: 0.85, base: 'grass2.jpg', tint: '#8a9a70' }, houseStyle: 'cottage',
};

export const REAL = {
  // Forgehaven — the Code Forge. A working foundry valley: basalt and soot under a deep
  // blue dusk, lit from below by molten amber.
  forest: {
    sky: { elevation: 8, azimuth: 302, turbidity: 6, rayleigh: 2.2, mie: 0.009, mieG: 0.8, clouds: 0.5, cloudDensity: 0.55, envIntensity: 0.8, groundColor: '#121C30', tint: '#8FA6D4', exposure: 0.4, fogTone: 0.62 },
    sun: ['#FFBE7A', 3.2], hemi: ['#7FA3D8', '#16223C', 1.15], fog: ['#1B2A46', 0.0072], exposure: 1.1, aerial: 0.75,
    grade: { sat: 1.12, contrast: 1.09, vignette: 0.4, lift: [0.0, 0.01, 0.034], gain: [1.06, 0.99, 1.02] },
    shafts: { color: '#FFB268', count: 6, opacity: 0.12 }, mist: { color: '#2E3C58', opacity: 0.4, height: 2.2 },
    layers: { base: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 5, tint: '#4A5878', nStr: 0.75 }, alt: { map: 'dirt.jpg', normal: 'dirt_n.jpg', scale: 3.5, tint: '#38405C' }, path: { map: 'cobble.jpg', normal: 'cobble_n.jpg', scale: 1.25, tint: '#8E9AB8', rough: 0.55, nStr: 0.9 }, cliff: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 7, tint: '#3E4868' } },
    trees: [['pine', 11, 15], ['oak', 10, 13]], bushes: [], grass: { tint: ['#4A6A5A', '#38504A'], dens: 0.5 }, flowers: [],
    rockTint: '#6E7C9A', mountains: { height: 120, snowLine: 0.88, base: 'rock.jpg', tint: '#38425E' }, houseStyle: 'stone', lamp: '#FAA93E', treeDensity: 0.85,
  },
  // Cognara — the Cognitive Citadel. Violet dusk, luminous ground, futuristic.
  snow: {
    sky: { elevation: 7, azimuth: 250, turbidity: 4.5, rayleigh: 3.2, mie: 0.009, mieG: 0.8, clouds: 0.25, envIntensity: 0.75, groundColor: '#2A1C4A', tint: '#B98CF5', exposure: 0.5 },
    sun: ['#C98AFF', 3.0], hemi: ['#9A6AE8', '#2A1C4A', 0.85], fog: ['#3A2560', 0.0092], exposure: 1.06, aerial: 0.8, lamp: '#D89CFF',
    grade: { sat: 1.2, contrast: 1.07, vignette: 0.38, lift: [0.012, 0.0, 0.04], gain: [1.03, 0.97, 1.08] },
    shafts: { color: '#D08CFF', count: 7, opacity: 0.12 }, mist: { color: '#6B4AA8', opacity: 0.36, height: 1.8 },
    layers: { base: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 6, tint: '#5A4890', nStr: 0.7 }, alt: { map: 'dirt.jpg', normal: 'dirt_n.jpg', scale: 4, tint: '#3E2E6E' }, path: { map: 'cobble.jpg', normal: 'cobble_n.jpg', scale: 1.3, tint: '#9A7AD8', rough: 0.6, nStr: 0.9 }, cliff: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 7, tint: '#4A3A72' } },
    trees: [['pineSnow', 12, 17], ['pine', 13, 18], ['pineL', 15, 21]], bushes: [], grass: { tint: ['#8A5AD8', '#5A3A9A'], dens: 0.3 }, flowers: [3],
    rockTint: '#6A58A0', mountains: { height: 140, snowLine: 0.78, base: 'rock.jpg', tint: '#4A3A72' }, houseStyle: 'longhouse',
  },
  // Honeyvale — the Pattern Gardens. Terraced beds and honeycomb trellises in teal-green
  // and honey gold, under a high clear day.
  desert: {
    sky: { elevation: 33, azimuth: 126, turbidity: 2.6, rayleigh: 1.3, mie: 0.005, clouds: 0.35, envIntensity: 1.0, groundColor: '#2E5A42', tint: '#A8D8BE', exposure: 0.22, fogTone: 0.6 },
    sun: ['#FFECB4', 3.0], hemi: ['#A6D4CC', '#2E5A42', 0.7], fog: ['#7FB89C', 0.0046], exposure: 0.84, aerial: 0.6,
    grade: { sat: 1.2, contrast: 1.05, vignette: 0.32, lift: [0.0, 0.014, 0.012], gain: [1.03, 1.04, 0.98] },
    shafts: { color: '#FFE6A8', count: 6, opacity: 0.09 }, mist: { color: '#B6DCC8', opacity: 0.24, height: 1.3 },
    layers: { base: { map: 'grass2.jpg', normal: 'grass_n.jpg', scale: 3.2, tint: '#7EC08E', nStr: 0.55 }, alt: { map: 'grass.jpg', normal: 'grass_n.jpg', scale: 3.4, tint: '#5EA886' }, path: { map: 'cobble.jpg', normal: 'cobble_n.jpg', scale: 1.3, tint: '#F6D898', rough: 0.7, nStr: 0.9 }, cliff: { map: 'dirt.jpg', normal: 'dirt_n.jpg', scale: 5, tint: '#9A9A68' } },
    trees: [['oak', 9, 12], ['ash', 9, 12]], bushes: ['bush', 'bush2'], grass: { tint: ['#6FC08A', '#4A9A74'], dens: 1.1 }, flowers: [0, 1, 2],
    rockTint: '#C8C090', mountains: { height: 85, snowLine: 1.4, base: 'grass2.jpg', tint: '#6FA888' }, houseStyle: 'round', lamp: '#FBBE5A', treeDensity: 1.0,
  },
  // Axiom — the Arcane Library. A scholars' plateau: warm limestone and gold under a
  // long parchment afternoon, the grass burnt down to dry sage.
  castle: {
    sky: { elevation: 24, azimuth: 158, turbidity: 4.2, rayleigh: 1.5, mie: 0.007, clouds: 0.3, envIntensity: 0.95, groundColor: '#5A4E34', tint: '#E8CF9C', exposure: 0.26, fogTone: 0.62 },
    sun: ['#FFE2A4', 2.9], hemi: ['#E8D8B0', '#3E3626', 0.8], fog: ['#B8A478', 0.0042], exposure: 0.88, aerial: 0.55,
    grade: { sat: 1.12, contrast: 1.07, vignette: 0.36, lift: [0.014, 0.01, 0.0], gain: [1.07, 1.02, 0.9] },
    shafts: { color: '#FFE6A8', count: 7, opacity: 0.12 }, mist: { color: '#CBBB92', opacity: 0.26, height: 1.5 },
    layers: { base: { map: 'dirt.jpg', normal: 'dirt_n.jpg', scale: 4, tint: '#D8C79A', nStr: 0.55 }, alt: { map: 'grass.jpg', normal: 'grass_n.jpg', scale: 3.2, tint: '#A8A070' }, path: { map: 'cobble.jpg', normal: 'cobble_n.jpg', scale: 1.3, tint: '#F2E2BE', rough: 0.6, nStr: 0.85 }, cliff: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 7, tint: '#B0A078' } },
    trees: [['oakL', 13, 17], ['ashL', 13, 17], ['pine', 13, 17]], bushes: [], grass: { tint: ['#A09A58', '#7A7442'], dens: 0.6 }, flowers: [0],
    rockTint: '#CCBE96', mountains: { height: 130, snowLine: 0.84, base: 'dirt.jpg', tint: '#A8976C' }, houseStyle: 'stone', lamp: '#F0D246', treeDensity: 0.9,
  },
  // Aegis Hold — the Secure Fortress. Slate crags under a smoke-red overcast; nothing
  // grows here that a sentry could not see past.
  blossom: {
    sky: { elevation: 21, azimuth: 118, turbidity: 8.5, rayleigh: 1.8, mie: 0.012, mieG: 0.78, clouds: 0.62, cloudDensity: 0.65, envIntensity: 0.8, groundColor: '#32323E', tint: '#98A2B8', exposure: 0.33, fogTone: 0.46 },
    sun: ['#E6DCD6', 3.0], hemi: ['#AEB8CC', '#32323E', 1.0], fog: ['#3C3C4A', 0.0058], exposure: 0.98, aerial: 0.6,
    grade: { sat: 1.02, contrast: 1.12, vignette: 0.44, lift: [0.014, 0.008, 0.018], gain: [1.03, 0.99, 1.02] },
    shafts: { color: '#D8D4DC', count: 5, opacity: 0.07 }, mist: { color: '#4C4E5C', opacity: 0.4, height: 2.0 },
    layers: { base: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 5.5, tint: '#7E86A0', nStr: 0.8 }, alt: { map: 'dirt.jpg', normal: 'dirt_n.jpg', scale: 4, tint: '#5A5E70' }, path: { map: 'cobble.jpg', normal: 'cobble_n.jpg', scale: 1.3, tint: '#A2A6B8', rough: 0.7, nStr: 0.95 }, cliff: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 7, tint: '#646A82' } },
    trees: [['pine', 11, 15], ['pineSnow', 10, 14], ['deadTree', 8, 11]], bushes: [], grass: { tint: ['#5E6A58', '#424C42'], dens: 0.35 }, flowers: [],
    rockTint: '#8A90A4', mountains: { height: 150, snowLine: 0.86, base: 'rock.jpg', tint: '#5E6478' }, houseStyle: 'stone', lamp: '#FA7864', treeDensity: 0.7,
  },
  // Voltreach — the Network Citadel. Dark basalt islands in a cyan lagoon, every node
  // wired to the next; orange is the only warm colour in the realm.
  lagoon: {
    sky: { elevation: 30, azimuth: 134, turbidity: 2.4, rayleigh: 1.4, mie: 0.005, clouds: 0.4, envIntensity: 0.85, groundColor: '#0B2438', tint: '#8FC8E8', exposure: 0.3, fogTone: 0.68 },
    sun: ['#CFE8FF', 3.1], hemi: ['#7FC6E8', '#0B2438', 0.8], fog: ['#2E6686', 0.0042], exposure: 0.95, aerial: 0.45,
    grade: { sat: 1.18, contrast: 1.08, vignette: 0.34, lift: [0.0, 0.01, 0.03], gain: [1.0, 1.02, 1.06] },
    shafts: { color: '#9FE4FF', count: 5, opacity: 0.09 }, mist: { color: '#3E7A96', opacity: 0.26, height: 1.4 },
    layers: { base: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 4.5, tint: '#44607A', nStr: 0.7 }, alt: { map: 'dirt.jpg', normal: 'dirt_n.jpg', scale: 4, tint: '#2E4A62' }, path: { map: 'cobble.jpg', normal: 'cobble_n.jpg', scale: 1.4, tint: '#8AB6CE', rough: 0.55, nStr: 0.9 }, cliff: { map: 'rock.jpg', normal: 'rock_n.jpg', scale: 6, tint: '#36506A' } },
    palms: true, trees: [], bushes: [], grass: { tint: ['#3E9A96', '#2A7272'], dens: 0.4 }, flowers: [1],
    water: { color: '#0A6E9A' }, rockTint: '#5E7E96', mountains: { height: 55, snowLine: 2, base: 'rock.jpg', tint: '#3A5670' }, houseStyle: 'stilt', lamp: '#3CF0FA', treeDensity: 0.8,
  },
};

/* Ground layer weights for the splat terrain: r = alt patch, g = path, b = cliff */
export function splatFn(biome, T, seed = 7) {
  const n2 = makeNoise2D(seed + 11), n3 = makeNoise2D(seed + 29);
  return (out, x, z, h, slope) => {
    const v = fbm(n2, x * 0.06, z * 0.06, 3);
    out[0] = smooth(0.05, 0.45, v + fbm(n3, x * 0.2, z * 0.2, 2) * 0.25);
    const pd = Math.abs(x - T.pathX(z));
    const pr = Math.hypot(x, z + 2);
    out[1] = 0;
    if (Math.hypot(x, z) < 64 && z < 46 && z > -50 && biome !== 'lagoon') out[1] = smooth(2.0, 0.9, pd + (fbm(n3, x * 0.3, z * 0.3, 2)) * 0.6);
    if (pr < 7.6) out[1] = Math.max(out[1], smooth(7.6, 6.6, pr));
    if (biome === 'lagoon') { out[0] = Math.max(out[0] * 0.4, smooth(1.6, 0.9, h)); out[1] = pr < 7.6 ? smooth(7.6, 6.6, pr) : 0; }
    if (biome === 'snow') { out[0] = smooth(0.25, 0.6, v) * 0.6; }
    if (biome === 'desert') out[0] = smooth(0.0, 0.5, v) * 0.8 + (slope > 0.2 ? 0.4 : 0);
    out[2] = smooth(0.32, 0.6, slope);
    out[3] = 0;
  };
}
