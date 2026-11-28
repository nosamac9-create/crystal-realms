import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { preloadHumans, buildHuman, DESIGNS, villagerDesign } from '../art/human.js';
// Developer view: ?lineup (all designs) · ?lineup=face (close-up) · ?lineup=forest (villagers of a country)
export async function lineup(arg) {
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; document.body.appendChild(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#8fa3a8');
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  const sun = new THREE.DirectionalLight('#fff0dc', 2.6); sun.position.set(3, 6, 5); sun.castShadow = true; scene.add(sun); scene.add(new THREE.HemisphereLight('#dfe8f0', '#5a5040', 0.6));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(12, 40), new THREE.MeshStandardMaterial({ color: '#6a6458', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const biome = ['forest', 'snow', 'desert', 'castle', 'blossom', 'lagoon'].includes(arg) ? arg : null;
  const list = biome ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => villagerDesign(biome, i)) : Object.keys(DESIGNS).map((k) => DESIGNS[k]);
  await preloadHumans(list);
  const hs = list.map((d, i) => { const h = buildHuman(d); h.position.x = (i - (list.length - 1) / 2) * 0.95; scene.add(h); return h; });
  const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
  if (arg === 'face') { cam.position.set(-1.425, 1.5, 1.6); cam.lookAt(-1.425, 1.4, 0); } else if (arg === 'back') { cam.position.set(-1.425, 1.5, -2.6); cam.lookAt(-1.425, 1.1, 0); } else { cam.position.set(0, 1.3, list.length * 1.15 + 1.5); cam.lookAt(0, 0.95, 0); }
  const clock = new THREE.Clock(); let t = 0;
  const step = (dt) => { t += dt; hs.forEach((h) => h.userData.anim.update(dt, { speed: 0 })); r.render(scene, cam); };
  window.walk = () => hs.forEach((h, i) => (h.userData.speed = 1));
  window.gesture = (g) => hs.forEach((h) => h.userData.anim.play(g, 3));
  r.setAnimationLoop(() => step(Math.min(0.05, clock.getDelta())));
  for (let i = 0; i < 30; i++) step(1 / 30);
  window.hs = hs; window.done = 1;
}
