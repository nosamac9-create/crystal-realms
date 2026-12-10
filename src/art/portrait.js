import * as THREE from 'three';
import { makeGuide, guideDesign } from './guides.js';
import { preloadHumans } from './human.js';
import { realmByKey } from '../data/realms.js';

/* Guide portraits, drawn from the real 3D characters.
   The guide is rendered once into an offscreen target with the game's own
   renderer and the pixels are copied to a 2D canvas. There is no image
   file and no data: URL, so it works under the strict CSP. */

const SIZE = 512;
const GOLD_LIGHT = '#FFD9A0';
const pictures = new Map();
let renderer = null;

/** Tell the portraits which renderer to draw with. Called once at boot. */
export function setPortraitRenderer(gameRenderer) { renderer = gameRenderer; }

// A small photo studio: soft sky light, a warm key light and a coloured rim light.
function makeStudio(rimColour) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#FFFFFF', '#4A4658', 1.5));
  const key = new THREE.DirectionalLight('#FFF1DC', 2.4);
  key.position.set(1.2, 1.6, 2.4); scene.add(key);
  const rim = new THREE.DirectionalLight(rimColour, 2.6);
  rim.position.set(-1.6, 1.2, -2); scene.add(rim);
  return scene;
}

// Frame the head and shoulders, a little from the side.
function makeCamera(guide) {
  let head = null;
  guide.traverse((o) => { if (!head && o.isBone && o.name === 'Head') head = o; });
  const at = head.getWorldPosition(new THREE.Vector3());
  at.y += 0.02;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 10);
  camera.position.set(at.x + 0.12, at.y + 0.05, at.z + 1.5);
  camera.lookAt(at.x + 0.03, at.y - 0.06, at.z);
  return camera;
}

// Copy the target's pixels to a canvas. WebGL rows run bottom to top, so flip them.
function toCanvas(target) {
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const image = new ImageData(SIZE, SIZE);
  for (let row = 0; row < SIZE; row++) {
    const from = (SIZE - 1 - row) * SIZE * 4;
    image.data.set(pixels.subarray(from, from + SIZE * 4), row * SIZE * 4);
  }
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas;
}

async function paint(kind, realmKey) {
  await preloadHumans([guideDesign(kind, realmKey)]);
  const guide = makeGuide(kind, realmKey);
  guide.rotation.y = kind === 'tutor' ? 0.3 : -0.3;
  const scene = makeStudio(kind === 'tutor' ? GOLD_LIGHT : realmByKey(realmKey).palette.glow);
  scene.add(guide);
  // a second of animation, so the pose and the carried things have settled
  for (let i = 0; i < 30; i++) guide.userData.tick(i / 30, 1 / 30);
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const before = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha() };
  renderer.setRenderTarget(target);
  renderer.setClearAlpha(0);
  renderer.render(scene, makeCamera(guide));
  renderer.setRenderTarget(before.target);
  renderer.setClearAlpha(before.alpha);
  const canvas = toCanvas(target);
  target.dispose();
  return canvas;
}

/** Draw both portraits ahead of time, so they are ready when a guide first speaks. */
export function warmGuidePortraits(realmKey) {
  guidePortrait('tutor');
  guidePortrait('hint', realmKey);
}

/**
 * A canvas with the guide's portrait. It is blank for a moment the first
 * time, then fills in when the picture has been drawn.
 * @param {'tutor'|'hint'} kind
 * @param {string} realmKey  the realm the player is in
 * @param {number} [size]  canvas size in pixels; small portraits need fewer
 */
export function guidePortrait(kind, realmKey, size = SIZE) {
  const key = kind === 'tutor' ? kind : kind + realmKey;
  if (!pictures.has(key)) pictures.set(key, paint(kind, realmKey));
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  canvas.className = 'guide-portrait';
  pictures.get(key).then((picture) => canvas.getContext('2d').drawImage(picture, 0, 0, size, size));
  return canvas;
}
