import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { preloadHumans, buildHuman, DESIGNS, villagerDesign, playerDesign } from '../art/human.js';
import { REALMS } from '../data/realms.js';
import { makeCompanion } from '../art/companion.js';
import { installClipTest } from './clip-test.js';
import { guideDesign, makeGuide } from '../art/guides.js';
import { setPortraitRenderer } from '../art/portrait.js';
import { guidePlate } from '../ui/guide-plate.js';
import { applyRealmTheme, realmByKey } from '../data/realms.js';
/* Developer view.
     ?lineup                one of every legacy design
     ?lineup=uniform        the academy uniform in all six realms (male cut)
     ?lineup=uniform-f      the same in the female cut
       add -side, -back or -walk for the other views (e.g. ?lineup=uniform-f-walk)
     ?lineup=badge          a close-up of the collar, tie and house badge
     ?lineup=companions     each realm's companion beside a student of that realm
     ?lineup=pets           the six companions on their own, large
     ?lineup=guides         Tutor Guide, a student for scale, Hint Guide (add -side or -back)
     ?lineup=guides-realms  the Hint Guide in all six realms
     ?lineup=face           head close-up
     ?lineup=back           from behind, for the cape
     ?lineup=<biome>        the student NPCs of one realm                       */
export async function lineup(arg) {
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; document.body.appendChild(r.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#8fa3a8');
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5;
  const sun = new THREE.DirectionalLight('#fff0dc', 2.6); sun.position.set(3, 6, 5); sun.castShadow = true; scene.add(sun); scene.add(new THREE.HemisphereLight('#dfe8f0', '#5a5040', 0.6));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(12, 40), new THREE.MeshStandardMaterial({ color: '#6a6458', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const biome = ['forest', 'snow', 'desert', 'castle', 'blossom', 'lagoon'].includes(arg) ? arg : null;
  const uni = /^(uniform|badge|companions)/.test(arg || '');
  const comps = /^companions/.test(arg || '');
  const petsOnly = /^pets/.test(arg || '');
  const guides = /^guides/.test(arg || '');
  const sex = /(^|-)f($|-)/.test(arg || '') ? 'f' : 'm';
  const view = (/-(side|back|walk)$/.exec(arg || '') || [])[1] || (arg === 'back' ? 'back' : 'front');
  const walking = view === 'walk';
  const guideList = /realms/.test(arg || '') ? REALMS.map((r) => ['hint', r.key]) : [['tutor', 'cognara'], [null, 'cognara'], ['hint', 'cognara']];
  const list = guides ? guideList.map(([kind, realm]) => (kind ? guideDesign(kind, realm) : playerDesign('m', 'ai')))
    : petsOnly ? [] : uni ? REALMS.map((r) => playerDesign(sex, r.id))
    : biome ? [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => villagerDesign(biome, i))
    : Object.keys(DESIGNS).map((k) => DESIGNS[k]);
  await preloadHumans(list);
  const hs = list.map((d, i) => {
    const h = guides && guideList[i][0] ? makeGuide(...guideList[i]) : buildHuman({ design: d });
    h.position.x = (i - (list.length - 1) / 2) * (uni ? 1.05 : guides ? 1.2 : 0.95);
    if (view === 'side') h.rotation.y = Math.PI / 2;
    if (view === 'back') h.rotation.y = Math.PI;
    scene.add(h); return h;
  });
  // each realm's companion, standing beside its student
  const pets = (comps || petsOnly) ? REALMS.map((rm, i) => {
    const c = makeCompanion(rm.key);
    const sc = petsOnly ? 2.4 : 1.5;
    c.scale.setScalar(sc);
    const x = petsOnly ? (i - 2.5) * 1.5 : hs[i].position.x + 0.5;
    c.position.set(x, (c.userData.flies ? (petsOnly ? 1.0 : 1.3) : c.userData.stand * sc), petsOnly ? 0 : 0.34);
    c.rotation.y = petsOnly ? -0.75 : -0.6; scene.add(c); return c;
  }) : [];
  const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
  const x0 = hs.length ? hs[0].position.x : 0;
  if (arg === 'face') { cam.position.set(x0, 1.5, 1.6); cam.lookAt(x0, 1.4, 0); }
  else if (arg === 'badge') { cam.position.set(x0 - 0.06, 1.46, 0.58); cam.lookAt(x0 - 0.04, 1.38, 0); }
  else if (arg === 'back') { cam.position.set(x0, 1.5, -2.6); cam.lookAt(x0, 1.1, 0); }
  else if (walking) { cam.position.set(0, 1.45, list.length * 1.15 + 1.5); cam.lookAt(0, 0.85, 0); }
  else if (petsOnly) { cam.position.set(0, 1.15, 8.0); cam.lookAt(0, 0.62, 0); }
  else if (guides) { cam.position.set(0, 1.25, list.length * 1.2 + 2.6); cam.lookAt(0, 1.0, 0); }
  else if (comps) { cam.position.set(0, 1.35, list.length * 1.2 + 1.0); cam.lookAt(0, 1.0, 0); }
  else { cam.position.set(0, 1.3, list.length * 1.15 + 1.5); cam.lookAt(0, 0.95, 0); }
  // name plates under the uniform lineup, so each realm is identifiable
  if ((uni || petsOnly) && arg !== 'badge') {
    const tags = document.createElement('div');
    tags.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:600 15px system-ui';
    document.body.appendChild(tags);
    REALMS.forEach((rm, i) => {
      const d = document.createElement('div');
      d.textContent = rm.name;
      d.style.cssText = `position:absolute;transform:translate(-50%,0);color:${rm.palette.glow};text-shadow:0 2px 6px #000`;
      tags.appendChild(d); (petsOnly ? pets[i] : hs[i]).userData.tag = d;
    });
  }
  const clock = new THREE.Clock(); let t = 0;
  const v = new THREE.Vector3();
  const step = (dt) => {
    t += dt;
    // walking has to actually move: the garment sims read world motion, so a
    // march on the spot would never show the skirt swing or the cape trailing
    if (walking) hs.forEach((h) => { h.position.z += dt * 1.45; if (h.position.z > 2.2) h.position.z = -7; });
    hs.forEach((h) => (h.userData.tick ? h.userData.tick(t, dt) : h.userData.anim.update(dt, { speed: walking ? 1.45 : (h.userData.speed || 0) })));
    pets.forEach((c) => c.userData.tick(t, dt, { speed: 0 }));
    r.render(scene, cam);
    [...hs, ...(petsOnly ? pets : [])].forEach((h) => { const el = h.userData.tag; if (!el) return;
      v.copy(h.position); v.y += petsOnly ? 0.7 : 1.9; v.project(cam);
      el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`; el.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`; });
  };
  window.walk = () => hs.forEach((h) => (h.userData.speed = 1));
  // freeze the loop so a pose can be inspected or screenshotted without it moving on
  window.freeze = () => r.setAnimationLoop(null);
  window.unfreeze = () => r.setAnimationLoop(() => step(Math.min(0.05, clock.getDelta())));
  window.draw = () => r.render(scene, cam);
  window.gesture = (g) => hs.forEach((h) => h.userData.anim.play(g, 3));
  window.cheer = () => pets.forEach((c) => c.userData.cheer(2));
  window.pets = pets;
  r.setAnimationLoop(() => step(Math.min(0.05, clock.getDelta())));
  for (let i = 0; i < 30; i++) step(1 / 30);
  // the guides' portraits and name plates, in the corner, to check them against the 3D characters
  if (guides) {
    setPortraitRenderer(r);
    guideList.filter(([kind]) => kind).forEach(([kind, realm], i) => {
      const plate = guidePlate(kind, realm);
      plate.style.cssText = `position:fixed;top:14px;left:${16 + i * 184}px`;
      applyRealmTheme(realmByKey(realm), plate);
      document.body.appendChild(plate);
    });
  }
  installClipTest(hs);
  window.hs = hs; window.done = 1;
}
