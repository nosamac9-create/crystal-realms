import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { softShadow } from '../engine/quality.js';
import { texturesReady } from '../engine/nature.js';
import { makeParticles } from '../engine/particles.js';
import { buildHuman, preloadHumans } from '../art/human.js';
import { makeGuide, preloadGuides } from '../art/guides.js';
import { loadLibraryProps } from '../art/blender-props.js';
import { createGuideVisits } from './guide-visit.js';
import { buildLibraryRoom, floorHeight, ROOM, SPOTS } from './library-room.js';
import { createRoomWalk, nearestUsable, createUseKey } from './room-walk.js';

/* Inside the course library. The player walks around the reading room and
   presses E at a chapter bookshelf, the study desk, the lectern or the door.
   What each of those opens is decided by the hooks from app.js. */

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function makeLabel(host, html) {
  const label = document.createElement('div');
  label.className = 'tag3d lib';
  label.innerHTML = html;
  host.appendChild(label);
  return label;
}

function windowLight() {
  const light = new THREE.DirectionalLight('#ffe2b8', 1.5);
  light.position.set(3, 13, -6);
  softShadow(light, { radius: 3, normalBias: 0.03 });
  Object.assign(light.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  return light;
}

/**
 * @param {object} options
 * @param {object} options.realm  the realm of the course
 * @param {object} options.look  the player's character design
 * @param {string[]} options.wearing  house items the player has on (scarf, cape, hat)
 * @param {Array} options.chapters  [{ id, name, number, mastery, locked, note }]
 * @param {object} options.hooks  { onNear, onShelf, onDesk, onTutor, onLeave, busy }
 */
export async function createLibrary({ engine, input, realm, look, wearing = [], chapters, labelsEl, hooks }) {
  const [prop] = await Promise.all([loadLibraryProps(realm), preloadHumans([look]), preloadGuides(realm.key)]);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1c1510');
  const roomLight = new THREE.PMREMGenerator(engine.renderer);
  const reflections = roomLight.fromScene(new RoomEnvironment(), 0.04);
  roomLight.dispose();
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.3;
  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 200);

  const room = buildLibraryRoom(realm, prop, chapters);
  const sun = windowLight();
  const dust = makeParticles({ kind: 'pollen', color: '#ffe9b8', count: 70, box: [12, 6, 18], size: 0.12, seed: 4 });
  scene.add(room.group, sun, sun.target, dust);

  const player = buildHuman({ design: look, scarf: wearing.includes('scarf') ? '#a8432e' : null, cape: wearing.includes('cape') ? '#2c3e5c' : null, hat: wearing.includes('hat') });
  player.position.copy(SPOTS.entry);
  player.rotation.y = Math.PI;
  const tutor = makeGuide('tutor');
  tutor.position.copy(SPOTS.tutor);
  scene.add(player, tutor);
  const visits = createGuideVisits({ scene, realmKey: realm.key, tutor, ground: floorHeight });
  await texturesReady();

  const labels = labelsEl.appendChild(document.createElement('div'));
  const tags = room.shelves.map((shelf) => ({
    at: shelf.label,
    el: makeLabel(labels, `<b>Chapter ${shelf.chapter.number} · ${shelf.chapter.name}</b><i>${shelf.chapter.note}</i>`),
  }));
  tags.push({ at: SPOTS.desk.clone().setY(2.2), el: makeLabel(labels, '<b>Study desk</b><i>Your notes</i>') });

  const usable = room.shelves.map((shelf) => ({
    pos: shelf.front, r: 2.3, verb: 'Browse', label: `Chapter ${shelf.chapter.number} · ${shelf.chapter.name}`,
    action: () => hooks.onShelf(shelf.chapter.id),
  }));
  usable.push({ pos: SPOTS.desk, r: 2.0, verb: 'Sit', label: 'Study desk', action: () => hooks.onDesk() });
  usable.push({ pos: SPOTS.lectern, r: 2.3, verb: 'Ask', label: 'Tutor Guide', action: () => hooks.onTutor() });
  usable.push({ pos: SPOTS.door, r: 2.0, verb: 'Leave', label: 'Back outside', action: () => hooks.onLeave() });

  const walk = createRoomWalk({ input, player, room: { minX: -ROOM.halfWidth, maxX: ROOM.halfWidth, minZ: -ROOM.halfDepth, maxZ: ROOM.halfDepth, blocks: room.blocks } });
  const pressedUse = createUseKey(input);
  let turn = 0, tilt = 0.24, distance = 4.6, near = null, talkView = null;
  const eye = new THREE.Vector3(), wanted = new THREE.Vector3(), point = new THREE.Vector3();
  input.onTap = () => near?.action();

  function keepInside(position) {
    position.x = clamp(position.x, -ROOM.halfWidth + 1.7, ROOM.halfWidth - 1.7);
    position.z = clamp(position.z, -ROOM.halfDepth + 0.6, ROOM.halfDepth - 0.6);
    position.y = clamp(position.y, 1.0, 4.8);
    return position;
  }

  function walkedIntoDoor() {
    return player.position.z > SPOTS.door.z - 0.1 && Math.abs(player.position.x) < 1.0;
  }

  function followPlayer(dt) {
    const drag = input.consumeLook();
    turn -= drag.dx * 0.005;
    tilt = clamp(tilt + drag.dy * 0.004, 0.08, 0.9);
    distance = clamp(distance + input.consumeZoom() * 0.5, 2.6, 7);
    eye.copy(player.position); eye.y += 1.5;
    wanted.set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)).multiplyScalar(distance).add(eye);
    camera.position.lerp(keepInside(wanted), Math.min(1, dt * 8));
    camera.lookAt(eye);
  }

  function placeLabels() {
    for (const tag of tags) {
      point.copy(tag.at);
      const far = point.distanceTo(camera.position);
      point.project(camera);
      const visible = point.z < 1 && far < 14;
      tag.el.style.display = visible ? '' : 'none';
      if (visible) tag.el.style.transform = `translate(-50%,-100%) translate(${(point.x * 0.5 + 0.5) * innerWidth}px, ${(-point.y * 0.5 + 0.5) * innerHeight}px) scale(${clamp(8 / far, 0.7, 1)})`;
    }
  }

  camera.position.copy(SPOTS.entry).add(new THREE.Vector3(0, 2.4, 2.4));

  return {
    scene, camera, player, realmKey: realm.key, exposure: 1.05, grade: { sat: 1.1, contrast: 1.05, vignette: 0.5 },
    // A guide comes to the player while a dialogue is open. Returns the function that sends them away.
    summonGuide(kind) {
      const view = visits.arrive(kind, player, camera);
      talkView = { from: keepInside(view.from), lookAt: view.lookAt };
      return () => { visits.leave(); talkView = null; };
    },
    update(dt, time) {
      const free = !talkView && !hooks.busy();
      const speed = free ? walk.move(dt, turn) : 0;
      player.position.y += (floorHeight(player.position.x, player.position.z) - player.position.y) * Math.min(1, dt * 12);
      player.userData.anim.update(dt, { speed });
      if (talkView) { camera.position.lerp(talkView.from, 0.08); camera.lookAt(talkView.lookAt); }
      else followPlayer(dt);

      for (const guide of Object.values(visits.guides)) guide.userData.tick(time, dt);
      visits.update(dt);
      for (const shelf of room.shelves) shelf.crystal.userData.tick(time);
      dust.userData.tick(time, eye);

      near = free ? nearestUsable(usable, player.position) : null;
      hooks.onNear(near);
      if (pressedUse() && near) near.action();
      if (speed > 0 && walkedIntoDoor()) hooks.onLeave();
      placeLabels();
    },
    dispose() {
      input.onTap = null;
      labels.remove();
      reflections.dispose();
      room.shell.traverse((part) => { part.geometry?.dispose(); part.material?.map?.dispose(); });
    },
  };
}
