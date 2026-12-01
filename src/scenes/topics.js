import * as THREE from 'three';
import { rng } from '../engine/noise.js';

/* ==================================================================
   Course landmarks for the realm map.

   Every course area on a realm map carries a monument built for that
   course's subject: Data Structures is a stack of crystal towers,
   Software Testing a proving ground, Cryptography a cipher vault. They
   are small (about 8 m across, 7–10 m tall) and read from the map
   camera, so they are built from a handful of primitives rather than
   modelled — a shipped mesh per course would cost more than it earns.

   Each takes the realm's palette, so the same course looks like it
   belongs to whichever realm you are visiting it from.
   ================================================================== */

const matCache = new Map();
const cached = (k, make) => { if (!matCache.has(k)) matCache.set(k, make()); return matCache.get(k); };

const stone = (c) => cached('s' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86, metalness: 0.04, flatShading: true }));
const metal = (c) => cached('m' + c, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.34, metalness: 0.8 }));
const lit = (c, i = 1.1) => cached('e' + c + i, () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 }));
const glass = (c) => cached('g' + c, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));

/** Add a mesh and return it, so builders read as a list of placements. */
function put(g, geo, mat, x = 0, y = 0, z = 0, rot = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = shadow; m.receiveShadow = shadow;
  g.add(m); return m;
}

/* ------------------------------------------------------------------ */
/* One builder per course                                              */
/* ------------------------------------------------------------------ */
const BUILD = {
  /** Data Structures — stacked crystal towers: a stack, a queue and a tree. */
  ds201(g, P, r) {
    // the stack: cubes piled with a slight twist, the top one lifting away
    for (let i = 0; i < 5; i++) {
      const s = 2.4 - i * 0.22;
      put(g, new THREE.BoxGeometry(s, 0.8, s), i === 4 ? lit(P.glow, 0.9) : stone(P.cream),
        -2.6, 0.4 + i * 0.95, 0, [0, i * 0.18, 0]);
    }
    // the queue: a row of cells with the front one lit
    for (let i = 0; i < 4; i++) {
      put(g, new THREE.BoxGeometry(1.1, 1.1, 1.1), i === 0 ? lit(P.accent, 0.9) : stone('#8f8a80'),
        2.6, 0.6, -2.4 + i * 1.3);
    }
    // the tree: a trunk with two levels of branching nodes
    const node = new THREE.SphereGeometry(0.46, 10, 8);
    put(g, new THREE.CylinderGeometry(0.16, 0.22, 3.4, 6), metal(P.primary), 2.8, 1.7, 2.4);
    put(g, node, lit(P.glow, 1.2), 2.8, 3.6, 2.4);
    for (const s of [-1, 1]) {
      put(g, new THREE.CylinderGeometry(0.1, 0.1, 1.6, 5), metal(P.primary), 2.8 + s * 0.6, 2.9, 2.4, [0, 0, s * 0.7]);
      put(g, node, lit(P.accent, 1.0), 2.8 + s * 1.2, 2.5, 2.4);
    }
  },

  /** Object-Oriented Programming — a modular workshop: interlocking blocks under a gantry. */
  oop(g, P, r) {
    const colours = [P.primary, P.accent, P.soft, P.glow];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const h = 1.4 + (i % 3) * 0.8;
      put(g, new THREE.BoxGeometry(1.8, h, 1.8), stone(colours[i % colours.length]),
        Math.cos(a) * 2.6, h / 2, Math.sin(a) * 2.6, [0, -a, 0]);
      // the "interface" plug that joins each block to the next
      put(g, new THREE.CylinderGeometry(0.22, 0.22, 1.2, 6), metal('#cfd4da'),
        Math.cos(a + 0.5) * 2.6, h * 0.6, Math.sin(a + 0.5) * 2.6, [Math.PI / 2, 0, -a]);
    }
    // gantry overhead
    for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.4, 5.6, 0.4), metal('#9aa2ac'), s * 3.6, 2.8, 0);
    put(g, new THREE.BoxGeometry(8.0, 0.5, 0.7), metal('#9aa2ac'), 0, 5.8, 0);
    put(g, new THREE.BoxGeometry(1.4, 1.2, 1.4), lit(P.glow, 1.0), 0, 4.8, 0);
  },

  /** Software Requirements — a drafting hall: boards of plans under an open frame. */
  req(g, P, r) {
    put(g, new THREE.CylinderGeometry(3.4, 3.6, 0.6, 8), stone(P.cream), 0, 0.3, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      put(g, new THREE.BoxGeometry(2.6, 3.4, 0.16), stone('#8f8a80'), Math.cos(a) * 2.6, 2.3, Math.sin(a) * 2.6, [0, -a, 0]);
      put(g, new THREE.BoxGeometry(2.1, 0.12, 0.2), lit(P.accent, 0.8), Math.cos(a) * 2.68, 3.2, Math.sin(a) * 2.68, [0, -a, 0]);
      put(g, new THREE.BoxGeometry(2.1, 0.12, 0.2), lit(P.accent, 0.8), Math.cos(a) * 2.68, 2.6, Math.sin(a) * 2.68, [0, -a, 0]);
      put(g, new THREE.CylinderGeometry(0.14, 0.18, 4.2, 5), metal('#8e949c'), Math.cos(a) * 3.6, 2.1, Math.sin(a) * 3.6);
    }
    put(g, new THREE.TorusGeometry(3.3, 0.14, 6, 28), metal(P.primary), 0, 4.3, 0, [Math.PI / 2, 0, 0]);
    put(g, new THREE.ConeGeometry(0.9, 1.6, 6), lit(P.glow, 1.1), 0, 5.2, 0);
  },

  /** Software Testing — proving grounds: targets, a pass gate and a fail gate. */
  test(g, P, r) {
    put(g, new THREE.BoxGeometry(8.0, 0.4, 5.0), stone('#7e7a72'), 0, 0.2, 0);
    // range targets, concentric rings
    for (let i = 0; i < 3; i++) {
      const x = -2.6 + i * 2.6;
      put(g, new THREE.CylinderGeometry(0.12, 0.16, 2.6, 5), metal('#8e949c'), x, 1.3, -1.6);
      for (let k = 0; k < 3; k++) {
        put(g, new THREE.TorusGeometry(1.0 - k * 0.32, 0.12, 6, 20), k === 2 ? lit(P.accent, 1.2) : stone(k ? '#e6ded0' : P.primary),
          x, 2.8, -1.6, [0, 0, 0]);
      }
    }
    // the two gates: one lit green-ish by the realm glow, one dark
    for (const [s, ok] of [[-1, true], [1, false]]) {
      put(g, new THREE.BoxGeometry(0.34, 3.4, 0.34), metal('#9aa2ac'), s * 2.6 - 0.9, 1.7, 2.0);
      put(g, new THREE.BoxGeometry(0.34, 3.4, 0.34), metal('#9aa2ac'), s * 2.6 + 0.9, 1.7, 2.0);
      put(g, new THREE.BoxGeometry(2.4, 0.4, 0.4), metal('#9aa2ac'), s * 2.6, 3.5, 2.0);
      put(g, new THREE.BoxGeometry(1.7, 2.3, 0.1), ok ? lit(P.glow, 0.9) : stone('#4e4a46'), s * 2.6, 1.9, 2.0);
    }
  },

  /** Machine Learning — a training array: an orb fed by a lattice of sample nodes. */
  ml(g, P, r) {
    put(g, new THREE.IcosahedronGeometry(1.7, 1), lit(P.glow, 1.0), 0, 4.4, 0);
    put(g, new THREE.IcosahedronGeometry(2.6, 1), cached('mlcage' + P.primary, () => new THREE.MeshBasicMaterial({
      color: P.primary, wireframe: true, transparent: true, opacity: 0.5, toneMapped: false })), 0, 4.4, 0, [0, 0, 0], false);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const h = 1.2 + (i % 4) * 0.5;
      put(g, new THREE.CylinderGeometry(0.2, 0.3, h * 2, 6), metal(P.primary), Math.cos(a) * 3.2, h, Math.sin(a) * 3.2);
      put(g, new THREE.SphereGeometry(0.4, 9, 7), lit(P.accent, 1.1), Math.cos(a) * 3.2, h * 2 + 0.3, Math.sin(a) * 3.2);
    }
    put(g, new THREE.TorusGeometry(3.3, 0.1, 6, 36), metal(P.soft), 0, 2.6, 0, [Math.PI / 2, 0, 0]);
  },

  /** Intelligent Search — a beacon over a branching maze of low walls. */
  search(g, P, r) {
    const wall = stone(P.cream);
    for (let i = 0; i < 14; i++) {
      const a = r() * Math.PI * 2, d = 1.6 + r() * 3.0;
      put(g, new THREE.BoxGeometry(0.4, 1.2, 1.6 + r() * 1.8), wall,
        Math.cos(a) * d, 0.6, Math.sin(a) * d, [0, a + (r() < 0.5 ? 0 : Math.PI / 2), 0]);
    }
    put(g, new THREE.CylinderGeometry(0.5, 0.9, 5.4, 8), stone('#8f8a80'), 0, 2.7, 0);
    put(g, new THREE.ConeGeometry(1.1, 1.8, 8), metal(P.primary), 0, 6.2, 0);
    put(g, new THREE.SphereGeometry(0.7, 12, 9), lit(P.glow, 1.4), 0, 7.2, 0);
    // search rays fanning out from the beacon
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      put(g, new THREE.BoxGeometry(3.2, 0.07, 0.07), lit(P.accent, 1.0), Math.cos(a) * 1.8, 6.6, Math.sin(a) * 1.8, [0, -a, -0.35], false);
    }
  },

  /** Statistics — a bell-curve monument over a bed of sample markers. */
  stats(g, P, r) {
    // the curve: a row of columns following a gaussian
    for (let i = -5; i <= 5; i++) {
      const h = 0.6 + Math.exp(-(i * i) / 7) * 4.6;
      put(g, new THREE.BoxGeometry(0.85, h, 0.85), i === 0 ? lit(P.glow, 0.8) : stone(P.cream), i * 0.98, h / 2, 0);
    }
    put(g, new THREE.BoxGeometry(11.0, 0.3, 1.6), stone('#8f8a80'), 0, 0.15, 0);
    // the mean line and two deviation markers
    put(g, new THREE.BoxGeometry(0.1, 6.4, 0.1), lit(P.accent, 1.0), 0, 3.2, 1.1);
    for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.08, 3.0, 0.08), metal(P.primary), s * 1.96, 1.5, 1.1);
    // scattered samples behind
    for (let i = 0; i < 16; i++) {
      put(g, new THREE.SphereGeometry(0.16, 7, 6), lit(P.soft, 0.6),
        (r() - 0.5) * 9, 0.35 + r() * 0.3, -1.6 - r() * 2.4, [0, 0, 0], false);
    }
  },

  /** Data Visualization — chart monoliths: bars, a pie and a plotted line. */
  viz(g, P, r) {
    const bars = [2.2, 3.6, 1.6, 4.4, 2.8];
    bars.forEach((h, i) => put(g, new THREE.BoxGeometry(0.9, h, 0.9), i % 2 ? stone(P.accent) : stone(P.primary), -3.0 + i * 1.1, h / 2, -2.0));
    // pie: wedges of a flat cylinder, one pulled out
    let a0 = 0;
    [0.35, 0.25, 0.22, 0.18].forEach((f, i) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.55, 24, 1, false, a0 * Math.PI * 2, f * Math.PI * 2),
        stone([P.primary, P.accent, P.soft, P.cream][i]));
      const mid = (a0 + f / 2) * Math.PI * 2, out = i === 1 ? 0.35 : 0;
      w.position.set(2.8 + Math.cos(mid) * out, 0.3, 1.8 + Math.sin(mid) * out);
      w.castShadow = w.receiveShadow = true; g.add(w); a0 += f;
    });
    // plotted line rising over the bars
    const pts = [-3.2, -2.0, -0.8, 0.4, 1.6].map((x, i) => new THREE.Vector3(x, 1.4 + Math.sin(i * 1.1) * 1.1 + i * 0.4, -3.4));
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], mid = a.clone().lerp(b, 0.5);
      const seg = put(g, new THREE.BoxGeometry(a.distanceTo(b), 0.12, 0.12), lit(P.glow, 1.1), mid.x, mid.y, mid.z, [0, 0, Math.atan2(b.y - a.y, b.x - a.x)], false);
      seg.castShadow = false;
      put(g, new THREE.SphereGeometry(0.2, 8, 6), lit(P.glow, 1.3), a.x, a.y, a.z, [0, 0, 0], false);
    }
  },

  /** Algorithms — a sorting staircase: steps that climb, with a pivot marker. */
  algo(g, P, r) {
    for (let i = 0; i < 8; i++) {
      const h = 0.7 + i * 0.62;
      put(g, new THREE.BoxGeometry(1.0, h, 2.4), i === 4 ? lit(P.accent, 0.9) : stone(i % 2 ? P.cream : '#ddd6c6'),
        -3.5 + i * 1.0, h / 2, 0);
    }
    // the comparison arm sweeping over the steps
    put(g, new THREE.CylinderGeometry(0.2, 0.3, 6.8, 6), metal('#9aa2ac'), -4.6, 3.4, 0);
    put(g, new THREE.BoxGeometry(7.4, 0.3, 0.3), metal(P.primary), -1.0, 6.6, 0);
    put(g, new THREE.OctahedronGeometry(0.5), lit(P.glow, 1.3), 2.4, 6.3, 0);
    put(g, new THREE.CylinderGeometry(3.6, 3.8, 0.4, 10), stone('#7e7a72'), 0, 0.2, 0);
  },

  /** Operating Systems — a scheduler ring: process cells rotating round a core clock. */
  os(g, P, r) {
    put(g, new THREE.CylinderGeometry(1.5, 1.8, 2.4, 10), stone('#8f8a80'), 0, 1.2, 0);
    put(g, new THREE.TorusGeometry(1.3, 0.16, 8, 28), metal(P.primary), 0, 2.6, 0, [Math.PI / 2, 0, 0]);
    put(g, new THREE.BoxGeometry(0.1, 0.9, 0.1), lit(P.glow, 1.3), 0, 3.0, 0.3);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const on = i % 3 !== 2;
      put(g, new THREE.BoxGeometry(1.3, 1.5 + (i % 3) * 0.5, 1.3), stone(P.cream), Math.cos(a) * 3.4, 0.9 + (i % 3) * 0.25, Math.sin(a) * 3.4, [0, -a, 0]);
      put(g, new THREE.BoxGeometry(0.9, 0.2, 0.2), on ? lit(P.accent, 1.1) : stone('#55524e'),
        Math.cos(a) * 3.4, 1.9 + (i % 3) * 0.5, Math.sin(a) * 3.4, [0, -a, 0], false);
    }
    put(g, new THREE.TorusGeometry(3.4, 0.09, 6, 40), metal(P.soft), 0, 0.3, 0, [Math.PI / 2, 0, 0]);
  },

  /** Cryptography — a cipher vault: a sealed drum behind three rotating rings. */
  crypto(g, P, r) {
    put(g, new THREE.CylinderGeometry(2.3, 2.5, 4.4, 12), stone('#827e76'), 0, 2.2, 0);
    put(g, new THREE.CylinderGeometry(1.6, 1.6, 0.5, 12), metal(P.primary), 0, 4.6, 0);
    for (let i = 0; i < 3; i++) {
      const ring = put(g, new THREE.TorusGeometry(2.9 - i * 0.1, 0.22, 8, 36), metal(i === 1 ? P.accent : '#b9bfc6'),
        0, 1.2 + i * 1.5, 0, [Math.PI / 2, 0, 0]);
      // glyph studs round each ring
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + i * 0.3;
        put(g, new THREE.BoxGeometry(0.3, 0.3, 0.16), lit(P.glow, 0.7),
          Math.cos(a) * (2.9 - i * 0.1), 1.2 + i * 1.5, Math.sin(a) * (2.9 - i * 0.1), [0, -a, 0], false);
      }
    }
    // the key slot, lit
    put(g, new THREE.BoxGeometry(0.5, 1.4, 0.3), lit(P.glow, 1.2), 0, 2.4, 2.45);
    put(g, new THREE.ConeGeometry(1.1, 1.6, 12), metal(P.primary), 0, 5.6, 0);
  },

  /** Network Security — a warded gateway: a firewall arch over a checked road. */
  netsec(g, P, r) {
    put(g, new THREE.BoxGeometry(8.0, 0.4, 3.2), stone('#7e7a72'), 0, 0.2, 0);
    for (const s of [-1, 1]) {
      put(g, new THREE.BoxGeometry(1.3, 5.0, 1.3), stone(P.cream), s * 3.0, 2.5, 0);
      put(g, new THREE.BoxGeometry(1.6, 0.5, 1.6), metal(P.primary), s * 3.0, 5.2, 0);
      put(g, new THREE.OctahedronGeometry(0.44), lit(P.accent, 1.3), s * 3.0, 5.9, 0);
    }
    put(g, new THREE.BoxGeometry(7.4, 0.8, 1.4), stone(P.cream), 0, 5.4, 0);
    // the ward itself: a translucent curtain across the gate
    put(g, new THREE.PlaneGeometry(5.6, 4.6), glass(P.glow), 0, 2.7, 0, [0, 0, 0], false);
    // a shield boss hung in the middle of the arch
    put(g, new THREE.CylinderGeometry(1.0, 1.0, 0.3, 6), metal(P.primary), 0, 4.4, 0, [Math.PI / 2, 0, 0]);
  },

  /** Computer Networks — a node ring with cables and a routing core. */
  nets(g, P, r) {
    put(g, new THREE.CylinderGeometry(1.4, 1.7, 3.0, 8), stone('#7e7a72'), 0, 1.5, 0);
    put(g, new THREE.IcosahedronGeometry(1.1, 1), lit(P.glow, 1.1), 0, 3.9, 0);
    const nodes = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3, d = 3.4;
      const h = 1.6 + (i % 2) * 0.9;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      put(g, new THREE.CylinderGeometry(0.26, 0.38, h * 2, 6), metal(P.primary), x, h, z);
      put(g, new THREE.SphereGeometry(0.42, 9, 7), lit(P.accent, 1.1), x, h * 2 + 0.3, z);
      nodes.push(new THREE.Vector3(x, h * 2 + 0.3, z));
    }
    // cables from each node up to the core
    const core = new THREE.Vector3(0, 3.9, 0);
    const mat = cached('netcable' + P.soft, () => new THREE.LineBasicMaterial({ color: P.soft, transparent: true, opacity: 0.75 }));
    for (const n of nodes) {
      const mid = n.clone().lerp(core, 0.5); mid.y += 1.0;
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(
        new THREE.QuadraticBezierCurve3(n, mid, core).getPoints(14)), mat));
    }
  },

  /** Digital Logic Design — gate pylons and a binary counter tower. */
  digital(g, P, r) {
    // three gate pylons: a rounded OR, a square AND, a notched XOR
    put(g, new THREE.CylinderGeometry(1.0, 1.1, 2.6, 16, 1, false, 0, Math.PI), stone(P.cream), -2.8, 1.3, -1.4, [0, 0.4, 0]);
    put(g, new THREE.BoxGeometry(1.9, 2.6, 1.0), stone(P.cream), 0, 1.3, -1.8);
    put(g, new THREE.CylinderGeometry(1.0, 1.1, 2.6, 16, 1, false, 0, Math.PI), stone(P.cream), 2.8, 1.3, -1.4, [0, -0.4, 0]);
    put(g, new THREE.TorusGeometry(0.9, 0.1, 6, 18, Math.PI), metal(P.primary), 2.8, 1.3, -1.1, [0, -0.4, 0], false);
    // wiring across the front
    for (let i = 0; i < 3; i++) {
      put(g, new THREE.BoxGeometry(7.4, 0.1, 0.1), metal('#9aa2ac'), 0, 0.5 + i * 0.5, 0.6, [0, 0, 0], false);
    }
    // binary counter tower: lit and dark bits
    for (let i = 0; i < 6; i++) {
      for (let k = 0; k < 3; k++) {
        const on = (i >> k) & 1;
        put(g, new THREE.BoxGeometry(0.6, 0.6, 0.6), on ? lit(P.glow, 1.2) : stone('#55524e'),
          -0.8 + k * 0.8, 0.5 + i * 0.75, 2.6, [0, 0, 0], false);
      }
    }
    put(g, new THREE.BoxGeometry(2.8, 0.4, 1.2), stone('#8f8a80'), 0, 0.2, 2.6);
    put(g, new THREE.ConeGeometry(0.5, 1.0, 6), lit(P.accent, 1.2), 0, 5.4, 2.6);
  },
};

/** The fallback: a plain monolith, so an unknown course still gets a landmark. */
function generic(g, P) {
  put(g, new THREE.CylinderGeometry(2.6, 3.0, 0.6, 8), stone('#7e7a72'), 0, 0.3, 0);
  put(g, new THREE.BoxGeometry(1.8, 5.2, 1.8), stone(P.cream), 0, 2.9, 0, [0, 0.4, 0]);
  put(g, new THREE.OctahedronGeometry(0.9), lit(P.glow, 1.2), 0, 6.2, 0);
}

/**
 * Build the landmark for one course.
 * @param {string} courseId
 * @param {{palette: object, seed?: number, locked?: boolean}} opts
 * @returns {THREE.Group}
 */
export function topicLandmark(courseId, { palette, seed = 1 } = {}) {
  const g = new THREE.Group();
  g.name = 'topic-' + courseId;
  const r = rng(seed);
  (BUILD[courseId] || generic)(g, palette, r);
  return g;
}

/** Which courses have a landmark of their own (the rest fall back to the monolith). */
export const hasTopicLandmark = (id) => !!BUILD[id];
