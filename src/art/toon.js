import * as THREE from 'three';

// Shared cel-shading ramp + material cache for characters.
let ramp;
export function toonRamp() {
  if (ramp) return ramp;
  const data = new Uint8Array([90, 90, 90, 255, 160, 160, 160, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  ramp = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}
const cache = new Map();
export function toon(color, { emissive, ei = 0, transparent = false, opacity = 1, side } = {}) {
  const key = [color, emissive, ei, transparent, opacity, side].join('|');
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: toonRamp(), transparent, opacity });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = ei; }
  if (side) m.side = side;
  cache.set(key, m);
  return m;
}
export function flat(color, opts = {}) {
  const key = 'flat|' + color + JSON.stringify(opts);
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...opts });
  cache.set(key, m);
  return m;
}
export function shadowAll(obj, cast = true, receive = false) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return obj;
}
