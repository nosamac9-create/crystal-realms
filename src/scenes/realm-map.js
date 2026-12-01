import * as THREE from 'three';
import gsap from 'gsap';
import { makeParticles } from '../engine/particles.js';
import { rng, makeNoise2D, fbm, smooth } from '../engine/noise.js';
import { BIOMES, REAL } from './biomes.js';
import { terrainMaterial, makeSkyRig, tex, texturesReady, wind } from '../engine/nature.js';
import { MAT } from '../art/buildings.js';
import { loadKits, scatter, clusterPoints, THEMES } from '../engine/kit.js';
import { disposeScene } from '../engine/renderer.js';
import { softShadow } from '../engine/quality.js';
import { islandUnderside } from './worldmap.js';
import { topicLandmark } from './topics.js';
import { companionForMajor } from '../art/companion.js';

/* ==================================================================
   One realm, close up.

   The College map shows six realms from far away; this is what you get
   when you fly into one. The realm's island fills the view and every
   course it owns (or shares) is an AREA on it — a plateau carrying a
   landmark built for that course's topic — joined by roads.

   The scene owns the 3D: terrain, areas, roads, hover highlight and
   picking. Names, course codes and progress chips are HTML labels
   driven by ui/screens.js, so the map stays readable on a tablet.
   ================================================================== */

export async function createRealmMap({ realm, major, areas, labelsEl, engine, onPick, onHover }) {
  await loadKits();
  labelsEl = labelsEl.appendChild(document.createElement('div'));
  const renderer = engine?.renderer || window.G?.engine?.renderer;
  const biome = major.biome, X = REAL[biome], B = BIOMES[biome];
  // The UI palette is tuned for text on dark panels, so its cream and soft tones blow
  // out under a map sun. Darken them for anything made of stone out here.
  const dim = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  const P = { ...realm.palette, cream: dim(realm.palette.cream, 0.58), soft: dim(realm.palette.soft, 0.7) };
  const low = engine?.quality === 'low';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 3000);
  scene.fog = new THREE.FogExp2(X.fog[0], X.fog[1] * 0.3);

  // The realm's own sky, but a map has to be legible before it is atmospheric: the sun
  // is lifted out of any dusk the realm keeps for its districts, and lit a stop brighter.
  const sky = makeSkyRig(renderer, scene, {
    ...X.sky, elevation: Math.max(22, X.sky.elevation), clouds: 0.3,
    exposure: (X.sky.exposure ?? 0.42) * 1.35, fogTone: (X.sky.fogTone ?? 0.92) * 1.1 });
  scene.add(new THREE.HemisphereLight(X.hemi[0], X.hemi[1], X.hemi[2] * 1.5));
  const sd = sky.userData.sunDir.clone(); sd.y = Math.max(0.55, sd.y); sd.normalize();
  const sun = new THREE.DirectionalLight(X.sun[0], X.sun[1] * 1.25);
  // a 2048 map is plenty from 100 m up, and the shadow pass is the realm map's
  // biggest single cost
  sun.position.copy(sd).multiplyScalar(140); softShadow(sun, { size: 2048, radius: 2, normalBias: 0.12 });
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 320 });
  scene.add(sun);

  /* ---------- the island ---------- */
  const SIZE = 58;
  const n1 = makeNoise2D(realm.id.charCodeAt(0) * 7 + 3), n2 = makeNoise2D(realm.id.charCodeAt(1) * 11 + 5);
  const H = (x, z) => {
    const d = Math.hypot(x, z) / SIZE;
    return 1.2 + fbm(n1, x * 0.045, z * 0.045, 3) * 2.4 - smooth(0.82, 1.0, d) * 3.4;
  };
  const island = new THREE.Group(); scene.add(island);
  {
    const rings = 34, segs = 128, pos = [], idx = [];
    pos.push(0, H(0, 0), 0);
    for (let r = 1; r <= rings; r++) for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2, rr = (r / rings) * SIZE;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      pos.push(x, H(x, z), z);
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + ((s + 1) % segs), 1 + s);
    for (let r = 1; r < rings; r++) for (let s = 0; s < segs; s++) {
      const a = 1 + (r - 1) * segs + s, b = 1 + (r - 1) * segs + ((s + 1) % segs);
      idx.push(a, b, a + segs, b, b + segs, a + segs);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const p = geo.attributes.position, nn = geo.attributes.normal, sp = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z) / SIZE;
      sp[i * 4] = smooth(0.1, 0.5, fbm(n2, x * 0.1, z * 0.1, 2));
      sp[i * 4 + 1] = smooth(0.2, 0.07, d);
      sp[i * 4 + 2] = Math.max(smooth(0.35, 0.65, 1 - nn.getY(i)), smooth(0.9, 1.0, d));
      sp[i * 4 + 3] = 0;
    }
    geo.setAttribute('splat', new THREE.BufferAttribute(sp, 4));
    const cap = new THREE.Mesh(geo, terrainMaterial(X.layers));
    cap.receiveShadow = true; island.add(cap);
    island.add(islandUnderside(SIZE, SIZE * 1.3, 17, X.layers.cliff.tint || '#8a8a90'));
  }

  /* ---------- where each area stands ---------- */
  const R = rng(realm.id.charCodeAt(0) * 31 + areas.length);
  const spots = areas.map((a, i) => {
    const t = areas.length === 1 ? 0 : i / areas.length;
    const ang = -Math.PI / 2 + t * Math.PI * 2;
    const rad = areas.length <= 2 ? 20 : 27 + (i % 2) * 5;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    return new THREE.Vector3(x, H(x, z), z);
  });

  /* ---------- roads between the areas ---------- */
  if (spots.length > 1) {
    const ring = spots.concat([spots[0]]);
    const curve = new THREE.CatmullRomCurve3(ring.map((v) => v.clone().setY(v.y + 0.12)), true, 'catmullrom', 0.4);
    const road = new THREE.Mesh(
      new THREE.TubeGeometry(curve, low ? 70 : 120, 1.5, 4, true),
      new THREE.MeshStandardMaterial({ color: P.cream, roughness: 0.9, metalness: 0 }));
    road.scale.y = 0.1; road.position.y = 0.16; road.receiveShadow = true;
    island.add(road);
    // a thread of realm light running the road, so the network reads at a glance
    const glow = new THREE.Mesh(
      new THREE.TubeGeometry(curve, low ? 70 : 120, 0.22, 4, true),
      new THREE.MeshBasicMaterial({ color: P.glow, transparent: true, opacity: 0.5, toneMapped: false }));
    glow.scale.y = 0.6; glow.position.y = 0.3; island.add(glow);
    // spurs to the centre, so the plaza is joined to every area and not just the ring
    for (const s of spots) {
      const mid = s.clone().multiplyScalar(0.5); mid.y = H(mid.x, mid.z) + 0.12;
      const spur = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, H(0, 0) + 0.12, 0), mid, s.clone().setY(s.y + 0.12)]);
      const m = new THREE.Mesh(new THREE.TubeGeometry(spur, low ? 16 : 28, 1.1, 4, false),
        new THREE.MeshStandardMaterial({ color: P.cream, roughness: 0.9 }));
      m.scale.y = 0.1; m.position.y = 0.14; m.receiveShadow = true; island.add(m);
    }
  }

  /* ---------- the realm seal at the centre ---------- */
  {
    const seal = new THREE.Group();
    const y0 = H(0, 0);
    for (let i = 0; i < 3; i++) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(9 - i * 2.2, 9.4 - i * 2.2, 0.5, 48),
        MAT.stone(i % 2 ? P.cream : '#d8d0c4'));
      disc.position.y = y0 + 0.25 + i * 0.45; disc.receiveShadow = true; seal.add(disc);
    }
    const mark = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.22, 8, 40),
      new THREE.MeshStandardMaterial({ color: P.primary, emissive: P.glow, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.3 }));
    mark.rotation.x = Math.PI / 2; mark.position.y = y0 + 1.6; seal.add(mark);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 0),
      new THREE.MeshStandardMaterial({ color: P.primary, emissive: P.glow, emissiveIntensity: 0.6, roughness: 0.25 }));
    core.position.y = y0 + 3.6; core.castShadow = true; seal.add(core);
    const light = new THREE.PointLight(P.glow, 18, 34, 2); light.position.y = y0 + 4; seal.add(light);
    island.add(seal);
    seal.userData.tick = (t) => { mark.rotation.z = t * 0.25; core.rotation.y = t * 0.5; core.position.y = y0 + 3.6 + Math.sin(t) * 0.25; };
  }

  /* ---------- one area per course ---------- */
  const pickables = [];
  const built = areas.map((area, i) => {
    const at = spots[i];
    const g = new THREE.Group(); g.position.copy(at); island.add(g);
    const locked = area.state === 'locked';

    // plateau: a stepped pad the landmark stands on
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 8.6, 1.1, 9), MAT.stone(locked ? '#6d6a66' : P.cream));
    pad.position.y = 0.3; pad.castShadow = pad.receiveShadow = true; g.add(pad);
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(7.0, 7.3, 0.5, 9), MAT.stone(locked ? '#7a766f' : dim(realm.palette.cream, 0.74)));
    lip.position.y = 1.05; lip.receiveShadow = true; g.add(lip);

    // the halo that lights up on hover, and marks state the rest of the time
    const halo = new THREE.Mesh(new THREE.TorusGeometry(9.0, 0.3, 8, 56),
      new THREE.MeshBasicMaterial({
        color: locked ? '#6b6b70' : area.state === 'progress' ? P.glow : P.accent,
        transparent: true, opacity: locked ? 0.25 : 0.5, toneMapped: false }));
    halo.rotation.x = Math.PI / 2; halo.position.y = 0.6; g.add(halo);

    // mastery arc: how much of the course is done, drawn as a filled segment of the halo
    let arc = null;
    if (area.mastery > 0) {
      arc = new THREE.Mesh(
        new THREE.TorusGeometry(9.0, 0.46, 8, 72, Math.PI * 2 * Math.min(1, area.mastery / 100)),
        new THREE.MeshBasicMaterial({ color: P.glow, transparent: true, opacity: 0.9, toneMapped: false }));
      arc.rotation.x = Math.PI / 2; arc.rotation.z = Math.PI / 2; arc.position.y = 0.62; g.add(arc);
    }

    // the landmark: built for this course's topic
    const mark = topicLandmark(area.id, { palette: P, seed: 100 + i * 13, locked });
    mark.position.y = 1.3; mark.scale.setScalar(1.25); g.add(mark);

    // a locked area is lit by nothing and fenced off
    if (locked) {
      mark.traverse((o) => { if (o.isMesh && o.material?.emissive) { o.material = o.material.clone(); o.material.emissiveIntensity *= 0.15; } });
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.8, 5), MAT.metal('#5a5a60'));
        post.position.set(Math.cos(a) * 8.0, 1.4, Math.sin(a) * 8.0); g.add(post);
      }
    } else {
      // a lit disc under the landmark rather than a real light: five extra point lights
      // re-shade every pixel of the island, and the landmarks already carry emissives
      const pool = new THREE.Mesh(new THREE.CircleGeometry(6.4, 20),
        new THREE.MeshBasicMaterial({ color: P.glow, transparent: true, opacity: 0.16,
          blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      pool.rotation.x = -Math.PI / 2; pool.position.y = 1.36; g.add(pool);
    }

    // invisible hit volume — picking never touches the landmark's own geometry
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.4, 20, 14), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 7; hit.userData.area = area.id; g.add(hit); pickables.push(hit);

    // HTML label: name, code and state
    const tag = document.createElement('div');
    tag.className = 'tag3d area' + (locked ? ' off' : '') + (area.mine ? '' : ' shared');
    tag.innerHTML = `<b>${area.name}</b><i>${area.code}${area.shared ? ' · shared' : ''}</i>`
      + `<span class="st">${area.stateLabel}</span>`;
    labelsEl.appendChild(tag);

    return { ...area, group: g, halo, arc, mark, tag, pos: at, baseY: at.y, hover: 0 };
  });

  /* ---------- light scatter so the island is not a bare cap ---------- */
  if (!low) {
    const TH = THEMES[biome];
    const trees = TH.trees.slice(0, 2);
    const lists = trees.map(() => []);
    const clear = (x, z) => Math.hypot(x, z) > 11 && Math.hypot(x, z) < SIZE - 6
      && spots.every((s) => Math.hypot(x - s.x, z - s.z) > 12);
    clusterPoints({ rand: R, clumps: 22, per: [4, 9], spread: 4.2, inner: 12, outer: SIZE - 7, accept: clear })
      .forEach((p, i) => {
        const k = i % trees.length;
        lists[k].push({ x: p.x, y: H(p.x, p.z) - 0.1, z: p.z, ry: R() * 6.28, s: (trees[k].startsWith('Dead') ? 0.45 : 0.75) * (0.7 + R() * 0.4) });
      });
    trees.forEach((t, k) => island.add(scatter(t, lists[k], biome, { shadow: false })));
  }

  const comp = companionForMajor(major.id); comp.scale.setScalar(4.5); scene.add(comp);
  const motes = makeParticles({ kind: 'fireflies', color: P.glow, count: low ? 40 : 80, box: [120, 30, 120], size: 0.5 });
  scene.add(motes);

  await texturesReady();

  /* ---------- camera ---------- */
  const look = new THREE.Vector3(0, 4, 0);
  let orbit = -Math.PI / 2, dist = 98, height = 46, autoSpin = true;
  camera.position.set(0, 180, 220);
  const settle = () => {
    camera.position.set(Math.sin(orbit) * dist, height, Math.cos(orbit) * dist);
    camera.lookAt(look);
  };
  const intro = gsap.fromTo(camera.position, { y: 200, z: 280 }, { y: height, z: dist, duration: 1.8, ease: 'power3.out' });

  /* ---------- picking, hover, drag-orbit, pinch zoom ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const canvas = renderer.domElement;
  let hovered = null, down = null, dragging = false, pinch = 0;

  const hitAt = (cx, cy) => {
    ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(pickables, false)[0];
  };
  const setHover = (id) => {
    if (hovered === id) return;
    hovered = id; canvas.style.cursor = id ? 'pointer' : '';
    onHover?.(id ? built.find((b) => b.id === id) : null);
  };
  const onDown = (e) => {
    down = { x: e.clientX, y: e.clientY, o: orbit, h: height }; dragging = false;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (down) {
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!dragging && Math.hypot(dx, dy) > 8) dragging = true;
      if (dragging) {
        autoSpin = false;
        orbit = down.o - dx * 0.006;
        height = Math.min(120, Math.max(26, down.h + dy * 0.28));
        settle();
      }
      return;
    }
    if (e.pointerType === 'mouse') setHover(hitAt(e.clientX, e.clientY)?.object.userData.area || null);
  };
  const onUp = (e) => {
    const wasDrag = dragging; const d = down; down = null; dragging = false;
    if (wasDrag || !d) return;
    const hit = hitAt(e.clientX, e.clientY);
    if (hit) { setHover(hit.object.userData.area); onPick?.(hit.object.userData.area); }
    else setHover(null);
  };
  const onWheel = (e) => { autoSpin = false; dist = Math.min(220, Math.max(60, dist + e.deltaY * 0.12)); settle(); e.preventDefault(); };
  const onTouch = (e) => {
    if (e.touches.length !== 2) { pinch = 0; return; }
    const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    if (pinch) { autoSpin = false; dist = Math.min(220, Math.max(60, dist * (pinch / d))); settle(); }
    pinch = d; e.preventDefault();
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', () => { down = null; dragging = false; });
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('touchmove', onTouch, { passive: false });
  canvas.addEventListener('touchend', () => { pinch = 0; });

  const tmp = new THREE.Vector3();
  const seal = island.children.find((c) => c.userData.tick);

  const stage = {
    scene, camera, areas: built, realm,
    exposure: (X.exposure ?? 1) * 1.08,
    grade: { ...X.grade, vignette: Math.min(0.34, X.grade.vignette) },
    /** Turn the map to face one area — the course list calls this on hover. */
    focus(id) {
      const b = built.find((x) => x.id === id); if (!b) return;
      autoSpin = false; intro.kill();
      setHover(id);
      const target = Math.atan2(b.pos.x, b.pos.z);
      // shortest way round, so hovering two neighbouring rows does not spin the island
      let d = ((target - orbit + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      const from = { o: orbit };
      gsap.to(from, { o: orbit + d, duration: 0.9, ease: 'power2.inOut', onUpdate: () => { orbit = from.o; settle(); } });
    },
    update(dt, t) {
      sky.userData.tick(t); wind.uTime.value = t; motes.userData.tick(t, new THREE.Vector3());
      seal?.userData.tick(t);
      { const a = t * 0.3;
        comp.position.set(Math.cos(a) * 17, H(0, 0) + 11 + Math.sin(t * 0.8) * 1.4, Math.sin(a) * 17);
        comp.rotation.y = -a + Math.PI / 2; comp.userData.tick(t, dt, { speed: 1.2 }); }
      for (const b of built) {
        const want = hovered === b.id ? 1 : 0;
        b.hover += (want - b.hover) * Math.min(1, dt * 8);
        b.group.position.y = b.baseY + b.hover * 1.1 + Math.sin(t * 0.6 + b.pos.x) * 0.12;
        b.halo.scale.setScalar(1 + b.hover * 0.09);
        b.halo.material.opacity = (b.state === 'locked' ? 0.25 : 0.5) + b.hover * 0.4;
        b.mark.rotation.y = t * 0.12;
        b.tag.classList.toggle('hot', hovered === b.id);
      }
      if (autoSpin && !gsap.isTweening(camera.position)) { orbit += dt * 0.035; settle(); }
      else if (!gsap.isTweening(camera.position)) camera.lookAt(look);
      else camera.lookAt(look);
      // labels
      const w = innerWidth, h = innerHeight;
      for (const b of built) {
        tmp.copy(b.group.position).add(island.position); tmp.y += 11;
        const d = tmp.distanceTo(camera.position); tmp.project(camera);
        const vis = tmp.z < 1;
        b.tag.style.display = vis ? '' : 'none';
        if (vis) b.tag.style.transform = `translate(-50%,-100%) translate(${(tmp.x * 0.5 + 0.5) * w}px,${(-tmp.y * 0.5 + 0.5) * h}px) scale(${Math.max(0.66, Math.min(0.95, 110 / d))})`;
      }
    },
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('touchmove', onTouch);
      canvas.style.cursor = '';
      labelsEl.remove(); sky.userData.dispose?.(); disposeScene(scene);
    },
  };
  settle();
  return stage;
}
