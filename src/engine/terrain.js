import * as THREE from 'three';

// Height-field terrain with per-face colours (low-poly look) and fast height lookups.
export class Terrain {
  constructor({ size = 180, seg = 120, height, color }) {
    this.size = size; this.seg = seg;
    const n = seg + 1, half = size / 2, step = size / seg;
    this.heights = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -half + i * step, z = -half + j * step;
      this.heights[j * n + i] = height(x, z);
    }
    // build non-indexed triangles so each face has a flat colour
    const pos = [], col = [];
    const c = new THREE.Color();
    const tri = (ax, az, bx, bz, cx, cz) => {
      const ha = this.at(ax, az), hb = this.at(bx, bz), hc = this.at(cx, cz);
      pos.push(ax, ha, az, bx, hb, bz, cx, hc, cz);
      const mx = (ax + bx + cx) / 3, mz = (az + bz + cz) / 3, mh = (ha + hb + hc) / 3;
      // slope from face normal
      const ux = bx - ax, uy = hb - ha, uz = bz - az, vx = cx - ax, vy = hc - ha, vz = cz - az;
      const ny = uz * vx - ux * vz, nl = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
      const slope = 1 - Math.abs(ny / nl);
      color(c, mx, mz, mh, slope);
      for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    };
    for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) {
      const x0 = -half + i * step, z0 = -half + j * step, x1 = x0 + step, z1 = z0 + step;
      if ((i + j) & 1) { tri(x0, z0, x0, z1, x1, z0); tri(x1, z0, x0, z1, x1, z1); }
      else { tri(x0, z0, x0, z1, x1, z1); tri(x0, z0, x1, z1, x1, z0); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 }));
    this.mesh.receiveShadow = true;
  }
  // grid-vertex height (exact at vertices)
  at(x, z) {
    const n = this.seg + 1, half = this.size / 2, step = this.size / this.seg;
    const i = Math.round((x + half) / step), j = Math.round((z + half) / step);
    return this.heights[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  }
  // bilinear height anywhere
  heightAt(x, z) {
    const n = this.seg + 1, half = this.size / 2, step = this.size / this.seg;
    const fx = Math.min(this.seg - 1e-4, Math.max(0, (x + half) / step)), fz = Math.min(this.seg - 1e-4, Math.max(0, (z + half) / step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const h = (a, b) => this.heights[b * n + a];
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
  }
}
