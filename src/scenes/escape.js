import * as THREE from 'three';
import { softShadow } from '../engine/quality.js';
import gsap from 'gsap';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { preloadHumans, buildHuman, playerDesign, mateDesign } from '../art/human.js';
import { makeCrystal } from '../art/crystal.js';
import { MAT } from '../art/buildings.js';
import { texturesReady } from '../engine/nature.js';
import { makeParticles } from '../engine/particles.js';
import { ESCAPE_ROOM } from '../data/content.js';
import { disposeScene } from '../engine/renderer.js';
import { preloadGuides } from '../art/guides.js';
import { warmGuidePortraits } from '../art/portrait.js';
import { createGuideVisits } from './guide-visit.js';
import { realmById } from '../data/realms.js';

const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
let flameTex;
function flameTexture() {
  if (flameTex) return flameTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 96, 2, 32, 80, 60); gr.addColorStop(0, 'rgba(255,240,200,1)'); gr.addColorStop(0.3, 'rgba(255,170,70,0.9)'); gr.addColorStop(0.7, 'rgba(255,80,20,0.35)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(32, 84, 24, 44, 0, 0, Math.PI * 2); g.fill();
  flameTex = new THREE.CanvasTexture(c); flameTex.colorSpace = THREE.SRGBColorSpace; return flameTex;
}

/* A sunken archive with three locked doors; two player-learners solve it together (Co-op) or race (Versus). */
export async function createEscapeRoom({ look, body, major = 'se', mate, mode, engine }) {
  // the partner is a fellow student, so the same uniform and the same realm
  const myAv = look || playerDesign(body, major), mateAv = mateDesign(body === 'm' ? 'f' : 'm', major, 1);
  const realmKey = realmById(major).key;
  await Promise.all([preloadHumans([myAv, mateAv]), preloadGuides(realmKey)]);
  const renderer = engine?.renderer || window.G?.engine?.renderer;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#1a1410'); scene.fog = new THREE.FogExp2('#1e1812', 0.028);
  const pm = new THREE.PMREMGenerator(renderer); const envRT = pm.fromScene(new RoomEnvironment(), 0.04); scene.environment = envRT.texture; scene.environmentIntensity = 0.18; pm.dispose();
  const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 200);
  scene.add(new THREE.HemisphereLight('#ffe2c0', '#2a2018', 0.35));
  const key = new THREE.DirectionalLight('#ffd8a8', 0.8); key.position.set(4, 10, 6); softShadow(key, { radius: 3, normalBias: 0.03 }); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 25, bottom: -25 }); scene.add(key);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 42), MAT.stone('#8a8074')); floor.position.set(0, -0.2, -12); floor.receiveShadow = true; scene.add(floor);
  for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.6, 7, 42), MAT.brick('#b8a898')); w.position.set(sx * 6.2, 3.5, -12); w.receiveShadow = true; scene.add(w); }
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(13, 0.4, 42), MAT.stone('#6a6258')); ceil.position.set(0, 7, -12); scene.add(ceil);
  for (let z = 6; z > -32; z -= 4) { const arch = new THREE.Mesh(new THREE.TorusGeometry(6, 0.3, 10, 32, Math.PI), MAT.stone('#9a9084')); arch.position.set(0, 1.2, z); arch.scale.set(1, 0.95, 1); scene.add(arch); }
  // bookshelves along the walls (an archive)
  const wood = MAT.planks('#5a3e28');
  const bookCols = ['#5a2420', '#24324a', '#6a5024', '#2e3e24', '#4a2434', '#3a2c22', '#6a3a24', '#2a2a2e'];
  const bookGeo = new THREE.BoxGeometry(0.42, 1, 0.3); const books = [];
  for (let z = 3; z > -30; z -= 4.2) for (const sx of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.6, 3), wood); sh.position.set(sx * 5.5, 1.8, z); sh.castShadow = true; scene.add(sh);
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) books.push({ x: sx * 5.2, y: 0.55 + r * 1.1, z: z - 1.3 + k * 0.29, h: 0.55 + ((k * 7 + r * 3) % 5) * 0.06, c: bookCols[(k + r * 3 + Math.round(Math.abs(z))) % bookCols.length] });
  }
  const bookMats = bookCols.map((c) => std(c, { roughness: 0.65 }));
  bookCols.forEach((c, ci) => { const list = books.filter((b) => b.c === c); const im = new THREE.InstancedMesh(bookGeo, bookMats[ci], list.length); const m4 = new THREE.Matrix4(); list.forEach((b, i) => { m4.makeScale(1, b.h, 1); m4.setPosition(b.x, b.y + b.h / 2 - 0.3, b.z); im.setMatrixAt(i, m4); }); im.castShadow = true; scene.add(im); });
  // torches
  const torches = []; const iron = new THREE.MeshStandardMaterial({ color: '#2a2624', metalness: 0.85, roughness: 0.45 });
  for (let z = 2; z > -30; z -= 8) for (const sx of [-1, 1]) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.6, 10), iron); br.position.set(sx * 5.75, 4.3, z); br.rotation.z = sx * 0.5; scene.add(br);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); fl.position.set(sx * 5.6, 4.75, z); fl.scale.set(0.4, 0.75, 1); scene.add(fl);
    const l = new THREE.PointLight('#ff9a4a', 9, 11, 1.7); l.position.set(sx * 5.2, 4.6, z); scene.add(l); torches.push([fl, l]);
  }
  // three doors
  const doors = ESCAPE_ROOM.doors.map((d, i) => {
    const z = -6 - i * 9;
    const st = MAT.stone('#a09486');
    const frame = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.35, 12, 28, Math.PI), st); frame.position.set(0, 3.2, z); scene.add(frame);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.2, 0.7), st); p.position.set(sx * 2.4, 1.6, z); p.castShadow = true; scene.add(p); }
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7, 0.6), MAT.brick('#a89888')); wallL.position.set(-4.4, 3.5, z); scene.add(wallL);
    const wallR = wallL.clone(); wallR.position.x = 4.4; scene.add(wallR);
    const hinge = new THREE.Group(); hinge.position.set(-2.05, 0, z); scene.add(hinge);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(4.1, 4.6, 0.3), MAT.planks('#6a4a30')); leaf.position.set(2.05, 2.3, 0); leaf.castShadow = true; hinge.add(leaf);
    for (let k = 0; k < 3; k++) { const band = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.16, 0.34), iron); band.position.set(2.05, 0.8 + k * 1.5, 0); hinge.add(band); for (let q = 0; q < 6; q++) { const rv = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), iron); rv.position.set(0.3 + q * 0.7, 0.8 + k * 1.5, 0.18); hinge.add(rv); } }
    const lockC = makeCrystal(10, { scale: 0.35, dim: true }); lockC.position.set(2.05, 1.6, 0.3); lockC.children.slice(4).forEach((x) => (x.visible = false)); hinge.add(lockC);
    return { hinge, lockC, z, open: false };
  });
  const exitGlow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: '#ffe8b0', transparent: true, opacity: 0.85 })); exitGlow.position.set(0, 3, -33); scene.add(exitGlow);
  const exitLight = new THREE.PointLight('#ffe0a0', 20, 16, 1.6); exitLight.position.set(0, 3, -31); scene.add(exitLight);
  const dust = makeParticles({ kind: 'fireflies', color: '#ffe6b0', count: 120, box: [12, 7, 40], size: 0.18 }); scene.add(dust);

  const me = buildHuman({ design: myAv }); me.position.set(-1.5, 0, 2.5); me.rotation.y = Math.PI; scene.add(me);
  const mt = buildHuman({ design: mateAv, scarf: '#b08a3a' }); mt.position.set(1.5, 0, 2.5); mt.rotation.y = Math.PI; scene.add(mt);
  const tag = document.createElement('div'); tag.className = 'tag3d'; tag.innerHTML = `<b>${mate.name}</b><i>${mode === 'coop' ? 'teammate' : 'opponent'}</i>`; document.getElementById('labels').appendChild(tag);
  const visits = createGuideVisits({ scene, realmKey });
  warmGuidePortraits(realmKey);
  await texturesReady();

  let mateIdx = 0, camZ = 9, guideView = null;
  const walkTo = (ch, z, x) => { gsap.to(ch.position, { z, x, duration: 3.2, ease: 'power1.inOut', onStart: () => (ch.userData.walking = true), onComplete: () => (ch.userData.walking = false) }); };
  const v = new THREE.Vector3();
  return {
    scene, camera, room: ESCAPE_ROOM, exposure: 1.1, grade: { sat: 1.08, contrast: 1.1, vignette: 0.55 }, realmKey,
    // A guide comes to the player while a dialogue is open. Returns the function that sends them away.
    summonGuide(kind) {
      guideView = visits.arrive(kind, me, camera);
      return () => { visits.leave(); guideView = null; };
    },
    openDoor(i) {
      const d = doors[i]; if (!d || d.open) return; d.open = true;
      d.lockC.userData.setMastery(100, false);
      gsap.to(d.hinge.rotation, { y: -1.7, duration: 1.4, ease: 'power2.inOut', delay: 0.3 });
      const z = d.z - 3;
      walkTo(me, z, -1.5); if (mode === 'coop') walkTo(mt, z, 1.5);
    },
    mateProgress(n) { if (n === mateIdx) return; mateIdx = n; walkTo(mt, (doors[Math.min(n, 2)]?.z ?? -30) + 2, 1.5); },
    celebrate(won) { me.userData.anim.play(won ? 'cheer' : 'sad', 3); if (mode === 'coop' || !won) mt.userData.anim.play(mode === 'coop' || !won ? 'cheer' : 'sad', 3); },
    update(dt, t) {
      for (const ch of [me, mt]) ch.userData.anim.update(dt, { speed: ch.userData.walking ? 1.5 : 0 });
      torches.forEach(([f, l], i) => { f.scale.set(0.38 + Math.sin(t * 9 + i) * 0.04, 0.7 + Math.sin(t * 11 + i) * 0.12, 1); l.intensity = 8 + Math.sin(t * 13 + i) * 2; });
      doors.forEach((d) => d.lockC.userData.tick(t));
      dust.userData.tick(t, new THREE.Vector3(0, 3, me.position.z - 10));
      exitGlow.material.opacity = 0.7 + Math.sin(t * 2) * 0.15;
      camZ += (me.position.z + 7.5 - camZ) * Math.min(1, dt * 2);
      if (guideView) { camera.position.lerp(guideView.from, 0.08); camera.lookAt(guideView.lookAt); }
      else { camera.position.set(0, 4.4, camZ + 1.0); camera.lookAt(0, 1.6, me.position.z - 7); }
      for (const guide of Object.values(visits.guides)) guide.userData.tick(t, dt);
      visits.update(dt);
      v.copy(mt.position); v.y += 2.1; v.project(camera); tag.style.transform = `translate(-50%,-100%) translate(${(v.x * 0.5 + 0.5) * innerWidth}px,${(-v.y * 0.5 + 0.5) * innerHeight}px)`;
    },
    dispose() { tag.remove(); envRT.dispose(); disposeScene(scene); },
  };
}
