import * as THREE from 'three';
import { toon, shadowAll } from './toon.js';
import { GFX } from '../engine/quality.js';

/* ------------------------------------------------------------------ */
/* Face textures: big expressive eyes painted on a canvas, cached.      */
/* ------------------------------------------------------------------ */
const faceCache = new Map();
function faceTexture(expr, { iris = '#2e8f8a', lash = '#2a1a14', blush = 0.35, brow = '#5a3420', mouth = '#8a3a3a', lashes = false } = {}) {
  const key = [expr, iris, lash, blush, brow, lashes].join('|');
  if (faceCache.has(key)) return faceCache.get(key);
  const c = document.createElement('canvas'); c.width = 512; c.height = 384;
  const g = c.getContext('2d');
  const eye = (x, flip) => {
    const y = 190;
    if (expr === 'closed' || expr === 'happy') {
      g.strokeStyle = lash; g.lineWidth = 11; g.lineCap = 'round';
      g.beginPath();
      if (expr === 'happy') g.arc(x, y + 14, 34, Math.PI * 1.15, Math.PI * 1.85);
      else g.arc(x, y - 18, 36, Math.PI * 0.2, Math.PI * 0.8);
      g.stroke(); return;
    }
    const h = expr === 'surprised' ? 64 : 58, w = 44;
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fill();
    const gr = g.createRadialGradient(x, y + 8, 4, x, y + 6, 40);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.12, iris); gr.addColorStop(1, shade(iris, -0.45));
    g.fillStyle = gr; g.beginPath(); g.ellipse(x + (flip ? -3 : 3), y + 8, 33, expr === 'surprised' ? 36 : 44, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#120a08'; g.beginPath(); g.ellipse(x + (flip ? -3 : 3), y + 10, 15, 21, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(x + 12, y - 8, 11, 13, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x - 12, y + 26, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = lash; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.ellipse(x, y, w + 2, h + 2, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
    if (lashes) { g.lineWidth = 7; g.beginPath(); const sx = flip ? -1 : 1; g.moveTo(x + sx * 40, y - 30); g.lineTo(x + sx * 58, y - 44); g.stroke(); }
  };
  eye(176, false); eye(336, true);
  // brows
  g.strokeStyle = brow; g.lineWidth = 12; g.lineCap = 'round';
  const by = expr === 'surprised' ? 98 : expr === 'sad' ? 112 : 108;
  const tilt = expr === 'sad' ? -14 : expr === 'determined' ? 12 : 0;
  g.beginPath(); g.moveTo(140, by + tilt); g.quadraticCurveTo(176, by - 14, 212, by - tilt * 0.4); g.stroke();
  g.beginPath(); g.moveTo(300, by - tilt * 0.4); g.quadraticCurveTo(336, by - 14, 372, by + tilt); g.stroke();
  // blush
  if (blush) { g.fillStyle = `rgba(255,110,120,${blush})`; g.beginPath(); g.ellipse(130, 268, 34, 16, 0, 0, Math.PI * 2); g.ellipse(382, 268, 34, 16, 0, 0, Math.PI * 2); g.fill(); }
  // mouth
  g.strokeStyle = mouth; g.fillStyle = mouth; g.lineWidth = 8; g.lineCap = 'round';
  g.beginPath();
  if (expr === 'happy' || expr === 'cheer') { g.moveTo(226, 286); g.quadraticCurveTo(256, 330, 286, 286); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(236, 287, 40, 7); }
  else if (expr === 'surprised') { g.ellipse(256, 300, 16, 20, 0, 0, Math.PI * 2); g.fill(); }
  else if (expr === 'sad') { g.moveTo(232, 306); g.quadraticCurveTo(256, 288, 280, 306); g.stroke(); }
  else { g.moveTo(234, 292); g.quadraticCurveTo(256, 308, 278, 292); g.stroke(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = GFX.aniso;
  faceCache.set(key, tex);
  return tex;
}
function shade(hex, k) {
  const c = new THREE.Color(hex); if (k < 0) c.multiplyScalar(1 + k); else c.lerp(new THREE.Color(1, 1, 1), k);
  return '#' + c.getHexString();
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                     */
/* ------------------------------------------------------------------ */
const lathe = (pts, seg = 18) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function limb(r0, r1, len, mat, seg = 10) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry((r0 + r1) / 2, len - (r0 + r1), 4, seg), mat);
  m.position.y = -len / 2;
  return m;
}
function pivot(name, parent, x, y, z) { const g = new THREE.Group(); g.name = name; g.position.set(x, y, z); parent.add(g); return g; }

/* ------------------------------------------------------------------ */
/* Character builder                                                    */
/* ------------------------------------------------------------------ */
// spec: { body:'m'|'f', skin, hair, hairStyle, iris, top, top2, bottom, boots, accent, hat, robe, beard, scale }
export function buildCharacter(spec = {}) {
  const s = {
    body: 'm', skin: '#f2c6a0', hair: '#c4572b', hairStyle: 'spiky', iris: '#3a7d44', top: '#d9662b', top2: '#5d6b4a',
    bottom: '#3b3f5c', boots: '#6b4226', accent: '#f3c14b', hat: null, robe: false, beard: false, scarf: null, cape: null, bag: true, ...spec,
  };
  const root = new THREE.Group();
  const rig = {};
  const skin = toon(s.skin), M = (c) => toon(c);
  const female = s.body === 'f';

  // hips
  const hips = pivot('hips', root, 0, 0.86, 0); rig.hips = hips;
  const pelvis = new THREE.Mesh(lathe([[0.001, -0.12], [0.2, -0.1], [0.23, 0.02], [0.2, 0.1], [0.001, 0.1]]), M(s.robe ? s.top : s.bottom));
  pelvis.scale.set(1, 1, 0.78); hips.add(pelvis);

  // torso
  const torso = pivot('torso', hips, 0, 0.06, 0); rig.torso = torso;
  const chestW = female ? 0.2 : 0.23;
  const shirt = new THREE.Mesh(lathe([[0.001, 0], [0.2, 0.0], [chestW, 0.18], [chestW + 0.02, 0.34], [0.17, 0.46], [0.08, 0.52], [0.001, 0.52]]), M(s.top2));
  shirt.scale.z = 0.74; torso.add(shirt);
  // vest / jacket / robe layer
  if (s.robe) {
    const robe = new THREE.Mesh(lathe([[0.001, 0.46], [0.2, 0.42], [0.25, 0.2], [0.3, -0.2], [0.36, -0.62], [0.001, -0.62]], 20), M(s.top));
    robe.scale.z = 0.8; torso.add(robe);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.035, 8, 22), M(s.accent));
    sash.rotation.x = Math.PI / 2; sash.scale.y = 0.8; sash.position.y = 0.02; torso.add(sash);
  } else {
    const vest = new THREE.Mesh(lathe([[0.215, -0.06], [chestW + 0.03, 0.18], [chestW + 0.04, 0.34], [0.18, 0.45]], 18), M(s.top));
    vest.scale.z = 0.78; vest.material = M(s.top); torso.add(vest);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.03, 6, 22), M('#4a2f1f'));
    belt.rotation.x = Math.PI / 2; belt.scale.y = 0.78; belt.position.y = 0.0; torso.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.03), M(s.accent));
    buckle.position.set(0, 0, 0.17); torso.add(buckle);
    // trim
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 22), M(s.accent));
    trim.rotation.x = Math.PI / 2; trim.scale.y = 0.8; trim.position.y = 0.44; torso.add(trim);
  }
  if (s.scarf) {
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.055, 8, 18), M(s.scarf));
    sc.rotation.x = Math.PI / 2; sc.position.y = 0.5; torso.add(sc);
    const tail = pivot('scarfTail', torso, 0.08, 0.48, -0.1);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.035), M(s.scarf)); tl.position.y = -0.15; tail.add(tl);
    tail.rotation.x = 0.3; rig.scarf = tail;
  }
  if (s.cape) {
    const cp = pivot('cape', torso, 0, 0.47, -0.13);
    const cg = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 0.9, 14, 1, true, Math.PI * 0.55, Math.PI * 0.9), toon(s.cape, { side: THREE.DoubleSide }));
    cg.position.y = -0.45; cg.rotation.y = Math.PI; cp.add(cg); rig.cape = cp;
  }
  if (s.bag) {
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.018, 5, 28), M('#5a3a24'));
    strap.position.set(0, 0.22, 0); strap.rotation.set(0.15, 0, 0.75); strap.scale.z = 0.62; torso.add(strap);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), M('#8a5a34')); bag.position.set(0.2, -0.04, 0.08); bag.rotation.y = 0.5; torso.add(bag);
  }

  // neck + head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), skin); neck.position.y = 0.54; torso.add(neck);
  const head = pivot('head', torso, 0, 0.6, 0); rig.head = head;
  const R = 0.27;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), skin); skull.scale.set(1, 0.97, 0.94); skull.position.y = R * 0.92; head.add(skull);
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTexture('neutral', { iris: s.iris, lashes: female, brow: shade(s.hair, -0.35) }), transparent: true, alphaTest: 0.05, depthWrite: false });
  faceMat.toneMapped = false;
  const face = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 32, 24, Math.PI / 2 - 0.85, 1.7, 0.95, 1.15), faceMat);
  face.scale.copy(skull.scale); face.position.copy(skull.position); head.add(face);
  rig.face = face; rig.faceOpts = { iris: s.iris, lashes: female, brow: shade(s.hair, -0.35) };
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), skin); ear.scale.set(0.6, 1, 0.8); ear.position.set(sx * R * 0.95, R * 0.92, -0.01); head.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), toon(shade(s.skin, -0.08))); nose.position.set(0, R * 0.8, R * 0.93); head.add(nose);
  buildHair(head, s, R);
  if (s.beard) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(R * 0.85, 16, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.4), M(s.hair));
    b.position.set(0, R * 0.92, 0.04); head.add(b);
  }
  if (s.hat) buildHat(head, s.hat, R, s);

  // arms
  for (const side of [-1, 1]) {
    const sh = pivot(side < 0 ? 'armL' : 'armR', torso, side * (chestW + 0.04), 0.42, 0);
    const up = limb(0.07, 0.065, 0.3, M(s.top2)); sh.add(up);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), M(s.robe ? s.top : s.top)); pad.scale.y = 0.8; sh.add(pad);
    const el = pivot(side < 0 ? 'elbowL' : 'elbowR', sh, 0, -0.3, 0);
    const fo = limb(0.062, 0.055, 0.27, M(s.top2)); el.add(fo);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.05, 10), M(s.accent)); cuff.position.y = -0.22; el.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), skin); hand.position.y = -0.3; hand.scale.set(0.9, 1.05, 0.8); el.add(hand);
    sh.rotation.z = side * 0.12;
    rig[side < 0 ? 'armL' : 'armR'] = sh; rig[side < 0 ? 'elbowL' : 'elbowR'] = el;
  }
  // legs
  for (const side of [-1, 1]) {
    const hp = pivot(side < 0 ? 'legL' : 'legR', hips, side * 0.11, -0.04, 0);
    const th = limb(0.095, 0.08, 0.42, M(s.robe ? s.bottom : s.bottom)); hp.add(th);
    const kn = pivot(side < 0 ? 'kneeL' : 'kneeR', hp, 0, -0.4, 0);
    const sh = limb(0.078, 0.065, 0.36, M(s.bottom)); kn.add(sh);
    const boot = new THREE.Group(); boot.position.y = -0.34; kn.add(boot);
    const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.085, 0.2, 12), M(s.boots)); b1.position.y = 0.02; boot.add(b1);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), M(s.boots)); toe.scale.set(1, 0.62, 1.55); toe.position.set(0, -0.06, 0.06); boot.add(toe);
    const cuffB = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 14), M(shade(s.boots, 0.35))); cuffB.rotation.x = Math.PI / 2; cuffB.position.y = 0.12; boot.add(cuffB);
    rig[side < 0 ? 'legL' : 'legR'] = hp; rig[side < 0 ? 'kneeL' : 'kneeR'] = kn;
  }
  // soft contact shadow
  const blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.02; root.add(blob); rig.blob = blob;

  shadowAll(root, true, false);
  blob.castShadow = false; face.castShadow = false;
  root.scale.setScalar(s.scale || 1);
  root.userData.rig = rig;
  root.userData.anim = new Animator(rig);
  return root;
}

function buildHair(head, s, R) {
  const m = toon(s.hair), hi = toon(shade(s.hair, 0.25));
  const y = R * 0.92;
  if (s.hairStyle === 'none') return;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), m);
  cap.position.y = y + 0.01; cap.rotation.x = -0.18; cap.scale.z = 1.02; head.add(cap);
  if (s.hairStyle === 'spiky') {
    const spikes = [[0, 0.3, 0.12, -0.6], [0.12, 0.27, 0.1, -0.2], [-0.12, 0.27, 0.12, 0.2], [0.18, 0.18, 0.16, -0.9], [-0.18, 0.2, 0.15, 0.9], [0.05, 0.22, 0.24, -1.2], [-0.08, 0.25, 0.22, 1.0], [0, 0.2, -0.2, 0.3]];
    spikes.forEach(([x, yy, z, rz], i) => {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 6), i % 2 ? hi : m);
      sp.position.set(x, y + yy, z); sp.rotation.set(z > 0 ? 0.9 : -0.5, 0, rz); head.add(sp);
    });
    // fringe sweep
    const fr = new THREE.Mesh(new THREE.SphereGeometry(R * 0.55, 12, 8), m); fr.scale.set(1.5, 0.45, 0.6); fr.position.set(0.06, y + 0.2, R * 0.78); fr.rotation.z = -0.35; head.add(fr);
  } else if (s.hairStyle === 'bob') {
    const back = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 24, 16, Math.PI * 0.12, Math.PI * 1.76, 0, Math.PI * 0.72), m);
    back.position.y = y - 0.02; back.rotation.y = Math.PI; head.add(back);
    for (const sx of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), sx > 0 ? m : hi); side.scale.set(0.7, 1.35, 0.9);
      side.position.set(sx * R * 0.92, y - 0.1, 0.06); head.add(side);
      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.03, 6, 10, Math.PI), m); curl.position.set(sx * R * 0.95, y - 0.26, 0.08); curl.rotation.set(0, sx * 1.2, Math.PI); head.add(curl);
    }
    const bang = new THREE.Mesh(new THREE.SphereGeometry(R * 0.6, 14, 8), hi); bang.scale.set(1.55, 0.42, 0.6); bang.position.set(-0.04, y + 0.2, R * 0.8); bang.rotation.z = 0.3; head.add(bang);
    const wave = new THREE.Mesh(new THREE.SphereGeometry(R * 0.4, 12, 8), m); wave.scale.set(1.2, 0.5, 0.6); wave.position.set(0.14, y + 0.17, R * 0.82); wave.rotation.z = -0.5; head.add(wave);
  } else if (s.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), m); bun.position.set(0, y + 0.26, -0.14); head.add(bun);
  } else if (s.hairStyle === 'short') {
    const fr = new THREE.Mesh(new THREE.SphereGeometry(R * 0.5, 12, 8), m); fr.scale.set(1.6, 0.4, 0.6); fr.position.set(0, y + 0.2, R * 0.8); head.add(fr);
  }
}

function buildHat(head, hat, R, s) {
  const y = R * 0.92;
  const M = (c) => toon(c);
  if (hat === 'hood') {
    const h = new THREE.Mesh(new THREE.SphereGeometry(R * 1.2, 20, 14, Math.PI * 0.15, Math.PI * 1.7, 0, Math.PI * 0.62), M(s.top));
    h.rotation.y = Math.PI; h.position.y = y + 0.02; head.add(h);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 8), M(s.top)); tip.position.set(0, y + 0.24, -0.26); tip.rotation.x = -1.1; head.add(tip);
  } else if (hat === 'fur') {
    const h = new THREE.Mesh(new THREE.SphereGeometry(R * 1.18, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), M(s.top)); h.position.y = y + 0.02; head.add(h);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.12, 0.07, 8, 24), M('#f4efe6')); rim.rotation.x = Math.PI / 2; rim.position.y = y + 0.06; head.add(rim);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M('#f4efe6')); pom.position.y = y + 0.36; head.add(pom);
  } else if (hat === 'wrap') {
    const h = new THREE.Mesh(new THREE.TorusGeometry(R * 0.9, 0.12, 10, 24), M(s.accent)); h.rotation.x = Math.PI / 2 - 0.15; h.position.y = y + 0.16; head.add(h);
    const top = new THREE.Mesh(new THREE.SphereGeometry(R * 0.95, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), M(s.accent)); top.position.y = y + 0.08; head.add(top);
  } else if (hat === 'straw') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.03, 20), M('#e8c46a')); brim.position.y = y + 0.18; brim.rotation.x = -0.08; head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.18, 16), M('#e8c46a')); crown.position.y = y + 0.28; head.add(crown);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.272, 0.272, 0.05, 16), M(s.accent)); band.position.y = y + 0.22; head.add(band);
  } else if (hat === 'helm') {
    const h = new THREE.Mesh(new THREE.SphereGeometry(R * 1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), toon('#b8c2cc')); h.position.y = y + 0.03; head.add(h);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.36), M(s.accent)); crest.position.y = y + 0.31; head.add(crest);
  } else if (hat === 'flower') {
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M('#ff8fb8')); const a = (i / 5) * Math.PI * 2;
      p.position.set(0.2 + Math.cos(a) * 0.06, y + 0.2 + Math.sin(a) * 0.06, 0.12); head.add(p);
    }
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M('#ffd45a')); c.position.set(0.2, y + 0.2, 0.15); head.add(c);
  } else if (hat === 'wizard') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.03, 20), M(s.top)); brim.position.y = y + 0.17; head.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.55, 16), M(s.top)); cone.position.y = y + 0.45; cone.rotation.z = 0.15; head.add(cone);
  }
}

/* ------------------------------------------------------------------ */
/* Procedural animator                                                  */
/* ------------------------------------------------------------------ */
export class Animator {
  constructor(rig) {
    this.rig = rig; this.state = 'idle'; this.phase = 0; this.speed = 0; this.t = 0; this.blinkT = 2; this.expr = 'neutral';
    this.exprTimer = 0; this.oneShot = null; this.grounded = true; this.talk = 0;
  }
  setExpression(e, hold = 0) { this.expr = e; this.exprTimer = hold; this.applyFace(e); }
  applyFace(e) { const r = this.rig; r.face.material.map = faceTexture(e, r.faceOpts); r.face.material.needsUpdate = true; }
  play(name, dur = 1.6) { this.oneShot = { name, t: 0, dur }; if (name === 'cheer') this.setExpression('cheer', dur); if (name === 'sad') this.setExpression('sad', dur); if (name === 'wave') this.setExpression('happy', dur); }
  update(dt, { speed = 0, grounded = true, talking = false } = {}) {
    const r = this.rig; this.t += dt;
    this.speed += (speed - this.speed) * Math.min(1, dt * 8);
    const v = this.speed;
    const run = Math.min(1, Math.max(0, (v - 3) / 3));
    this.phase += dt * (v > 0.1 ? 4 + v * 1.25 : 0);
    const p = this.phase, sw = Math.min(1, v / 2.5);
    const target = {};
    const T = (k, x = 0, y = 0, z = 0) => (target[k] = [x, y, z]);
    // base: idle breathing
    const br = Math.sin(this.t * 2.1);
    T('hips', 0, 0, 0); T('torso', 0.02 + br * 0.015, 0, 0); T('head', -0.04 - br * 0.02, Math.sin(this.t * 0.6) * 0.12 * (1 - sw), 0);
    T('armL', 0, 0, -0.12 - br * 0.02); T('armR', 0, 0, 0.12 + br * 0.02); T('elbowL', -0.15); T('elbowR', -0.15);
    T('legL'); T('legR'); T('kneeL'); T('kneeR');
    let hipY = 0.86 + br * 0.006;
    if (v > 0.1) {
      const A = 0.55 + run * 0.35;
      T('legL', Math.sin(p) * A); T('legR', -Math.sin(p) * A);
      T('kneeL', Math.max(0, Math.cos(p)) * (0.7 + run * 0.6)); T('kneeR', Math.max(0, -Math.cos(p)) * (0.7 + run * 0.6));
      T('armL', -Math.sin(p) * A * 0.9, 0, -0.1); T('armR', Math.sin(p) * A * 0.9, 0, 0.1);
      T('elbowL', -0.3 - run * 0.9); T('elbowR', -0.3 - run * 0.9);
      T('torso', 0.08 + run * 0.22, Math.sin(p) * 0.12, 0); T('hips', 0, -Math.sin(p) * 0.1, 0);
      hipY = 0.86 + Math.abs(Math.sin(p)) * (0.04 + run * 0.05) - run * 0.03;
    }
    if (!grounded) {
      T('legL', -0.6); T('legR', 0.25); T('kneeL', 1.1); T('kneeR', 0.4);
      T('armL', -0.4, 0, -0.9); T('armR', -0.4, 0, 0.9); T('elbowL', -0.5); T('elbowR', -0.5);
    }
    if (talking) { T('head', -0.04 + Math.sin(this.t * 7) * 0.05, 0, Math.sin(this.t * 3) * 0.05); T('armR', -0.6 + Math.sin(this.t * 4) * 0.25, 0, 0.35); T('elbowR', -1.1); }
    // one-shot emotes
    const o = this.oneShot;
    if (o) {
      o.t += dt; const k = o.t / o.dur, e = Math.sin(Math.min(1, k) * Math.PI);
      if (o.name === 'cheer') { T('armL', -2.6 * e, 0, -0.4 + Math.sin(o.t * 14) * 0.15); T('armR', -2.6 * e, 0, 0.4 - Math.sin(o.t * 14) * 0.15); T('elbowL', -0.2); T('elbowR', -0.2); hipY += Math.abs(Math.sin(o.t * 7)) * 0.12 * e; T('head', -0.3 * e); }
      if (o.name === 'wave') { T('armR', -2.4 * e, 0, 0.5); T('elbowR', -0.6 + Math.sin(o.t * 12) * 0.5); T('head', 0, 0, 0.12 * e); }
      if (o.name === 'sad') { T('head', 0.35 * e); T('torso', 0.15 * e); T('armL', 0.1, 0, -0.05); T('armR', 0.1, 0, 0.05); }
      if (o.name === 'think') { T('armR', -1.5 * e, 0, 0.2); T('elbowR', -2.2 * e); T('head', 0.1, 0.25 * e, 0.12 * e); }
      if (o.name === 'cast') { T('armL', -1.6 * e, 0, -0.2); T('armR', -1.6 * e, 0, 0.2); T('elbowL', -0.1); T('elbowR', -0.1); T('torso', -0.1 * e); }
      if (o.name === 'hit') { T('torso', -0.35 * e); T('head', -0.3 * e); T('armL', -0.8 * e, 0, -0.6); T('armR', -0.8 * e, 0, 0.6); }
      if (k >= 1) this.oneShot = null;
    }
    // apply with smoothing
    const a = Math.min(1, dt * 14);
    for (const k in target) {
      const j = r[k]; if (!j) continue; const [x, y, z] = target[k];
      j.rotation.x += (x - j.rotation.x) * a; j.rotation.y += (y - j.rotation.y) * a; j.rotation.z += (z - j.rotation.z) * a;
    }
    r.hips.position.y += (hipY - r.hips.position.y) * a;
    if (r.scarf) r.scarf.rotation.x = 0.3 + v * 0.12 + Math.sin(this.t * 6) * 0.08 * (0.3 + sw);
    if (r.cape) r.cape.rotation.x = 0.1 + v * 0.09 + Math.sin(this.t * 3) * 0.04;
    // blinking + expression timer
    if (this.exprTimer > 0) { this.exprTimer -= dt; if (this.exprTimer <= 0) { this.expr = 'neutral'; this.applyFace('neutral'); } }
    else {
      this.blinkT -= dt;
      if (this.blinkT < 0 && this.blinkT > -0.12) { if (!this._closed) { this.applyFace('closed'); this._closed = true; } }
      else if (this.blinkT <= -0.12) { this.applyFace(this.expr); this._closed = false; this.blinkT = 2 + Math.random() * 3.5; }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Presets                                                              */
/* ------------------------------------------------------------------ */
export const PLAYER_LOOKS = {
  m: { body: 'm', skin: '#eab48c', hair: '#7a3b1e', hairStyle: 'spiky', iris: '#5a3a1e', top: '#2f7d5b', top2: '#f0e2c4', bottom: '#33405e', boots: '#7a4a2a', accent: '#f6c445', scarf: '#e0662f', bag: true },
  f: { body: 'f', skin: '#f6cfae', hair: '#d9506e', hairStyle: 'bob', iris: '#2a8c7a', top: '#1f8a8a', top2: '#f3e3c3', bottom: '#4a3a6a', boots: '#8a4b2a', accent: '#ffd27a', scarf: '#f2b134', bag: true },
};
