import * as THREE from 'three';
import { rng } from './noise.js';

// Gradient sky dome with a soft sun and optional stars.
export function makeSky({ top, horizon, bottom, sun = '#fff2c2', sunDir = [0.4, 0.25, -1], sunSize = 0.9, stars = 0 }) {
  const geo = new THREE.SphereGeometry(900, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(top) }, horizon: { value: new THREE.Color(horizon) }, bottom: { value: new THREE.Color(bottom) },
      sunCol: { value: new THREE.Color(sun) }, sunDir: { value: new THREE.Vector3(...sunDir).normalize() }, sunSize: { value: sunSize },
      starAmt: { value: stars }, time: { value: 0 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 top, horizon, bottom, sunCol, sunDir; uniform float sunSize, starAmt, time; varying vec3 vDir;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        float h = vDir.y;
        vec3 c = h > 0.0 ? mix(horizon, top, pow(smoothstep(0.0, 0.75, h), 0.8)) : mix(horizon, bottom, smoothstep(0.0, 0.25, -h));
        float d = max(dot(normalize(vDir), sunDir), 0.0);
        c += sunCol * (pow(d, 900.0 / sunSize) * 2.2 + pow(d, 18.0) * 0.35 + pow(d, 3.0) * 0.12);
        if (starAmt > 0.0 && h > 0.05) {
          vec3 q = floor(vDir * 420.0); float s = hash(q);
          float tw = 0.6 + 0.4 * sin(time * 2.0 + s * 40.0);
          c += vec3(step(0.9975, s) * starAmt * tw) * smoothstep(0.05, 0.4, h);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.userData.tick = (t) => (mat.uniforms.time.value = t);
  return mesh;
}

// Soft low-poly clouds: clusters of flattened icospheres
export function makeClouds({ count = 14, color = '#ffffff', y = 70, spread = 320, seed = 4, opacity = 0.9, shade = '#c9d6f0' } = {}) {
  const r = rng(seed);
  const grp = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const mat = new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(shade), emissiveIntensity: 0.35, flatShading: true, transparent: opacity < 1, opacity, fog: false });
  for (let i = 0; i < count; i++) {
    const c = new THREE.Group();
    const puffs = 4 + Math.floor(r() * 5);
    for (let k = 0; k < puffs; k++) {
      const m = new THREE.Mesh(geo, mat);
      const s = 6 + r() * 9;
      m.scale.set(s * 1.3, s * 0.7, s);
      m.position.set((k - puffs / 2) * 7 + r() * 4, r() * 4, r() * 6);
      c.add(m);
    }
    const a = r() * Math.PI * 2, d = spread * (0.45 + r() * 0.55);
    c.position.set(Math.cos(a) * d, y + r() * 30, Math.sin(a) * d);
    c.userData.speed = 0.6 + r();
    grp.add(c);
  }
  grp.userData.tick = (dt) => grp.children.forEach((c) => { c.position.x += c.userData.speed * dt; if (c.position.x > spread) c.position.x = -spread; });
  return grp;
}
