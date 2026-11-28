import * as THREE from 'three';
import { MAT } from './buildings.js';

// Knowledge crystal: brightness follows mastery; dim crystals lose colour and flicker (forgetting).
const BRIGHT = new THREE.Color('#5ff2e8'), DIM = new THREE.Color('#8f8fa8');
export function crystalColor(m, dim) {
  const c = DIM.clone().lerp(BRIGHT, Math.max(0, Math.min(1, m / 100)));
  if (dim) c.lerp(DIM, 0.45);
  return c;
}
export function makeCrystal(mastery = 50, { dim = false, locked = false, scale = 1 } = {}) {
  const g = new THREE.Group();
  const col = locked ? new THREE.Color('#6a6a7a') : crystalColor(mastery, dim);
  const ei = locked ? 0.05 : 0.12 + (mastery / 100) * 1.15;
  const mat = new THREE.MeshPhysicalMaterial({ color: col, emissive: col, emissiveIntensity: ei * 0.8, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.6, specularIntensity: 1, flatShading: true, transparent: true, opacity: 0.9 });
  const main = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), mat); main.scale.set(0.85, 1.9, 0.85); main.position.y = 1.0; g.add(main);
  const small = [[-0.42, 0.55, 0.1, 0.5, -0.4], [0.4, 0.5, -0.1, 0.45, 0.35], [0.1, 0.45, 0.4, 0.38, 0.2]];
  small.forEach(([x, y, z, s, rz]) => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), mat); m.scale.set(s * 0.8, s * 1.8, s * 0.8); m.position.set(x, y, z); m.rotation.z = rz; g.add(m); });
  // pedestal
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.95, 0.42, 24), MAT.stone('#b4b0a8')); ped.position.y = 0.2; ped.receiveShadow = ped.castShadow = true; g.add(ped);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.03, 8, 48), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: ei * 0.8, metalness: 0.6, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.42; g.add(ring);
  // light pool
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.8, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: locked ? 0 : 0.08 + (mastery / 100) * 0.18, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.05; g.add(pool);
  main.castShadow = true;
  g.scale.setScalar(scale);
  g.userData = { main, mat, ring, pool, mastery, dim, locked, phase: Math.random() * 6 };
  g.userData.tick = (t) => {
    main.rotation.y = t * 0.5 + g.userData.phase;
    main.position.y = 1.0 + Math.sin(t * 1.6 + g.userData.phase) * 0.08;
    if (g.userData.dim) mat.emissiveIntensity = ei * (0.55 + 0.45 * Math.abs(Math.sin(t * 3.1 + g.userData.phase) * Math.sin(t * 1.3)));
  };
  g.userData.setMastery = (m, d = false) => {
    const c = crystalColor(m, d); mat.color.copy(c); mat.emissive.copy(c); mat.emissiveIntensity = (0.12 + (m / 100) * 1.15) * 0.8;
    ring.material.color.copy(c); ring.material.emissive.copy(c); pool.material.color.copy(c); pool.material.opacity = 0.08 + (m / 100) * 0.18;
    g.userData.mastery = m; g.userData.dim = d;
  };
  return g;
}

// Boss gate: stone arch with a swirling seal. Opens once every crystal in the district is restored.
export function makeBossGate(style = '#b0a898', accent = '#ffb84a') {
  const g = new THREE.Group();
  const stone = MAT.stone(style);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 1.1), stone); b.position.set(sx * 2.4, 0.6 + i * 1.2, 0); b.rotation.y = (i % 2) * 0.12; b.castShadow = true; g.add(b); }
  }
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.55, 12, 24, Math.PI), stone); arch.position.y = 4.8; arch.castShadow = true; g.add(arch);
  const key = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshPhysicalMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.1, roughness: 0.1, clearcoat: 1, flatShading: true })); key.position.y = 7.4; key.scale.y = 1.5; g.add(key);
  const sealMat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { time: { value: 0 }, open: { value: 0 }, c1: { value: new THREE.Color('#e8c27a') }, c2: { value: new THREE.Color('#1c2a36') } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float time, open; uniform vec3 c1, c2; varying vec2 vUv;
      void main(){ vec2 p = vUv - 0.5; float r = length(p) * 2.0; float a = atan(p.y, p.x);
        float sw = sin(a * 3.0 + r * 7.0 - time * 1.2) * 0.5 + 0.5;
        float mist = sin(a * 7.0 - r * 13.0 + time * 0.7) * 0.5 + 0.5;
        float rune = smoothstep(0.03, 0.0, abs(r - 0.78)) + smoothstep(0.02, 0.0, abs(r - 0.5)) * 0.6;
        vec3 col = mix(c2 * 0.35, c1 * 0.6, sw * 0.5 + mist * 0.2) + c1 * rune * (0.9 + 0.3 * sin(time * 2.0));
        float alpha = smoothstep(1.0, 0.9, r) * (0.55 + 0.25 * mist) * (1.0 - open * 0.35) + rune * 0.5;
        gl_FragColor = vec4(col * (1.0 + open * 1.5), alpha);
        #include <colorspace_fragment>
      }`,
  });
  const seal = new THREE.Mesh(new THREE.CircleGeometry(2.0, 40), sealMat); seal.position.y = 3.9; g.add(seal);
  // chains (locked look)
  const chainMat = new THREE.MeshStandardMaterial({ color: '#4a4a50', metalness: 0.9, roughness: 0.4 });
  const chains = new THREE.Group();
  for (const d of [-1, 1]) for (let i = 0; i < 9; i++) {
    const l = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 8, 16), chainMat);
    const x = -1.9 + i * 0.48;
    l.position.set(x, 3.9 + d * x * 0.8, 0.25); l.rotation.set(0, i % 2 ? Math.PI / 2 : 0, d * 0.67); chains.add(l);
  }
  g.add(chains);
  g.userData = { sealMat, chains, key };
  g.userData.tick = (t) => { sealMat.uniforms.time.value = t; key.rotation.y = t; };
  g.userData.setOpen = (o) => { chains.visible = !o; sealMat.uniforms.open.value = o ? 1 : 0; };
  return g;
}

// Floating quest marker "!" — gold for the main mission, teal for side missions.
const markerCache = {};
export function makeQuestMarker(kind = 'main') {
  const col = kind === 'main' ? '#ecc77a' : kind === 'side' ? '#8fe0d6' : '#e8a0b0';
  if (!markerCache[kind]) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d');
    const glow = g.createRadialGradient(64, 92, 4, 64, 92, 64); glow.addColorStop(0, col + 'aa'); glow.addColorStop(1, col + '00'); g.fillStyle = glow; g.fillRect(0, 0, 128, 192);
    g.save(); g.translate(64, 92); g.rotate(Math.PI / 4); g.strokeStyle = col; g.lineWidth = 5; g.fillStyle = 'rgba(20,16,12,0.78)'; g.beginPath(); g.rect(-30, -30, 60, 60); g.fill(); g.stroke(); g.restore();
    g.fillStyle = col; g.font = '700 64px "Cormorant Garamond", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 64, 96);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; markerCache[kind] = tex;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerCache[kind], transparent: true, depthTest: false }));
  s.scale.set(0.5, 0.75, 1); s.renderOrder = 10;
  s.userData.tick = (t) => { s.position.y = (s.userData.baseY ?? 0) + Math.sin(t * 2.4) * 0.07; };
  return s;
}
