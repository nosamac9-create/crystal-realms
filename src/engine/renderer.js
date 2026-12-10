import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GFX } from './quality.js';

// Final colour grade (display space): gentle contrast, saturation, warm/cool split and vignette.
export const Grade = {
  uniforms: { tDiffuse: { value: null }, sat: { value: 1.14 }, contrast: { value: 1.05 }, vignette: { value: 0.34 }, lift: { value: new THREE.Vector3(0.0, 0.012, 0.022) }, gain: { value: new THREE.Vector3(1.05, 1.005, 0.95) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sat, contrast, vignette; uniform vec3 lift, gain; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, sat);
      col = (col - 0.5) * contrast + 0.5;
      col = col * gain + lift * (1.0 - col);
      vec2 d = vUv - 0.5; col *= 1.0 - vignette * pow(dot(d, d) * 2.2, 1.4);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a); }`,
};

// Drop non-finite texels at the entrance to the bloom pyramid.
//
// Bloom is an amplifier for NaN: UnrealBloomPass blurs its input across five mip levels
// and blends the result back over the whole scene, so a single NaN pixel contaminates
// everything its blur reaches, and OutputPass then tone-maps NaN to black. That is how
// ~700 bad terrain pixels (0.02% of the frame, invisible without post-processing) turned
// into a mostly-black screen. The terrain shader that produced them is fixed, but this
// keeps any future stray NaN a local speck instead of a black screen.
function sanitizeBloom(pass) {
  const sh = pass.materialHighPassFilter;
  const marker = 'float v = luminance( texel.xyz );';
  if (sh.fragmentShader.includes(marker)) {
    sh.fragmentShader = sh.fragmentShader.replace(marker, 'if ( any( isnan( texel ) ) || any( isinf( texel ) ) ) texel = vec4( 0.0 );\n\t\t\t' + marker);
    sh.needsUpdate = true;
  } else {
    console.warn('[gfx] bloom high-pass shader changed shape; NaN guard not applied');
  }
  return pass;
}

// One renderer for the whole game. Scenes ("stages") plug in a scene, camera and update().
export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    // iPadOS Safari reports a "Macintosh" UA, so a Mac with touch points is really a tablet.
    const ua = navigator.userAgent;
    const tabletMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
    const desktopMac = /Macintosh/.test(ua) && !tabletMac;
    const cores = navigator.hardwareConcurrency || 8;
    const lowPower = !desktopMac && (tabletMac || /iPad|iPhone|Android|Mobile/i.test(ua) || cores <= 4);
    const qp = new URLSearchParams(location.search).get('q');
    this.quality = qp === 'low' || qp === 'high' ? qp : lowPower ? 'low' : 'high';
    const high = this.quality === 'high';
    // antialias:false on purpose — every stage renders through the composer, whose render
    // target carries the MSAA samples; a multisampled default framebuffer would never be read.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    // Render at the panel's real resolution. Retina Macs need 2; the low tier caps at 1.5
    // and never supersamples a display that is already 1x.
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, high ? 2 : 1.5));
    const gl = this.renderer.getContext();
    const maxSamples = gl.getParameter(gl.MAX_SAMPLES) || 0;
    GFX.tier = this.quality;
    // Multisampled composer target for geometry edges; ?aa=smaa forces the post-process
    // SMAA path instead, which is also the automatic fallback when the GPU reports no
    // multisampled render targets.
    const aa = new URLSearchParams(location.search).get('aa');
    GFX.samples = aa === 'smaa' ? 0 : Math.min(high ? 4 : 2, maxSamples);
    GFX.msaa = GFX.samples > 1;   // gates alphaToCoverage, which REQUIRES real MSAA
    GFX.aniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    GFX.shadowMap = high ? 2048 : 1024;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    // PCFSoftShadowMap was removed in r187, so soft shadows come from VSM instead: it
    // stores depth moments and blurs the shadow map itself, which gives a genuine
    // penumbra (shadow.radius / blurSamples) rather than PCF's fixed 2x2 tap.
    // VSM blurs the whole map twice per frame, so 2048 + a real penumbra is a better
    // trade here than 4096 with hard edges.
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.clock = new THREE.Clock();
    this.stage = null;
    this.paused = false;
    this.composer = null;
    this.size = new THREE.Vector2();
    addEventListener('resize', () => this.resize());
    this.resize();
    const loop = () => {
      requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      const t = this.clock.elapsedTime;
      const st = this.stage;
      if (!st) return;
      if (!this.paused) st.update?.(dt, t);
      if (this.composer) this.composer.render(dt); else this.renderer.render(st.scene, st.camera);
    };
    requestAnimationFrame(loop);
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.size.set(w, h);
    if (this.stage) {
      this.stage.camera.aspect = w / h;
      this.stage.camera.updateProjectionMatrix();
      this.composer?.setSize(w, h);
      this.stage.resize?.(w, h);
    }
  }
  // keepPrevious leaves the old stage alive, for stepping indoors and coming back out to it
  setStage(stage, { bloom = 0.26, bloomRadius = 0.9, bloomThreshold = 0.80, keepPrevious = false } = {}) {
    this.renderer.toneMappingExposure = stage.exposure ?? 1.0;
    if (this.stage && this.stage !== stage && !keepPrevious) this.stage.dispose?.();
    this.stage = stage;
    const { scene, camera } = stage;
    // BOTH ping-pong targets must carry the same sample count: EffectComposer draws the
    // scene into `readBuffer`, and render() never resets readBuffer/writeBuffer between
    // frames, so with an odd number of swapping passes the two buffers trade places every
    // frame. clone() copies `samples`, so passing one target with samples is enough; the
    // guard below catches it if that ever changes. When samples is 0 (?aa=smaa, or a GPU
    // with no multisampled targets) EffectComposer allocates its own plain target and the
    // SMAA pass below does the antialiasing instead.
    let rt;
    if (GFX.samples > 0) {
      const db = this.renderer.getDrawingBufferSize(new THREE.Vector2());
      rt = new THREE.WebGLRenderTarget(db.x, db.y, { type: THREE.HalfFloatType, samples: GFX.samples });
    }
    const composer = new EffectComposer(this.renderer, rt);
    if (GFX.msaa && (composer.renderTarget1.samples < 2 || composer.renderTarget2.samples < 2))
      console.warn('[gfx] composer targets disagree on MSAA samples — alpha-tested foliage will render black', composer.renderTarget1.samples, composer.renderTarget2.samples);
    composer.addPass(new RenderPass(scene, camera));
    // No SSAO pass here. GTAOPass was tried and removed: these scenes run a 0.1-2400
    // camera depth range, and its depth-reconstructed AO came out as a screen-aligned
    // rectangle of noise rather than contact shading (verified by inspecting its raw AO
    // output). Grounding is done in the material instead — see addRootShade() in
    // nature.js, which darkens the base of vegetation where it meets the terrain.
    if (bloom > 0) composer.addPass(sanitizeBloom(new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), bloom, bloomRadius, bloomThreshold)));
    composer.addPass(new OutputPass());
    // SMAA is the default antialiasing. It works on the tone-mapped image, so it goes
    // after OutputPass. Skipped when real MSAA is active.
    if (!GFX.msaa) composer.addPass(new SMAAPass(innerWidth, innerHeight));
    this.grade = new ShaderPass(Grade); composer.addPass(this.grade);
    if (stage.grade) Object.entries(stage.grade).forEach(([k, v]) => { if (this.grade.uniforms[k]) { if (Array.isArray(v)) this.grade.uniforms[k].value.set(...v); else this.grade.uniforms[k].value = v; } });
    this.composer?.dispose?.();
    this.composer = composer;
    this.resize();
  }
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    o.geometry?.dispose?.();
    const m = o.material;
    (Array.isArray(m) ? m : m ? [m] : []).forEach((mm) => { for (const k in mm) if (mm[k]?.isTexture) mm[k].dispose(); mm.dispose(); });
  });
}
