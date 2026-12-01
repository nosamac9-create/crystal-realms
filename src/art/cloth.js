import * as THREE from 'three';

/* ==================================================================
   Cloth — verlet strands driving a bone chain.

   The academy skirt and cape both need to hang, swing and get out of
   the legs' way, which a rigid cone attached to the pelvis cannot do.
   Both are built from the same thing: a row of short bone chains, each
   simulated as a verlet strand in world space, with the mesh skinned
   across them so the whole garment is still one draw call.

   Why verlet rather than per-vertex cloth: the state is two positions
   per joint, constraints are solved by projection (no solver, no
   stiffness tuning per garment), and collision is a point-vs-capsule
   push, which is what stops the skirt clipping the legs in every
   animation rather than just the ones we happened to test.
   ================================================================== */

const NEG_Y = /* @__PURE__ */ new THREE.Vector3(0, -1, 0);
const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _w = new THREE.Vector3();
const _t = new THREE.Vector3(), _ab = new THREE.Vector3(), _ap = new THREE.Vector3();
const _pq = new THREE.Quaternion(), _s = new THREE.Vector3(), _p3 = new THREE.Vector3();

/** Refresh matrixWorld along one branch only — a full character traversal per garment is too much. */
export function updateChain(obj) {
  const stack = [];
  for (let o = obj; o; o = o.parent) stack.push(o);
  for (let i = stack.length - 1; i >= 0; i--) {
    const o = stack[i];
    if (o.matrixAutoUpdate) o.updateMatrix();
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    else o.matrixWorld.copy(o.matrix);
  }
}

const _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _r0 = new THREE.Vector3();
const _q1 = new THREE.Vector3(), _q2 = new THREE.Vector3();
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Keep the whole link a→p out of a capsule, by moving p.
 *
 * Testing only the joints is not enough: two joints can both sit outside a capsule
 * while the cloth between them cuts straight through it, which is exactly how a
 * skirt ends up inside a thigh at the top of a stride. So this finds the closest
 * approach between the link and the capsule's axis and pushes p far enough that
 * the whole link clears. `out` biases the escape direction when the two are coincident.
 */
function pushSegment(a, p, c, out, limit, margin) {
  _d1.subVectors(p, a); _d2.subVectors(c.b, c.a); _r0.subVectors(a, c.a);
  const A = _d1.dot(_d1), E = _d2.dot(_d2);
  if (A < 1e-9 || E < 1e-9) return;
  const B = _d1.dot(_d2), C = _d1.dot(_r0), F = _d2.dot(_r0);
  const den = A * E - B * B;
  let s = den > 1e-9 ? clamp01((B * F - C * E) / den) : 0;
  const t = clamp01((B * s + F) / E);
  s = clamp01((B * t - C) / A);
  _q1.copy(a).addScaledVector(_d1, s);
  _q2.copy(c.a).addScaledVector(_d2, t);
  _d.subVectors(_q1, _q2);
  const d = _d.length();
  const r = c.r + margin;
  if (d >= r) return;
  if (d < 1e-5) _d.copy(out); else _d.multiplyScalar(1 / d);
  // p has to move further than the contact point does, by 1/s — capped, and the
  // whole correction limited, so a contact near the anchor cannot fling the hem
  const push = Math.min((r - d) / Math.max(s, 0.5), limit);
  p.addScaledVector(_d, push);
}

export class ClothRig {
  /**
   * @param {object} o
   *   count      how many strands
   *   links      joints per strand
   *   segLen     length of one link
   *   anchor(i)  -> Vector3, where strand i hangs from, in rig space
   *   dir(i, k)  -> Vector3, the rest direction of link k (need not be normalised)
   *   stiffness  how hard each joint is pulled back to its rest point (0..1 per iteration)
   *   damping    verlet velocity retention
   *   gravity    m/s^2, negative
   *   margin     extra clearance; set it to how far the mesh dips inside the strand
   *              line (a pleat valley), or the folds pass through what the strands clear
   */
  constructor({ count, links, segLen, anchor, dir, stiffness = 0.17, damping = 0.82, gravity = -9, margin = 0 }) {
    this.n = count; this.links = links; this.segLen = segLen;
    this.stiff = stiffness; this.damp = damping; this.g = gravity; this.margin = margin;
    this.root = new THREE.Bone(); this.root.name = 'cloth';
    this.bones = [this.root];
    this.chains = []; this.rest = [];
    for (let i = 0; i < count; i++) {
      // rest joint positions, rig space — the mesh is authored against these
      const pts = [anchor(i).clone()], dirs = [];
      for (let k = 0; k < links; k++) {
        const d = dir(i, k).clone().normalize();
        dirs.push(d);
        pts.push(pts[k].clone().addScaledVector(d, segLen));
      }
      this.rest.push(pts);
      // the matching bone chain: every bone points its own -Y down its link
      const chain = []; let parent = this.root; const pq = new THREE.Quaternion();
      for (let k = 0; k < links; k++) {
        const b = new THREE.Bone();
        b.position.copy(k === 0 ? pts[0] : new THREE.Vector3(0, -segLen, 0));
        b.quaternion.setFromUnitVectors(NEG_Y, dirs[k].clone().applyQuaternion(pq.clone().invert()));
        pq.multiply(b.quaternion);
        parent.add(b); parent = b; chain.push(b); this.bones.push(b);
      }
      this.chains.push(chain);
    }
    this.p = []; this.prev = [];
    for (let i = 0; i < count; i++) {
      this.p.push([]); this.prev.push([]);
      for (let k = 0; k < links; k++) { this.p[i].push(new THREE.Vector3()); this.prev[i].push(new THREE.Vector3()); }
    }
    this.warm = false;
    this._skip = new Int32Array(count);
  }

  /** The rest position of joint k (0 = the anchor) of strand i, in rig space. */
  restPoint(i, k) { return this.rest[i][k]; }

  /** Bind a mesh authored in rig space. Call once the rig is in the scene graph. */
  bind(mesh) {
    updateChain(this.root);
    this.root.traverse((b) => b !== this.root && updateChain(b));
    mesh.frustumCulled = false;
    mesh.bind(new THREE.Skeleton(this.bones), this.root.matrixWorld.clone());
    this.mesh = mesh;
    return mesh;
  }

  /** Drop every strand straight onto its rest pose (first frame, or after a teleport). */
  reset() { this.warm = false; }

  /**
   * @param {number} dt
   * @param {object} o  colliders: [{a, b, r}] world-space capsules; wind: Vector3 accel
   */
  update(dt, { colliders = null, wind = null } = {}) {
    updateChain(this.root);
    const M = this.root.matrixWorld;
    const step = Math.min(dt, 1 / 30);
    const dd = step * step;
    const gy = this.g * dd;
    const wx = wind ? wind.x * dd : 0, wy = wind ? wind.y * dd : 0, wz = wind ? wind.z * dd : 0;

    if (!this.warm) {
      for (let i = 0; i < this.n; i++) {
        for (let k = 0; k < this.links; k++) {
          this.p[i][k].copy(this.rest[i][k + 1]).applyMatrix4(M);
          this.prev[i][k].copy(this.p[i][k]);
        }
      }
      this.warm = true;
    } else {
      for (let i = 0; i < this.n; i++) {
        for (let k = 0; k < this.links; k++) {
          const p = this.p[i][k], q = this.prev[i][k];
          const vx = (p.x - q.x) * this.damp, vy = (p.y - q.y) * this.damp, vz = (p.z - q.z) * this.damp;
          q.copy(p);
          p.set(p.x + vx + wx, p.y + vy + gy + wy, p.z + vz + wz);
        }
      }
    }

    // A collider that already contains a strand's anchor can never be satisfied: the
    // solver pushes every frame, at full strength because the contact is right at the
    // top of the chain, and the garment thrashes. Drop those pairs instead.
    const skip = this._skip;
    if (colliders) {
      for (let i = 0; i < this.n; i++) {
        _a.copy(this.rest[i][0]).applyMatrix4(M);
        let m = 0;
        for (let c = 0; c < colliders.length; c++) {
          const cc = colliders[c];
          _ab.subVectors(cc.b, cc.a);
          const tt = Math.max(0, Math.min(1, _ap.subVectors(_a, cc.a).dot(_ab) / (_ab.lengthSq() || 1)));
          _t.copy(cc.a).addScaledVector(_ab, tt);
          if (_a.distanceTo(_t) < cc.r + this.margin) m |= 1 << c;
        }
        skip[i] = m;
      }
    }

    // projection: pull back toward rest, hold the link length, then leave the body alone
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < this.n; i++) {
        _a.copy(this.rest[i][0]).applyMatrix4(M);
        for (let k = 0; k < this.links; k++) {
          const p = this.p[i][k];
          _w.copy(this.rest[i][k + 1]).applyMatrix4(M);
          p.lerp(_w, this.stiff);
          _d.subVectors(p, _a);
          const len = _d.length() || 1e-6;
          p.copy(_a).addScaledVector(_d, this.segLen / len);
          if (colliders) {
            _p3.set(_w.x - _a.x, 0, _w.z - _a.z);          // outward, as a fallback direction
            if (_p3.lengthSq() < 1e-9) _p3.set(1, 0, 0); else _p3.normalize();
            for (let c = 0; c < colliders.length; c++) {
              if (skip[i] & (1 << c)) continue;
              pushSegment(_a, p, colliders[c], _p3, this.segLen * 0.4, this.margin);
            }
            // deliberately not re-shortened here: the next iteration restores the
            // length, and on the last one getting out of the leg has to win. The
            // bones are placed at exactly segLen regardless — only the direction
            // from this joint to the next is read back.
          }
          _a.copy(p);
        }
      }
    }

    // hand the solved joints back to the bones
    for (let i = 0; i < this.n; i++) {
      let parent = this.root;
      _a.copy(this.rest[i][0]).applyMatrix4(M);
      for (let k = 0; k < this.links; k++) {
        const b = this.chains[i][k], p = this.p[i][k];
        _d.subVectors(p, _a);
        const len = _d.length();
        if (len > 1e-6) {
          _d.multiplyScalar(1 / len);
          parent.matrixWorld.decompose(_s, _pq, _w);
          b.quaternion.setFromUnitVectors(NEG_Y, _d.applyQuaternion(_pq.invert()));
        }
        b.updateMatrix();
        b.matrixWorld.multiplyMatrices(parent.matrixWorld, b.matrix);
        _a.copy(p); parent = b;
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Skinning a grid across the strands                                   */
/* ------------------------------------------------------------------ */
/**
 * Build the garment mesh over a rig.
 *
 * Columns are sampled around (or along) the strands; `rings` are positions in link
 * space, so 0 is the waistband/yoke and `links` is the hem. Each vertex is weighted
 * to the bone whose link it sits on, softened toward the one above near a joint so
 * the garment creases instead of kinking.
 *
 * @param {ClothRig} rig
 * @param {object} o
 *   columns   [{ strand, blend, radial, lift }]  blend 0..1 mixes toward strand+1
 *   rings     link-space positions, ascending, first must be 0
 *   closed    wrap the last column back to the first
 *   color(col, ring, pos) -> THREE.Color | null   per-vertex colour
 */
export function skinPanel(rig, { columns, rings, closed = false, color = null }) {
  const nc = columns.length, nr = rings.length;
  const pos = [], idx = [], si = [], sw = [], col = [], inset = [];
  const mid = new THREE.Vector3(), axis = new THREE.Vector3();

  const jointAt = (strand, s) => {
    const j = Math.min(rig.links - 1, Math.max(0, Math.ceil(s - 1e-6) - 1));
    const f = s - j;
    const A = rig.restPoint(strand, j), B = rig.restPoint(strand, j + 1);
    return { j, f, v: new THREE.Vector3().lerpVectors(A, B, f) };
  };

  for (let ci = 0; ci < nc; ci++) {
    const C = columns[ci];
    const s1 = C.strand, s2 = (C.strand + 1) % rig.n, bl = C.blend || 0;
    for (let ri = 0; ri < nr; ri++) {
      const s = rings[ri];
      const A = jointAt(s1, s), B = bl > 0 ? jointAt(s2, s) : null;
      mid.copy(A.v); if (B) mid.lerp(B.v, bl);
      // radial: pleat depth, pushed in toward the body axis; lift: along the strand
      let dip = 0;
      if (C.radial) {
        axis.set(mid.x, 0, mid.z);
        dip = C.radial * (0.35 + 0.65 * (s / rig.links));
        if (axis.lengthSq() > 1e-8) mid.addScaledVector(axis.normalize(), dip);
      }
      inset.push(Math.abs(dip));
      if (C.lift) mid.y += C.lift;
      pos.push(mid.x, mid.y, mid.z);

      // weights: own link's bone, softened toward the previous bone near the joint
      const bone = (st, j) => 1 + st * rig.links + j;         // bone 0 is the rig root
      const wPrev = Math.max(0, Math.min(0.5, (0.34 - A.f) / 0.68));
      const prevOf = (st, j) => (j === 0 ? 0 : bone(st, j - 1));
      const list = [];
      if (ri === 0) list.push([0, 1]);                         // the waistband never moves
      else {
        list.push([bone(s1, A.j), (1 - bl) * (1 - wPrev)], [prevOf(s1, A.j), (1 - bl) * wPrev]);
        if (bl > 0) list.push([bone(s2, A.j), bl * (1 - wPrev)], [prevOf(s2, A.j), bl * wPrev]);
      }
      const four = list.concat([[0, 0], [0, 0], [0, 0], [0, 0]]).slice(0, 4);
      const tot = four.reduce((a, b) => a + b[1], 0) || 1;
      si.push(four[0][0], four[1][0], four[2][0], four[3][0]);
      sw.push(four[0][1] / tot, four[1][1] / tot, four[2][1] / tot, four[3][1] / tot);
      if (color) {
        const c = color(ci, ri, s) || new THREE.Color(1, 1, 1);
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const lastCol = closed ? nc : nc - 1;
  for (let ci = 0; ci < lastCol; ci++) {
    const a = ci * nr, b = ((ci + 1) % nc) * nr;
    for (let ri = 0; ri < nr - 1; ri++) {
      idx.push(a + ri, b + ri, b + ri + 1, a + ri, b + ri + 1, a + ri + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  if (color) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // how far each vertex sits inside the strand line, for the clipping test: a fold
  // valley is behind the fold in front of it, so it is not the visible surface
  geo.userData.inset = Float32Array.from(inset);
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Both garments wrap the body, so "outside" is away from the vertical axis. Which
  // way the quads wind depends on which way the columns run, so check and flip
  // rather than hand-order every caller's layout.
  const nrm = geo.attributes.normal; let facing = 0;
  for (let i = 0; i < nrm.count; i++) {
    const px = pos[i * 3], pz = pos[i * 3 + 2];
    facing += nrm.getX(i) * px + nrm.getZ(i) * pz;
  }
  if (facing < 0) {
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  return geo;
}
