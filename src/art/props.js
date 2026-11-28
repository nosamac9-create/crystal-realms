import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../engine/noise.js';

/* Prop geometry is merged per type with vertex colours, then drawn with InstancedMesh.
   Each builder returns { body, glow? } geometries plus a collider radius. */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], jitter = 0, seed = 1 } = {}) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  _m.compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), _s.set(...(typeof s === 'number' ? [s, s, s] : s)));
  g.applyMatrix4(_m);
  if (jitter) {
    const R = rng(seed), a = g.attributes.position.array, map = new Map();
    for (let i = 0; i < a.length; i += 3) {
      const k = `${a[i].toFixed(3)},${a[i + 1].toFixed(3)},${a[i + 2].toFixed(3)}`;
      if (!map.has(k)) map.set(k, [(R() - 0.5) * jitter, (R() - 0.5) * jitter, (R() - 0.5) * jitter]);
      const d = map.get(k); a[i] += d[0]; a[i + 1] += d[1]; a[i + 2] += d[2];
    }
  }
  const c = new THREE.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const merge = (parts) => { const g = mergeGeometries(parts.filter(Boolean)); g.computeVertexNormals(); return g; };
const shadeHex = (hex, k) => { const c = new THREE.Color(hex); return k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new THREE.Color('#fff'), k); };

/* ---------------- trees ---------------- */
function twistTrunk(color, h, bend, seed, rad = 0.28) {
  const R = rng(seed);
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    pts.push(new THREE.Vector3(Math.sin(t * 3 + seed) * bend * t, t * h, Math.cos(t * 2.4 + seed) * bend * t * 0.7));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 10, rad, 7, false);
  // taper
  const a = tube.attributes.position.array;
  for (let i = 0; i < a.length; i += 3) {
    const t = a[i + 1] / h, c = curve.getPoint(Math.min(1, Math.max(0, t)));
    const k = 1.25 - t * 0.6;
    a[i] = c.x + (a[i] - c.x) * k; a[i + 2] = c.z + (a[i + 2] - c.z) * k;
  }
  return { geo: part(tube, color), top: curve.getPoint(1), mid: curve.getPoint(0.6), R };
}
export function forestTree(seed, palette) {
  const R = rng(seed);
  const h = 6 + R() * 4;
  const { geo, top, mid } = twistTrunk(palette.bark, h, 1.8 + R() * 1.6, seed, 0.42 + R() * 0.16);
  const parts = [geo, part(new THREE.ConeGeometry(1.0, 1.2, 7), palette.bark, { p: [0, 0.45, 0], jitter: 0.2, seed })];
  const tips = [top];
  for (let b = 0; b < 3; b++) {
    const br = twistTrunk(palette.bark, h * (0.35 + R() * 0.2), 1.4 + R(), seed + 3 + b, 0.16);
    const g = br.geo; const ang = (b / 3) * Math.PI * 2 + R();
    g.rotateZ(0.75 + R() * 0.4); g.rotateY(ang);
    const base = b === 0 ? mid : top.clone().lerp(mid, 0.35);
    g.translate(base.x, base.y, base.z); parts.push(g);
    const tip = br.top.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.75).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang).add(base);
    tips.push(tip);
  }
  const leafCols = palette.leaves;
  tips.forEach((tp, ti) => {
    const n = ti === 0 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const a = R() * Math.PI * 2, d = R() * (ti === 0 ? 1.8 : 1.1);
      const sz = (ti === 0 ? 1.25 : 0.95) + R() * 0.6;
      parts.push(part(new THREE.IcosahedronGeometry(1, 0), leafCols[Math.floor(Math.pow(R(), 1.6) * leafCols.length)], {
        p: [tp.x + Math.cos(a) * d, tp.y + (R() - 0.2) * 0.9, tp.z + Math.sin(a) * d], s: [sz * 1.35, sz * 0.7, sz * 1.25], r: [R() * 0.6, R() * 3, R() * 0.6], jitter: 0.3, seed: seed + i + ti * 10,
      }));
    }
  });
  return { body: merge(parts), radius: 0.7 };
}
export function pineTree(seed, palette) {
  const R = rng(seed), h = 5 + R() * 4;
  const parts = [part(new THREE.CylinderGeometry(0.18, 0.3, h * 0.35, 6), palette.bark, { p: [0, h * 0.17, 0] })];
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, w = (1 - t * 0.7) * (1.9 + R() * 0.4), y = h * 0.28 + t * h * 0.62;
    parts.push(part(new THREE.ConeGeometry(w, h * 0.34, 7), palette.leaves[i % palette.leaves.length], { p: [0, y, 0], r: [0, R(), 0], jitter: 0.12, seed: seed + i }));
    if (palette.snow) parts.push(part(new THREE.ConeGeometry(w * 0.72, h * 0.16, 7), palette.snow, { p: [0, y + h * 0.1, 0], r: [0, R(), 0] }));
  }
  return { body: merge(parts), radius: 0.5 };
}
export function roundTree(seed, palette) {
  const R = rng(seed), h = 3 + R() * 2;
  const parts = [part(new THREE.CylinderGeometry(0.22, 0.34, h, 7), palette.bark, { p: [0, h / 2, 0] })];
  for (let i = 0; i < 4; i++) {
    const s = 1.5 + R() * 0.8;
    parts.push(part(new THREE.IcosahedronGeometry(1, 1), palette.leaves[i % palette.leaves.length], { p: [(R() - 0.5) * 1.6, h + 0.6 + R() * 1.0, (R() - 0.5) * 1.6], s, jitter: 0.25, seed: seed + i }));
  }
  return { body: merge(parts), radius: 0.45 };
}
export function acaciaTree(seed, palette) {
  const R = rng(seed);
  const { geo, top } = twistTrunk(palette.bark, 3.5 + R() * 1.5, 1.4, seed, 0.2);
  const parts = [geo];
  for (let i = 0; i < 3; i++) {
    const br = twistTrunk(palette.bark, 1.8, 0.8, seed + i * 5, 0.09).geo;
    br.rotateZ((i - 1) * 0.9); br.translate(top.x * 0.8, top.y * 0.75, top.z * 0.8); parts.push(br);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(part(new THREE.IcosahedronGeometry(1, 0), palette.leaves[i % palette.leaves.length], { p: [top.x + Math.cos(a) * 1.3, top.y + 0.2 + R() * 0.3, top.z + Math.sin(a) * 1.3], s: [1.5, 0.45, 1.3], jitter: 0.2, seed: seed + i }));
  }
  return { body: merge(parts), radius: 0.35 };
}
export function blossomTree(seed, palette, big = false) {
  const R = rng(seed), k = big ? 2.6 : 1;
  const { geo, top } = twistTrunk(palette.bark, (4 + R() * 2) * k, 1.5 * k, seed, 0.32 * k);
  const parts = [geo];
  const n = big ? 16 : 7;
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = R() * 2.2 * k;
    parts.push(part(new THREE.IcosahedronGeometry(1, 1), palette.leaves[Math.floor(R() * palette.leaves.length)], {
      p: [top.x + Math.cos(a) * d, top.y + (R() - 0.2) * 1.6 * k, top.z + Math.sin(a) * d], s: (1.3 + R()) * k, jitter: 0.3 * k, seed: seed + i,
    }));
  }
  return { body: merge(parts), radius: 0.6 * k };
}
export function palmTree(seed, palette) {
  const R = rng(seed), h = 5 + R() * 2.5, lean = 0.9 + R() * 0.8;
  const pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(new THREE.Vector3(Math.sin(t * 1.4) * lean, t * h, 0)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const parts = [part(new THREE.TubeGeometry(curve, 8, 0.18, 6), palette.bark)];
  const top = curve.getPoint(1);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const leaf = new THREE.ConeGeometry(0.5, 3.0, 4); leaf.scale(1, 1, 0.2);
    parts.push(part(leaf, palette.leaves[i % palette.leaves.length], { p: [top.x + Math.cos(a) * 1.2, top.y - 0.3, top.z + Math.sin(a) * 1.2], r: [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25 - 0.0] }));
  }
  parts.push(part(new THREE.SphereGeometry(0.18, 6, 5), '#6b4a2a', { p: [top.x + 0.2, top.y - 0.35, top.z] }));
  parts.push(part(new THREE.SphereGeometry(0.18, 6, 5), '#6b4a2a', { p: [top.x - 0.15, top.y - 0.4, top.z + 0.15] }));
  return { body: merge(parts), radius: 0.3 };
}
export function cactus(seed) {
  const R = rng(seed), h = 1.8 + R() * 1.6, g = '#4f9a5a';
  const parts = [part(new THREE.CapsuleGeometry(0.28, h, 3, 8), g, { p: [0, h / 2 + 0.2, 0] })];
  for (const sx of [-1, 1]) if (R() > 0.3) {
    const y = 0.8 + R() * h * 0.4;
    parts.push(part(new THREE.CapsuleGeometry(0.16, 0.5, 3, 6), g, { p: [sx * 0.45, y, 0], r: [0, 0, Math.PI / 2] }));
    parts.push(part(new THREE.CapsuleGeometry(0.16, 0.7, 3, 6), g, { p: [sx * 0.7, y + 0.4, 0] }));
  }
  parts.push(part(new THREE.SphereGeometry(0.12, 6, 5), '#ff7ab0', { p: [0, h + 0.55, 0] }));
  return { body: merge(parts), radius: 0.35 };
}
export function giantMushroom(seed, palette) {
  const R = rng(seed), h = 2 + R() * 3;
  const parts = [part(new THREE.CylinderGeometry(0.25, 0.4, h, 8), '#f4ead8', { p: [0, h / 2, 0], jitter: 0.06, seed })];
  parts.push(part(new THREE.SphereGeometry(1.3 + R() * 0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), palette.cap, { p: [0, h - 0.1, 0], s: [1, 0.55, 1], jitter: 0.1, seed }));
  const spots = [];
  for (let i = 0; i < 6; i++) { const a = R() * Math.PI * 2; spots.push(part(new THREE.SphereGeometry(0.13, 5, 4), '#ffffff', { p: [Math.cos(a) * 0.8, h + 0.35, Math.sin(a) * 0.8] })); }
  return { body: merge([...parts, ...spots]), radius: 0.4 };
}

/* ---------------- rocks / terrain features ---------------- */
export function rock(seed, color, size = 1) {
  return { body: merge([part(new THREE.DodecahedronGeometry(size, 0), color, { s: [1.2, 0.75, 1], jitter: size * 0.35, seed, p: [0, size * 0.35, 0] })]), radius: size * 0.9 };
}
export function mesa(seed, bands, w = 6, h = 9) {
  const R = rng(seed), parts = [];
  let y = 0, rw = w;
  bands.forEach((c, i) => {
    const bh = h / bands.length;
    const shape = new THREE.Shape(); const n = 9;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, rr = rw * (0.75 + R() * 0.35); k ? shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const g = new THREE.ExtrudeGeometry(shape, { depth: bh, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    parts.push(part(g, c, { p: [0, y, 0] }));
    y += bh; rw *= 0.94 - R() * 0.04;
  });
  return { body: merge(parts), radius: w * 0.85 };
}
export function mountainRange(seed, cols, { count = 26, radius = 140, h = [30, 70], snow = null } = {}) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + R() * 0.2, d = radius + R() * 40, hh = h[0] + R() * (h[1] - h[0]), w = hh * (0.7 + R() * 0.4);
    parts.push(part(new THREE.ConeGeometry(w, hh, 6 + Math.floor(R() * 3), 3), cols[i % cols.length], { p: [Math.cos(a) * d, hh / 2 - 4, Math.sin(a) * d], r: [0, R() * 3, 0], jitter: hh * 0.12, seed: seed + i }));
    if (snow) parts.push(part(new THREE.ConeGeometry(w * 0.36, hh * 0.34, 6), snow, { p: [Math.cos(a) * d, hh - hh * 0.17 - 4, Math.sin(a) * d], r: [0, R() * 3, 0], jitter: hh * 0.03, seed: seed + i + 99 }));
  }
  return merge(parts);
}

/* ---------------- buildings ---------------- */
export function house(style, seed = 1) {
  const R = rng(seed), parts = [], glow = [];
  const win = (x, y, z, ry = 0, w = 0.5, h = 0.6) => glow.push(part(new THREE.BoxGeometry(w, h, 0.06), '#ffd27a', { p: [x, y, z], r: [0, ry, 0] }));
  let hw = 2.2, hd = 2.0;
  if (style === 'cottage' || style === 'forest') {
    const wall = '#e9d9b8', wood = '#7a4a2a', roof = ['#c0563a', '#4f7a3a', '#b8843a'][seed % 3];
    parts.push(part(new THREE.BoxGeometry(4, 2.6, 3.6), wall, { p: [0, 1.3, 0] }));
    for (const x of [-1.95, 1.95]) parts.push(part(new THREE.BoxGeometry(0.2, 2.7, 0.2), wood, { p: [x, 1.35, 1.75] }));
    parts.push(part(new THREE.BoxGeometry(4.1, 0.2, 0.2), wood, { p: [0, 2.55, 1.8] }));
    const rf = new THREE.CylinderGeometry(0.01, 3.4, 2.2, 4, 1); rf.rotateY(Math.PI / 4);
    parts.push(part(rf, roof, { p: [0, 3.7, 0], s: [1.25, 1, 1.15], jitter: 0.08, seed }));
    parts.push(part(new THREE.BoxGeometry(0.9, 1.6, 0.12), wood, { p: [0, 0.8, 1.82] }));
    parts.push(part(new THREE.BoxGeometry(0.5, 1.4, 0.5), '#8a8a8a', { p: [1.2, 4.2, -0.6] }));
    win(-1.2, 1.5, 1.82); win(1.2, 1.5, 1.82);
  } else if (style === 'longhouse') {
    const wood = '#6b4228', snow = '#f4f8ff';
    parts.push(part(new THREE.BoxGeometry(4.4, 2.2, 6), wood, { p: [0, 1.1, 0] }));
    const rf = new THREE.CylinderGeometry(0.01, 3.4, 3.0, 3, 1); rf.rotateX(Math.PI / 2); rf.rotateZ(Math.PI); rf.scale(1, 1, 2.2);
    parts.push(part(rf, '#4a2e1c', { p: [0, 3.2, 0], s: [1.1, 1, 1.05] }));
    const sn = new THREE.CylinderGeometry(0.01, 3.2, 2.0, 3, 1); sn.rotateX(Math.PI / 2); sn.rotateZ(Math.PI); sn.scale(1, 1, 2.3);
    parts.push(part(sn, snow, { p: [0, 3.75, 0], s: [1.08, 1, 1.02] }));
    for (const sx of [-1, 1]) parts.push(part(new THREE.ConeGeometry(0.15, 1.2, 4), '#4a2e1c', { p: [sx * 0.5, 5.0, 3.2], r: [0, 0, sx * 0.6] }));
    parts.push(part(new THREE.BoxGeometry(1, 1.6, 0.1), '#3a2414', { p: [0, 0.8, 3.02] }));
    win(-1.4, 1.3, 3.02); win(1.4, 1.3, 3.02); win(2.22, 1.3, 0, Math.PI / 2); win(-2.22, 1.3, 0, Math.PI / 2);
    hw = 2.3; hd = 3.1;
  } else if (style === 'adobe') {
    const wall = ['#e2b07a', '#d99a64', '#efc89a'][seed % 3];
    parts.push(part(new THREE.BoxGeometry(4, 2.8, 3.6), wall, { p: [0, 1.4, 0], jitter: 0.05, seed }));
    parts.push(part(new THREE.SphereGeometry(1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), shadeHex(wall, 0.1), { p: [0.6, 2.8, -0.2] }));
    parts.push(part(new THREE.BoxGeometry(4.2, 0.25, 3.8), shadeHex(wall, -0.1), { p: [0, 2.85, 0] }));
    for (let i = 0; i < 4; i++) parts.push(part(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 5), '#7a5a3a', { p: [-1.6 + i * 1.05, 2.4, 1.85], r: [Math.PI / 2, 0, 0] }));
    parts.push(part(new THREE.BoxGeometry(0.9, 1.7, 0.1), '#2f8ca0', { p: [0, 0.85, 1.82] }));
    win(-1.3, 1.6, 1.82, 0, 0.45, 0.5);
  } else if (style === 'stone') {
    const st = '#b9b2a6', roof = '#3d5a8a';
    parts.push(part(new THREE.BoxGeometry(4, 3.2, 3.6), st, { p: [0, 1.6, 0], jitter: 0.06, seed }));
    const rf = new THREE.CylinderGeometry(0.01, 3.2, 2.6, 4); rf.rotateY(Math.PI / 4);
    parts.push(part(rf, roof, { p: [0, 4.3, 0], s: [1.25, 1, 1.15] }));
    parts.push(part(new THREE.CylinderGeometry(0.8, 0.9, 5, 8), st, { p: [1.9, 2.5, -1.4] }));
    parts.push(part(new THREE.ConeGeometry(1.1, 2.4, 8), roof, { p: [1.9, 6.2, -1.4] }));
    parts.push(part(new THREE.BoxGeometry(1, 1.9, 0.12), '#5a3a24', { p: [0, 0.95, 1.82] }));
    win(-1.2, 2, 1.82, 0, 0.4, 0.8); win(1.2, 2, 1.82, 0, 0.4, 0.8);
  } else if (style === 'round') {
    const wall = ['#fbe3ec', '#e8f4ef', '#fff1dc'][seed % 3], roof = ['#e86a92', '#4ab0a0', '#9a6ad0'][seed % 3];
    parts.push(part(new THREE.CylinderGeometry(2, 2.2, 2.6, 10), wall, { p: [0, 1.3, 0] }));
    parts.push(part(new THREE.ConeGeometry(2.9, 2.6, 10), roof, { p: [0, 3.9, 0], jitter: 0.08, seed }));
    parts.push(part(new THREE.SphereGeometry(0.25, 6, 5), '#ffd45a', { p: [0, 5.3, 0] }));
    parts.push(part(new THREE.BoxGeometry(0.9, 1.6, 0.1), '#7a4a6a', { p: [0, 0.8, 2.12] }));
    win(-1.2, 1.5, 1.78, -0.6, 0.45, 0.5); win(1.2, 1.5, 1.78, 0.6, 0.45, 0.5);
  } else if (style === 'stilt') {
    const wood = '#a8784a';
    for (const x of [-1.6, 1.6]) for (const z of [-1.4, 1.4]) parts.push(part(new THREE.CylinderGeometry(0.12, 0.14, 2.4, 6), '#6b4a2a', { p: [x, 0.2, z] }));
    parts.push(part(new THREE.BoxGeometry(4, 0.2, 3.6), wood, { p: [0, 1.4, 0] }));
    parts.push(part(new THREE.BoxGeometry(3.4, 2, 3), '#f2e2c2', { p: [0, 2.5, 0] }));
    const rf = new THREE.ConeGeometry(3.2, 2.2, 4); rf.rotateY(Math.PI / 4);
    parts.push(part(rf, '#e2b44a', { p: [0, 4.6, 0], s: [1.15, 1, 1.05], jitter: 0.1, seed }));
    parts.push(part(new THREE.BoxGeometry(0.8, 1.4, 0.1), '#3ab8a8', { p: [0, 2.2, 1.52] }));
    win(1.1, 2.7, 1.52, 0, 0.5, 0.5);
  }
  return { body: merge(parts), glow: glow.length ? merge(glow) : null, hw, hd };
}

export function castleKeep(seed = 2) {
  const st = '#c8c0b2', st2 = '#a89f92', roof = '#3d5a8a', parts = [], glow = [];
  parts.push(part(new THREE.BoxGeometry(10, 7, 8), st, { p: [0, 3.5, 0], jitter: 0.1, seed }));
  for (let i = 0; i < 9; i++) parts.push(part(new THREE.BoxGeometry(0.7, 0.8, 0.7), st2, { p: [-4.6 + i * 1.15, 7.4, 3.8] }));
  for (const [x, z, h] of [[-5.5, -4.5, 13], [5.5, -4.5, 11], [-5.5, 4.5, 10], [5.5, 4.5, 12], [0, -2, 16]]) {
    parts.push(part(new THREE.CylinderGeometry(1.6, 1.8, h, 10), st, { p: [x, h / 2, z], jitter: 0.08, seed: seed + h }));
    parts.push(part(new THREE.ConeGeometry(2.1, 4.5, 10), roof, { p: [x, h + 2.2, z] }));
    glow.push(part(new THREE.BoxGeometry(0.4, 0.9, 0.1), '#ffd27a', { p: [x, h * 0.7, z + 1.72] }));
  }
  parts.push(part(new THREE.BoxGeometry(2.4, 3.6, 0.3), '#5a3a24', { p: [0, 1.8, 4.05] }));
  return { body: merge(parts), glow: merge(glow), hw: 6, hd: 5 };
}

/* castle curtain wall: towers + crenellated walls + banners, placed on the terrain */
export function castleWalls(H, { radius = 50, skip = [], banners = ['#c8423a', '#2f5a9a', '#f2b134'] } = {}) {
  const st = '#c8c0b2', st2 = '#aaa194', roof = '#3d5a8a', parts = [], glow = [];
  const n = 14, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2; const x = Math.cos(a) * radius, z = Math.sin(a) * radius;
    pts.push({ a, x, z, y: H(x, z), skip: skip.some((s) => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < 0.32) });
  }
  pts.forEach((t, i) => {
    if (t.skip) return;
    const h = 9 + (i % 3) * 2.5;
    parts.push(part(new THREE.CylinderGeometry(2, 2.3, h, 10), st, { p: [t.x, t.y + h / 2 - 1, t.z], jitter: 0.06, seed: i + 3 }));
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; parts.push(part(new THREE.BoxGeometry(0.7, 0.8, 0.7), st2, { p: [t.x + Math.cos(a) * 2, t.y + h - 0.6, t.z + Math.sin(a) * 2] })); }
    parts.push(part(new THREE.ConeGeometry(2.5, 4.5, 10), roof, { p: [t.x, t.y + h + 1.9, t.z] }));
    parts.push(part(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 4), '#5a4028', { p: [t.x, t.y + h + 5, t.z] }));
    parts.push(part(new THREE.BoxGeometry(1.6, 0.9, 0.06), banners[i % banners.length], { p: [t.x + 0.8, t.y + h + 5.6, t.z], r: [0, -t.a, 0] }));
    const ia = t.a + Math.PI; glow.push(part(new THREE.BoxGeometry(0.4, 0.9, 0.1), '#ffd27a', { p: [t.x + Math.cos(ia) * 2.05, t.y + h * 0.6, t.z + Math.sin(ia) * 2.05], r: [0, -ia + Math.PI / 2, 0] }));
    const u = pts[(i + 1) % n]; if (u.skip) return;
    const dx = u.x - t.x, dz = u.z - t.z, len = Math.hypot(dx, dz), y = Math.min(t.y, u.y);
    const rot = -Math.atan2(dz, dx);
    parts.push(part(new THREE.BoxGeometry(len - 3, 6, 1.6), st, { p: [(t.x + u.x) / 2, y + 2, (t.z + u.z) / 2], r: [0, rot, 0], jitter: 0.05, seed: i }));
    const m = Math.floor((len - 4) / 1.4);
    for (let k = 0; k < m; k++) { const f = (k + 0.5) / m; parts.push(part(new THREE.BoxGeometry(0.7, 0.8, 1.7), st2, { p: [t.x + dx * (0.08 + f * 0.84), y + 5.4, t.z + dz * (0.08 + f * 0.84)], r: [0, rot, 0] })); }
  });
  return { body: merge(parts), glow: merge(glow) };
}

/* ---------------- small set dressing (instanced) ---------------- */
export function grassTuft(color, seed) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < 5; i++) { const b = new THREE.ConeGeometry(0.06, 0.5 + R() * 0.4, 3); parts.push(part(b, color, { p: [(R() - 0.5) * 0.3, 0.25, (R() - 0.5) * 0.3], r: [(R() - 0.5) * 0.5, R() * 3, (R() - 0.5) * 0.5] })); }
  return merge(parts);
}
export function flower(petal, seed, center = '#ffd45a') {
  const R = rng(seed), parts = [part(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 3), '#4a8a3a', { p: [0, 0.25, 0] })];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; parts.push(part(new THREE.SphereGeometry(0.07, 5, 4), petal, { p: [Math.cos(a) * 0.08, 0.52, Math.sin(a) * 0.08], s: [1, 0.5, 1] })); }
  parts.push(part(new THREE.SphereGeometry(0.05, 5, 4), center, { p: [0, 0.54, 0] }));
  void R;
  return merge(parts);
}
export function bush(cols, seed) {
  const R = rng(seed), parts = [];
  for (let i = 0; i < 3; i++) parts.push(part(new THREE.IcosahedronGeometry(0.6 + R() * 0.3, 0), cols[i % cols.length], { p: [(R() - 0.5) * 0.9, 0.4, (R() - 0.5) * 0.9], jitter: 0.15, seed: seed + i }));
  return merge(parts);
}
export function lantern(postColor = '#4a3a2a') {
  const body = merge([
    part(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), postColor, { p: [0, 1.1, 0] }),
    part(new THREE.BoxGeometry(0.7, 0.06, 0.06), postColor, { p: [0.3, 2.15, 0] }),
    part(new THREE.ConeGeometry(0.22, 0.2, 4), postColor, { p: [0.6, 2.05, 0], r: [0, Math.PI / 4, 0] }),
  ]);
  const glow = merge([part(new THREE.BoxGeometry(0.22, 0.28, 0.22), '#ffd27a', { p: [0.6, 1.82, 0] })]);
  return { body, glow };
}
export function fence(color = '#8a5a34', len = 3) {
  const parts = [];
  for (let i = 0; i <= len; i++) parts.push(part(new THREE.BoxGeometry(0.14, 1, 0.14), color, { p: [i - len / 2, 0.5, 0] }));
  parts.push(part(new THREE.BoxGeometry(len + 0.2, 0.1, 0.06), color, { p: [0, 0.75, 0] }));
  parts.push(part(new THREE.BoxGeometry(len + 0.2, 0.1, 0.06), color, { p: [0, 0.4, 0] }));
  return merge(parts);
}

/* Instance helper: place many copies of one geometry */
export function instanced(geo, items, mat) {
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  items.forEach((it, i) => { m.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(0, it.ry || 0, 0)), s.setScalar(it.s || 1)); im.setMatrixAt(i, m); });
  im.castShadow = true; im.receiveShadow = true;
  return im;
}
export const propMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0 });
export const glowMaterial = (c = '#ffd27a', k = 2.2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.5 });
