import * as THREE from 'three';
import { softShadow } from '../engine/quality.js';
import gsap from 'gsap';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { preloadHumans, buildHuman } from '../art/human.js';
import { loadHouseProps } from '../art/blender-props.js';
import { realmById } from '../data/realms.js';
import { createProfileCorner } from './house-profile.js';
import { createRoomWalk, nearestUsable, createUseKey } from './room-walk.js';
import { companionForMajor, preloadCompanions } from '../art/companion.js';
import { makeCrystal } from '../art/crystal.js';
import { MAT } from '../art/buildings.js';
import { texturesReady, wind, tex } from '../engine/nature.js';
import { loadKits, scatter } from '../engine/kit.js';
import { BADGES } from '../data/content.js';
import { disposeScene } from '../engine/renderer.js';

const SLOT_POS = { s1: [0, 0, 0.8], s2: [-3.2, 0, -2.6], s3: [2.6, 0.95, -1.2], s4: [0, 2.4, -3.82], s5: [3.4, 1.6, -3.5], s6: [-3.3, 0, 2.2], s7: [0, 3.6, 0], s8: [3.4, 0, 2.6] };
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const brass = () => new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 0.95, roughness: 0.28 });

let rugTex;
function rugTexture() {
  if (rugTex) return rugTex;
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#7a2a22'; g.fillRect(0, 0, 512, 512);
  const ring = (r, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke(); };
  ring(240, '#c8a060', 14); ring(214, '#2a3a4a', 10); ring(160, '#c8a060', 6); ring(90, '#2a3a4a', 26);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.fillStyle = i % 2 ? '#c8a060' : '#e0c890'; g.beginPath(); g.ellipse(256 + Math.cos(a) * 186, 256 + Math.sin(a) * 186, 14, 7, a, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#d8b878'; g.beginPath(); g.arc(256, 256, 40, 0, Math.PI * 2); g.fill();
  const id = g.getImageData(0, 0, 512, 512); for (let i = 0; i < id.data.length; i += 4) { const k = 0.85 + Math.random() * 0.2; id.data[i] *= k; id.data[i + 1] *= k; id.data[i + 2] *= k; } g.putImageData(id, 0, 0);
  rugTex = new THREE.CanvasTexture(c); rugTex.colorSpace = THREE.SRGBColorSpace; return rugTex;
}
let globeTex;
function globeTexture() {
  if (globeTex) return globeTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#d8c8a0'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#7a8a5a';
  for (let i = 0; i < 16; i++) { g.beginPath(); const x = Math.random() * 512, y = 40 + Math.random() * 170; for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; const r = 18 + Math.random() * 34; k ? g.lineTo(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r) : g.moveTo(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r); } g.fill(); }
  g.strokeStyle = 'rgba(90,60,30,0.35)'; for (let x = 0; x < 512; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); } for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  globeTex = new THREE.CanvasTexture(c); globeTex.colorSpace = THREE.SRGBColorSpace; return globeTex;
}

function decor(id) {
  const g = new THREE.Group();
  if (id === 'rug') { const r = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.03, 64), std('#ffffff', { map: rugTexture(), roughness: 1 })); r.position.y = 0.015; g.add(r); }
  if (id === 'plant') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.5, 32), std('#b06a42', { roughness: 0.9 })); pot.position.y = 0.25; g.add(pot);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), std('#3a2a1a')); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.48; g.add(soil);
    g.add(scatter('Plant_1_Big', [{ x: 0, y: 0.46, z: 0, ry: 0, s: 0.36 }], 'forest', { shadow: true }));
  }
  if (id === 'lamp') {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 12), brass()); st.position.y = 0.65; g.add(st);
    const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.05, 32), brass()); ft.position.y = 0.025; g.add(ft);
    const c = makeCrystal(95, { scale: 0.42 }); c.children.forEach((x, i) => { if (i > 3) x.visible = false; }); c.position.y = 0.95; g.add(c); g.userData.tick = (t) => c.userData.tick(t);
    const pl = new THREE.PointLight('#9ff6ee', 3, 6, 2); pl.position.y = 1.6; g.add(pl);
  }
  if (id === 'shelf') {
    const wood = MAT.planks('#6a4a30');
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.32), wood); g.add(s);
    for (const sx of [-1, 1]) { const br = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.28), brass()); br.position.set(sx * 0.6, -0.12, 0); g.add(br); }
    const cols = ['#6a2a22', '#2a3a5a', '#7a5a2a', '#3a4a2a', '#4a2a3a', '#5a4a3a', '#2a2a2a'];
    let x = -0.66; for (let i = 0; i < 11; i++) { const w = 0.07 + Math.random() * 0.05, h = 0.26 + Math.random() * 0.12; const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.22), std(cols[i % cols.length], { roughness: 0.7 })); b.position.set(x + w / 2, 0.03 + h / 2, 0); if (i === 10) { b.rotation.z = 0.35; b.position.x += 0.06; } g.add(b); x += w + 0.008; }
  }
  if (id === 'globe') {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.22, 0.75, 16), MAT.timber('#5a3a24')); st.position.y = 0.375; g.add(st);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32), std('#ffffff', { map: globeTexture(), roughness: 0.45 })); gl.position.y = 1.15; gl.rotation.z = 0.4; g.add(gl);
    const mer = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.015, 8, 64), brass()); mer.position.y = 1.15; mer.rotation.set(0, Math.PI / 2, 0.4); g.add(mer);
    g.userData.tick = (t) => (gl.rotation.y = t * 0.4);
  }
  if (id === 'trophy') {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.36), MAT.timber('#3a2418')); b.position.y = 0.08; g.add(b);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.16, 16), brass()); stem.position.y = 0.24; g.add(stem);
    const cup = new THREE.Mesh(new THREE.LatheGeometry([0, 0.05, 0.1, 0.16, 0.2, 0.22].map((r, i) => new THREE.Vector2(r + 0.02, i * 0.07)), 32), brass()); cup.position.y = 0.32; g.add(cup);
  }
  if (id === 'banner') {
    const geo = new THREE.PlaneGeometry(1.1, 1.7, 1, 8); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -0.8) p.setY(i, p.getY(i) - (Math.abs(p.getX(i)) < 0.1 ? 0 : 0.18));
    const b = new THREE.Mesh(geo, std('#2a4a3a', { side: THREE.DoubleSide, roughness: 0.95 })); g.add(b);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.3, 8), brass()); rod.rotation.z = Math.PI / 2; rod.position.y = 0.86; g.add(rod);
    const c = makeCrystal(90, { scale: 0.28 }); c.position.set(0, -0.15, 0.05); c.children.slice(4).forEach((x) => (x.visible = false)); g.add(c);
  }
  if (id === 'telescope') {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 1.3, 24), brass()); t.position.y = 1.3; t.rotation.z = 0.8; g.add(t);
    for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.25, 8), MAT.timber('#4a3020')); const a = (i / 3) * 6.28; l.position.set(Math.cos(a) * 0.22, 0.58, Math.sin(a) * 0.22); l.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); g.add(l); }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return g;
}

// floor spots where a decoration stands in the way
const FLOOR_SLOTS = ['s2', 's6', 's8'];

/**
 * @param {object} options
 * @param {object} options.look  the player's character design
 * @param {Input} options.input
 * @param {object} options.hooks  { onNear, onProfile, busy }
 */
export async function createHouse({ look, major = 'se', placed, equipped, level, engine, input, hooks }) {
  let fit = look;
  const [houseProp] = await Promise.all([loadHouseProps(realmById(major)), preloadHumans([fit]), loadKits()]);
  const renderer = engine?.renderer || window.G?.engine?.renderer;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#2a2218');
  const pm = new THREE.PMREMGenerator(renderer); const envRT = pm.fromScene(new RoomEnvironment(), 0.04); scene.environment = envRT.texture; scene.environmentIntensity = 0.35; pm.dispose();
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffe8d0', '#5a4030', 0.35));
  const sun = new THREE.DirectionalLight('#ffe2b8', 3.2); sun.position.set(-9, 7, 3); softShadow(sun, { radius: 3, normalBias: 0.03 }); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); scene.add(sun);
  const fire = new THREE.PointLight('#ff9a4a', 10, 9, 1.6); fire.position.set(3.4, 0.9, -3.0); scene.add(fire);
  const lampFill = new THREE.PointLight('#ffd8a8', 4, 12, 1.8); lampFill.position.set(0, 3.6, 1.5); scene.add(lampFill);
  // room shell
  const floor = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 8), MAT.planks('#b08a64')); floor.position.y = -0.15; floor.receiveShadow = true; scene.add(floor);
  const back = new THREE.Mesh(new THREE.BoxGeometry(9, 4.6, 0.3), MAT.plaster('#e8dcc4')); back.position.set(0, 2.3, -4); back.receiveShadow = true; scene.add(back);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.6, 8), MAT.plaster('#e2d4ba')); left.position.set(-4.5, 2.3, 0); left.receiveShadow = true; scene.add(left);
  const wain = new THREE.Mesh(new THREE.BoxGeometry(9, 1.0, 0.06), MAT.planks('#6a4a30')); wain.position.set(0, 0.5, -3.83); scene.add(wain);
  const wainL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 8), MAT.planks('#6a4a30')); wainL.position.set(-4.33, 0.5, 0); scene.add(wainL);
  const timber = MAT.timber('#4a3424');
  [[0, 4.42, -3.78, 9, 0.28, 0.32], [-4.28, 4.42, 0, 0.32, 0.28, 8], [-4.3, 2.3, -3.78, 0.3, 4.6, 0.3], [4.3, 2.3, -3.78, 0.3, 4.6, 0.3], [-1.6, 2.3, -3.8, 0.22, 4.6, 0.22]].forEach(([x, y, z, w, h, d]) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), timber); b.position.set(x, y, z); b.castShadow = true; scene.add(b); });
  // windows with daylight
  const glass = new THREE.MeshStandardMaterial({ color: '#cfe6f6', emissive: '#bfe0ff', emissiveIntensity: 1.1, roughness: 0.1 });
  for (const z of [-1.5, 1.5]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.4, 1.1), glass); w.position.set(-4.42, 2.3, z); scene.add(w);
    for (const [dy, dz, hh, dd] of [[0.74, 0, 0.1, 1.3], [-0.74, 0, 0.14, 1.36], [0, 0.6, 1.5, 0.1], [0, -0.6, 1.5, 0.1], [0, 0, 1.4, 0.05], [0, 0, 0.05, 1.1]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, hh, dd), timber); f.position.set(-4.36, 2.3 + dy, z + dz); scene.add(f); }
  }
  // fireplace: stone hearth with a live flame
  const fp = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.4, 0.9), MAT.stone('#b0a898')); fp.position.set(3.4, 1.2, -3.55); fp.castShadow = true; scene.add(fp);
  const mantle = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.0), timber); mantle.position.set(3.4, 2.45, -3.5); scene.add(mantle);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 0.2), std('#140c08', { roughness: 1 })); hole.position.set(3.4, 0.6, -3.07); scene.add(hole);
  const fc = document.createElement('canvas'); fc.width = 64; fc.height = 128; const fg = fc.getContext('2d');
  const gr = fg.createRadialGradient(32, 96, 2, 32, 80, 60); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.3, 'rgba(255,170,70,0.9)'); gr.addColorStop(0.7, 'rgba(255,80,20,0.35)'); gr.addColorStop(1, 'rgba(255,60,0,0)'); fg.fillStyle = gr; fg.beginPath(); fg.ellipse(32, 84, 24, 44, 0, 0, Math.PI * 2); fg.fill();
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
  const flames = []; for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.position.set(3.4 + (i - 1) * 0.22, 0.45, -3.0); sp.scale.set(0.45, 0.8, 1); scene.add(sp); flames.push(sp); }
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 10), timber); l.rotation.set(0, 0.3 * i, Math.PI / 2); l.position.set(3.4, 0.18 + i * 0.06, -3.1 - i * 0.05); scene.add(l); }
  // table
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.08, 48), MAT.planks('#8a6040')); top.position.set(2.6, 0.9, -1.2); top.castShadow = true; scene.add(top);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.2, 0.86, 16), timber); leg.position.set(2.6, 0.45, -1.2); scene.add(leg);
  const ft2 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.05, 24), timber); ft2.position.set(2.6, 0.025, -1.2); scene.add(ft2);
  // badge frames on the back wall (FR12.3)
  const medalCols = ['#5a9a8a', '#c8704a', '#8a6aa0', '#d0a040', '#4a80b0'];
  BADGES.forEach((b, i) => {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.05), timber); fr.position.set(-3.1 + i * 0.75, 3.35, -3.83); scene.add(fr);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.02), std('#efe6d0', { roughness: 0.95 })); inner.position.set(-3.1 + i * 0.75, 3.35, -3.8); scene.add(inner);
    const med = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.03, b.got ? 6 : 32), b.got ? new THREE.MeshStandardMaterial({ color: medalCols[i % 5], metalness: 0.7, roughness: 0.3 }) : std('#b8b0a0')); med.rotation.x = Math.PI / 2; med.position.set(-3.1 + i * 0.75, 3.35, -3.77); scene.add(med);
  });
  // level plaque: engraved wood
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g2 = c.getContext('2d');
  const wg = g2.createLinearGradient(0, 0, 0, 160); wg.addColorStop(0, '#5a3e2a'); wg.addColorStop(1, '#3e2a1c'); g2.fillStyle = wg; g2.fillRect(0, 0, 512, 160);
  g2.strokeStyle = '#c9a45a'; g2.lineWidth = 5; g2.strokeRect(12, 12, 488, 136);
  g2.fillStyle = '#e8cf8a'; g2.font = '600 76px "Cormorant Garamond", Georgia, serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(`Level ${level}`, 256, 84);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 })); plaque.position.set(-1.1, 2.35, -3.84); scene.add(plaque);

  let wearing = equipped;
  const makeHero = () => buildHuman({ design: fit, scarf: wearing.includes('scarf') ? '#a8432e' : null, cape: wearing.includes('cape') ? '#2c3e5c' : null, hat: wearing.includes('hat') });
  let hero = makeHero(); hero.position.set(-1.2, 0, 0.4); hero.rotation.y = 0.3; scene.add(hero);
  // Build the character again after a change of clothes or looks, standing where they were.
  const remakeHero = () => {
    const old = hero;
    hero = makeHero(); hero.position.copy(old.position); hero.rotation.y = old.rotation.y;
    scene.remove(old); scene.add(hero);
    walk.player = hero;
  };
  const makeCompanion = (majorId) => { const animal = companionForMajor(majorId); animal.scale.setScalar(1.3); scene.add(animal); return animal; };
  let hint = makeCompanion(major);
  const corner = createProfileCorner({ scene, realm: realmById(major), prop: houseProp });
  // things the player cannot walk through: fireplace, table, wardrobe, then any floor decorations
  const furniture = [{ x: 3.4, z: -3.55, hw: 1.0, hd: 0.5 }, { x: 2.6, z: -1.2, r: 0.85 }, corner.block];
  const blocks = [...furniture];
  const walk = createRoomWalk({ input, player: hero, room: { minX: -4.3, maxX: 4.5, minZ: -3.8, maxZ: 4.0, blocks } });
  const pressedUse = createUseKey(input);
  const usable = [{ ...corner.usable, action: () => hooks.onProfile() }];
  let near = null;
  input.onTap = () => near?.action();

  const placedObjs = {};
  const blockFloorSlots = () => {
    blocks.length = furniture.length;
    for (const slot of FLOOR_SLOTS) if (placedObjs[slot]) blocks.push({ x: SLOT_POS[slot][0], z: SLOT_POS[slot][2], r: 0.3 });
  };
  const place = (slot, id) => {
    placedObjs[slot] && scene.remove(placedObjs[slot]); delete placedObjs[slot];
    blockFloorSlots();
    if (!id) return;
    const o = decor(id); const [x, y, z] = SLOT_POS[slot]; o.position.set(x, y, z);
    if (slot === 's7') { o.position.y = 3.6; o.scale.setScalar(0.8); }
    scene.add(o); placedObjs[slot] = o; gsap.from(o.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.6, ease: 'back.out(2)' });
    blockFloorSlots();
  };
  Object.entries(placed).forEach(([s, id]) => place(s, id));
  await texturesReady();

  // the camera eases between the view of the whole room and the profile close-up
  const lookAt = new THREE.Vector3(0.2, 1.4, -0.8), roomView = { from: new THREE.Vector3(), at: new THREE.Vector3(0.2, 1.4, -0.8), shiftX: 0, shiftY: 0 };
  let shiftX = innerWidth * 0.17, shiftY = 0, firstFrame = true, lookAsked = 0;
  const moveCamera = (dt) => {
    roomView.from.set(Math.sin(yaw) * 11.5, 4.6, Math.cos(yaw) * 11.5); roomView.shiftX = innerWidth * 0.17;
    const view = corner.isOpen() ? corner.view() : roomView;
    const ease = firstFrame ? 1 : Math.min(1, dt * 4.5); firstFrame = false;
    camera.position.lerp(view.from, ease); lookAt.lerp(view.at, ease); camera.lookAt(lookAt);
    shiftX += (view.shiftX - shiftX) * ease; shiftY += (view.shiftY - shiftY) * ease;
    camera.setViewOffset(innerWidth, innerHeight, shiftX, shiftY, innerWidth, innerHeight);
  };

  let yaw = 0.35, drag = null;
  const can = document.getElementById('game');
  const pd = (e) => (drag = e.clientX), pmv = (e) => { if (drag != null) { yaw -= (e.clientX - drag) * 0.004; yaw = Math.max(-0.2, Math.min(0.9, yaw)); drag = e.clientX; } }, pu = () => (drag = null);
  can.addEventListener('pointerdown', pd); addEventListener('pointermove', pmv); addEventListener('pointerup', pu);
  return {
    scene, camera, exposure: 1.0, grade: { sat: 1.1, contrast: 1.06, vignette: 0.45 },
    place, equip(items) { wearing = items; remakeHero(); hero.userData.anim.play('cheer', 2.6); },
    // Show another look on the character. When two changes overlap, the newest one wins.
    async setLook(design) {
      const asked = ++lookAsked;
      await preloadHumans([design]);
      if (asked !== lookAsked) return;
      fit = design; remakeHero();
    },
    // Profile editing: the player stands at the mirror and the camera comes close.
    openProfile(summaryCard, roomBeside) { corner.open(hero, summaryCard, roomBeside); },
    closeProfile() { corner.close(); },
    /** After a change of major: the new realm's companion and crystal. The uniform comes with setLook. */
    async setRealm(majorId) {
      await preloadCompanions([realmById(majorId).key]);
      scene.remove(hint);
      hint = makeCompanion(majorId);
      corner.setRealm(realmById(majorId));
    },
    update(dt, t) {
      wind.uTime.value = t * 0.2;
      const free = !corner.isOpen() && !hooks.busy();
      const speed = free ? walk.move(dt, yaw) : 0;
      moveCamera(dt);
      corner.update(camera, t);
      near = free ? nearestUsable(usable, hero.position) : null;
      hooks.onNear(near);
      if (pressedUse() && near) near.action();
      hero.userData.anim.update(dt, { speed }); { const fly = hint.userData.flies;
        hint.position.set(hero.position.x + 0.7 + Math.cos(t) * 0.8, fly ? 1.85 + Math.sin(t * 2) * 0.15 : hint.userData.stand * hint.scale.y, hero.position.z + 0.2 + Math.sin(t) * 0.8);
        hint.rotation.y = -t + Math.PI / 2; hint.userData.tick(t, dt, { speed: 0.9 }); }
      flames.forEach((f, i) => { f.scale.set(0.42 + Math.sin(t * 9 + i) * 0.05, 0.75 + Math.sin(t * 13 + i * 2) * 0.15, 1); }); fire.intensity = 9 + Math.sin(t * 17) * 2;
      Object.values(placedObjs).forEach((o) => o.userData.tick?.(t));
    },
    dispose() { input.onTap = null; can.removeEventListener('pointerdown', pd); removeEventListener('pointermove', pmv); removeEventListener('pointerup', pu); envRT.dispose(); disposeScene(scene); },
  };
}
void tex;
