import * as THREE from 'three';

/* Does the skirt ever go through the legs?

   "It looked fine in the screenshots I took" is not an answer, so this measures it:
   drive the character through every clip in the animation library a frame at a
   time and, on each frame, check every simulated garment vertex against the leg
   capsules. Anything inside one is a garment passing through a leg.

   The capsules are the ones the cloth solver is itself solving against, and they
   sit just inside the leg mesh — the report prints the leg's own median radius
   profile beside them so the margin is visible. Fitting a capsule to the mesh and
   testing against that instead does not work: a thigh bone owns the hip and the
   buttock as well, so any radius wide enough to cover the leg also swallows a skirt
   that is correctly resting on the hip, and the test reports 90 mm of clipping
   through a garment that is fine.

   Run from the console on any ?lineup page:  await clipTest()                   */

// The radii are the ones buildHuman() solves against. The thigh capsules are
// trimmed harder here than in the solver (35% rather than 20%): above that the
// "thigh" is the hip, which a skirt is supposed to rest against, and counting it
// turns every pose into a false 90 mm.
const LIMBS = [
  { a: 'thigh_l', b: 'calf_l', r: 0.092, from: 0.35 },
  { a: 'calf_l', b: 'foot_l', r: 0.066, from: 0 },
  { a: 'thigh_r', b: 'calf_r', r: 0.092, from: 0.35 },
  { a: 'calf_r', b: 'foot_r', r: 0.066, from: 0 },
];
const SPEEDS = { idle: 0, walk: 1.4, jog: 3.3, sprint: 6.0 };
const BANDS = 6;

/** The leg mesh's own median radius per band, as a reference the capsules sit inside. */
function legProfile(legMesh, caps) {
  const v = new THREE.Vector3(), ab = new THREE.Vector3(), ap = new THREE.Vector3(), c = new THREE.Vector3();
  const buckets = caps.map(() => Array.from({ length: BANDS }, () => []));
  const names = legMesh.skeleton.bones.map((b) => b.name);
  const SI = legMesh.geometry.attributes.skinIndex, SW = legMesh.geometry.attributes.skinWeight;
  const OWNER = { thigh_l: 0, calf_l: 1, thigh_r: 2, calf_r: 3 };
  for (const i of new Set(legMesh.geometry.index.array)) {
    let best = -1, bw = 0;
    for (let k = 0; k < 4; k++) {
      const w = SW.getComponent(i, k), o = OWNER[names[SI.getComponent(i, k)]];
      if (o !== undefined && w > bw) { bw = w; best = o; }
    }
    if (best < 0) continue;
    legMesh.getVertexPosition(i, v); v.applyMatrix4(legMesh.matrixWorld);
    const cap = caps[best];
    ab.subVectors(cap.b, cap.a);
    const t = Math.max(0, Math.min(1, ap.subVectors(v, cap.a).dot(ab) / ab.lengthSq()));
    c.copy(cap.a).addScaledVector(ab, t);
    buckets[best][Math.min(BANDS - 1, Math.floor(t * BANDS))].push(v.distanceTo(c));
  }
  return buckets.map((limb) => limb.map((b) => {
    b.sort((x, y) => x - y); return Math.round((b[Math.floor(b.length * 0.5)] || 0) * 1000);
  }));
}

export function installClipTest(hs) {
  window.clipTest = async (index = 0, frames = 200, settle = 70) => {
    const h = hs[index];
    const anim = h.userData.anim;
    const B = new Map(); h.traverse((o) => { if (o.isBone) B.set(o.name, o); });
    if (!B.get('thigh_l')) return 'no legs on this character';

    let legMesh = null; const garments = [];
    h.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      // the garments are the only meshes on their own small skeleton
      if (o.skeleton.bones.length < 60) { garments.push(o); return; }
      if (Array.isArray(o.material) || !o.geometry.index) return;
      // the bare-leg cut is the body mesh covering thighs as well as shins — the
      // boots are all calf and foot and would otherwise win
      const names = o.skeleton.bones.map((b) => b.name);
      const SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight;
      const ids = [...new Set(o.geometry.index.array)];
      let leg = 0, thigh = 0;
      for (const i of ids) {
        let w = 0, best = '', bw = 0;
        for (let k = 0; k < 4; k++) {
          const n = names[SI.getComponent(i, k)], wk = SW.getComponent(i, k);
          if (/thigh|calf|foot|ball/.test(n)) w += wk;
          if (wk > bw) { bw = wk; best = n; }
        }
        if (w > 0.5) leg++;
        if (/^thigh_/.test(best)) thigh++;
      }
      if (leg / ids.length > 0.9 && thigh > 100 && (!legMesh || ids.length > legMesh.__ids)) {
        legMesh = o; o.__ids = ids.length;
      }
    });
    if (!garments.length) return 'no simulated garments on this character';

    h.updateMatrixWorld(true);
    garments.sort((a, b) => a.skeleton.bones[0].matrixWorld.elements[13] - b.skeleton.bones[0].matrixWorld.elements[13]);
    const cols = garments.length > 1 ? ['skirt', 'cape'] : ['cape'];

    const caps = LIMBS.map((L) => ({ ...L, a: new THREE.Vector3(), b: new THREE.Vector3() }));
    const place = () => LIMBS.forEach((L, i) => {
      caps[i].a.setFromMatrixPosition(B.get(L.a).matrixWorld);
      caps[i].b.setFromMatrixPosition(B.get(L.b).matrixWorld);
      if (L.from) caps[i].a.lerp(caps[i].b, L.from);
    });
    place();
    const profile = legMesh ? legProfile(legMesh, caps) : null;

    const v = new THREE.Vector3(), ab = new THREE.Vector3(), ap = new THREE.Vector3(), c = new THREE.Vector3();
    // two numbers per garment: the outer surface (what anyone can see) and the fold
    // valleys, which sit behind the fold in front of them and are reported separately
    const now = garments.map(() => [0, 0]);
    const measure = () => {
      place();
      now.forEach((x) => { x[0] = 0; x[1] = 0; });
      garments.forEach((g, gi) => {
        const n = g.geometry.attributes.position.count;
        const inset = g.geometry.userData.inset;
        for (let i = 0; i < n; i++) {
          g.getVertexPosition(i, v); v.applyMatrix4(g.matrixWorld);
          const slot = inset && inset[i] > 1e-4 ? 1 : 0;
          for (const cap of caps) {
            ab.subVectors(cap.b, cap.a);
            let t = ap.subVectors(v, cap.a).dot(ab) / ab.lengthSq();
            t = t < 0 ? 0 : t > 1 ? 1 : t;
            // a capsule's top end is a hemisphere bulging up into the hip; the thigh
            // does not have one, and the skirt sitting over it is not a clip
            if (cap.from && t < 0.02) continue;
            c.copy(cap.a).addScaledVector(ab, t);
            const d = cap.r - v.distanceTo(c);
            if (d > now[gi][slot]) now[gi][slot] = d;
          }
        }
      });
      return now;
    };

    const rows = [];
    for (const name of Object.keys(anim.lib)) {
      const speed = SPEEDS[name] ?? 0;
      const grounded = !/^jump(Loop|Start)$/.test(name);
      if (!(name in SPEEDS)) anim.play(name, frames / 60 + 2);
      h.position.set(h.position.x, 0, 0);
      const worst = garments.map(() => [0, 0]);
      for (let f = 0; f < frames; f++) {
        const dt = 1 / 60;
        if (speed) h.position.z += dt * speed;
        h.updateMatrixWorld(true);
        anim.update(dt, { speed, grounded });
        h.updateMatrixWorld(true);
        // the character is teleported back to the origin between clips, which whips
        // the cloth; only start measuring once that has damped out
        if (f <= settle) continue;
        const w = measure();
        for (let gi = 0; gi < worst.length; gi++) {
          worst[gi][0] = Math.max(worst[gi][0], w[gi][0]);
          worst[gi][1] = Math.max(worst[gi][1], w[gi][1]);
        }
      }
      const row = { clip: name, speed };
      const mm = (x) => +(x * 1000).toFixed(1);
      garments.forEach((g, gi) => {
        row[(cols[gi] || 'g' + gi) + '_mm'] = mm(worst[gi][0]);
        row[(cols[gi] || 'g' + gi) + 'Folds_mm'] = mm(worst[gi][1]);
      });
      row.worstSurface_mm = Math.max(...worst.map((x) => mm(x[0])));
      rows.push(row);
    }
    rows.sort((a, b) => b.worstSurface_mm - a.worstSurface_mm);
    console.table(rows);
    return {
      capsules: LIMBS.map((L) => `${L.a} r=${L.r * 1000}mm from ${L.from * 100}%`),
      legMedianRadius_mm: profile,
      worstSurface_mm: rows[0].worstSurface_mm,
      worstFold_mm: Math.max(...rows.map((r2) => Math.max(r2.skirtFolds_mm || 0, r2.capeFolds_mm || 0))),
      rows,
    };
  };
}
