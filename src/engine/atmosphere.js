import * as THREE from 'three';
import { rng } from './noise.js';

/* ==================================================================
   Light shafts ("god rays").

   Screen-space radial blur was the other option, but it needs the sun
   on screen to work and smears the whole frame when it is not. These
   are soft additive cards instead: cheap, always art-directable, and
   they read correctly when the camera is looking anywhere near the sun.

   Each card is a tall quad that billboards around Y only, so it keeps
   its vertical axis and stays a shaft rather than a sprite. The group
   tilts to lie along the sun direction, and the whole thing fades out
   as the camera turns away from the sun — shafts you can see from
   behind are the thing that makes this technique look fake.
   ================================================================== */

let shaftTex = null;
function shaftTexture() {
  if (shaftTex) return shaftTex;
  // Soft vertical gradient, feathered at both ends and across its width, drawn
  // procedurally — no image asset, so nothing to licence and nothing to fetch.
  const w = 64, h = 256, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    const along = Math.sin(Math.PI * Math.min(1, v * 1.15)) ** 1.5;   // fade at top and bottom
    for (let x = 0; x < w; x++) {
      const u = (x / (w - 1)) * 2 - 1;
      const across = Math.cos(u * Math.PI * 0.5) ** 2.2;              // feathered edges
      const a = Math.max(0, along * across) * 255;
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = a;
    }
  }
  g.putImageData(img, 0, 0);
  shaftTex = new THREE.CanvasTexture(c);
  shaftTex.colorSpace = THREE.SRGBColorSpace;
  return shaftTex;
}

/**
 * @param {object}  o
 * @param {THREE.Vector3} o.sunDir  direction toward the sun (normalised)
 * @param {string}  o.color
 * @param {number}  o.count   number of shafts
 * @param {number}  o.opacity peak opacity of one shaft
 * @param {number}  o.radius  how far the shafts spread around the group origin
 * @param {number}  o.height  shaft length
 */
export function lightShafts({ sunDir, color = '#ffd9a0', count = 7, opacity = 0.1, radius = 16, height = 22, seed = 3 } = {}) {
  const grp = new THREE.Group();
  const r = rng(seed);
  const mat = new THREE.MeshBasicMaterial({
    map: shaftTexture(), color: new THREE.Color(color),
    transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: true, side: THREE.DoubleSide, fog: false, toneMapped: false,
  });
  const cards = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = radius * (0.25 + r() * 0.75);
    const wq = 1.6 + r() * 3.0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wq, height * (0.6 + r() * 0.5)), mat);
    m.position.set(Math.cos(a) * d, height * 0.34, Math.sin(a) * d);
    m.renderOrder = 6;
    m.userData.phase = r() * Math.PI * 2;
    m.userData.baseX = m.position.x; m.userData.baseZ = m.position.z;
    grp.add(m); cards.push(m);
  }
  // Lean the shafts along the incoming sunlight.
  const tilt = Math.acos(Math.max(-1, Math.min(1, sunDir.y))) * 0.45;
  const azim = Math.atan2(sunDir.x, sunDir.z);
  grp.rotation.set(0, 0, 0);

  const toSun = sunDir.clone().normalize();
  const fwd = new THREE.Vector3(), flatSun = new THREE.Vector3(toSun.x, 0, toSun.z).normalize();
  grp.userData.tick = (t, camera, center) => {
    if (center) { grp.position.x = center.x; grp.position.z = center.z; }
    // Billboard each card around Y towards the camera, then lean it into the sun.
    camera.getWorldDirection(fwd);
    const facing = -fwd.dot(flatSun);                      // 1 when looking straight at the sun
    const vis = THREE.MathUtils.smoothstep(facing, 0.05, 0.85);
    mat.opacity = opacity * vis;
    grp.visible = vis > 0.04;
    if (!grp.visible) return;
    const yaw = Math.atan2(camera.position.x - grp.position.x, camera.position.z - grp.position.z);
    for (const m of cards) {
      m.rotation.set(0, yaw, 0);
      m.rotateX(tilt * Math.cos(azim - yaw));
      m.rotateZ(Math.sin(azim - yaw) * tilt * 0.6);
      // slow drift so the shafts breathe instead of sitting still
      m.position.x = m.userData.baseX + Math.sin(t * 0.09 + m.userData.phase) * 0.9;
      m.position.z = m.userData.baseZ + Math.cos(t * 0.07 + m.userData.phase) * 0.9;
    }
  };
  grp.userData.dispose = () => { mat.dispose(); cards.forEach((m) => m.geometry.dispose()); };
  return grp;
}
