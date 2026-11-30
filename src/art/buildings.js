import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { triMaterial, tex } from '../engine/nature.js';
import { rng } from '../engine/noise.js';

/* ================================================================== */
/* Realistic buildings: real-world textures projected triplanar in      */
/* object space; geometry merged per material.                           */
/* ================================================================== */
export const MAT = {
  plaster: (tint = '#efe4cf') => triMaterial({ map: 'plaster.jpg', normal: 'plaster_n.jpg', scale: 3, tint, rough: 0.95, nStr: 1.2 }),
  timber: (tint = '#6a4a32') => triMaterial({ map: 'wood.jpg', scale: 1.2, tint, rough: 0.85 }),
  planks: (tint = '#a0846a') => triMaterial({ map: 'planks.jpg', normal: 'planks_n.jpg', scale: 2.4, tint, rough: 0.85 }),
  brick: (tint = '#ffffff') => triMaterial({ map: 'brick.jpg', normal: 'brick_n.jpg', scale: 2.6, tint, rough: 0.9, nStr: 1.4 }),
  stone: (tint = '#c8c2b8') => triMaterial({ map: 'cobble.jpg', normal: 'cobble_n.jpg', scale: 2.2, tint, rough: 0.92, nStr: 1.5 }),
  roof: (tint = '#ffffff') => triMaterial({ map: 'roof.jpg', scale: 2.2, tint, rough: 0.8 }),
  rock: (tint = '#ffffff', scale = 6) => triMaterial({ map: 'rock.jpg', normal: 'rock_n.jpg', scale, tint, rough: 0.95, nStr: 1.3 }),
  snow: () => triMaterial({ map: 'snow.jpg', normal: 'snow_n.jpg', scale: 4, tint: '#ffffff', rough: 0.75 }),
  sand: (tint = '#ffffff') => triMaterial({ map: 'sand.jpg', scale: 4, tint, rough: 0.95 }),
  metal: (c = '#3a3632') => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.85 }),
  window: () => glassMat,
};
const glassMat = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb860', emissiveIntensity: 1.6, roughness: 0.25 });
// A warm flame is wrong in a realm lit by violet crystal, so a lantern can be given its
// own lamp colour; without one it keeps the default fire glow.
const lampCache = new Map();
const lampMat = (c) => {
  if (!c) return glassMat;
  if (!lampCache.has(c)) lampCache.set(c, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.8, roughness: 0.25 }));
  return lampCache.get(c);
};

/* geometry helpers ------------------------------------------------- */
const box = (w, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return g; };
const cyl = (r0, r1, h, seg, x = 0, y = 0, z = 0, open = false) => { const g = new THREE.CylinderGeometry(r0, r1, h, seg, 1, open); g.translate(x, y, z); return g; };
const clean = (g) => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); return g; };
class Kit {
  constructor() { this.parts = new Map(); }
  add(mat, g) { if (!this.parts.has(mat)) this.parts.set(mat, []); this.parts.get(mat).push(clean(g)); return this; }
  build() {
    const grp = new THREE.Group();
    for (const [mat, gs] of this.parts) { const g = mergeGeometries(gs); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = mat !== glassMat; m.receiveShadow = true; grp.add(m); }
    return grp;
  }
}
/* A gable roof with ridge along X, two slabs + gable triangles */
function gableRoof(k, mat, w, d, rise, y0, over = 0.45, thick = 0.16, gableMat) {
  const half = d / 2 + over, slope = Math.hypot(half, rise), ang = Math.atan2(rise, half);
  for (const s of [-1, 1]) k.add(mat, box(w + over * 2, thick, slope, 0, y0 + rise / 2, s * half / 2, 0, s * ang));
  if (gableMat) {
    const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, rise); sh.closePath();
    for (const s of [-1, 1]) { const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(s * (w / 2) - (s > 0 ? 0.12 : 0), y0, 0); k.add(gableMat, g); }
  }
}
function windowAt(k, frameMat, x, y, z, ry, w = 0.7, h = 0.9) {
  k.add(glassMat, box(w, h, 0.05, x, y, z, ry));
  const f = 0.08, off = 0.03;
  const dx = Math.cos(ry), dz = -Math.sin(ry), nx = Math.sin(ry) * off, nz = Math.cos(ry) * off;
  k.add(frameMat, box(w + f * 2, f, 0.12, x + nx, y + h / 2, z + nz, ry));
  k.add(frameMat, box(w + f * 2 + 0.1, f * 1.4, 0.2, x + nx, y - h / 2 - 0.02, z + nz, ry));
  k.add(frameMat, box(f, h, 0.12, x + nx - dx * (w / 2), y, z + nz - dz * (w / 2), ry));
  k.add(frameMat, box(f, h, 0.12, x + nx + dx * (w / 2), y, z + nz + dz * (w / 2), ry));
  k.add(frameMat, box(f * 0.6, h, 0.1, x + nx, y, z + nz, ry)); k.add(frameMat, box(w, f * 0.6, 0.1, x + nx, y, z + nz, ry));
}
function door(k, mat, frameMat, x, z, ry, w = 1.0, h = 2.0, y = 0) {
  const nx = Math.sin(ry) * 0.04, nz = Math.cos(ry) * 0.04;
  k.add(mat, box(w, h, 0.08, x, y + h / 2, z, ry));
  k.add(frameMat, box(w + 0.24, 0.16, 0.16, x + nx, y + h + 0.06, z + nz, ry));
  const dx = Math.cos(ry), dz = -Math.sin(ry);
  for (const s of [-1, 1]) k.add(frameMat, box(0.12, h, 0.16, x + nx + s * dx * (w / 2 + 0.06), y + h / 2, z + nz + s * dz * (w / 2 + 0.06), ry));
}

/* styles ------------------------------------------------------------ */
// returns { group, hw, hd }
export function realHouse(style, seed = 1) {
  const R = rng(seed + 11), k = new Kit();
  let hw = 2.3, hd = 2.1;
  const wood = MAT.timber('#4a3424');
  if (style === 'cottage') {
    const W = 4.6, D = 4, H = 2.9;
    k.add(MAT.stone('#a89f92'), box(W + 0.2, 0.5, D + 0.2, 0, 0.0, 0));
    k.add(MAT.plaster(['#efe4cf', '#e8dcc4', '#f2e8d8'][seed % 3]), box(W, H, D, 0, 0.25 + H / 2, 0));
    // timber framing
    const y0 = 0.25;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.add(wood, box(0.2, H, 0.2, sx * W / 2, y0 + H / 2, sz * D / 2));
    for (const sz of [-1, 1]) { k.add(wood, box(W + 0.1, 0.18, 0.16, 0, y0 + H - 0.05, sz * (D / 2 + 0.02))); k.add(wood, box(W + 0.1, 0.16, 0.14, 0, y0 + H * 0.48, sz * (D / 2 + 0.02))); }
    for (const sx of [-1, 1]) { k.add(wood, box(0.14, 0.16, D + 0.1, sx * (W / 2 + 0.02), y0 + H - 0.05, 0)); k.add(wood, box(0.14, 2.0, 0.14, -W / 4 * sx, y0 + H * 0.74, D / 2 + 0.03, 0, 0, sx * 0.9)); }
    const roofT = ['#9a5a44', '#7a6a5a', '#8a4a3a'][seed % 3];
    gableRoof(k, MAT.roof(roofT), W, D, 2.3, y0 + H, 0.5, 0.18, MAT.plaster('#e6dac2'));
    k.add(MAT.stone('#9a948a'), box(0.7, 2.2, 0.7, W / 2 - 1, y0 + H + 1.5, -0.7));
    door(k, MAT.planks('#6a4a30'), wood, 0, D / 2 + 0.02, 0, 1.0, 2.0, 0.25);
    windowAt(k, wood, -1.4, 1.75, D / 2 + 0.03, 0); windowAt(k, wood, 1.4, 1.75, D / 2 + 0.03, 0);
    windowAt(k, wood, W / 2 + 0.03, 1.75, 0, Math.PI / 2);
    windowAt(k, wood, -W / 2 - 0.03, 1.75, 0, -Math.PI / 2);
    hw = W / 2 + 0.2; hd = D / 2 + 0.2;
  } else if (style === 'longhouse') {
    const W = 5, D = 7.2, H = 2.4;
    const logs = MAT.planks('#6a4a36');
    k.add(MAT.stone('#8a8a90'), box(W + 0.3, 0.5, D + 0.3, 0, 0.0, 0));
    k.add(logs, box(W, H, D, 0, 0.25 + H / 2, 0, Math.PI / 2 * 0));
    for (let i = 0; i < 6; i++) k.add(wood, box(W + 0.2, 0.12, 0.12, 0, 0.5 + i * 0.4, D / 2 + 0.04));
    // roof along Z (ridge along Z): build along X then rotate
    const rk = new Kit(); gableRoof(rk, MAT.planks('#3e2c20'), D, W, 3.0, 0, 0.6, 0.22, logs);
    const snowK = new Kit(); gableRoof(snowK, MAT.snow(), D + 0.1, W + 0.1, 3.0, 0.2, 0.7, 0.16);
    const roofGrp = rk.build(); roofGrp.rotation.y = Math.PI / 2; roofGrp.position.y = 0.25 + H;
    const snowGrp = snowK.build(); snowGrp.rotation.y = Math.PI / 2; snowGrp.position.y = 0.25 + H;
    // crossed gable beams
    for (const s of [-1, 1]) for (const sx of [-1, 1]) k.add(wood, box(0.16, 1.6, 0.16, sx * 0.45, 0.25 + H + 3.2, s * (D / 2 + 0.55), 0, 0, sx * 0.55));
    door(k, MAT.planks('#3a2a1c'), wood, 0, D / 2 + 0.04, 0, 1.1, 1.9, 0.25);
    windowAt(k, wood, -1.6, 1.5, D / 2 + 0.05, 0, 0.6, 0.6); windowAt(k, wood, 1.6, 1.5, D / 2 + 0.05, 0, 0.6, 0.6);
    for (const z of [-1.8, 1.8]) { windowAt(k, wood, W / 2 + 0.05, 1.5, z, Math.PI / 2, 0.6, 0.6); windowAt(k, wood, -W / 2 - 0.05, 1.5, z, -Math.PI / 2, 0.6, 0.6); }
    const g = k.build(); g.add(roofGrp, snowGrp);
    return { group: g, hw: W / 2 + 0.3, hd: D / 2 + 0.4 };
  } else if (style === 'adobe') {
    const W = 4.4, D = 4, H = 3.0; const tint = ['#d9a878', '#e3b88a', '#cf9a6a'][seed % 3];
    const wall = triMaterial({ map: 'plaster.jpg', normal: 'plaster_n.jpg', scale: 2.4, tint, rough: 1, nStr: 2 });
    k.add(wall, box(W, H, D, 0, H / 2, 0));
    k.add(wall, box(W + 0.2, 0.45, D + 0.2, 0, H + 0.1, 0));
    k.add(MAT.plaster('#c8946a'), box(W - 0.3, 0.15, D - 0.3, 0, H + 0.2, 0));
    if (seed % 2) { const dome = new THREE.SphereGeometry(1.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(0.8, H + 0.3, -0.4); k.add(wall, dome); }
    for (let i = 0; i < 5; i++) { const v = new THREE.CylinderGeometry(0.08, 0.08, 0.7, 8); v.rotateX(Math.PI / 2); v.translate(-W / 2 + 0.5 + i * 0.85, H - 0.35, D / 2 + 0.3); k.add(wood, v); }
    door(k, MAT.planks('#5a7a8a'), wood, -0.6, D / 2 + 0.02, 0, 1.0, 2.0);
    windowAt(k, wood, 1.2, 1.8, D / 2 + 0.03, 0, 0.55, 0.6);
    windowAt(k, wood, W / 2 + 0.03, 1.8, 0.4, Math.PI / 2, 0.55, 0.6);
    hw = W / 2 + 0.2; hd = D / 2 + 0.2;
  } else if (style === 'stone') {
    const W = 4.6, D = 4.2, H = 3.4;
    const st = MAT.stone('#b8b0a4');
    k.add(st, box(W, H, D, 0, H / 2, 0));
    gableRoof(k, MAT.roof('#5a5e66'), W, D, 2.6, H, 0.4, 0.2, st);
    k.add(st, cyl(0.95, 1.05, 6, 16, W / 2 - 0.2, 3, -D / 2 + 0.3));
    const cone = new THREE.ConeGeometry(1.3, 2.6, 16); cone.translate(W / 2 - 0.2, 7.3, -D / 2 + 0.3); k.add(MAT.roof('#4a4e58'), cone);
    door(k, MAT.planks('#4a3020'), wood, 0, D / 2 + 0.02, 0, 1.1, 2.1);
    windowAt(k, wood, -1.4, 2.1, D / 2 + 0.03, 0, 0.5, 0.9); windowAt(k, wood, 1.4, 2.1, D / 2 + 0.03, 0, 0.5, 0.9);
    windowAt(k, wood, W / 2 - 0.2 + Math.sin(0.6) * 1.0, 4.4, -D / 2 + 0.3 + Math.cos(0.6) * 1.0, 0.6, 0.35, 0.7);
    hw = W / 2 + 0.3; hd = D / 2 + 0.3;
  } else if (style === 'round') {
    const r = 2.2, H = 2.8;
    const tint = ['#f3e6e6', '#eef0e8', '#f6ead8'][seed % 3], roofT = ['#b06a80', '#7a8a9a', '#9a6a8a'][seed % 3];
    k.add(MAT.stone('#a8a0a8'), cyl(r + 0.15, r + 0.25, 0.5, 24, 0, 0.05, 0));
    k.add(MAT.plaster(tint), cyl(r, r, H, 24, 0, 0.3 + H / 2, 0));
    const cone = new THREE.ConeGeometry(r + 0.8, 2.8, 24, 1, true); cone.translate(0, 0.3 + H + 1.35, 0); k.add(MAT.roof(roofT), cone);
    const under = new THREE.CircleGeometry(r + 0.8, 24); under.rotateX(Math.PI / 2); under.translate(0, 0.3 + H - 0.05, 0); k.add(MAT.timber('#5a3a3a'), under);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.add(wood, box(0.16, H, 0.16, Math.cos(a) * (r + 0.02), 0.3 + H / 2, Math.sin(a) * (r + 0.02))); }
    door(k, MAT.planks('#6a4a5a'), wood, 0, r + 0.02, 0, 0.95, 1.9, 0.3);
    for (const a of [-0.9, 0.9, 2.2, -2.2]) windowAt(k, wood, Math.sin(a) * (r + 0.03), 1.8, Math.cos(a) * (r + 0.03), a, 0.5, 0.65);
    hw = hd = r + 0.3;
  } else if (style === 'stilt') {
    const W = 4.2, D = 3.8, H = 2.3, deck = 1.5;
    const pl = MAT.planks('#b89a78');
    for (const x of [-1.8, 0, 1.8]) for (const z of [-1.6, 1.6, 2.9]) k.add(wood, cyl(0.13, 0.15, deck + 1.6, 8, x, deck / 2 - 0.8, z));
    k.add(pl, box(W + 0.4, 0.16, D + 1.8, 0, deck, 0.6));
    k.add(MAT.plaster('#efe2c8'), box(W - 0.6, H, D - 0.6, 0, deck + H / 2, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.add(wood, box(0.16, H, 0.16, sx * (W / 2 - 0.3), deck + H / 2, sz * (D / 2 - 0.3)));
    // railing
    for (let i = 0; i <= 8; i++) k.add(wood, box(0.08, 0.8, 0.08, -W / 2 - 0.1 + i * (W + 0.2) / 8, deck + 0.4, D / 2 + 1.45));
    k.add(wood, box(W + 0.3, 0.08, 0.1, 0, deck + 0.8, D / 2 + 1.45));
    // thatch roof: four-sided pyramid
    const roof = new THREE.ConeGeometry(Math.max(W, D) * 0.88, 2.4, 4, 1, true); roof.rotateY(Math.PI / 4); roof.scale(1.05, 1, 1); roof.translate(0, deck + H + 1.1, 0);
    k.add(triMaterial({ map: 'dirt.jpg', normal: 'dirt_n.jpg', scale: 1.4, tint: '#e8c87a', rough: 1, nStr: 2.5 }), roof);
    door(k, MAT.planks('#4a7a7a'), wood, 0.6, D / 2 - 0.28, 0, 0.9, 1.8, deck);
    windowAt(k, wood, -1.0, deck + 1.3, D / 2 - 0.27, 0, 0.6, 0.6);
    hw = W / 2 + 0.3; hd = D / 2 + 0.3;
  }
  return { group: k.build(), hw, hd };
}

/* Castle keep: a great hall with four towers and a tall donjon */
export function realKeep() {
  const k = new Kit(); const st = MAT.stone('#c4bcb0'), st2 = MAT.stone('#aea596'), roof = MAT.roof('#4a5262');
  k.add(st, box(10, 7.5, 8, 0, 3.75, 0));
  crenels(k, st2, 10, 8, 7.5);
  for (const [x, z, h] of [[-5.5, -4.5, 13], [5.5, -4.5, 11], [-5.5, 4.5, 10], [5.5, 4.5, 12], [0, -2, 17]]) {
    k.add(st, cyl(1.7, 1.9, h, 20, x, h / 2, z));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.add(st2, box(0.55, 0.7, 0.55, x + Math.cos(a) * 1.75, h + 0.3, z + Math.sin(a) * 1.75, -a)); }
    const c = new THREE.ConeGeometry(2.1, 4.6, 20); c.translate(x, h + 2.9, z); k.add(roof, c);
    windowAt(k, MAT.timber('#3a2a20'), x, h * 0.72, z + 1.92, 0, 0.4, 0.9);
  }
  k.add(MAT.planks('#4a3020'), box(2.4, 3.6, 0.2, 0, 1.8, 4.08));
  const arch = new THREE.TorusGeometry(1.35, 0.25, 8, 16, Math.PI); arch.translate(0, 3.6, 4.1); k.add(st2, arch);
  return { group: k.build(), hw: 6, hd: 5 };
}
function crenels(k, mat, w, d, y) {
  const n = Math.floor(w / 1.1);
  for (let i = 0; i < n; i++) { const x = -w / 2 + 0.55 + i * (w - 1.1) / (n - 1); k.add(mat, box(0.6, 0.8, 0.5, x, y + 0.4, d / 2 - 0.25)); k.add(mat, box(0.6, 0.8, 0.5, x, y + 0.4, -d / 2 + 0.25)); }
  const m = Math.floor(d / 1.1);
  for (let i = 0; i < m; i++) { const z = -d / 2 + 0.55 + i * (d - 1.1) / (m - 1); k.add(mat, box(0.5, 0.8, 0.6, w / 2 - 0.25, y + 0.4, z)); k.add(mat, box(0.5, 0.8, 0.6, -w / 2 + 0.25, y + 0.4, z)); }
}
/* Curtain wall ring with towers and banners, following the terrain */
export function realWalls(H, { radius = 54, skip = [], banners = ['#8a2a2a', '#2a3a6a', '#b8862a'] } = {}) {
  const k = new Kit(); const st = MAT.stone('#c4bcb0'), st2 = MAT.stone('#aaa194'), roof = MAT.roof('#4a5262');
  const n = 14, pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const x = Math.cos(a) * radius, z = Math.sin(a) * radius; pts.push({ a, x, z, y: H(x, z), skip: skip.some((s) => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < 0.32) }); }
  const flags = [];
  pts.forEach((t, i) => {
    if (t.skip) return;
    const h = 9 + (i % 3) * 2.5;
    k.add(st, cyl(2, 2.3, h + 2, 20, t.x, t.y + h / 2 - 1, t.z));
    for (let q = 0; q < 10; q++) { const a = (q / 10) * Math.PI * 2; k.add(st2, box(0.6, 0.8, 0.6, t.x + Math.cos(a) * 2, t.y + h + 0.4, t.z + Math.sin(a) * 2, -a)); }
    const c = new THREE.ConeGeometry(2.5, 4.6, 20); c.translate(t.x, t.y + h + 3, t.z); k.add(roof, c);
    k.add(MAT.timber('#3a2a20'), cyl(0.05, 0.05, 2.6, 6, t.x, t.y + h + 6.2, t.z));
    flags.push({ x: t.x, y: t.y + h + 6.8, z: t.z, a: t.a, c: banners[i % banners.length] });
    const u = pts[(i + 1) % n]; if (u.skip) return;
    const dx = u.x - t.x, dz = u.z - t.z, len = Math.hypot(dx, dz), y = Math.min(t.y, u.y), rot = -Math.atan2(dz, dx);
    k.add(st, box(len - 3, 7, 1.8, (t.x + u.x) / 2, y + 1.5, (t.z + u.z) / 2, rot));
    const m = Math.floor((len - 4) / 1.3);
    for (let q = 0; q < m; q++) { const f = (q + 0.5) / m; k.add(st2, box(0.65, 0.8, 1.9, t.x + dx * (0.08 + f * 0.84), y + 5.4, t.z + dz * (0.08 + f * 0.84), rot)); }
  });
  const g = k.build();
  // cloth banners
  flags.forEach((f) => {
    const geo = new THREE.PlaneGeometry(1.8, 1.0, 8, 1); geo.translate(0.9, 0, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: f.c, roughness: 0.9, side: THREE.DoubleSide }));
    m.position.set(f.x, f.y, f.z); m.rotation.y = -f.a; m.castShadow = true; g.add(m);
    const base = geo.attributes.position.array.slice();
    m.userData.tick = (t) => { const a = geo.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const x = base[i]; a[i + 2] = Math.sin(t * 4 + x * 2.2 + f.a) * 0.12 * x; } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  });
  return g;
}

/* Street lantern: iron post + glass box with warm light */
export function lanternGeo(lamp) {
  const k = new Kit(); const iron = MAT.metal('#2a2624');
  k.add(iron, cyl(0.05, 0.07, 2.4, 8, 0, 1.2, 0)); k.add(iron, cyl(0.12, 0.16, 0.2, 8, 0, 0.1, 0));
  k.add(iron, box(0.6, 0.05, 0.05, 0.28, 2.32, 0));
  k.add(iron, new THREE.ConeGeometry(0.2, 0.18, 4).rotateY(Math.PI / 4).translate(0.55, 2.2, 0));
  k.add(lampMat(lamp), box(0.24, 0.3, 0.24, 0.55, 1.96, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.add(iron, box(0.025, 0.32, 0.025, 0.55 + sx * 0.12, 1.96, sz * 0.12));
  return k;
}
export function lanterns(items, lamp) {
  const k = lanternGeo(lamp); const grp = new THREE.Group();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  for (const [mat, gs] of k.parts) {
    const g = mergeGeometries(gs); g.computeVertexNormals();
    const im = new THREE.InstancedMesh(g, mat, items.length);
    items.forEach((it, i) => { m4.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(0, it.ry || 0, 0)), s); im.setMatrixAt(i, m4); });
    im.castShadow = mat !== lampMat(lamp); im.computeBoundingSphere(); grp.add(im);
  }
  return grp;
}

/* Mesa / butte: stacked strata with eroded profile */
export function realMesa(seed, w = 6, h = 9, tint = '#d08a5a') {
  const R = rng(seed); const parts = [];
  let y = 0, rw = w;
  const bands = 4;
  for (let i = 0; i < bands; i++) {
    const bh = h / bands; const shape = new THREE.Shape(); const n = 14;
    for (let q = 0; q < n; q++) { const a = (q / n) * Math.PI * 2, rr = rw * (0.78 + R() * 0.3); q ? shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    const g = new THREE.ExtrudeGeometry(shape, { depth: bh, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.5, bevelSegments: 2, curveSegments: 4 }); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    parts.push(clean(g)); y += bh; rw *= 0.93 - R() * 0.05;
  }
  const g = mergeGeometries(parts); g.computeVertexNormals();
  const m = new THREE.Mesh(g, MAT.rock(tint, 5)); m.castShadow = m.receiveShadow = true;
  return { mesh: m, radius: w * 0.85 };
}
void tex;
