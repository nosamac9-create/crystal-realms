import * as THREE from 'three';
import { buildHuman, villagerDesign, TUTOR_AVATAR } from './human.js';

/* ------------------------------------------------------------------ */
/* Villagers — every country dresses its people in its own palette      */
/* (see VILLAGE in human.js); designs vary by index for a lived-in crowd */
/* ------------------------------------------------------------------ */
export function villagerIds(biome) { return [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => villagerDesign(biome, i)); }
export function makeVillager(biome, i) { return buildHuman(villagerDesign(biome, i % 9)); }

/* ------------------------------------------------------------------ */
/* Tutor Guide — an older scholar in a dark mantle with a mortarboard.  */
/* Teaches and explains; gestures while talking.                          */
/* ------------------------------------------------------------------ */
export function makeTutorGuide() {
  const g = buildHuman(TUTOR_AVATAR);
  const anim = g.userData.anim; let last = null, nextGesture = 3;
  g.userData.kind = 'tutor';
  g.userData.tick = (t, dt) => {
    const d = dt ?? (last == null ? 0.016 : Math.max(0, Math.min(0.05, t - last))); last = t;
    nextGesture -= d;
    if (nextGesture <= 0 && !anim.oneShot) { anim.play(Math.random() < 0.6 ? 'present' : 'thoughtful', 5); nextGesture = 9 + Math.random() * 6; }
    anim.update(d, { speed: 0 });
  };
  return g;
}

/* ------------------------------------------------------------------ */
/* Hint Guide — a will-o'-the-wisp. Superseded in the game by the realm  */
/* companions in art/companion.js, which took over the same job; kept    */
/* because makeMonster() borrows glowTexture() from it.                   */
/* ------------------------------------------------------------------ */
let glowTex;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(0.18, 'rgba(255,236,170,0.9)'); gr.addColorStop(0.45, 'rgba(255,200,110,0.28)'); gr.addColorStop(1, 'rgba(255,180,80,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace; return glowTex;
}
export function makeHintGuide() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff8e0' })); g.add(core);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: '#ffe0a0' })); halo.scale.setScalar(0.9); g.add(halo);
  const outer = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35, color: '#ffc870' })); outer.scale.setScalar(2.2); g.add(outer);
  const motes = [];
  for (let i = 0; i < 7; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: '#ffe8b0' })); m.scale.setScalar(0.12); g.add(m); motes.push({ m, a: Math.random() * 6, r: 0.2 + Math.random() * 0.25, s: 0.6 + Math.random() }); }
  const light = new THREE.PointLight('#ffcf80', 2.2, 5, 2); g.add(light);
  g.userData.tick = (t) => {
    const p = 0.85 + Math.sin(t * 4.2) * 0.1 + Math.sin(t * 9.1) * 0.04;
    halo.scale.setScalar(0.9 * p); outer.scale.setScalar(2.1 + Math.sin(t * 1.7) * 0.2); light.intensity = 2 * p;
    motes.forEach((o, i) => { const a = o.a + t * o.s; o.m.position.set(Math.cos(a) * o.r, Math.sin(t * 2 + i) * 0.12 - 0.05, Math.sin(a) * o.r); o.m.material.opacity = 0.5 + Math.sin(t * 3 + i) * 0.4; });
  };
  return g;
}

/* ------------------------------------------------------------------ */
/* Confusion wraith — a hooded shadow of drifting smoke with ember eyes. */
/* Tint per world; the boss is taller, crowned with dark crystal.         */
/* ------------------------------------------------------------------ */
let smokeTex;
function smokeTexture() {
  if (smokeTex) return smokeTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const px = 64 + (Math.random() - 0.5) * 50, py = 64 + (Math.random() - 0.5) * 50, r = 18 + Math.random() * 26; const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); }
  smokeTex = new THREE.CanvasTexture(c); return smokeTex;
}
export function makeMonster({ tint = '#6a5ad6', boss = false } = {}) {
  const g = new THREE.Group();
  const S = boss ? 1.7 : 1.05;
  const dark = new THREE.Color('#17131c');
  const robeMat = new THREE.MeshStandardMaterial({ color: dark, roughness: 1, metalness: 0, side: THREE.DoubleSide, transparent: true, opacity: 0.97, envMapIntensity: 0.3 });
  // tattered robe: lathe with ragged hem, displaced over time
  const prof = []; for (let i = 0; i <= 14; i++) { const t = i / 14; prof.push(new THREE.Vector2(0.12 + Math.sin(t * Math.PI * 0.95) * 0.42 * (1 - t * 0.35) + (t > 0.85 ? (t - 0.85) * 1.2 : 0), t * 2.2)); }
  const robeGeo = new THREE.LatheGeometry(prof.reverse().map((v) => new THREE.Vector2(v.x, 2.2 - v.y)), 40, 0, Math.PI * 2);
  const rb = robeGeo.attributes.position.array.slice();
  const robe = new THREE.Mesh(robeGeo, robeMat); robe.position.y = 0.25; robe.castShadow = true; g.add(robe);
  // hood
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.34, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), robeMat); hood.position.set(0, 2.45, -0.02); hood.scale.set(1, 1.25, 1.1); hood.rotation.x = 0.25; hood.castShadow = true; g.add(hood);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), new THREE.MeshBasicMaterial({ color: '#050307' })); face.position.set(0, 2.38, 0.27); g.add(face);
  // ember eyes
  const eyeMat = new THREE.SpriteMaterial({ map: glowTexture(), color: new THREE.Color(tint).lerp(new THREE.Color('#ffffff'), 0.25), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const eyes = (boss ? [-0.11, 0, 0.11] : [-0.09, 0.09]).map((x) => { const e = new THREE.Sprite(eyeMat); e.scale.setScalar(boss ? 0.2 : 0.17); e.position.set(x, 2.42 + (boss && x === 0 ? 0.07 : 0), 0.29); g.add(e); return e; });
  // sleeves / claws
  const arms = [];
  for (const sx of [-1, 1]) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.1, 14, 1, true), robeMat); a.position.set(sx * 0.42, 1.8, 0.08); a.rotation.z = sx * 0.5; a.castShadow = true; g.add(a); arms.push(a); }
  if (boss) {
    const cm = new THREE.MeshPhysicalMaterial({ color: '#2a2034', emissive: tint, emissiveIntensity: 0.6, roughness: 0.15, clearcoat: 1, flatShading: true });
    for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), cm); const a = -0.9 + i * 0.45; c.position.set(Math.sin(a) * 0.3, 2.86 + Math.cos(a * 1.3) * 0.08, Math.cos(a) * 0.05); c.scale.y = 2.4; c.rotation.z = -a * 0.4; g.add(c); }
  }
  // drifting smoke around the hem
  const smokeMat = new THREE.SpriteMaterial({ map: smokeTexture(), color: new THREE.Color('#2a2622').lerp(new THREE.Color(tint), 0.12), transparent: true, depthWrite: false, opacity: 0.55 });
  const puffs = []; for (let i = 0; i < (boss ? 26 : 16); i++) { const s = new THREE.Sprite(smokeMat.clone()); g.add(s); puffs.push({ s, a: Math.random() * 6.28, r: 0.3 + Math.random() * 0.6, y: Math.random() * 1.2, sp: 0.3 + Math.random() * 0.6, sz: 0.6 + Math.random() * 0.9 }); }
  const light = new THREE.PointLight(tint, 1.2, 2.2, 2); light.position.set(0, 2.4, 0.7); g.add(light);
  g.scale.setScalar(S);
  g.userData.hp = 1;
  g.userData.tick = (t) => {
    const a = robeGeo.attributes.position.array;
    for (let i = 0; i < a.length; i += 3) { const y = rb[i + 1], w = Math.max(0, 1.2 - y) * 0.12; a[i] = rb[i] * (1 + Math.sin(t * 2.4 + y * 5 + rb[i + 2] * 6) * w); a[i + 2] = rb[i + 2] * (1 + Math.cos(t * 2 + y * 4 + rb[i] * 6) * w); }
    robeGeo.attributes.position.needsUpdate = true; robeGeo.computeVertexNormals();
    g.children[0].position.y = 0.25 + Math.sin(t * 1.6) * 0.08; hood.position.y = 2.45 + Math.sin(t * 1.6) * 0.08; face.position.y = 2.38 + Math.sin(t * 1.6) * 0.08;
    eyes.forEach((e, i) => { e.position.y = 2.42 + Math.sin(t * 1.6) * 0.08 + (boss && i === 1 ? 0.07 : 0); e.material.opacity = Math.sin(t * 0.7 + i) > 0.97 ? 0.1 : 0.85 + Math.sin(t * 6) * 0.15; });
    arms.forEach((m, i) => { m.rotation.x = Math.sin(t * 1.3 + i * 1.7) * 0.25 - 0.2; });
    puffs.forEach((p) => { const k = ((t * p.sp + p.y) % 1.4); p.s.position.set(Math.cos(p.a + t * 0.3) * (p.r + k * 0.3), k * 1.2, Math.sin(p.a + t * 0.3) * (p.r + k * 0.3)); p.s.scale.setScalar(p.sz * (0.6 + k)); p.s.material.opacity = 0.5 * (1 - k / 1.4); });
    light.intensity = 1.0 + Math.sin(t * 5) * 0.25;
  };
  return g;
}
