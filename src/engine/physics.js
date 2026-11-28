import RAPIER from '@dimforge/rapier3d-compat';

// Physics facade. Uses Rapier (character controller, trimesh terrain, dynamic bodies);
// if WebAssembly is unavailable it falls back to a small 2D collision solver so the game still plays.
let rapierP;
const loadRapier = () => (rapierP ??= RAPIER.init().then(() => RAPIER).catch(() => null));

export async function createPhysics() {
  const R = await loadRapier();
  return R ? new RapierPhysics(R) : new SimplePhysics();
}

class RapierPhysics {
  constructor(R) {
    this.R = R; this.kind = 'rapier';
    this.world = new R.World({ x: 0, y: -22, z: 0 });
    this.dyn = [];
  }
  addTerrain(terrain, step = 2) {
    const { seg, size } = terrain, half = size / 2, n = Math.floor(seg / step) + 1, d = (size / seg) * step;
    const v = new Float32Array(n * n * 3), idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -half + i * d, z = -half + j * d;
      v.set([x, terrain.heightAt(x, z), z], (j * n + i) * 3);
    }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c = a + n, e = c + 1;
      idx.push(a, c, b, b, c, e);
    }
    this.world.createCollider(this.R.ColliderDesc.trimesh(v, new Uint32Array(idx)));
    this.terrain = terrain;
  }
  addCylinder(x, y, z, r, hh) { this.world.createCollider(this.R.ColliderDesc.cylinder(hh, r).setTranslation(x, y + hh, z)); }
  addBox(x, y, z, hx, hy, hz, rotY = 0) {
    const q = { x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) };
    this.world.createCollider(this.R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y + hy, z).setRotation(q));
  }
  addBall(pos, r, vel = { x: 0, y: 0, z: 0 }, { restitution = 0.35, density = 1 } = {}) {
    const b = this.world.createRigidBody(this.R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setLinvel(vel.x, vel.y, vel.z).setAngularDamping(0.6).setLinearDamping(0.2));
    this.world.createCollider(this.R.ColliderDesc.ball(r).setRestitution(restitution).setDensity(density).setFriction(0.8), b);
    const h = { body: b, position: () => b.translation(), rotation: () => b.rotation(), impulse: (i) => b.applyImpulse(i, true), remove: () => this.world.removeRigidBody(b) };
    this.dyn.push(h); return h;
  }
  createCharacter(pos, radius = 0.38, half = 0.5) {
    const R = this.R;
    const body = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, pos.y + half + radius + 0.05, pos.z));
    const col = this.world.createCollider(R.ColliderDesc.capsule(half, radius), body);
    const ctl = this.world.createCharacterController(0.02);
    ctl.enableAutostep(0.45, 0.2, true); ctl.enableSnapToGround(0.5);
    ctl.setMaxSlopeClimbAngle((50 * Math.PI) / 180); ctl.setApplyImpulsesToDynamicBodies(true);
    ctl.setCharacterMass(60);
    const off = half + radius;
    return {
      move(d) {
        ctl.computeColliderMovement(col, d);
        const m = ctl.computedMovement(), t = body.translation();
        const nx = t.x + m.x, ny = t.y + m.y, nz = t.z + m.z;
        body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
        return { x: nx, y: ny - off, z: nz, grounded: ctl.computedGrounded() };
      },
      teleport(p) { body.setTranslation({ x: p.x, y: p.y + off + 0.05, z: p.z }, true); },
    };
  }
  step(dt) { this.world.timestep = Math.max(1 / 120, dt); this.world.step(); }
  dispose() { this.world.free(); }
}

class SimplePhysics {
  constructor() { this.kind = 'simple'; this.circles = []; this.boxes = []; this.dyn = []; }
  addTerrain(t) { this.terrain = t; }
  addCylinder(x, y, z, r) { this.circles.push([x, z, r]); }
  addBox(x, y, z, hx, hy, hz, rotY = 0) { this.boxes.push([x, z, hx, hz, rotY]); }
  addBall(pos, r, vel = { x: 0, y: 0, z: 0 }) {
    const p = { ...pos }, v = { ...vel }, h = {
      position: () => p, rotation: () => ({ x: 0, y: 0, z: 0, w: 1 }), impulse: (i) => { v.x += i.x; v.y += i.y; v.z += i.z; }, remove: () => (h.dead = true),
      step: (dt) => {
        v.y -= 22 * dt; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
        const g = (this.terrain?.heightAt(p.x, p.z) ?? 0) + r;
        if (p.y < g) { p.y = g; v.y *= -0.35; v.x *= 0.9; v.z *= 0.9; }
      },
    };
    this.dyn.push(h); return h;
  }
  createCharacter(pos, radius = 0.38) {
    const p = { ...pos }, self = this;
    return {
      move(d) {
        p.x += d.x; p.z += d.z;
        for (const [cx, cz, r] of self.circles) {
          const dx = p.x - cx, dz = p.z - cz, dist = Math.hypot(dx, dz), min = r + radius;
          if (dist < min && dist > 1e-4) { p.x = cx + (dx / dist) * min; p.z = cz + (dz / dist) * min; }
        }
        for (const [bx, bz, hx, hz, ry] of self.boxes) {
          const c = Math.cos(-ry), s = Math.sin(-ry), lx = (p.x - bx) * c - (p.z - bz) * s, lz = (p.x - bx) * s + (p.z - bz) * c;
          const ex = hx + radius, ez = hz + radius;
          if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
            let nx = lx, nz = lz;
            if (ex - Math.abs(lx) < ez - Math.abs(lz)) nx = Math.sign(lx) * ex; else nz = Math.sign(lz) * ez;
            p.x = bx + nx * Math.cos(ry) - nz * Math.sin(ry); p.z = bz + nx * Math.sin(ry) + nz * Math.cos(ry);
          }
        }
        const g = self.terrain?.heightAt(p.x, p.z) ?? 0;
        p.y += d.y;
        let grounded = false;
        if (p.y <= g + 0.02) { p.y = g; grounded = true; }
        return { x: p.x, y: p.y, z: p.z, grounded };
      },
      teleport(q) { Object.assign(p, q); },
    };
  }
  step(dt) { this.dyn = this.dyn.filter((d) => !d.dead); this.dyn.forEach((d) => d.step(dt)); }
  dispose() {}
}
