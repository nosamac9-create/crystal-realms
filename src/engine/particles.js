import * as THREE from 'three';
import { rng } from './noise.js';

// GPU particles that wrap inside a box following the player: snow, leaves, petals, fireflies, dust.
const SHAPES = { round: 0, leaf: 1, flake: 2 };
export function makeParticles({ kind = 'snow', count = 900, box = [70, 30, 70], color = '#ffffff', color2, size = 0.5, seed = 9 }) {
  const r = rng(seed);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) seeds[i] = r();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 4));
  const presets = {
    snow: { fall: 1.6, sway: 0.8, shape: 'flake', glow: 0 },
    leaves: { fall: 1.1, sway: 2.2, shape: 'leaf', glow: 0 },
    petals: { fall: 0.8, sway: 2.0, shape: 'leaf', glow: 0.15 },
    fireflies: { fall: -0.05, sway: 1.4, shape: 'round', glow: 1 },
    dust: { fall: 0.15, sway: 0.6, shape: 'round', glow: 0, wind: 3.5 },
    spray: { fall: 0.3, sway: 1.0, shape: 'round', glow: 0.2, wind: 1.0 },
    // pollen: warm motes that drift upward slowly and catch the low sun
    pollen: { fall: -0.08, sway: 0.9, shape: 'round', glow: 0.8, wind: 0.5 },
    // ground mist: big, soft, nearly still — pools wherever its box is centred
    mist: { fall: 0.02, sway: 0.35, shape: 'round', glow: 0.25, wind: 0.8 },
  };
  const P = presets[kind];
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    blending: P.glow > 0.5 ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      time: { value: 0 }, center: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...box) },
      c1: { value: new THREE.Color(color) }, c2: { value: new THREE.Color(color2 || color) },
      size: { value: size * (devicePixelRatio || 1) * 60 }, fall: { value: P.fall }, sway: { value: P.sway }, wind: { value: P.wind || 0 },
      shape: { value: SHAPES[P.shape] }, glow: { value: P.glow },
    },
    vertexShader: `
      attribute vec4 seed; uniform float time, size, fall, sway, wind; uniform vec3 center, box;
      varying float vSeed; varying float vRot; varying float vFade;
      void main(){
        vec3 p = seed.xyz * box - box * 0.5;
        float t = time * (0.6 + seed.w * 0.8);
        p.y -= t * fall * 2.0;
        p.x += sin(t * 0.9 + seed.w * 30.0) * sway + t * wind;
        p.z += cos(t * 0.7 + seed.x * 20.0) * sway * 0.6;
        p = mod(p - center + box * 0.5, box) + center - box * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = size * (0.5 + seed.w) / -mv.z;
        vSeed = seed.w; vRot = t * (seed.x - 0.5) * 3.0;
        vFade = smoothstep(box.y*0.5, box.y*0.3, abs(p.y - center.y));
      }`,
    fragmentShader: `
      uniform vec3 c1, c2; uniform float shape, glow, time; varying float vSeed; varying float vRot; varying float vFade;
      void main(){
        vec2 uv = gl_PointCoord - 0.5;
        float c = cos(vRot), s = sin(vRot); uv = mat2(c,-s,s,c) * uv;
        float a;
        if (shape < 0.5) {
          a = smoothstep(0.5, 0.0, length(uv));
          // glow > 0.5  : fireflies / pollen, twinkling and additive
          // 0 < glow <=0.5: soft unlit motes and ground mist — must stay feathered,
          //                 a hard step at this size reads as grey discs on the screen
          // glow == 0   : snow and dust, crisp specks as before
          if (glow > 0.5) a = pow(a, 1.6) * (0.6 + 0.4*sin(time*3.0 + vSeed*50.0));
          else if (glow > 0.0) a = pow(a, 2.4) * glow;
          else a = step(0.25, a);
        }
        else if (shape < 1.5) { vec2 q = uv * vec2(2.2, 1.0); a = step(length(q), 0.42) * step(abs(uv.x), 0.2); }
        else { float r = length(uv); float ang = atan(uv.y, uv.x); a = step(r, 0.18 + 0.12 * abs(cos(ang*3.0))); }
        if (a < 0.02) discard;
        gl_FragColor = vec4(mix(c1, c2, vSeed), a * vFade);
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.userData.tick = (t, center) => { mat.uniforms.time.value = t; if (center) mat.uniforms.center.value.copy(center); };
  return pts;
}
