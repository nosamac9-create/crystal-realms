import * as THREE from 'three';
import { realmByKey, realmById, realmByBiome } from '../data/realms.js';

/* ==================================================================
   Realm companions.

   The glowing wisp that used to follow the player is now the animal
   from their realm's emblem, as a spirit: faceted crystal lit from
   inside in the realm's glow colour. Cognara sends an owl, Aegis Hold
   a wolf, Forgehaven a dragon, Axiom a stag, Honeyvale a bee and
   Voltreach a spider.

   They are built here from primitives rather than shipped as meshes.
   Each one needs articulated parts the game drives every frame —
   beating wings, trotting legs, a thread the spider hangs from — and
   building the hierarchy in code gives those joints names for free,
   where a baked mesh would have to be cut apart again at load. It is
   also original geometry with no licence to verify and nothing extra
   to download. No AI generation anywhere in this file.

   makeCompanion(realmKey) returns a group with:
     userData.tick(t, dt, { speed, moving })  drive the animation
     userData.cheer()                         a short happy burst
   ================================================================== */

/* ------------------------------------------------------------------ */
/* Spirit materials                                                     */
/* ------------------------------------------------------------------ */
const matCache = new Map();
const cached = (k, make) => { if (!matCache.has(k)) matCache.set(k, make()); return matCache.get(k); };

/** The body: faceted, translucent, lit from within in the realm's glow. */
const crystal = (P, { deep = false } = {}) => cached(`c${P.glow}${deep}`, () => new THREE.MeshPhysicalMaterial({
  color: deep ? P.deep : P.primary,
  // glow enough to read as a spirit, not so much that the facets wash out — at 0.85
  // every animal came out as one bright blob with no silhouette inside it
  emissive: new THREE.Color(P.glow), emissiveIntensity: deep ? 0.18 : 0.34,
  roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1,
  transparent: true, opacity: 0.94, flatShading: true,
}));
/** Wings, webs and other thin membranes. */
const film = (P) => cached(`f${P.glow}`, () => new THREE.MeshBasicMaterial({
  color: P.glow, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending,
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
/* The six animals                                                      */
/* Each returns { parts }, and the behaviour table below animates them.  */
/* ------------------------------------------------------------------ */
const BUILD = {
  /** Cognara — an owl, round-bodied, wings beating in slow flight. */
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

  /** Aegis Hold — a wolf that trots beside the player. */
  wolf(g, P) {
    const body = crystal(P), deep = crystal(P, { deep: true }), sp = spark(P);
    const torso = put(g, new THREE.IcosahedronGeometry(0.115, 1), body, 0, 0, -0.02);
    torso.scale.set(0.78, 0.8, 1.6);          // lean, not round: a round torso reads as a pig
    put(g, new THREE.CylinderGeometry(0.05, 0.062, 0.14, 6), body, 0, 0.055, 0.14, [0.75, 0, 0]);  // neck
    const head = new THREE.Group(); head.position.set(0, 0.105, 0.21); g.add(head);
    put(head, new THREE.IcosahedronGeometry(0.058, 1), body).scale.set(0.9, 0.9, 1.1);
    put(head, new THREE.ConeGeometry(0.036, 0.16, 5), body, 0, -0.022, 0.1, [Math.PI / 2, 0, 0]);   // long muzzle
    for (const s of [-1, 1]) {
      put(head, new THREE.ConeGeometry(0.026, 0.08, 4), deep, s * 0.032, 0.058, -0.015, [-0.2, 0, s * 0.22]);
      put(head, new THREE.SphereGeometry(0.015, 8, 6), sp, s * 0.03, 0.012, 0.05);
    }
    const legs = pair(g, (p, s) => {
      p.position.set(s * 0.055, -0.055, 0);
      [0.12, -0.14].forEach((z, i) => {
        const l = new THREE.Group(); l.position.z = z; p.add(l);
        // a haunch joins the leg to the body; bare cylinders read as loose sticks
        put(l, new THREE.IcosahedronGeometry(0.042, 0), body, 0, 0.01, 0).scale.set(0.8, 1, 1.1);
        put(l, new THREE.CylinderGeometry(0.014, 0.01, 0.2, 5), deep, 0, -0.105, 0);
        l.userData.phase = (i + (s > 0 ? 1 : 0)) % 2;     // diagonal pairs, like a real trot
      });
    });
    const tail = put(g, new THREE.ConeGeometry(0.034, 0.2, 5), deep, 0, 0.02, -0.19, [-1.1, 0, 0]);
    return { head, legs, tail, kind: 'ground' };
  },

  /** Forgehaven — a small dragon, hovering on quick wingbeats. */
  dragon(g, P) {
    const body = crystal(P), deep = crystal(P, { deep: true }), sp = spark(P);
    const torso = put(g, new THREE.IcosahedronGeometry(0.13, 1), body, 0, 0, -0.01);
    torso.scale.set(0.9, 0.95, 1.35);
    put(g, new THREE.CylinderGeometry(0.038, 0.055, 0.14, 6), body, 0, 0.09, 0.12, [0.85, 0, 0]);   // neck
    const head = new THREE.Group(); head.position.set(0, 0.16, 0.19); g.add(head);
    put(head, new THREE.IcosahedronGeometry(0.062, 0), body).scale.set(0.9, 0.85, 1.35);
    put(head, new THREE.ConeGeometry(0.034, 0.1, 4), body, 0, -0.012, 0.085, [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) {
      put(head, new THREE.ConeGeometry(0.018, 0.09, 3), deep, s * 0.035, 0.06, -0.03, [-0.5, 0, s * 0.3]);  // horns
      put(head, new THREE.SphereGeometry(0.017, 8, 6), sp, s * 0.034, 0.012, 0.055);
    }
    // a crest of plates down the spine
    for (let i = 0; i < 5; i++) {
      put(g, new THREE.ConeGeometry(0.026 - i * 0.003, 0.07, 3), sp, 0, 0.1 - i * 0.012, 0.06 - i * 0.065, [0.2, 0, 0]);
    }
    const wings = pair(g, (p, s) => {
      p.position.set(s * 0.09, 0.07, -0.01);
      const w = put(p, wingGeo(0.34, 0.3), film(P), 0, 0.02, -0.02, [Math.PI / 2, 0, 0]);
      w.scale.x = s;
      for (let i = 0; i < 3; i++) {
        put(p, new THREE.CylinderGeometry(0.006, 0.004, 0.3, 4), deep, s * 0.16, 0.02 - i * 0.015, -0.02,
          [0, 0, -s * (Math.PI / 2 - 0.16 + i * 0.16)]);
      }
    });
    const tail = new THREE.Group(); tail.position.set(0, -0.01, -0.17); g.add(tail);
    put(tail, new THREE.ConeGeometry(0.045, 0.3, 5), deep, 0, 0, -0.13, [-Math.PI / 2, 0, 0]);
    put(tail, new THREE.ConeGeometry(0.05, 0.09, 3), sp, 0, 0.02, -0.3, [-Math.PI / 2, 0, 0]);
    return { head, wings, tail, kind: 'hover' };
  },

  /** Axiom — a stag, trotting, antlers lit like a constellation. */
  stag(g, P) {
    const body = crystal(P), deep = crystal(P, { deep: true }), sp = spark(P);
    const torso = put(g, new THREE.IcosahedronGeometry(0.125, 1), body, 0, 0.01, -0.02);
    torso.scale.set(0.7, 0.82, 1.5);
    const neck = put(g, new THREE.CylinderGeometry(0.045, 0.06, 0.16, 6), body, 0, 0.11, 0.12, [0.5, 0, 0]);
    const head = new THREE.Group(); head.position.set(0, 0.2, 0.19); g.add(head);
    put(head, new THREE.IcosahedronGeometry(0.058, 0), body).scale.set(0.85, 0.9, 1.35);
    put(head, new THREE.ConeGeometry(0.026, 0.065, 5), body, 0, -0.012, 0.06, [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) {
      put(head, new THREE.SphereGeometry(0.015, 8, 6), sp, s * 0.03, 0.01, 0.04);
      // antlers: a beam with three tines, each tipped with a star
      // the antlers read best at about two-thirds of head height; the first pass had
      // them three times taller than the skull and they floated free of it
      const beam = new THREE.Group(); beam.position.set(s * 0.024, 0.042, -0.012);
      beam.scale.setScalar(0.45); beam.rotation.x = -0.35; head.add(beam);
      put(beam, new THREE.CylinderGeometry(0.009, 0.013, 0.15, 5), body, s * 0.025, 0.075, -0.01, [0.2, 0, s * 0.3]);
      [[0.04, 0.1, -0.045], [0.06, 0.135, 0.0], [0.045, 0.155, 0.045]].forEach(([tx, ty, tz], i) => {
        put(beam, new THREE.CylinderGeometry(0.006, 0.008, 0.06 + i * 0.01, 5), body, s * tx, ty, tz, [0.3 - i * 0.3, 0, s * 0.85]);
        put(beam, new THREE.OctahedronGeometry(0.011), sp, s * (tx + 0.025), ty + 0.026, tz);
      });
    }
    const legs = pair(g, (p, s) => {
      p.position.set(s * 0.05, -0.055, 0);
      [0.11, -0.13].forEach((z, i) => {
        const l = new THREE.Group(); l.position.z = z; p.add(l);
        put(l, new THREE.IcosahedronGeometry(0.036, 0), body, 0, 0.008, 0).scale.set(0.8, 1, 1.1);
        put(l, new THREE.CylinderGeometry(0.012, 0.008, 0.2, 5), deep, 0, -0.105, 0);
        l.userData.phase = (i + (s > 0 ? 1 : 0)) % 2;
      });
    });
    const tail = put(g, new THREE.ConeGeometry(0.028, 0.08, 4), sp, 0, 0.05, -0.19, [-0.8, 0, 0]);
    return { head, legs, tail, neck, kind: 'ground' };
  },

  /** Honeyvale — a bee, hovering on a fast blur of wings. */
  bee(g, P) {
    const body = crystal(P), deep = crystal(P, { deep: true }), sp = spark(P);
    const abdomen = put(g, new THREE.IcosahedronGeometry(0.1, 1), body, 0, -0.01, -0.08);
    abdomen.scale.set(0.95, 0.95, 1.35);
    // banding: three rings of the deep tone round the abdomen
    for (let i = 0; i < 3; i++) {
      put(g, new THREE.TorusGeometry(0.086 - i * 0.013, 0.022, 5, 14), deep, 0, -0.01, -0.03 - i * 0.045, [0, 0, 0]);
    }
    put(g, new THREE.ConeGeometry(0.03, 0.08, 4), sp, 0, -0.01, -0.21, [-Math.PI / 2, 0, 0]);    // sting
    const thorax = put(g, new THREE.IcosahedronGeometry(0.075, 1), deep, 0, 0.015, 0.06);
    const head = new THREE.Group(); head.position.set(0, 0.025, 0.15); g.add(head);
    put(head, new THREE.IcosahedronGeometry(0.055, 0), body);
    for (const s of [-1, 1]) {
      put(head, new THREE.SphereGeometry(0.026, 8, 6), sp, s * 0.035, 0.008, 0.028);
      put(head, new THREE.CylinderGeometry(0.004, 0.003, 0.09, 4), sp, s * 0.025, 0.06, 0.02, [0.4, 0, s * 0.5]);
      put(head, new THREE.SphereGeometry(0.011, 6, 5), sp, s * 0.05, 0.1, 0.035);
    }
    const wings = pair(g, (p, s) => {
      p.position.set(s * 0.045, 0.07, 0.04);
      put(p, wingGeo(0.2, 0.13), film(P), 0, 0.01, -0.01, [Math.PI / 2 - 0.2, 0, 0]).scale.x = s;
      put(p, wingGeo(0.14, 0.1), film(P), 0, 0.0, -0.06, [Math.PI / 2 - 0.2, 0, 0]).scale.x = s;
    });
    return { head, wings, thorax, kind: 'fly', fast: true };
  },

  /** Voltreach — a spider that skitters, and drops on a lit thread when idle. */
  spider(g, P) {
    const body = crystal(P), deep = crystal(P, { deep: true }), sp = spark(P);
    const abdomen = put(g, new THREE.IcosahedronGeometry(0.1, 1), body, 0, 0, -0.07);
    abdomen.scale.set(1, 0.9, 1.15);
    const cephalo = put(g, new THREE.IcosahedronGeometry(0.065, 1), deep, 0, 0.005, 0.06);
    const head = new THREE.Group(); head.position.set(0, 0.015, 0.1); g.add(head);
    for (const s of [-1, 1]) {
      put(head, new THREE.SphereGeometry(0.018, 8, 6), sp, s * 0.028, 0.012, 0.03);
      put(head, new THREE.SphereGeometry(0.011, 6, 5), sp, s * 0.05, 0.0, 0.016);
    }
    // eight legs, four a side, each a two-segment knee
    const legs = pair(g, (p, s) => {
      p.position.set(s * 0.05, 0.0, 0.02);
      [0.09, 0.02, -0.05, -0.12].forEach((z, i) => {
        const l = new THREE.Group(); l.position.set(0, 0, z); p.add(l);
        const thigh = put(l, new THREE.CylinderGeometry(0.009, 0.007, 0.13, 4), deep, s * 0.055, 0.045, 0, [0, 0, -s * 1.0]);
        const shin = new THREE.Group(); shin.position.set(s * 0.105, 0.085, 0); l.add(shin);
        put(shin, new THREE.CylinderGeometry(0.007, 0.004, 0.14, 4), deep, s * 0.035, -0.06, 0, [0, 0, -s * 0.45]);
        l.userData.phase = (i % 2 + (s > 0 ? 1 : 0)) % 2;
        l.userData.spread = 1 + i * 0.12;
      });
    });
    // the thread it hangs from when it is not walking
    const thread = put(g, new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4), film(P), 0, 0.5, 0);
    thread.visible = false;
    return { head, legs, thread, abdomen, kind: 'skitter' };
  },
};

const ANIMAL = {
  cognara: 'owl', aegis: 'wolf', forgehaven: 'dragon',
  axiom: 'stag', honeyvale: 'bee', voltreach: 'spider',
};
export const companionAnimal = (realmKey) => ANIMAL[realmKey] || 'owl';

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
  const g = new THREE.Group();
  g.name = 'companion-' + realm.key;

  const inner = new THREE.Group(); g.add(inner);
  const parts = BUILD[companionAnimal(realm.key)](inner, P);
  g.userData.animal = companionAnimal(realm.key);
  // how far above the ground the group origin has to sit for the feet to land on it
  g.userData.stand = parts.kind === 'ground' ? 0.32 : 0;
  g.userData.flies = parts.kind !== 'ground';

  // the spirit haze and a soft light, so it reads as a spirit rather than a toy
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: P.glow, blending: THREE.AdditiveBlending,
    depthWrite: false, transparent: true, opacity: 0.5 }));
  halo.scale.setScalar(0.85); g.add(halo);
  const light = new THREE.PointLight(P.glow, 2.0, 4.5, 2); g.add(light);
  const motes = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: P.glow, blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true }));
    m.scale.setScalar(0.09); g.add(m);
    motes.push({ m, a: Math.random() * 6.28, r: 0.18 + Math.random() * 0.2, s: 0.5 + Math.random() });
  }

  let cheer = 0;
  /** A short happy burst: used when the player talks to someone or finishes a mission. */
  g.userData.cheer = (dur = 1.6) => { cheer = dur; };

  const kind = parts.kind;
  g.userData.tick = (t, dt = 0.016, state = {}) => {
    const speed = state.speed || 0;
    const moving = speed > 0.4;
    if (cheer > 0) cheer = Math.max(0, cheer - dt);
    const joy = cheer > 0 ? Math.min(1, cheer / 0.3) : 0;

    // --- the body's own carriage ---
    if (kind === 'fly' || kind === 'hover') {
      const beat = parts.fast ? 26 : (kind === 'hover' ? 9 : 5.5);
      const amp = (kind === 'hover' ? 0.5 : 0.75) + (moving ? 0.25 : 0) + joy * 0.5;
      parts.wings?.forEach((w) => {
        w.rotation.z = -w.userData.side * (Math.sin(t * beat) * amp + 0.18);
        w.rotation.x = Math.sin(t * beat + 1) * 0.12;
      });
      inner.position.y = Math.sin(t * (parts.fast ? 6 : 2.2)) * 0.035 + joy * 0.07;
      inner.rotation.x = moving ? 0.22 : 0.04 + Math.sin(t * 1.5) * 0.03;
      if (parts.tail) parts.tail.rotation.y = Math.sin(t * 2) * 0.18;
    } else if (kind === 'ground') {
      // a trot: diagonal pairs swing opposite, and the body bobs at twice leg rate
      const stride = moving ? 7.5 : 1.6;
      const swing = moving ? 0.6 : 0.07;
      parts.legs?.forEach((p) => p.children.forEach((l) => {
        l.rotation.x = Math.sin(t * stride + l.userData.phase * Math.PI) * swing;
      }));
      inner.position.y = (moving ? Math.abs(Math.sin(t * stride)) * 0.035 : Math.sin(t * 1.6) * 0.012) + joy * 0.12;
      inner.rotation.x = moving ? -0.06 : 0;
      if (parts.tail) { parts.tail.rotation.y = Math.sin(t * (moving ? 7 : 2.2)) * (0.25 + joy * 0.5); }
      if (parts.head) parts.head.rotation.x = Math.sin(t * 1.3) * 0.06 - joy * 0.3;
    } else if (kind === 'skitter') {
      // walking: eight legs in two alternating sets. Idle: hangs from a lit thread.
      const hang = !moving;
      const stride = moving ? 13 : 2.2;
      parts.legs?.forEach((p) => p.children.forEach((l) => {
        const s = Math.sin(t * stride + l.userData.phase * Math.PI);
        l.rotation.x = s * (moving ? 0.5 : 0.1) * l.userData.spread;
        l.rotation.z = (hang ? 0.25 : 0) + s * 0.08;
      }));
      if (parts.thread) {
        parts.thread.visible = hang;
        if (hang) {
          const drop = 0.34 + Math.sin(t * 1.1) * 0.1;
          inner.position.y = -drop;
          parts.thread.scale.y = Math.max(0.05, drop + 0.6);
          parts.thread.position.y = (drop + 0.6) / 2 - drop;
        } else inner.position.y = Math.sin(t * 9) * 0.02;
      }
      inner.rotation.z = Math.sin(t * 1.7) * 0.05;
    }

    // --- the spirit itself ---
    const pulse = 0.85 + Math.sin(t * 3.4) * 0.09 + joy * 0.35;
    halo.scale.setScalar(0.85 * pulse);
    halo.material.opacity = 0.42 + joy * 0.3;
    light.intensity = 1.8 * pulse;
    motes.forEach((o, i) => {
      const a = o.a + t * o.s * (1 + joy);
      o.m.position.set(Math.cos(a) * o.r, Math.sin(t * 2 + i) * 0.1, Math.sin(a) * o.r);
      o.m.material.opacity = (0.35 + Math.sin(t * 3 + i) * 0.3) * (1 + joy);
    });
    // the happy burst: a quick spin and a lift
    if (joy > 0) { g.rotation.y += dt * 7 * joy; inner.scale.setScalar(1 + joy * 0.14); }
    else inner.scale.setScalar(1);
  };
  return g;
}

/** The companion for a major id (the player's own realm). */
export const companionForMajor = (majorId) => makeCompanion(realmById(majorId).key);
/** The companion for a district's realm, by biome. */
export const companionForBiome = (biome) => makeCompanion(realmByBiome(biome).key);
