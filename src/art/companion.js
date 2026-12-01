import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { fetchGlb } from '../engine/gltfjson.js';
import { realmByKey, realmById, realmByBiome } from '../data/realms.js';

/* ==================================================================
   Realm companions.

   The animal from the player's realm emblem, following them as a
   crystal spirit: Cognara an owl, Aegis Hold a wolf, Forgehaven a
   dragon, Axiom a stag, Honeyvale a bee, Voltreach a spider.

   Five of the six are real rigged, animated models — Quaternius, CC0
   1.0, from Poly Pizza; every model page was checked for the licence,
   the animated flag and any mention of AI generation. See
   docs/THIRD_PARTY.md for the list. tools/build_pets.py trims each one
   to the three clips a companion needs and re-embeds the buffer as the
   .gltf.json form fetchGlb() rebuilds, because the strict CSP forbids
   fetching data: URLs.

   Our own work on top: the spirit treatment (crystal materials in the
   realm palette, glowing eyes and horns, crystal gorget and crest, a
   rune ring, rim light, glow trail and motes), the clip blending, and
   the owl below.

   The owl is the exception: there is no CC0 rigged owl on Poly Pizza,
   OpenGameArt or Quaternius — every one found is CC-BY. Rather than
   quietly downgrade Cognara, it keeps the code-built owl until a
   licensed model is chosen. No AI generation anywhere in this file.

   makeCompanion(realmKey) returns a group with:
     userData.tick(t, dt, { speed })  drive the animation
     userData.cheer()                 a short happy burst
   ================================================================== */

const BASE = (import.meta.env?.BASE_URL ?? './') + 'assets/pets/';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const loaded = new Map();
function pet(name) {
  if (!loaded.has(name)) loaded.set(name, fetchGlb(BASE + name + '.gltf.json').then((ab) => loader.parseAsync(ab, BASE)));
  return loaded.get(name);
}

/* ------------------------------------------------------------------ */
/* Spirit materials                                                     */
/* ------------------------------------------------------------------ */
const matCache = new Map();
const cached = (k, make) => { if (!matCache.has(k)) matCache.set(k, make()); return matCache.get(k); };

/** Rim light, so a dark spirit still reads against a dark district. */
function rimLit(mat, color, amount = 0.8) {
  const c = new THREE.Color(color);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = { value: c };
    sh.uniforms.uRimAmt = { value: amount };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim;\nuniform float uRimAmt;')
      .replace('#include <dithering_fragment>', `
        {
          float rim = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          gl_FragColor.rgb += uRim * pow(rim, 2.4) * uRimAmt;
        }
        #include <dithering_fragment>`);
  };
  mat.customProgramCacheKey = () => 'petRim' + c.getHexString() + amount;
  return mat;
}

/** The body: faceted, translucent, lit from within in the realm's glow. */
const crystal = (P, { deep = false } = {}) => cached(`c${P.glow}${deep}`, () => rimLit(new THREE.MeshPhysicalMaterial({
  color: deep ? P.deep : P.primary,
  // glow enough to read as a spirit, not so much that the facets wash out — at 0.85
  // every animal came out as one bright blob with no silhouette inside it
  emissive: new THREE.Color(P.glow), emissiveIntensity: deep ? 0.18 : 0.34,
  roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1,
  transparent: true, opacity: 0.94, flatShading: true,
}), P.glow, 0.5));
/** Wings, webs and other thin membranes. */
const film = (P) => cached(`f${P.glow}`, () => new THREE.MeshBasicMaterial({
  color: P.glow, transparent: true, opacity: 0.33, blending: THREE.AdditiveBlending,
  depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
}));
/** The brightest bits: eyes, the core, the tip of a thread. */
const spark = (P) => cached(`s${P.glow}`, () => new THREE.MeshBasicMaterial({ color: P.glow, toneMapped: false }));

/** A swept wing outline. A rectangle reads as a card however it is shaded. */
const wingGeo = (len, w) => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.quadraticCurveTo(len * 0.45, w * 0.62, len, w * 0.1);
  sh.quadraticCurveTo(len * 0.72, -w * 0.16, len * 0.42, -w * 0.3);
  sh.quadraticCurveTo(len * 0.18, -w * 0.36, 0, -w * 0.12);
  sh.closePath();
  return new THREE.ShapeGeometry(sh);
};

let glowTex;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,0.75)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** The rune band that turns under the spirit: glyphs drawn round a ring. */
let runeTex;
function runeTexture() {
  if (runeTex) return runeTex;
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d');
  x.translate(S / 2, S / 2);
  x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineJoin = 'round';
  const R = S * 0.42;
  x.lineWidth = 5; x.globalAlpha = 0.5;
  x.beginPath(); x.arc(0, 0, R * 1.06, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.arc(0, 0, R * 0.8, 0, Math.PI * 2); x.stroke();
  // twelve angular glyphs, each a short walk on a 3x3 grid — drawn, not a font
  x.globalAlpha = 1; x.lineWidth = 9;
  const STEPS = [[1, 0], [0, 1], [-1, 1], [1, 1], [0, -1], [1, -1]];
  for (let i = 0; i < 12; i++) {
    x.save();
    x.rotate((i / 12) * Math.PI * 2);
    x.translate(0, -R * 0.93);
    const u = S * 0.022;
    x.beginPath(); x.moveTo(-u, -u * 1.4);
    let px = -u, py = -u * 1.4;
    for (let k = 0; k < 3; k++) {
      const [dx, dy] = STEPS[(i * 5 + k * 3) % STEPS.length];
      px += dx * u; py += dy * u * 1.2;
      x.lineTo(px, py);
    }
    x.stroke();
    x.restore();
  }
  runeTex = new THREE.CanvasTexture(c);
  runeTex.colorSpace = THREE.SRGBColorSpace;
  return runeTex;
}

const put = (g, geo, mat, x = 0, y = 0, z = 0, rot = [0, 0, 0], s = 1) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rot[0], rot[1], rot[2]); m.scale.setScalar(s);
  g.add(m); return m;
};

/** A pair of mirrored sub-groups, so wings and legs can be driven together. */
function pair(parent, build) {
  return [-1, 1].map((s) => { const p = new THREE.Group(); p.userData.side = s; build(p, s); parent.add(p); return p; });
}

/* ------------------------------------------------------------------ */
/* Cognara's owl — the one animal with no CC0 rigged model             */
/* ------------------------------------------------------------------ */
const BUILD = {
  /** Round-bodied, ear tufts, big glowing eyes, wings beating in slow flight. */
  owl(g, P) {
    const body = crystal(P), sp = spark(P);
    put(g, new THREE.IcosahedronGeometry(0.125, 1), body, 0, -0.02, 0).scale.set(0.95, 1.1, 0.9);
    const head = new THREE.Group(); head.position.set(0, 0.14, 0.015); g.add(head);
    put(head, new THREE.IcosahedronGeometry(0.115, 1), body).scale.set(1.08, 1, 0.95);
    for (const s of [-1, 1]) {
      put(head, new THREE.SphereGeometry(0.034, 10, 8), sp, s * 0.05, 0.015, 0.088);
      put(head, new THREE.ConeGeometry(0.03, 0.075, 4), body, s * 0.07, 0.09, -0.01, [0, 0, -s * 0.34]);  // ear tufts
    }
    put(head, new THREE.ConeGeometry(0.02, 0.045, 4), sp, 0, -0.022, 0.105, [Math.PI / 2, 0, 0]);
    const wings = pair(g, (p, s) => {
      p.position.set(s * 0.1, 0.05, 0);
      for (let i = 0; i < 2; i++) {
        const f = put(p, wingGeo(0.3 - i * 0.07, 0.17), film(P), 0, -i * 0.03, -0.01 - i * 0.025, [Math.PI / 2, 0, 0]);
        f.scale.x = s;
      }
      put(p, new THREE.ConeGeometry(0.03, 0.26, 4), crystal(P, { deep: true }), s * 0.11, 0, 0, [0, 0, -s * Math.PI / 2]);
    });
    const tail = put(g, new THREE.ConeGeometry(0.07, 0.17, 4), crystal(P, { deep: true }), 0, -0.1, -0.1, [1.2, 0, 0]);
    return { head, wings, tail, kind: 'fly' };
  },
};

/* ------------------------------------------------------------------ */
/* The five CC0 models                                                  */
/* ------------------------------------------------------------------ */
/**
 * height — what the model is scaled to, so one group scale suits every realm
 * yaw    — the model's facing, turned so +Z is forward (what the follow code assumes)
 * clips  — our three roles against the pack's clip names
 */
const SPEC = {
  wolf: { height: 0.34, flies: false, yaw: Math.PI, clips: { idle: 'Idle', move: 'Walk', run: 'Gallop', happy: 'Gallop_Jump' } },
  stag: { height: 0.40, flies: false, yaw: Math.PI, clips: { idle: 'Idle', move: 'Walk', run: 'Gallop', happy: 'Gallop_Jump' } },
  spider: { height: 0.22, flies: false, yaw: Math.PI, clips: { idle: 'Spider_Idle', move: 'Spider_Walk', happy: 'Spider_Jump' } },
  dragon: { height: 0.34, flies: true, yaw: Math.PI, clips: { idle: 'Flying_Idle', move: 'Fast_Flying', happy: 'Yes' } },
  bee: { height: 0.26, flies: true, yaw: Math.PI, clips: { idle: 'Flying_Idle', move: 'Fast_Flying', happy: 'Yes' } },
};

const ANIMAL = {
  cognara: 'owl', aegis: 'wolf', forgehaven: 'dragon',
  axiom: 'stag', honeyvale: 'bee', voltreach: 'spider',
};
export const companionAnimal = (realmKey) => ANIMAL[realmKey] || 'owl';

/** Warm the models up before a scene starts, so nothing pops in. */
export function preloadCompanions(keys) {
  const want = [...new Set((keys || Object.keys(ANIMAL)).map(companionAnimal))].filter((a) => SPEC[a]);
  return Promise.all(want.map(pet));
}

/**
 * Re-shade a pack model as a realm spirit.
 *
 * The packs give every part a named material, which is enough to tell the roles
 * apart: horns and antlers become bright crystal, wings become film, eyes light
 * up. Everything else keeps its own light-or-dark reading — a wolf has a pale
 * belly and a dark back, and flattening both to one realm colour throws the
 * silhouette away — but is pulled most of the way to the realm palette.
 */
function spiritise(root, P) {
  const primary = new THREE.Color(P.primary), deep = new THREE.Color(P.deep), accent = new THREE.Color(P.accent);
  const lumOf = (m) => (m.color ? m.color.r * 0.3 + m.color.g * 0.6 + m.color.b * 0.1 : 0.5);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
    const src = o.material;
    const name = src.name || '';
    const lum = lumOf(src);
    let role = 'body';
    if (/wing/i.test(name)) role = 'film';
    else if (/white/i.test(name) && /eye/i.test(name)) role = 'glow';
    else if (/eye|pupil|nose/i.test(name)) role = 'dark';
    else if (/horn|antler|claw|teeth|tusk/i.test(name)) role = 'horn';
    else if (/light|secondary|accent|stripe/i.test(name)) role = 'accent';
    const key = `p${P.glow}${role}${name}${lum.toFixed(3)}`;
    o.material = cached(key, () => {
      if (role === 'film') return film(P);
      if (role === 'glow') return spark(P);
      if (role === 'dark') return new THREE.MeshStandardMaterial({ color: '#0B0E18', roughness: 0.35, metalness: 0.1 });
      // How realm-coloured and how lit a part is follows how pale it was in the pack.
      // A flat tint plus a flat emissive erased every animal's own light-and-dark: the
      // stag's base colours run from 0.007 to 0.33, and at one emissive for all of them
      // the whole thing came out a single sheet of gold with no antler, hoof or eye in
      // it. This way the antlers glow and the hooves stay dark, on any of the packs.
      const t = Math.min(1, lum * 2.2);
      const base = (src.color ? src.color.clone() : new THREE.Color('#888'))
        .lerp(role === 'accent' ? accent : primary, (role === 'horn' ? 0.5 : 0.3) + 0.45 * t)
        .lerp(deep, 0.25 * (1 - t))
        .multiplyScalar(0.45 + 0.9 * t);
      return rimLit(new THREE.MeshPhysicalMaterial({
        color: base, emissive: new THREE.Color(P.glow),
        emissiveIntensity: (role === 'horn' ? 0.2 : 0.06) + 0.45 * t,
        roughness: role === 'horn' ? 0.1 : 0.3, metalness: 0,
        clearcoat: 1, clearcoatRoughness: 0.12, flatShading: true,
      }), P.glow, role === 'horn' ? 1.0 : 0.65);
    });
  });
}

/**
 * Crystal armour: a gorget of shards at the neck, a crest down the back and a
 * pair on the head.
 *
 * The pieces hang off bones, and a bone's own scale in these packs runs to 40x,
 * so every size here is divided back out of the bone's world scale. `target` is
 * the companion's height in the scene, which is what the sizes are fractions of.
 */
function armour(root, P, target) {
  const by = (re) => { let f = null; root.traverse((o) => { if (!f && o.isBone && re.test(o.name)) f = o; }); return f; };
  const shard = new THREE.OctahedronGeometry(1, 0);
  const sc = new THREE.Vector3();
  const unit = (bone) => target / (sc.setFromMatrixScale(bone.matrixWorld).x || 1);
  const mat = cached(`a${P.glow}`, () => rimLit(new THREE.MeshPhysicalMaterial({
    color: P.primary, emissive: new THREE.Color(P.glow), emissiveIntensity: 0.55,
    roughness: 0.1, metalness: 0.2, clearcoat: 1, flatShading: true,
  }), P.glow, 1.1));

  const neck = by(/^(neck1?|thorax)$/i) || by(/neck/i);
  if (neck) {
    const u = unit(neck);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const s = put(neck, shard, mat, Math.cos(a) * u * 0.13, 0, Math.sin(a) * u * 0.13);
      s.scale.set(u * 0.045, u * (i % 2 ? 0.17 : 0.12), u * 0.045);
      s.rotation.z = Math.cos(a) * 0.8; s.rotation.x = -Math.sin(a) * 0.8;
    }
  }
  const back = by(/^(back|torso2|abdomen|body1)$/i) || by(/torso|body/i);
  if (back) {
    const u = unit(back);
    for (let i = 0; i < 3; i++) {
      const s = put(back, shard, mat, 0, u * 0.12, (i - 1) * u * 0.11);
      s.scale.set(u * 0.035, u * (0.15 - Math.abs(i - 1) * 0.05), u * 0.055);
    }
  }
  const head = by(/^head$/i);
  if (head) {
    const u = unit(head);
    for (const sd of [-1, 1]) {
      const s = put(head, shard, mat, sd * u * 0.075, u * 0.1, -u * 0.02);
      s.scale.set(u * 0.032, u * 0.12, u * 0.032);
      s.rotation.z = -sd * 0.45;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Behaviour                                                            */
/* ------------------------------------------------------------------ */
/**
 * The realm's companion spirit.
 * @param {string} realmKey  cognara | aegis | forgehaven | axiom | honeyvale | voltreach
 * @returns {THREE.Group} with userData.tick(t, dt, state) and userData.cheer()
 */
export function makeCompanion(realmKey) {
  const realm = realmByKey(realmKey);
  const P = realm.palette;
  const animal = companionAnimal(realm.key);
  const spec = SPEC[animal];
  const g = new THREE.Group();
  g.name = 'companion-' + realm.key;

  const inner = new THREE.Group(); g.add(inner);
  g.userData.animal = animal;
  // how far above the ground the group origin has to sit for the feet to land on it
  g.userData.stand = 0;
  g.userData.flies = spec ? spec.flies : true;

  let parts = null, mixer = null, act = null, body = null;
  if (!spec) {
    parts = BUILD[animal](inner, P);
    g.userData.stand = 0.32;
    g.userData.flies = true;
  } else {
    pet(animal).then((gltf) => {
      body = SkeletonUtils.clone(gltf.scene);
      body.rotation.y = spec.yaw;
      body.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(body);
      const k = spec.height / Math.max(1e-4, box.max.y - box.min.y);
      body.scale.setScalar(k);
      body.position.y = -box.min.y * k;            // stand the model on the origin
      // updated while body is still parentless, so a bone's matrixWorld carries
      // exactly the model's own scale and nothing the caller has done to the group
      body.updateMatrixWorld(true);
      spiritise(body, P);
      armour(body, P, spec.height);
      inner.add(body);
      mixer = new THREE.AnimationMixer(body);
      const find = (n) => gltf.animations.find((c) => c.name === n);
      act = {};
      for (const [role, name] of Object.entries(spec.clips)) {
        const clip = find(name);
        if (!clip) continue;
        const a = mixer.clipAction(clip);
        a.play(); a.setEffectiveWeight(role === 'idle' ? 1 : 0);
        act[role] = a;
      }
      if (act.happy) { act.happy.setLoop(THREE.LoopOnce); act.happy.clampWhenFinished = true; act.happy.stop(); }
    });
  }

  // the spirit haze and a soft light, so it reads as a spirit rather than a toy
  // The haze used to be a 0.85 sprite straight over the animal, which washed the
  // whole thing to one bright colour. It sits low and small now: a glow the spirit
  // stands in, not a filter over it.
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: P.glow, blending: THREE.AdditiveBlending,
    depthWrite: false, transparent: true, opacity: 0.22 }));
  halo.scale.setScalar(0.5); halo.position.y = 0.08; g.add(halo);
  const light = new THREE.PointLight(P.glow, 0.8, 3.2, 2); light.position.y = 0.2; g.add(light);

  // a rune band turning under the spirit
  const runes = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({
    map: runeTexture(), color: P.glow, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  runes.rotation.x = -Math.PI / 2; runes.position.y = 0.01; g.add(runes);

  const motes = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: P.glow, blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true }));
    m.scale.setScalar(0.09); g.add(m);
    motes.push({ m, a: Math.random() * 6.28, r: 0.18 + Math.random() * 0.2, s: 0.5 + Math.random() });
  }

  // the glow trail: sprites left at where the spirit has been. They live under g, so
  // each world sample is converted back through g's own position, yaw and scale
  // rather than by asking three.js to re-walk the graph every frame.
  const trailHost = new THREE.Group(); g.add(trailHost);
  const trail = [];
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: P.glow, blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true, opacity: 0 }));
    s.scale.setScalar(0.2); trailHost.add(s);
    trail.push({ s, w: new THREE.Vector3(), age: 9 });
  }
  let trailAt = 0, sinceDrop = 0;
  const tmp = new THREE.Vector3();

  let cheer = 0, speedSm = 0;
  /** A short happy burst: used when the player talks to someone or finishes a mission. */
  g.userData.cheer = (dur = 1.6) => {
    cheer = dur;
    if (act?.happy) { act.happy.reset(); act.happy.setEffectiveWeight(1); act.happy.play(); }
  };

  const kind = parts?.kind;
  g.userData.tick = (t, dt = 0.016, state = {}) => {
    // `__pets = false` from the console hides the companion's geometry, for A/B
    // profiling. The point light stays on: dropping a light changes the light count
    // every material in the scene is compiled against, and the recompile stall is
    // far bigger than anything being measured.
    const show = window.__pets !== false;
    if (inner.visible !== show) { inner.visible = show; halo.visible = show; runes.visible = show; trailHost.visible = show; motes.forEach((o) => (o.m.visible = show)); }
    if (!show) return;
    const speed = state.speed || 0;
    speedSm += (speed - speedSm) * Math.min(1, dt * 6);
    const moving = speedSm > 0.4;
    if (cheer > 0) cheer = Math.max(0, cheer - dt);
    const joy = cheer > 0 ? Math.min(1, cheer / 0.3) : 0;

    if (mixer) {
      // idle / walk / run blended by speed, with the happy clip laid over the top
      const run = Math.min(1, Math.max(0, (speedSm - 2.4) / 2.0));
      const walk = Math.min(1, Math.max(0, (speedSm - 0.35) / 0.9)) * (1 - run);
      const over = act.happy && act.happy.isRunning() ? 1 : 0;
      const base = 1 - over * 0.85;
      act.idle?.setEffectiveWeight((1 - walk - run) * base);
      act.move?.setEffectiveWeight(walk * base);
      act.run?.setEffectiveWeight(run * base);
      if (!act.run && act.move) act.move.setEffectiveTimeScale(1 + run * 0.8);
      if (act.happy) act.happy.setEffectiveWeight(over * 0.85);
      mixer.update(dt);
      inner.position.y = spec.flies ? 0.1 + Math.sin(t * 2.2) * 0.035 + joy * 0.07 : joy * 0.1;
      inner.rotation.z = Math.sin(t * 1.4) * 0.03;
    } else if (kind === 'fly') {
      const amp = 0.75 + (moving ? 0.25 : 0) + joy * 0.5;
      parts.wings?.forEach((w) => {
        w.rotation.z = -w.userData.side * (Math.sin(t * 5.5) * amp + 0.18);
        w.rotation.x = Math.sin(t * 5.5 + 1) * 0.12;
      });
      inner.position.y = Math.sin(t * 2.2) * 0.035 + joy * 0.07;
      inner.rotation.x = moving ? 0.22 : 0.04 + Math.sin(t * 1.5) * 0.03;
      if (parts.tail) parts.tail.rotation.y = Math.sin(t * 2) * 0.18;
    }

    // --- the spirit itself ---
    const pulse = 0.85 + Math.sin(t * 3.4) * 0.09 + joy * 0.35;
    halo.scale.setScalar(0.5 * pulse);
    halo.material.opacity = 0.2 + joy * 0.25;
    light.intensity = 0.8 * pulse;
    runes.rotation.z = t * 0.5;
    runes.material.opacity = (0.28 + Math.sin(t * 2.1) * 0.08 + joy * 0.4) * (g.userData.flies ? 0.7 : 1);
    runes.position.y = g.userData.flies ? -0.26 + Math.sin(t * 1.6) * 0.03 : 0.012;
    motes.forEach((o, i) => {
      const a = o.a + t * o.s * (1 + joy);
      o.m.position.set(Math.cos(a) * o.r, 0.12 + Math.sin(t * 2 + i) * 0.1, Math.sin(a) * o.r);
      o.m.material.opacity = (0.35 + Math.sin(t * 3 + i) * 0.3) * (1 + joy);
    });

    // --- the glow trail ---
    sinceDrop += dt;
    if (moving && sinceDrop > 0.045) {
      sinceDrop = 0;
      const slot = trail[trailAt++ % trail.length];
      slot.w.copy(g.position); slot.w.y += (g.userData.flies ? 0.1 : 0.14) * g.scale.y;
      slot.age = 0;
    }
    const cy = Math.cos(-g.rotation.y), sy = Math.sin(-g.rotation.y), inv = 1 / (g.scale.x || 1);
    for (const o of trail) {
      o.age += dt;
      const f = Math.max(0, 1 - o.age / 0.65);
      o.s.material.opacity = f * 0.45;
      o.s.visible = f > 0;
      if (!o.s.visible) continue;
      tmp.subVectors(o.w, g.position).multiplyScalar(inv);
      o.s.position.set(tmp.x * cy - tmp.z * sy, tmp.y, tmp.x * sy + tmp.z * cy);
      o.s.scale.setScalar(0.1 + (1 - f) * 0.22);
    }

    // the happy burst: a quick spin and a lift. The scene owns g.rotation.y (it
    // turns the companion to face where it is going), so the spin goes on `inner`.
    if (joy > 0) { inner.rotation.y += dt * 7 * joy; inner.scale.setScalar(1 + joy * 0.14); }
    else { inner.rotation.y *= 1 - Math.min(1, dt * 4); inner.scale.setScalar(1); }
  };
  return g;
}

/** The companion for a major id (the player's own realm). */
export const companionForMajor = (majorId) => makeCompanion(realmById(majorId).key);
/** The companion for a district's realm, by biome. */
export const companionForBiome = (biome) => makeCompanion(realmByBiome(biome).key);
