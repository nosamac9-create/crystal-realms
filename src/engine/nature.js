import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fetchGlb } from './gltfjson.js';
import { rng } from './noise.js';
import { GFX } from './quality.js';

/* ================================================================== */
/* Realistic nature kit: textures, splat terrain, physical sky,        */
/* reflective water, wind grass, procedural trees, scanned rocks.      */
/* ================================================================== */
const BASE = (import.meta.env?.BASE_URL ?? './') + 'assets/env/';
const loader = new THREE.TextureLoader();
const texCache = new Map();
const pending = new Set();
export function tex(name, { srgb = true, repeat = true } = {}) {
  const key = name + srgb;
  if (texCache.has(key)) return texCache.get(key);
  let done; const p = new Promise((r) => (done = r)); pending.add(p);
  const t = loader.load(BASE + name, () => { done(); pending.delete(p); }, undefined, () => { done(); pending.delete(p); });
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = GFX.aniso;
  texCache.set(key, t);
  return t;
}
export const texturesReady = () => Promise.all([...pending]);

const gltf = new GLTFLoader(); gltf.setMeshoptDecoder(MeshoptDecoder);
const glbCache = new Map();
export function glb(name) { if (!glbCache.has(name)) glbCache.set(name, fetchGlb(BASE + name).then((ab) => gltf.parseAsync(ab, ''))); return glbCache.get(name); }

/* ------------------------------------------------------------------ */
/* Shared GLSL                                                          */
/* ------------------------------------------------------------------ */
const NOISE = /* glsl */`
  float n_hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  float n_noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(n_hash(i), n_hash(i+vec2(1,0)), u.x), mix(n_hash(i+vec2(0,1)), n_hash(i+vec2(1,1)), u.x), u.y); }
  float n_fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*n_noise(p); p*=2.03; a*=.5; } return s; }
`;

/* ------------------------------------------------------------------ */
/* Terrain material: 4 texture layers blended by a per-vertex 'splat'   */
/* attribute (r = alt ground, g = path, b = cliff/rock), with           */
/* anti-tiling, height-aware blending and blended normal maps.          */
/* ------------------------------------------------------------------ */
// layers: { base, alt, path, cliff } each { map, normal, scale, tint, rough }
export function terrainMaterial(layers, { macro = 0.18, aerial = null, fogDensity = null } = {}) {
  const L = ['base', 'alt', 'path', 'cliff'].map((k) => layers[k]);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  const uni = {
    tA: { value: tex(L[0].map) }, tB: { value: tex(L[1].map) }, tC: { value: tex(L[2].map) }, tD: { value: tex(L[3].map) },
    nA: { value: tex(L[0].normal || 'dirt_n.jpg', { srgb: false }) }, nB: { value: tex(L[1].normal || 'dirt_n.jpg', { srgb: false }) },
    nC: { value: tex(L[2].normal || 'dirt_n.jpg', { srgb: false }) }, nD: { value: tex(L[3].normal || 'rock_n.jpg', { srgb: false }) },
    sc: { value: new THREE.Vector4(...L.map((l) => 1 / (l.scale || 4))) },
    tintA: { value: new THREE.Color(L[0].tint || '#ffffff') }, tintB: { value: new THREE.Color(L[1].tint || '#ffffff') },
    tintC: { value: new THREE.Color(L[2].tint || '#ffffff') }, tintD: { value: new THREE.Color(L[3].tint || '#ffffff') },
    rough: { value: new THREE.Vector4(...L.map((l) => l.rough ?? 0.95)) }, macroAmt: { value: macro },
    nStr: { value: new THREE.Vector4(...L.map((l) => l.nStr ?? 1)) },
    aer: { value: new THREE.Vector3(...(aerial || [0, 1, 0])) },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 splat; varying vec4 vSplat; varying vec3 vWPos; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat; vWPos = (modelMatrix * vec4(transformed,1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D tA,tB,tC,tD,nA,nB,nC,nD; uniform vec4 sc, rough, nStr; uniform vec3 tintA,tintB,tintC,tintD; uniform float macroAmt; uniform vec3 aer;
        varying vec4 vSplat; varying vec3 vWPos; varying vec3 vWN;
        ${NOISE}
        vec4 W; float macroV;
        // normalize() of a zero-length vector is NaN, and a handful of NaN pixels is enough
        // to destroy the whole frame: UnrealBloomPass blurs them across five mip levels and
        // blends the result back over the scene, so ~700 bad pixels turn into a black screen.
        // Every normalize below that can see a degenerate input goes through this.
        vec3 sNorm(vec3 v, vec3 fb){ float l = dot(v, v); return l > 1e-10 ? v * inversesqrt(l) : fb; }
        vec3 antiTile(sampler2D t, vec2 p){ vec3 a = texture2D(t, p).rgb; vec3 b = texture2D(t, p*0.31 + vec2(0.37,0.71)).rgb; return mix(a, b, smoothstep(0.3,0.7,macroV)*0.55); }
        vec3 triTex(sampler2D t, vec3 p, vec3 n, float s){ vec3 bw = pow(abs(n), vec3(4.)); bw /= max(dot(bw, vec3(1.)), 1e-5);
          return texture2D(t, p.zy*s).rgb*bw.x + texture2D(t, p.xz*s).rgb*bw.y + texture2D(t, p.xy*s).rgb*bw.z; }
      `)
      .replace('#include <map_fragment>', `
        macroV = n_fbm(vWPos.xz*0.035);
        vec2 P = vWPos.xz;
        vec3 cA = antiTile(tA, P*sc.x)*tintA, cB = antiTile(tB, P*sc.y)*tintB, cC = antiTile(tC, P*sc.z)*tintC;
        vec3 wn = sNorm(vWN, vec3(0.,1.,0.));
        vec3 cD = triTex(tD, vWPos, wn, sc.w)*tintD;
        vec4 s = clamp(vSplat, 0., 1.);
        float bn = n_noise(P*0.9)*0.35 + n_noise(P*3.7)*0.15;
        // height-ish blending: luminance + noise breaks up hard transitions
        float hB = dot(cB, vec3(.33)) + bn, hC = dot(cC, vec3(.33)) + bn*0.6, hD = dot(cD, vec3(.33));
        float wB = smoothstep(0.0, 0.35, s.r*1.25 + (hB-0.55)*0.6);
        float wC = smoothstep(0.0, 0.3, s.g*1.3 + (hC-0.6)*0.5);
        float wD = smoothstep(0.05, 0.5, s.b + (hD-0.5)*0.4);
        W = vec4(1.0, wB, wC, wD);
        vec3 col = cA; col = mix(col, cB, wB); col = mix(col, cC, wC); col = mix(col, cD, wD);
        col *= mix(1.0 - macroAmt, 1.0 + macroAmt, n_fbm(P*0.012 + 3.1));
        diffuseColor.rgb *= col;
      `)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = roughness;
        roughnessFactor = mix(rough.x, rough.y, W.y); roughnessFactor = mix(roughnessFactor, rough.z, W.z); roughnessFactor = mix(roughnessFactor, rough.w, W.w);
      `)
      .replace('#include <fog_fragment>', fogDensity ? `
        #ifdef USE_FOG
          float mfog = 1.0 - exp(-${fogDensity.toFixed(5)} * ${fogDensity.toFixed(5)} * vFogDepth * vFogDepth);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(mfog + aer.z * smoothstep(aer.x, aer.y, vFogDepth) * 0.25, 0.0, 1.0));
        #endif` : `#include <fog_fragment>
        #ifdef USE_FOG
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, aer.z * smoothstep(aer.x, aer.y, vFogDepth));
        #endif`)
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 wnn = sNorm(vWN, vec3(0.,1.,0.));
          vec3 tn = (texture2D(nA, P*sc.x).xyz*2.-1.)*vec3(nStr.x,nStr.x,1.);
          tn = mix(tn, (texture2D(nB, P*sc.y).xyz*2.-1.)*vec3(nStr.y,nStr.y,1.), W.y);
          tn = mix(tn, (texture2D(nC, P*sc.z).xyz*2.-1.)*vec3(nStr.z,nStr.z,1.), W.z);
          vec3 bw = pow(abs(wnn), vec3(4.)); bw /= max(dot(bw, vec3(1.)), 1e-5);
          vec3 tD1 = texture2D(nD, vWPos.zy*sc.w).xyz*2.-1., tD2 = texture2D(nD, vWPos.xz*sc.w).xyz*2.-1., tD3 = texture2D(nD, vWPos.xy*sc.w).xyz*2.-1.;
          // On flat ground bw is (0,1,0), so this collapses to vec3(tD2.x, 0, tD2.y) — the
          // cliff normal map's tangent slope alone. The painterly maps have large perfectly
          // flat plate interiors, so that vector can be (near) zero.
          vec3 cliffN = sNorm(vec3(0., tD1.y, tD1.x)*bw.x + vec3(tD2.x, 0., tD2.y)*bw.y + vec3(tD3.x, tD3.y, 0.)*bw.z, vec3(0.))*nStr.w;
          // Degenerate when the surface normal points along +-X.
          vec3 T = sNorm(vec3(1.,0.,0.) - wnn*wnn.x, vec3(0.,0.,1.));
          vec3 Bt = sNorm(cross(wnn, T), vec3(0.,0.,1.));
          vec3 pn = sNorm(T*tn.x - Bt*tn.y + wnn*max(tn.z,0.2), wnn);
          pn = sNorm(mix(pn, sNorm(wnn + cliffN*0.6, wnn), W.w), wnn);
          normal = sNorm((viewMatrix * vec4(pn, 0.)).xyz, vec3(0.,0.,1.));
        }
      `);
  };
  mat.customProgramCacheKey = () => 'terrain-splat-v3' + (fogDensity || '');
  return mat;
}

/* Smooth terrain mesh with per-vertex splat weights. */
export class RealTerrain {
  constructor({ size = 190, seg = 190, height, splat, material }) {
    this.size = size; this.seg = seg;
    const n = seg + 1, half = size / 2, step = size / seg;
    this.heights = new Float32Array(n * n);
    const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i); const h = height(x, z); pos.setY(i, h);
      const gi = Math.round((x + half) / step), gj = Math.round((z + half) / step); this.heights[gj * n + gi] = h;
    }
    geo.computeVertexNormals();
    const sp = new Float32Array(pos.count * 4), nrm = geo.attributes.normal;
    const out = [0, 0, 0, 0];
    for (let i = 0; i < pos.count; i++) {
      out[0] = out[1] = out[2] = out[3] = 0;
      splat(out, pos.getX(i), pos.getZ(i), pos.getY(i), 1 - nrm.getY(i));
      sp.set(out, i * 4);
    }
    geo.setAttribute('splat', new THREE.BufferAttribute(sp, 4));
    this.mesh = new THREE.Mesh(geo, material); this.mesh.receiveShadow = true;
  }
  at(x, z) { const n = this.seg + 1, half = this.size / 2, step = this.size / this.seg; const i = Math.round((x + half) / step), j = Math.round((z + half) / step); return this.heights[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))]; }
  heightAt(x, z) {
    const n = this.seg + 1, half = this.size / 2, step = this.size / this.seg;
    const fx = Math.min(this.seg - 1e-4, Math.max(0, (x + half) / step)), fz = Math.min(this.seg - 1e-4, Math.max(0, (z + half) / step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j; const h = (a, b) => this.heights[b * n + a];
    // PlaneGeometry triangulation: (a,b,d) and (b,c,d) per cell — interpolate on the right triangle
    if (u + v <= 1) return h(i, j) + (h(i + 1, j) - h(i, j)) * u + (h(i, j + 1) - h(i, j)) * v;
    return h(i + 1, j + 1) + (h(i, j + 1) - h(i + 1, j + 1)) * (1 - u) + (h(i + 1, j) - h(i + 1, j + 1)) * (1 - v);
  }
}

/* ------------------------------------------------------------------ */
/* Physical sky with clouds + matching image-based lighting             */
/* ------------------------------------------------------------------ */
// The physical sky model only ever produces a blue dome over a warm horizon, which is
// wrong for a realm like Cognara whose whole identity is violet. `tint` multiplies the
// sky's own colour; the fog probe below reads the tinted sky, so fog and the aerial
// perspective on the far mountains follow it without any extra wiring.
function exposeSky(sky, k, tint) {
  const m = sky.material;
  m.uniforms.skyExposure = { value: k };
  m.uniforms.skyTint = { value: new THREE.Color(tint || '#ffffff') };
  m.fragmentShader = m.fragmentShader.replace('uniform float cloudScale;', 'uniform float cloudScale; uniform float skyExposure; uniform vec3 skyTint;').replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor * skyExposure * skyTint, 1.0 );');
  m.needsUpdate = true;
}
export function makeSkyRig(renderer, scene, o) {
  const sky = new Sky(); sky.scale.setScalar(1800);
  exposeSky(sky, o.exposure ?? 0.42, o.tint);
  const u = sky.material.uniforms;
  u.turbidity.value = o.turbidity ?? 3; u.rayleigh.value = o.rayleigh ?? 1.2; u.mieCoefficient.value = o.mie ?? 0.005; u.mieDirectionalG.value = o.mieG ?? 0.8;
  if (u.cloudCoverage) { u.cloudCoverage.value = o.clouds ?? 0.35; u.cloudDensity.value = o.cloudDensity ?? 0.45; u.cloudElevation.value = o.cloudElevation ?? 0.5; u.cloudScale.value = 0.00022; u.cloudSpeed.value = 0.00003; }
  const phi = THREE.MathUtils.degToRad(90 - o.elevation), theta = THREE.MathUtils.degToRad(o.azimuth ?? 180);
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
  u.sunPosition.value.copy(sunDir);
  scene.add(sky);
  // environment from the sky
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(1000); exposeSky(sky2, 1); sky2.material.uniforms = THREE.UniformsUtils.clone(u); sky2.material.uniforms.skyExposure.value = (o.exposure ?? 0.42) * (o.envBoost ?? 1);
  if (sky2.material.uniforms.cloudCoverage) sky2.material.uniforms.cloudCoverage.value *= 0.6;
  envScene.add(sky2);
  if (o.groundColor) { const g = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12, 0, Math.PI * 2, Math.PI / 2 + 0.02, Math.PI / 2), new THREE.MeshBasicMaterial({ color: o.groundColor, side: THREE.BackSide })); envScene.add(g); }
  const rt = pm.fromScene(envScene, 0.02, 1, 2000);
  scene.environment = rt.texture; scene.environmentIntensity = o.envIntensity ?? 0.9;
  pm.dispose();
  // match the fog to the sky's own horizon colour so distant land dissolves into the sky
  if (o.matchFog !== false && scene.fog) try {
    const probe = new THREE.Scene(); const sk = new Sky(); sk.scale.setScalar(1000); exposeSky(sk, 1); sk.material.uniforms = THREE.UniformsUtils.clone(u); if (sk.material.uniforms.cloudCoverage) sk.material.uniforms.cloudCoverage.value = 0; probe.add(sk);
    const tgt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.FloatType });
    const cam = new THREE.PerspectiveCamera(30, 1, 1, 3000); const px = new Float32Array(8 * 8 * 4);
    const acc = new THREE.Vector3(); let wsum = 0;
    const prevTarget = renderer.getRenderTarget();
    for (const [dx, dz, w] of [[0, -1, 3], [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0.7, -0.7, 2], [-0.7, -0.7, 2]]) {
      cam.position.set(0, 0, 0); cam.lookAt(dx, 0.045, dz);
      renderer.setRenderTarget(tgt); renderer.render(probe, cam);
      renderer.readRenderTargetPixels(tgt, 0, 0, 8, 8, px);
      let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i++) { r += px[i * 4]; g += px[i * 4 + 1]; b += px[i * 4 + 2]; }
      acc.x += (r / 64) * w; acc.y += (g / 64) * w; acc.z += (b / 64) * w; wsum += w;
    }
    renderer.setRenderTarget(prevTarget); tgt.dispose(); sk.material.dispose();
    acc.divideScalar(wsum).multiplyScalar(o.fogTone ?? 0.92);
    if (Number.isFinite(acc.x) && acc.x + acc.y + acc.z > 0) scene.fog.color.setRGB(acc.x, acc.y, acc.z);
  } catch (e) { console.warn('fog probe skipped', e); }
  sky.userData.tick = (t) => { if (u.time) u.time.value = t; };
  sky.userData.sunDir = sunDir;
  sky.userData.dispose = () => rt.dispose();
  return sky;
}

/* ------------------------------------------------------------------ */
/* Water                                                                */
/* ------------------------------------------------------------------ */
export function makeRealWater({ size = 420, y = 0, color = '#1f6f8b', sunDir, sunColor = '#ffffff', distortion = 2.2, low = false, fog = true }) {
  const geo = new THREE.PlaneGeometry(size, size);
  const water = new Water(geo, {
    textureWidth: low ? 256 : 512, textureHeight: low ? 256 : 512,
    waterNormals: tex('waternormals.jpg', { srgb: false }),
    sunDirection: (sunDir || new THREE.Vector3(0.3, 0.8, 0.2)).clone().normalize(), sunColor, waterColor: new THREE.Color(color), distortionScale: distortion, fog, alpha: 0.96,
  });
  water.rotation.x = -Math.PI / 2; water.position.y = y;
  water.material.uniforms.size.value = 3.2;
  water.userData.tick = (t, dt) => { water.material.uniforms.time.value += (dt || 0.016) * 0.55; };
  return water;
}
export function makeIce({ size = 40, y = 0, x = 0, z = 0, radius = 13 }) {
  const geo = new THREE.CircleGeometry(radius, 64); geo.rotateX(-Math.PI / 2);
  const m = new THREE.MeshPhysicalMaterial({ color: '#cfe6f2', roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, normalMap: tex('snow_n.jpg', { srgb: false }), normalScale: new THREE.Vector2(0.25, 0.25), transparent: true, opacity: 0.9 });
  m.normalMap.repeat.set(6, 6);
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.receiveShadow = true;
  return mesh;
}

/* ------------------------------------------------------------------ */
/* Wind (shared uniform)                                                 */
/* ------------------------------------------------------------------ */
export const wind = { uTime: { value: 0 }, uStrength: { value: 1 } };
// Subsurface-style backlight: when the sun is behind a leaf, light bleeds through it.
// Cheap stand-in for transmission — a wrapped back-facing term added to direct diffuse,
// which is what makes foliage read as thin and alive at golden hour rather than flat.
// Contact shading at the base of a plant or prop: darkens the lowest `height` metres
// of the model in object space, so vegetation reads as rooted in the ground instead of
// resting on it. This replaces a screen-space AO pass — far cheaper, and it does not
// depend on depth-buffer precision, which these 0.1-2400 cameras do not have.
// Moss creeping over up-facing surfaces — the rock counterpart to kit.js addSnow().
// Uses world position noise so neighbouring boulders do not all get an identical cap.
export function addMoss(mat, { amount = 0.55, color = '#5c7f3a' } = {}) {
  const prev = mat.onBeforeCompile;
  const c = new THREE.Color(color);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uMossCol = { value: c };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMossN; varying vec3 vMossP;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { mat3 mnm = mat3(modelMatrix);
          #ifdef USE_INSTANCING
            mnm = mnm * mat3(instanceMatrix);
          #endif
          vMossN = normalize(mnm * objectNormal);
          vec4 mp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            mp = instanceMatrix * mp;
          #endif
          vMossP = (modelMatrix * mp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMossN; varying vec3 vMossP; uniform vec3 uMossCol;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float mn = fract(sin(dot(floor(vMossP.xz * 3.0), vec2(12.9898, 78.233))) * 43758.5453);
          // Coverage is deliberately strict — only near-horizontal faces. A looser
          // threshold wraps the whole boulder and it reads as a painted green blob
          // rather than as a mossy rock. The amount parameter sets how strong the tint
          // is on the faces that do get it, not how far it spreads.
          float mk = smoothstep(0.80, 0.99, vMossN.y + mn * 0.14) * ${amount.toFixed(2)};
          vec3 mossed = mix(diffuseColor.rgb * 0.85, uMossCol, 0.55);
          diffuseColor.rgb = mix(diffuseColor.rgb, mossed, mk); }`);
  };
  const key = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => key + 'moss' + amount + color;
  return mat;
}

export function addRootShade(mat, { height = 0.6, amount = 0.38, color = '#2d3a22' } = {}) {
  const prev = mat.onBeforeCompile;
  const c = new THREE.Color(color);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uRootCol = { value: c };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vRootY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRootY = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vRootY; uniform vec3 uRootCol;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float rootK = (1.0 - smoothstep(0.0, ${height.toFixed(3)}, max(vRootY, 0.0))) * ${amount.toFixed(3)};
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uRootCol * 2.0, rootK); }`);
  };
  const key = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => key + 'root' + height + amount + color;
  return mat;
}

export function addTranslucency(mat, { amount = 0.9, color = '#9fd06a', power = 2.5 } = {}) {
  const prev = mat.onBeforeCompile;
  const c = new THREE.Color(color);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uSSS = { value: amount };
    sh.uniforms.uSSSColor = { value: c };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSSS; uniform vec3 uSSSColor;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {
          // directionalLights[].direction points from the surface toward the light, and
          // vViewPosition points from the surface toward the camera, both in view space.
          vec3 sssL = normalize(directionalLights[0].direction);
          float sssBack = max(0.0, dot(normalize(vViewPosition), -sssL));
          float sssWrap = max(0.0, dot(normal, sssL) * 0.5 + 0.5);
          reflectedLight.directDiffuse += directionalLights[0].color * uSSSColor
            * (pow(sssBack, ${power.toFixed(1)}) * sssWrap * uSSS) * diffuseColor.rgb;
        }
        #endif`);
  };
  const key = mat.customProgramCacheKey?.() || '';
  mat.customProgramCacheKey = () => key + 'sss' + amount + power + color;
  return mat;
}

export function addWind(mat, { amount = 0.06, stiff = 1.0, flutter = 0 } = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uTime = wind.uTime; sh.uniforms.uWind = wind.uStrength;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec4 wpo = vec4(0.);
          #ifdef USE_INSTANCING
            wpo = instanceMatrix * vec4(0.,0.,0.,1.);
          #endif
          float ph = wpo.x*0.13 + wpo.z*0.11;
          float h = max(0., transformed.y) * ${stiff.toFixed(3)};
          float sway = (sin(uTime*1.3 + ph) * 0.6 + sin(uTime*2.1 + ph*1.7) * 0.3) * uWind;
          transformed.x += sway * h * h * ${amount.toFixed(4)};
          transformed.z += sway * h * h * ${(amount * 0.6).toFixed(4)};
          ${flutter ? `transformed += normal * sin(uTime*7.0 + position.x*3.1 + position.z*2.7 + ph) * ${flutter.toFixed(4)} * uWind;` : ''}
        }`);
  };
  mat.customProgramCacheKey = () => 'wind' + amount + stiff + flutter + (prev ? 'p' : '');
  return mat;
}

const matCache = new Map();
/* Palm tree: curved trunk + alpha-textured fronds */
export function palmGeometry(seed, height = 8) {
  const R = rng(seed);
  const lean = 0.8 + R() * 1.6, dir = R() * Math.PI * 2;
  const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(Math.cos(dir) * lean * t * t * 2, t * height, Math.sin(dir) * lean * t * t * 2)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunk = new THREE.TubeGeometry(curve, 24, 0.2, 10, false);
  const a = trunk.attributes.position, uv = trunk.attributes.uv;
  for (let i = 0; i < a.count; i++) { const t = uv.getX(i); const c = curve.getPoint(t); const k = 1.25 - t * 0.45 + Math.max(0, Math.sin(t * 80)) * 0.06; a.setXYZ(i, c.x + (a.getX(i) - c.x) * k, a.getY(i), c.z + (a.getZ(i) - c.z) * k); uv.setXY(i, uv.getX(i) * 6, uv.getY(i)); }
  trunk.computeVertexNormals();
  const top = curve.getPoint(1);
  const fronds = [];
  const n = 11 + Math.floor(R() * 4);
  for (let f = 0; f < n; f++) {
    const len = 3.4 + R() * 1.4, w = 1.1, seg = 10;
    const g = new THREE.PlaneGeometry(w, len, 1, seg); g.translate(0, len / 2, 0);
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) { const y = pa.getY(i), t = y / len; pa.setZ(i, -t * t * len * 0.55 - Math.abs(pa.getX(i)) * 0.25); }
    g.rotateX(-Math.PI / 2 + 0.55 + R() * 0.35); g.rotateY((f / n) * Math.PI * 2 + R() * 0.3);
    g.translate(top.x, top.y - 0.1, top.z); fronds.push(g);
  }
  const fr = mergeGeometries(fronds); fr.computeVertexNormals();
  return { branches: trunk, leaves: fr, height, P: { bark: 'palm', leaf: 'palm_frond.png' } };
}
export function palmInstances(variants, items) {
  const grp = new THREE.Group();
  const bark = matCache.get('palmbark') || (() => { const mm = new THREE.MeshStandardMaterial({ map: tex('bark_willow.jpg'), normalMap: tex('bark_willow_n.jpg', { srgb: false }), color: '#f0e0c8', roughness: 0.9 }); matCache.set('palmbark', mm); return mm; })();
  const leaf = matCache.get('palmleaf') || (() => { const mm = new THREE.MeshStandardMaterial({ map: tex('palm_frond.png', { repeat: false }), alphaTest: 0.45, alphaToCoverage: GFX.msaa, side: THREE.DoubleSide, roughness: 0.65 }); addTranslucency(mm, { amount: 0.7, color: '#b8d978' }); addWind(mm, { amount: 0.007, stiff: 0.25, flutter: 0.06 }); matCache.set('palmleaf', mm); return mm; })();
  const per = variants.map(() => []); items.forEach((it, i) => per[i % variants.length].push(it));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  variants.forEach((v, k) => { const list = per[k]; if (!list.length) return; for (const [geo, mat] of [[v.branches, bark], [v.leaves, leaf]]) { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { m.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(0, it.ry || 0, 0)), s.setScalar(it.s || 1)); im.setMatrixAt(i, m); }); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im); } });
  return grp;
}

/* Saguaro cactus — smooth ribbed lathe */
export function cactusGeometry(seed) {
  const R = rng(seed);
  const rib = (h, r) => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new THREE.Vector2(r * (t > 0.85 ? Math.sqrt(Math.max(0, 1 - ((t - 0.85) / 0.15) ** 2)) : 1), t * h)); } const g = new THREE.LatheGeometry(pts, 24);
    const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i); const ang = Math.atan2(z, x); const k = 1 + Math.cos(ang * 12) * 0.06; a.setX(i, x * k); a.setZ(i, z * k); } g.computeVertexNormals(); return g; };
  const H = 3 + R() * 2.5; const parts = [rib(H, 0.32)];
  const arms = 1 + Math.floor(R() * 2.5);
  for (let i = 0; i < arms; i++) {
    const side = i % 2 ? 1 : -1, y = H * (0.35 + R() * 0.25), ah = 1.2 + R() * 1.2;
    const elbow = new THREE.TorusGeometry(0.45, 0.22, 10, 12, Math.PI / 2); elbow.rotateY(side > 0 ? 0 : Math.PI); elbow.rotateZ(side > 0 ? Math.PI : 0);
    elbow.translate(side * 0.45, y + 0.45, 0);
    const up = rib(ah, 0.22); up.translate(side * 0.9, y + 0.45, 0);
    parts.push(elbow, up);
  }
  const keep = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); return g.index ? g.toNonIndexed() : g; };
  const g = mergeGeometries(parts.map(keep)); g.computeVertexNormals(); return g;
}

/* ------------------------------------------------------------------ */
/* Grass — instanced textured clumps with wind                           */
/* ------------------------------------------------------------------ */
let grassSrc;
export async function grassAsset() { if (!grassSrc) grassSrc = glb('grass.gltf.json').then((g) => g.scene.getObjectByProperty('isMesh', true)); return grassSrc; }
export async function makeGrass(points, { tint = ['#7aa04a', '#5f8a3a'], size = 0.32, height = 0.36 } = {}) {
  const src = await grassAsset();
  if (!src.userData.upNormals) { const nn = src.geometry.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0); src.userData.upNormals = true; }
  const mat = new THREE.MeshStandardMaterial({ map: (() => { const t = tex('grass_blade.png', { repeat: false }); t.flipY = false; t.needsUpdate = true; return t; })(), alphaTest: 0.5, alphaToCoverage: GFX.msaa, side: THREE.DoubleSide, roughness: 0.85, metalness: 0 });
  addTranslucency(mat, { amount: 1.1, color: '#a8d86a' });
  addRootShade(mat, { height: 0.28, amount: 0.42 });
  addWind(mat, { amount: 0.35, stiff: 1 });
  const im = new THREE.InstancedMesh(src.geometry, mat, points.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const A = new THREE.Color(tint[0]), B = new THREE.Color(tint[1]);
  points.forEach((pt, i) => {
    m.compose(p.set(pt.x, pt.y, pt.z), q.setFromEuler(e.set(0, pt.ry, 0)), s.set(size * pt.s, height * pt.s * (0.8 + pt.v * 0.5), size * pt.s)); im.setMatrixAt(i, m);
    im.setColorAt(i, c.copy(A).lerp(B, pt.v));
  });
  im.receiveShadow = true; im.castShadow = false; im.computeBoundingSphere();
  return im;
}

/* Flowers — crossed alpha quads from a 4-cell atlas */
export function makeFlowers(points, { glow = 0 } = {}) {
  const quads = [];
  for (let k = 0; k < 4; k++) {
    const a = new THREE.PlaneGeometry(0.42, 0.42); a.translate(0, 0.21, 0);
    const uv = a.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + k) / 4);
    const b = a.clone(); b.rotateY(Math.PI / 2);
    quads.push(mergeGeometries([a, b]));
  }
  const mat = new THREE.MeshStandardMaterial({ map: tex('flowers.png', { repeat: false }), alphaTest: 0.5, alphaToCoverage: GFX.msaa, side: THREE.DoubleSide, roughness: 0.7 });
  addTranslucency(mat, { amount: 0.9, color: '#ffd9a0', power: 2.0 });
  addRootShade(mat, { height: 0.22, amount: 0.34 });
  if (glow) { mat.emissive = new THREE.Color('#ffffff'); mat.emissiveMap = mat.map; mat.emissiveIntensity = glow; }
  addWind(mat, { amount: 0.6, stiff: 1 });
  const grp = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let k = 0; k < 4; k++) {
    const list = points.filter((pt) => pt.k === k); if (!list.length) continue;
    const im = new THREE.InstancedMesh(quads[k], mat, list.length);
    list.forEach((pt, i) => { m.compose(p.set(pt.x, pt.y, pt.z), q.setFromEuler(e.set(0, pt.ry, 0)), s.setScalar(pt.s)); im.setMatrixAt(i, m); });
    im.computeBoundingSphere(); grp.add(im);
  }
  return grp;
}

/* ------------------------------------------------------------------ */
/* Rocks — scanned boulders, instanced                                   */
/* ------------------------------------------------------------------ */
let rockMat;
export function rockMaterial(tint = '#ffffff') {
  const m = new THREE.MeshStandardMaterial({ map: tex('rockA_1.jpg'), normalMap: tex('rockA_0.jpg', { srgb: false }), roughnessMap: tex('rockA_2.jpg', { srgb: false }), color: tint, roughness: 1, metalness: 0 });
  return m;
}
export async function rockGeometries() { const gs = await Promise.all(['rock1.gltf.json', 'rock2.gltf.json', 'rock3.gltf.json'].map(glb)); return gs.map((g) => { const geo = g.scene.getObjectByProperty('isMesh', true).geometry.clone(); const mesh = g.scene.getObjectByProperty('isMesh', true); mesh.updateWorldMatrix(true, false); geo.applyMatrix4(mesh.matrixWorld); geo.computeBoundingBox(); const b = geo.boundingBox; const sz = Math.max(b.max.x - b.min.x, b.max.z - b.min.z); geo.translate(0, -b.min.y - (b.max.y - b.min.y) * 0.25, 0); geo.scale(1 / sz, 1 / sz, 1 / sz); return geo; }); }
export function rockInstances(geos, items, mat) {
  const grp = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  geos.forEach((g, k) => { const list = items.filter((_, i) => i % geos.length === k); if (!list.length) return; const im = new THREE.InstancedMesh(g, mat, list.length); list.forEach((it, i) => { m.compose(p.set(it.x, it.y, it.z), q.setFromEuler(e.set(it.rx || 0, it.ry || 0, 0)), s.set(it.s * (it.sx || 1), it.s * (it.sy || 0.8), it.s * (it.sz || 1))); im.setMatrixAt(i, m); }); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im); });
  return grp;
}

/* ------------------------------------------------------------------ */
/* Distant mountains — displaced ring, same splat material               */
/* ------------------------------------------------------------------ */
export function mountainRing({ radius = 150, width = 220, height = 70, seed = 3, snowLine = 0.6, material, noise }) {
  const segA = 280, segR = 48;
  const geo = new THREE.BufferGeometry();
  const pos = [], idx = [];
  const f = (x, z) => { let a = 0.5, s = 0, k = 1; for (let o = 0; o < 5; o++) { s += a * noise(x * 0.006 * k + seed * 3.1, z * 0.006 * k); a *= 0.5; k *= 2.1; } return s; };
  for (let j = 0; j <= segR; j++) for (let i = 0; i <= segA; i++) {
    const a = (i / segA) * Math.PI * 2, t = j / segR, r = radius + t * width;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const n = f(x, z);
    const ridge = 1 - Math.abs(noise(x * 0.004 + 7.7, z * 0.004 - seed));
    const prof = Math.pow(Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5), 1.3) * (1 - Math.max(0, t - 0.8) * 3.5);
    const h = Math.max(0, prof) * height * (0.35 + 0.65 * (0.5 + n) * (0.55 + ridge * 0.6));
    pos.push(x, h - 6, z);
  }
  for (let j = 0; j < segR; j++) for (let i = 0; i < segA; i++) { const a = j * (segA + 1) + i, b = a + 1, c = a + segA + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const p = geo.attributes.position, nn = geo.attributes.normal; const sp = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) { const h = p.getY(i), slope = 1 - nn.getY(i); sp[i * 4] = h > height * snowLine ? 1 : 0; sp[i * 4 + 2] = slope > 0.35 && h < height * snowLine * 1.1 ? 1 : slope * 1.2; }
  geo.setAttribute('splat', new THREE.BufferAttribute(sp, 4));
  const m = new THREE.Mesh(geo, material); m.receiveShadow = false;
  return m;
}

/* ------------------------------------------------------------------ */
/* Triplanar material — textures projected in object space, so any      */
/* procedural geometry (walls, roofs, keeps, mesas) gets real surfaces.  */
/* ------------------------------------------------------------------ */
const triCache = new Map();
export function triMaterial({ map, normal, scale = 2, tint = '#ffffff', rough = 0.9, metal = 0, vertexColors = false, nStr = 1, world = false, emissive, ei = 0, side } = {}) {
  const key = JSON.stringify(arguments[0]);
  if (triCache.has(key)) return triCache.get(key);
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: rough, metalness: metal, vertexColors });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = ei; }
  if (side) m.side = side;
  const uni = { triMap: { value: tex(map) }, triNor: { value: normal ? tex(normal, { srgb: false }) : null }, triS: { value: 1 / scale }, triN: { value: nStr } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTP; varying vec3 vTN; varying vec3 vVX; varying vec3 vVY; varying vec3 vVZ;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${world ? 'vec4 tp4 = modelMatrix * vec4(transformed,1.0);' : 'vec4 tp4 = vec4(transformed,1.0);'}
        #ifdef USE_INSTANCING
          ${world ? 'tp4 = modelMatrix * instanceMatrix * vec4(transformed,1.0);' : ''}
        #endif
        vTP = tp4.xyz; vTN = ${world ? 'normalize(mat3(modelMatrix) * objectNormal)' : 'objectNormal'};
        mat3 nm3 = normalMatrix;
        #ifdef USE_INSTANCING
          ${world ? '' : 'nm3 = normalMatrix * mat3(instanceMatrix);'}
        #endif
        ${world ? 'vVX = normalize((viewMatrix * vec4(1.,0.,0.,0.)).xyz); vVY = normalize((viewMatrix * vec4(0.,1.,0.,0.)).xyz); vVZ = normalize((viewMatrix * vec4(0.,0.,1.,0.)).xyz);'
    : 'vVX = normalize(nm3 * vec3(1.,0.,0.)); vVY = normalize(nm3 * vec3(0.,1.,0.)); vVZ = normalize(nm3 * vec3(0.,0.,1.));'}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D triMap; uniform sampler2D triNor; uniform float triS; uniform float triN;
        varying vec3 vTP; varying vec3 vTN; varying vec3 vVX; varying vec3 vVY; varying vec3 vVZ;`)
      .replace('#include <map_fragment>', `
        vec3 tn0 = normalize(vTN); vec3 tbw = pow(abs(tn0), vec3(5.)); tbw /= max(dot(tbw, vec3(1.)), 1e-5);
        vec2 uvX = vTP.zy*triS, uvY = vTP.xz*triS, uvZ = vTP.xy*triS;
        vec3 tcol = texture2D(triMap, uvX).rgb*tbw.x + texture2D(triMap, uvY).rgb*tbw.y + texture2D(triMap, uvZ).rgb*tbw.z;
        diffuseColor.rgb *= tcol;`)
      .replace('#include <normal_fragment_maps>', normal ? `
        {
          vec3 nX = texture2D(triNor, uvX).xyz*2.-1., nY = texture2D(triNor, uvY).xyz*2.-1., nZ = texture2D(triNor, uvZ).xyz*2.-1.;
          nX.xy *= triN; nY.xy *= triN; nZ.xy *= triN;
          vec3 sx = sign(tn0);
          vec3 pX = vec3(nX.z*sx.x, nX.y, nX.x*sx.x);
          vec3 pY = vec3(nY.x, nY.z*sx.y, nY.y);
          vec3 pZ = vec3(nZ.x*sx.z, nZ.y, nZ.z*sx.z);
          vec3 ln = normalize(pX*tbw.x + pY*tbw.y + pZ*tbw.z);
          vec3 vn = normalize(vVX*ln.x + vVY*ln.y + vVZ*ln.z);
          normal = faceDirection * vn;
        }` : '');
  };
  m.customProgramCacheKey = () => 'tri' + (normal ? 'n' : '') + (world ? 'w' : 'o');
  triCache.set(key, m);
  return m;
}
