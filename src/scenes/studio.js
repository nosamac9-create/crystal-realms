import * as THREE from 'three';
import gsap from 'gsap';
import { makeParticles } from '../engine/particles.js';
import { lightShafts } from '../engine/atmosphere.js';
import { makeNoise2D, fbm, smooth, rng } from '../engine/noise.js';
import { GLADE } from './biomes.js';
import { REALMS } from '../data/realms.js';
import { RealTerrain, terrainMaterial, makeSkyRig, makeGrass, makeFlowers, rockGeometries, rockInstances, rockMaterial, texturesReady, wind } from '../engine/nature.js';
import { MAT, lanterns } from '../art/buildings.js';
import { preloadHumans, buildHuman, playerDesign } from '../art/human.js';
import { makeGuide, guideDesign } from '../art/guides.js';
import { companionForMajor, preloadCompanions } from '../art/companion.js';
import { makeCrystal } from '../art/crystal.js';
import { disposeScene } from '../engine/renderer.js';
import { loadKits, scatter, clusterPoints } from '../engine/kit.js';
import { GFX, softShadow } from '../engine/quality.js';

/* A sunlit forest glade behind the start screen and the character setup:
   the explorer stands on an old stone dais at the edge of the college woods. */
// The low sun in the glade is strong enough to turn the Tutor Guide's ivory robe
// pure white, so the guide's own colours are toned down in this scene only.
function shadeForLowSun(guide) {
  guide.traverse((part) => {
    // the glowing gems keep their light
    if (!part.isMesh || part.material.emissive?.getHex() > 0) return;
    part.material = part.material.clone();
    part.material.color.multiplyScalar(0.42);
  });
}

// savedLook: the saved character to show on the title screen; setup starts from the plain uniform
export async function createStudio({ mode = 'title', body = 'm', major = 'se', savedLook = null, engine } = {}) {
  const X = GLADE;
  // every realm's uniform in both cuts, so switching realm in setup is instant
  const fits = {};
  for (const r of REALMS) for (const b of ['m', 'f']) fits[r.id + b] = playerDesign(b, r.id);
  const fitFor = (b, mj) => fits[mj + b] || fits['se' + b];
  await Promise.all([preloadHumans([...Object.values(fits), ...(savedLook ? [savedLook] : []), guideDesign('tutor')]), loadKits(), preloadCompanions()]);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 2400);
  scene.fog = new THREE.FogExp2('#a9b8ae', 0.012);
  const renderer = engine?.renderer || window.G?.engine?.renderer;
  const sky = makeSkyRig(renderer, scene, { ...X.sky, elevation: 14, azimuth: 300, clouds: 0.35 });
  scene.add(new THREE.HemisphereLight('#d8e4f0', '#4a5a2a', 0.35));
  const sun = new THREE.DirectionalLight('#ffe0b0', 3.4); const sd = sky.userData.sunDir.clone(); sd.y = Math.max(sd.y, 0.25); sd.normalize();
  sun.position.copy(sd).multiplyScalar(40); softShadow(sun, { radius: 3.5 });
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 120 }); scene.add(sun);

  // glade ground
  const n = makeNoise2D(41), n2 = makeNoise2D(9);
  const pathX = (z) => Math.sin(z * 0.08) * 2.5 - 1;
  const height = (x, z) => { const d = Math.hypot(x, z); return fbm(n, x * 0.05, z * 0.05, 3) * 1.6 * smooth(4, 14, d) + smooth(16, 40, d) * (4 + fbm(n2, x * 0.04, z * 0.04, 3) * 6); };
  const terrain = new RealTerrain({ size: 120, seg: 120, height, material: terrainMaterial(X.layers),
    splat: (o, x, z, h, slope) => { o[0] = smooth(0.1, 0.5, fbm(n2, x * 0.08, z * 0.08, 3)); o[1] = Math.max(smooth(3.2, 2.4, Math.hypot(x, z)), z < 0 ? smooth(1.6, 0.6, Math.abs(x - pathX(z))) * smooth(3, 4, -z) : 0); o[2] = smooth(0.32, 0.6, slope); o[3] = 0; } });
  scene.add(terrain.mesh);
  const H = (x, z) => terrain.heightAt(x, z);

  // stone dais
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.38, 40), MAT.stone('#c8c0b0')); dais.position.y = 0.12; dais.receiveShadow = dais.castShadow = true; scene.add(dais);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.1, 0.14, 40), MAT.stone('#aaa294')); step.position.y = 0.0; step.receiveShadow = true; scene.add(step);

  // trees ring the glade
  const R = rng(5); const items = [];
  for (let i = 0; i < 60 && items.length < 34; i++) { const a = R() * Math.PI * 2, d = 9 + R() * 26, x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 4 && Math.abs(x) < 9) continue; if (items.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) continue; items.push({ x, y: H(x, z) - 0.2, z, ry: R() * 6, s: 0.85 + R() * 0.3 }); }
  const kinds = ['CommonTree_1', 'CommonTree_3', 'TwistedTree_2', 'CommonTree_2']; const per = kinds.map(() => []); items.forEach((it, i) => per[i % kinds.length].push({ ...it, s: it.s * (kinds[i % kinds.length].startsWith('Twisted') ? 0.7 : 1.35) }));
  kinds.forEach((k, j) => scene.add(scatter(k, per[j], 'college')));
  const bush = clusterPoints({ rand: R, clumps: 9, per: [2, 4], spread: 1.8, inner: 5, outer: 17, accept: (x, z) => !(z > 3 && Math.abs(x) < 6) })
    .map((p) => ({ x: p.x, y: H(p.x, p.z) - 0.1, z: p.z, ry: R() * 6, s: 0.6 + (1 - p.t) * 0.4 + R() * 0.35 }));
  scene.add(scatter('Bush_Common_Flowers', bush.filter((_, i) => i % 2), 'college')); scene.add(scatter('Bush_Common', bush.filter((_, i) => !(i % 2)), 'college'));
  // layered ground cover in clumps, so the glade floor is busy rather than bare
  { const ok = (x, z) => !(z > 2 && Math.abs(x) < 5) && Math.hypot(x, z) > 2.4;
    const COVER = ['Fern_1', 'Grass_Common_Short', 'Grass_Common_Tall', 'Clover_1', 'Plant_1', 'Grass_Wispy_Tall', 'Mushroom_Laetiporus'];
    const lists = COVER.map(() => []);
    const scaleOf = (n) => (/Fern/.test(n) ? 0.34 : /Mushroom/.test(n) ? 0.6 : /Clover/.test(n) ? 0.5 : /Plant/.test(n) ? 0.38 : 0.5);
    clusterPoints({ rand: R, clumps: 22, per: [5, 12], spread: 2.4, inner: 3, outer: 20, accept: ok })
      .forEach((p, i) => { const k = i % COVER.length; lists[k].push({ x: p.x, y: H(p.x, p.z) - 0.05, z: p.z, ry: R() * 6, s: scaleOf(COVER[k]) * (0.7 + (1 - p.t) * 0.4 + R() * 0.3) }); });
    COVER.forEach((n, k) => scene.add(scatter(n, lists[k], 'college', { shadow: /Mushroom/.test(n) })));
  }
  // a fallen trunk at the glade edge, and pebbles along the path
  { scene.add(scatter('DeadTree_2', [{ x: -7.5, y: H(-7.5, 5.5) + 0.3, z: 5.5, rx: Math.PI / 2, ry: 1.1, s: 0.42 }], 'college'));
    const pb = [[], []];
    for (let z = 6; z > -16; z -= 0.9) { if (R() < 0.45) continue; const side = R() < 0.5 ? -1 : 1; const x = pathX(z) + side * (1.5 + R() * 1.2); pb[Math.floor(R() * 2)].push({ x, y: H(x, z) - 0.03, z, ry: R() * 6, rx: (R() - 0.5) * 0.3, s: 0.22 + R() * 0.35 }); }
    ['Pebble_Round_1', 'Pebble_Square_2'].forEach((n, k) => scene.add(scatter(n, pb[k], 'college', { shadow: false })));
  }
  const rocks = []; for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = 4 + R() * 14, x = Math.cos(a) * d, z = Math.sin(a) * d; if (z > 3 && Math.abs(x) < 5) continue; rocks.push({ x, y: H(x, z), z, ry: R() * 6, s: 0.4 + R() * 1.4, sy: 0.6 + R() * 0.3 }); }
  [0, 1, 2].forEach((k) => scene.add(scatter('Rock_Medium_' + (k + 1), rocks.filter((_, i) => i % 3 === k).map((r) => ({ ...r, s: r.s * 0.5 })), 'college', { tint: X.rockTint })));
  const gp = []; for (let i = 0; i < 9000; i++) { const a = R() * 6.28, d = 2.3 + Math.sqrt(R()) * 22, x = Math.cos(a) * d, z = Math.sin(a) * d; if (z < -3 && Math.abs(x - pathX(z)) < 1.3) continue; gp.push({ x, y: H(x, z) - 0.03, z, ry: R() * 6, s: 0.8 + R() * 0.6, v: R() }); }
  scene.add(await makeGrass(gp, { tint: X.grass.tint }));
  const fl = []; for (let i = 0; i < 240; i++) { const a = R() * 6.28, d = 2.6 + R() * 16, x = Math.cos(a) * d, z = Math.sin(a) * d; fl.push({ x, y: H(x, z) - 0.02, z, ry: R() * 6, s: 0.7 + R() * 0.5, k: [0, 2, 3][i % 3] }); }
  scene.add(makeFlowers(fl));
  scene.add(lanterns([{ x: -3.2, y: H(-3.2, -4), z: -4, ry: 0 }, { x: 2.6, y: H(2.6, -7), z: -7, ry: Math.PI }]));

  const crystal = makeCrystal(82, { scale: 1.25 }); crystal.position.set(-3.6, H(-3.6, -2.4), -2.4); scene.add(crystal);
  const parts = makeParticles({ kind: 'leaves', color: '#c88a3a', color2: '#a8582a', count: 160, box: [40, 18, 40], size: 0.35 }); scene.add(parts);
  const motes = makeParticles({ kind: 'fireflies', color: '#fff2c0', count: 90, box: [30, 8, 30], size: 0.22 }); scene.add(motes);
  const pollen = makeParticles({ kind: 'pollen', color: '#ffe9b8', color2: '#fff6dc', count: 150, box: [26, 10, 26], size: 0.15, seed: 21 }); scene.add(pollen);
  const mist = makeParticles({ kind: 'mist', color: '#bcd0bf', count: 55, box: [60, 4, 60], size: 4.0, seed: 33 }); scene.add(mist);
  const shafts = lightShafts({ sunDir: sd, color: '#ffd9a0', count: 5, opacity: 0.14, radius: 13, height: 17, seed: 4 }); scene.add(shafts);

  let shownBody = body, shownMajor = major;
  let hero = buildHuman({ design: savedLook || fitFor(body, major) }); hero.position.y = 0.31; scene.add(hero);
  const tutor = makeGuide('tutor'); tutor.position.set(3.2, H(3.2, -2.6), -2.6); tutor.rotation.y = -0.5; scene.add(tutor);
  shadeForLowSun(tutor);
  // on campus the companion is the player's own realm's animal
  let hint = companionForMajor(major); hint.scale.setScalar(1.4); scene.add(hint);
  await texturesReady();

  // camera framing: subject offset to one side so the panel has room
  const offX = mode === 'title' ? 2.0 : 1.7;
  camera.position.set(offX, 1.75, mode === 'title' ? 7.2 : 6.4);
  const look = new THREE.Vector3(offX, 1.25, 0);
  gsap.from(camera.position, { z: 16, y: 4, duration: 2.2, ease: 'power3.out' });
  let spin = 0, drag = 0;
  const stage = {
    scene, camera, exposure: 1.0, grade: { sat: 1.15, contrast: 1.07, vignette: 0.42 },
    setBody(b) { shownBody = b; this._rebuild(); hero.userData.anim.play('wave', 2.4); },
    /** The realm picker calls this so the uniform changes as you choose your house. */
    setRealm(mj) { if (mj === shownMajor) return; shownMajor = mj; this._rebuild(); hero.userData.anim.play('yes', 1.6); },
    _rebuild() {
      scene.remove(hero); hero = buildHuman({ design: fitFor(shownBody, shownMajor) }); hero.position.y = 0.31; hero.rotation.y = spin; scene.add(hero);
      scene.remove(hint); hint = companionForMajor(shownMajor); hint.scale.setScalar(1.4); scene.add(hint);
    },
    rotate(dx) { drag += dx * 0.01; },
    cheer() { hero.userData.anim.play('cheer', 2.6); },
    update(dt, t) {
      sky.userData.tick(t); wind.uTime.value = t;
      parts.userData.tick(t, new THREE.Vector3(0, 5, 0)); motes.userData.tick(t, new THREE.Vector3(0, 1.5, 0));
      pollen.userData.tick(t, new THREE.Vector3(0, 2.2, 0)); mist.userData.tick(t, new THREE.Vector3(0, 0.8, 0));
      shafts.userData.tick(t, camera, new THREE.Vector3(0, 0, 0));
      spin += drag; drag *= 0.85;
      if (mode === 'title') spin = Math.sin(t * 0.25) * 0.35 + 0.1;
      hero.rotation.y = spin;
      hero.userData.anim.update(dt, { speed: 0 });
      if (mode === 'title' && Math.floor(t) % 9 === 0 && !hero.userData.anim.oneShot && t % 1 < dt * 1.5) hero.userData.anim.play('wave', 2.6);
      crystal.userData.tick(t); tutor.userData.tick(t, dt);
      { const fly = hint.userData.flies;
        hint.position.set(0.95 + Math.cos(t * 0.9) * 0.5, (fly ? 1.95 : 0.31 + hint.userData.stand * hint.scale.y) + (fly ? Math.sin(t * 2) * 0.12 : 0), Math.sin(t * 0.9) * 0.6 - 0.3);
        hint.rotation.y = -t * 0.9 + Math.PI / 2; hint.userData.tick(t, 0.016, { speed: 0.8 }); }
      // portrait screens: centre the explorer in the upper half, above the bottom sheet
      if (innerHeight > innerWidth * 1.05 && mode !== 'title') { camera.position.x += (0 - camera.position.x) * Math.min(1, dt * 4); camera.position.z += (8.6 - camera.position.z) * Math.min(1, dt * 4); camera.lookAt(0, 0.35, 0); }
      else camera.lookAt(look);
    },
    dispose() { sky.userData.dispose?.(); disposeScene(scene); },
  };
  return stage;
}
