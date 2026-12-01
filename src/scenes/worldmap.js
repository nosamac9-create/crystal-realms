import * as THREE from 'three';
import gsap from 'gsap';
import { makeParticles } from '../engine/particles.js';
import { rng, makeNoise2D, fbm, smooth } from '../engine/noise.js';
import { BIOMES, REAL } from './biomes.js';
import { terrainMaterial, makeSkyRig, palmGeometry, palmInstances, cactusGeometry, tex, texturesReady, wind } from '../engine/nature.js';
import { realKeep, realMesa, MAT } from '../art/buildings.js';
import { loadKits, kitHouse, scatter, clusterPoints, THEMES } from '../engine/kit.js';
import { hasRealmArch, realmBuilding } from './realm-world.js';
import { makeCrystal } from '../art/crystal.js';
import { realmByBiome } from '../data/realms.js';
import { companionForMajor } from '../art/companion.js';
import { disposeScene } from '../engine/renderer.js';
import { GFX, softShadow } from '../engine/quality.js';

/* The College of Computer Science and Engineering as a world map: six floating countries above a sea of clouds. */
export async function createWorldMap({ majors, myMajor, labelsEl, onPick, engine }) {
  await loadKits();
  labelsEl = labelsEl.appendChild(document.createElement('div'));
  const renderer = engine?.renderer || window.G?.engine?.renderer;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.5, 4000);
  scene.fog = new THREE.FogExp2('#b8c8d8', 0.0017);
  scene.background = new THREE.Color('#9fb4c8');
  const sky = makeSkyRig(renderer, scene, { elevation: 18, azimuth: 135, turbidity: 3, rayleigh: 1.5, mie: 0.005, clouds: 0.3, envIntensity: 0.9, groundColor: '#c8ccd0' });
  scene.add(new THREE.HemisphereLight('#d8e4f4', '#9aa4b0', 0.4));
  const sd = sky.userData.sunDir.clone(); sd.y = Math.max(0.35, sd.y); sd.normalize();
  const sun = new THREE.DirectionalLight('#ffe6c4', 3.2); sun.position.copy(sd).multiplyScalar(160); sun.castShadow = true;
  softShadow(sun, { radius: 2, normalBias: 0.12 }); Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 400 }); scene.add(sun);

  // sea of clouds: soft billboards lit warm on top
  const cloudT = tex('cloud.png', { repeat: false });
  const sea = new THREE.Group(); scene.add(sea);
  const cr = rng(12);
  for (let i = 0; i < 170; i++) {
    const a = cr() * Math.PI * 2, d = 20 + Math.sqrt(cr()) * 330;
    const m = new THREE.SpriteMaterial({ map: cloudT, color: new THREE.Color('#f4f6fa').lerp(new THREE.Color(cr() < 0.5 ? '#ffd8b8' : '#b8c8dc'), cr() * 0.55), transparent: true, depthWrite: false, opacity: 0.72, fog: true });
    const s = new THREE.Sprite(m); const sc = 45 + cr() * 70; s.scale.set(sc * 1.6, sc, 1);
    s.position.set(Math.cos(a) * d, -34 - cr() * 10, Math.sin(a) * d); s.userData.v = 0.6 + cr(); sea.add(s);
  }
  const sparkle = makeParticles({ kind: 'fireflies', color: '#fff6d0', count: 180, box: [260, 60, 260], size: 0.6 }); scene.add(sparkle);

  const islands = [], pickables = [];
  const RAD = 62;
  majors.forEach((mj, i) => {
    const biome = mj.biome;
    const a = (i / majors.length) * Math.PI * 2 - Math.PI / 2;
    const size = mj.id === myMajor ? 17 : 14.5;
    const g = makeIsland(biome, size, 40 + i);
    const cr2 = makeCrystal(80, { scale: 1.5 }); cr2.position.set(0, g.userData.H(0, 0), 0); g.add(cr2);
    if (mj.id === myMajor) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(size + 1.4, 0.12, 8, 160), new THREE.MeshStandardMaterial({ color: '#e8c87a', emissive: '#d8a850', emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; g.add(ring); g.userData.ring = ring;
    }
    const r = rng(40 + i);
    g.position.set(Math.cos(a) * RAD, (i % 2 ? 4 : -2) + r() * 3, Math.sin(a) * RAD);
    g.rotation.y = -a + Math.PI / 2;
    Object.assign(g.userData, { id: mj.id, phase: r() * 6, baseY: g.position.y, crystal: cr2 });
    g.traverse((o) => (o.userData.island = mj.id));
    // cheap invisible hit volume: picking never has to test thousands of leaves
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(size + 1.5, size * 0.6, size * 1.9, 24), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = -size * 0.45; hit.userData.island = mj.id; g.add(hit); pickables.push(hit);
    scene.add(g); islands.push(g);
    const B = BIOMES[biome];
    const tag = document.createElement('div'); tag.className = 'tag3d' + (mj.id === myMajor ? ' gate' : '');
    tag.innerHTML = `<b>${mj.name}</b><i>${B.name}${mj.id === myMajor ? ' · your country' : ''}</i>`;
    labelsEl.appendChild(tag); g.userData.tag = tag;
  });

  // college citadel in the middle
  const cit = new THREE.Group();
  const baseRock = islandUnderside(12, 22, 7, '#a89c8c'); cit.add(baseRock);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 1.2, 64), MAT.stone('#d0c8b8')); plat.position.y = -0.6; plat.receiveShadow = true; cit.add(plat);
  const ring2 = new THREE.Mesh(new THREE.CylinderGeometry(8, 8.6, 2.4, 48), MAT.brick('#e8e0d0')); ring2.position.y = 1.2; ring2.castShadow = true; cit.add(ring2);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 17, 32), MAT.brick('#efe6d4')); tower.position.y = 8.5; tower.castShadow = true; cit.add(tower);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; const t2 = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 9, 24), MAT.brick('#e4dccb')); t2.position.set(Math.cos(a) * 6.8, 4.5, Math.sin(a) * 6.8); t2.castShadow = true; cit.add(t2); const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.4, 24), MAT.roof('#5a6270')); c2.position.set(Math.cos(a) * 6.8, 10.7, Math.sin(a) * 6.8); cit.add(c2); }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 6.5, 32), MAT.roof('#4a5262')); roof.position.y = 20.2; roof.castShadow = true; cit.add(roof);
  const big = makeCrystal(100, { scale: 2.6 }); big.position.y = 23; cit.add(big);
  cit.position.y = 6; scene.add(cit);
  // The player's own companion waits over their own island rather than the citadel:
  // the citadel's crystal is the brightest thing on the map and swallowed it whole.
  const comp = companionForMajor(myMajor); comp.scale.setScalar(5); scene.add(comp);
  const compHome = (islands.find((g) => g.userData.id === myMajor) || islands[0]);
  const ctag = document.createElement('div'); ctag.className = 'tag3d lib'; ctag.innerHTML = '<b>College of Computer Science & Engineering</b>'; labelsEl.appendChild(ctag);
  await texturesReady();

  // camera
  const look = new THREE.Vector3(0, 2, 0);
  camera.position.set(0, 95, 150);
  let orbit = 0, focus = null;
  const intro = gsap.from(camera.position, { y: 180, z: 260, duration: 2.6, ease: 'power3.out' });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hitAt = (e) => { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(pickables, false)[0]; };
  // stage.onPick, not the captured parameter: the UI swaps the handler after the map
  // is built (clicking a realm now flies in and then opens that realm's own map).
  const pick = (e) => { const hit = hitAt(e); if (hit) { const id = hit.object.userData.island; stage.focus(id); (stage.onPick || onPick)?.(id); } };
  // mouse clicks and finger taps on the canvas (no timing limit, ignores drags)
  const canvas = renderer.domElement; let down = null;
  const onDown = (e) => { down = [e.clientX, e.clientY]; };
  const onClick = (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; pick(e); };
  const onMove = (e) => { if (e.pointerType !== 'mouse') return; canvas.style.cursor = hitAt(e) ? 'pointer' : ''; };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('click', onClick); canvas.addEventListener('pointermove', onMove);
  const tmp = new THREE.Vector3();
  const stage = {
    scene, camera, pick, onPick, exposure: 0.98,
    // The map is a bright haze already; the global lifted-shadow grade washes it out,
    // so it keeps its own near-zero lift and a little more contrast.
    grade: { sat: 1.16, contrast: 1.13, vignette: 0.4, lift: [0.0, 0.002, 0.008], gain: [1.03, 1.0, 0.98] },
    focus(id) {
      const g = islands.find((x) => x.userData.id === id); focus = g; intro.kill();
      const dir = g.position.clone().setY(0).normalize();
      const to = g.position.clone().add(dir.multiplyScalar(46)).add(new THREE.Vector3(0, 26, 0));
      gsap.to(camera.position, { x: to.x, y: to.y, z: to.z, duration: 1.4, ease: 'power2.inOut' });
      gsap.to(look, { x: g.position.x, y: g.position.y + 2, z: g.position.z, duration: 1.4, ease: 'power2.inOut' });
    },
    overview() { focus = null; gsap.to(look, { x: 0, y: 2, z: 0, duration: 1.2 }); gsap.to(camera.position, { x: Math.sin(orbit) * 150, y: 95, z: Math.cos(orbit) * 150, duration: 1.4, ease: 'power2.inOut' }); },
    update(dt, t) {
      sky.userData.tick(t); wind.uTime.value = t; sparkle.userData.tick(t, new THREE.Vector3());
      sea.children.forEach((s) => { s.position.x += s.userData.v * dt; if (s.position.x > 360) s.position.x = -360; });
      islands.forEach((g) => {
        g.position.y = g.userData.baseY + Math.sin(t * 0.5 + g.userData.phase) * 1.2;
        g.userData.crystal.userData.tick(t);
        g.userData.tick?.(t, dt);
      });
      big.userData.tick(t); cit.rotation.y = t * 0.03;
      { const a = t * 0.4, r = 13;
        // kept over the island, where the dark rock gives a glowing spirit something to
        // read against; out in the cloud haze it vanished
        comp.position.set(compHome.position.x + Math.cos(a) * r, compHome.position.y + 9 + Math.sin(t * 0.9) * 1.4, compHome.position.z + Math.sin(a) * r);
        comp.rotation.y = -a + Math.PI / 2; comp.userData.tick(t, dt, { speed: 1.2 }); }
      if (!focus && !gsap.isTweening(camera.position)) { orbit += dt * 0.04; camera.position.x = Math.sin(orbit) * 150; camera.position.z = Math.cos(orbit) * 150; }
      camera.lookAt(look);
      const w = innerWidth, h = innerHeight;
      islands.forEach((g) => { tmp.copy(g.position); tmp.y += 18; const d = tmp.distanceTo(camera.position); tmp.project(camera); const el = g.userData.tag; el.style.display = tmp.z < 1 ? '' : 'none'; el.style.transform = `translate(-50%,-100%) translate(${(tmp.x * 0.5 + 0.5) * w}px,${(-tmp.y * 0.5 + 0.5) * h}px) scale(${Math.max(0.75, Math.min(1.15, 120 / d))})`; });
      tmp.set(0, 36, 0); tmp.project(camera); ctag.style.transform = `translate(-50%,-100%) translate(${(tmp.x * 0.5 + 0.5) * w}px,${(-tmp.y * 0.5 + 0.5) * h}px)`;
    },
    dispose() { canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('click', onClick); canvas.removeEventListener('pointermove', onMove); canvas.style.cursor = ''; labelsEl.remove(); sky.userData.dispose?.(); disposeScene(scene); },
  };
  return stage;
}

/* Rocky underside of a floating island: a noisy inverted lathe */
export function islandUnderside(size, depth, seed, tint) {
  const n = makeNoise2D(seed);
  const prof = []; for (let i = 0; i <= 16; i++) { const t = i / 16; prof.push(new THREE.Vector2(size * Math.pow(1 - t, 0.75) + 0.01, -t * depth)); }
  const geo = new THREE.LatheGeometry(prof, 64);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const a = Math.atan2(z, x); const k = 1 + n(Math.cos(a) * 2 + y * 0.12, Math.sin(a) * 2 - y * 0.1) * 0.22 + n(a * 4, y * 0.4) * 0.08; p.setXYZ(i, x * k, y + n(x * 0.2, z * 0.2) * 1.2 * (y < -1 ? 1 : 0), z * k); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, MAT.rock(tint, 5)); m.castShadow = true; m.receiveShadow = true;
  return m;
}

/* One floating country: a textured terrain cap dressed in its own landscape. */
function makeIsland(biome, size, seed) {
  const X = REAL[biome], B = BIOMES[biome];
  const g = new THREE.Group();
  const n = makeNoise2D(seed), n2 = makeNoise2D(seed + 7);
  const lagoon = biome === 'lagoon';
  const H = (x, z) => {
    const d = Math.hypot(x, z) / size;
    let h = 0.8 + fbm(n, x * 0.12, z * 0.12, 3) * 0.9 - smooth(0.86, 1.0, d) * 1.2;
    if (lagoon) h -= smooth(0.55, 0.2, Math.hypot(x - size * 0.3, z - size * 0.25) / size) * 1.6;
    return h;
  };
  // polar grid cap
  const rings = 26, segs = 112, pos = [], idx = [];
  pos.push(0, H(0, 0), 0);
  for (let r = 1; r <= rings; r++) for (let s = 0; s < segs; s++) { const a = (s / segs) * Math.PI * 2, rr = (r / rings) * size; const x = Math.cos(a) * rr, z = Math.sin(a) * rr; pos.push(x, H(x, z), z); }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
  for (let r = 1; r < rings; r++) for (let s = 0; s < segs; s++) { const a = 1 + (r - 1) * segs + s, b = 1 + (r - 1) * segs + ((s + 1) % segs), c = a + segs, d = b + segs; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const p = geo.attributes.position, nn = geo.attributes.normal, sp = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), h = p.getY(i), d = Math.hypot(x, z) / size; sp[i * 4] = lagoon ? smooth(0.6, 0.2, h) : smooth(0.1, 0.5, fbm(n2, x * 0.15, z * 0.15, 2)); if (biome === 'snow') sp[i * 4] *= 0.4; sp[i * 4 + 1] = smooth(0.14, 0.06, d) + (Math.abs(x) < 0.9 && z > 0 && d < 0.9 && !lagoon ? 0.8 : 0); sp[i * 4 + 2] = Math.max(smooth(0.3, 0.6, 1 - nn.getY(i)), smooth(0.9, 1.0, d)); }
  geo.setAttribute('splat', new THREE.BufferAttribute(sp, 4));
  const capMat = terrainMaterial({ ...X.layers, base: { ...X.layers.base, scale: (X.layers.base.scale || 4) * 0.7 } });
  const cap = new THREE.Mesh(geo, capMat); cap.receiveShadow = true; g.add(cap);
  g.add(islandUnderside(size * 1.0, size * 1.45, seed, X.layers.cliff.tint || '#a09a90'));
  g.userData.H = H;

  const R = rng(seed * 3);
  const spots = []; const ok = (x, z, r) => Math.hypot(x, z) < size - 2.5 && Math.hypot(x, z) > 3 && spots.every(([a, b, c]) => Math.hypot(x - a, z - b) > c + r);
  const place = (r) => { for (let k = 0; k < 40; k++) { const a = R() * 6.28, d = 3 + R() * (size - 5); const x = Math.cos(a) * d, z = Math.sin(a) * d; if (lagoon && Math.hypot(x - size * 0.3, z - size * 0.25) < size * 0.35) continue; if (ok(x, z, r)) { spots.push([x, z, r]); return [x, z]; } } return null; };
  // houses
  // Realms with their own architecture build it here too, so a country reads the same
  // from the College map as it does on the ground.
  const arch = hasRealmArch(realmByBiome(biome).key) ? realmByBiome(biome).key : null;
  for (let k = 0; k < 3; k++) {
    const s = place(2.4); if (!s) continue;
    const opts = { W: 4, D: k === 1 ? 6 : 4, floors: k === 0 ? 2 : 1, F: k === 0 ? 2 : 1, theme: biome, seed: seed + k };
    const h = arch ? realmBuilding(arch, opts) : kitHouse(opts);
    h.group.scale.setScalar(0.4);
    h.group.position.set(s[0], H(s[0], s[1]) - 0.1, s[1]);
    h.group.rotation.y = Math.atan2(-s[0], -s[1]); g.add(h.group);
  }
  if (B.keep) { const s = [3.5, -4.5]; spots.push([3.5, -4.5, 5]); const k = realKeep(); k.group.scale.setScalar(0.42); k.group.position.set(s[0], H(s[0], s[1]) - 0.2, s[1]); g.add(k.group); }
  if (B.mesas) for (let k = 0; k < 3; k++) { const s = place(2.5); if (!s) continue; const m = realMesa(seed + k, 2.2, 4 + k * 1.5, '#d8946a'); m.mesh.position.set(s[0], H(s[0], s[1]) - 0.3, s[1]); g.add(m.mesh); }
  // Cognara's island is crowned by crystal spires, not snow peaks — the realm stopped
  // being a snowfield when it became the Cognitive Citadel.
  if (biome === 'snow') {
    const realm = realmByBiome(biome);
    const crystalMat = new THREE.MeshStandardMaterial({ color: realm.palette.deep, emissive: realm.palette.primary, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.1, flatShading: true });
    for (let k = 0; k < 3; k++) {
      const s = [-5 + k * 4.5, -size * 0.55 + (k % 2) * 1.5]; spots.push([s[0], s[1], 4]);
      const hh = 8 + k * 2.6;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5 + k * 0.4, hh, 6), crystalMat);
      spire.position.set(s[0], H(s[0], s[1]) + hh / 2 - 0.4, s[1]);
      spire.rotation.z = (k - 1) * 0.07; spire.castShadow = true; g.add(spire);
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.5),
        new THREE.MeshStandardMaterial({ color: realm.palette.glow, emissive: realm.palette.glow, emissiveIntensity: 1.2 }));
      tip.position.set(s[0], H(s[0], s[1]) + hh, s[1]); g.add(tip);
    }
  }
  if (lagoon) { const w = new THREE.Mesh(new THREE.CircleGeometry(size * 0.36, 48), new THREE.MeshPhysicalMaterial({ color: '#1a8a98', roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.86 })); w.rotation.x = -Math.PI / 2; w.position.set(size * 0.3, 0.05, size * 0.25); g.add(w); }
  // trees
  const items = []; for (let k = 0; k < 26; k++) { const s = place(1.2); if (!s) continue; items.push({ x: s[0], y: H(s[0], s[1]) - 0.1, z: s[1], ry: R() * 6, s: 0.8 + R() * 0.4 }); }
  if (X.palms) g.add(palmInstances([palmGeometry(seed, 4.2), palmGeometry(seed + 1, 5)], items));
  else { const kinds = THEMES[biome].trees; const per = kinds.map(() => []); items.forEach((it, i) => per[i % kinds.length].push({ ...it, s: it.s * (kinds[i % kinds.length].startsWith('Twisted') ? 0.26 : kinds[i % kinds.length].startsWith('Dead') ? 0.24 : 0.5) })); kinds.forEach((kind, k) => g.add(scatter(kind, per[k], biome))); }
  if (X.cactus) { const cg = cactusGeometry(seed); const cm = new THREE.MeshStandardMaterial({ color: '#58784a', roughness: 0.75 }); for (let k = 0; k < 6; k++) { const s = place(0.8); if (!s) continue; const c = new THREE.Mesh(cg, cm); c.scale.setScalar(0.55); c.position.set(s[0], H(s[0], s[1]) - 0.1, s[1]); c.castShadow = true; g.add(c); } }
  if (B.bigTree) g.add(scatter('TwistedTree_2', [{ x: -3, y: H(-3, -4) - 0.2, z: -4, ry: 0, s: 0.55 }], biome));
  // Clumped ground cover so the islands read as lush from the map camera rather than
  // as bare caps with trees stuck in them. Small counts — six of these are on screen
  // at once, and they are only ever seen from a distance.
  if (biome !== 'snow' && biome !== 'desert') {
    const COVER = ['Grass_Common_Short', 'Clover_1', 'Bush_Common', 'Fern_1'];
    const lists = COVER.map(() => []);
    clusterPoints({ rand: R, clumps: 8, per: [3, 6], spread: 1.6, inner: 3, outer: size - 3,
      accept: (x, z) => Math.hypot(x, z) < size - 2.2 && !(lagoon && Math.hypot(x - size * 0.3, z - size * 0.25) < size * 0.35) })
      .forEach((p, i) => { const k = i % COVER.length; lists[k].push({ x: p.x, y: H(p.x, p.z) - 0.05, z: p.z, ry: R() * 6, s: (/Bush/.test(COVER[k]) ? 0.3 : 0.22) * (0.7 + R() * 0.5) }); });
    COVER.forEach((n, k) => g.add(scatter(n, lists[k], biome, { shadow: false })));
  }
  return g;
}
