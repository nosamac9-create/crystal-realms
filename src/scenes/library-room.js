import * as THREE from 'three';
import { MAT } from '../art/buildings.js';
import { makeCrystal } from '../art/crystal.js';

/* The library's reading room: walls, furniture and lights.
   The door is in the south wall (+z) and the Tutor Guide's lectern is at the north end.
   Props come from the Blender file through the `prop` function (art/library-props.js). */

export const ROOM = { halfWidth: 7, halfDepth: 10, height: 7.6 };
export const DAIS = { x: 0, z: -7, top: 0.32 };
export const SPOTS = {
  entry: new THREE.Vector3(0, 0, 6.8),
  door: new THREE.Vector3(0, 0, 9.4),
  lectern: new THREE.Vector3(0, DAIS.top, -5.9),
  tutor: new THREE.Vector3(0, DAIS.top, -6.9),
  desk: new THREE.Vector3(4.4, 0, -8.3),
};

// bookshelf places along the side walls, nearest the door first: left, right, left, right ...
const SHELF_ROWS = [5.6, 1.8, -2.0, -5.8];
const TABLES = [[-2.9, 3.6], [2.9, 3.6], [-2.9, -0.6], [2.9, -0.6]];
const QUARTER = Math.PI / 2;
const WINDOW_GLOW = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffc070', emissiveIntensity: 1.1, roughness: 0.3 });

/** Floor height at a point: the dais under the lectern has two low steps. */
export function floorHeight(x, z) {
  const fromDais = Math.hypot(x - DAIS.x, z - DAIS.z);
  if (fromDais < 2.0) return DAIS.top;
  return fromDais < 2.5 ? DAIS.top / 2 : 0;
}

function box(width, height, depth, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

// A long carpet in the realm's colours, drawn on a canvas.
function runnerTexture(palette) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 1024;
  const pen = canvas.getContext('2d');
  pen.fillStyle = palette.deep; pen.fillRect(0, 0, 256, 1024);
  pen.strokeStyle = palette.accent; pen.lineWidth = 10; pen.strokeRect(14, 14, 228, 996);
  pen.strokeStyle = palette.primary; pen.lineWidth = 4; pen.strokeRect(30, 30, 196, 964);
  pen.fillStyle = palette.primary;
  for (let y = 110; y < 1024; y += 134) {
    pen.beginPath(); pen.moveTo(128, y - 44); pen.lineTo(176, y); pen.lineTo(128, y + 44); pen.lineTo(80, y); pen.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildShell(realm) {
  const shell = new THREE.Group();
  const { halfWidth: w, halfDepth: d, height: h } = ROOM;
  const plaster = MAT.plaster('#e4d4b6'), panel = MAT.planks('#5e4230'), timber = MAT.timber('#3e2c20');
  shell.add(box(w * 2 + 0.6, 0.3, d * 2 + 0.6, MAT.planks('#7c5c40'), 0, -0.15, 0));
  shell.add(box(w * 2 + 0.6, 0.3, d * 2 + 0.6, MAT.planks('#3a2a1e'), 0, h + 0.15, 0));
  for (const side of [-1, 1]) {
    shell.add(box(0.3, h, d * 2, plaster, side * (w + 0.15), h / 2, 0));
    shell.add(box(w * 2, h, 0.3, plaster, 0, h / 2, side * (d + 0.15)));
    shell.add(box(w * 2, 1.2, 0.06, panel, 0, 0.6, side * (d - 0.03)));
    // posts between the bookshelf bays, and a small glowing window above each bay
    for (const z of [7.5, 3.7, -0.1, -3.9, -7.7]) shell.add(box(0.36, h, 0.44, timber, side * (w - 0.18), h / 2, z));
    for (const z of SHELF_ROWS) {
      shell.add(box(0.08, 1.0, 1.9, timber, side * (w - 0.04), 6.35, z));
      shell.add(box(0.1, 0.84, 1.7, WINDOW_GLOW, side * (w - 0.05), 6.35, z));
    }
  }
  for (let z = -8; z <= 8; z += 4) shell.add(box(w * 2, 0.4, 0.34, timber, 0, h - 0.2, z));
  for (const x of [-3.5, 3.5]) shell.add(box(0.3, 0.3, d * 2, timber, x, h - 0.5, 0));
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 12.6), new THREE.MeshStandardMaterial({ map: runnerTexture(realm.palette), roughness: 1 }));
  runner.rotation.x = -QUARTER;
  runner.position.set(0, 0.012, 2.4);
  runner.receiveShadow = true;
  shell.add(runner);
  return shell;
}

function placed(object, x, y, z, turn = 0) {
  object.position.set(x, y, z);
  object.rotation.y = turn;
  return object;
}

// One bookshelf per chapter along the side walls; the places left over get a plain shelf.
function buildShelves(prop, chapters) {
  const group = new THREE.Group(), shelves = [];
  const wallX = ROOM.halfWidth - 0.02;
  SHELF_ROWS.forEach((z, row) => {
    for (const side of [-1, 1]) {
      group.add(placed(prop('Bookshelf'), side * wallX, 0, z, -side * QUARTER));
      const chapter = chapters[row * 2 + (side < 0 ? 0 : 1)];
      if (!chapter) continue;
      const crystal = makeCrystal(chapter.mastery, { locked: chapter.locked, scale: 0.46 });
      crystal.children.slice(4).forEach((part) => (part.visible = false));
      crystal.position.set(side * (wallX - 0.28), 5.28, z);
      group.add(crystal);
      shelves.push({ chapter, crystal, front: new THREE.Vector3(side * (wallX - 1.6), 0, z), label: new THREE.Vector3(side * (wallX - 0.7), 3.1, z) });
    }
  });
  group.add(placed(prop('Ladder'), -(wallX - 0.63), 0, SHELF_ROWS[0] - 0.7, QUARTER));
  group.add(placed(prop('Ladder'), wallX - 0.63, 0, SHELF_ROWS[1] + 0.7, -QUARTER));
  return { group, shelves };
}

function buildFurniture(prop) {
  const group = new THREE.Group();
  for (const [x, z] of TABLES) {
    group.add(placed(prop('ReadingTable'), x, 0, z, QUARTER));
    group.add(placed(prop('Bench'), x - 0.85, 0, z, QUARTER));
    group.add(placed(prop('Bench'), x + 0.85, 0, z, QUARTER));
    group.add(placed(prop('TableLamp'), x, 0.78, z - 0.5));
    group.add(placed(prop('BookStack'), x - 0.1, 0.78, z + 0.55, x * 0.4));
  }
  const { halfWidth: w, halfDepth: d, height: h } = ROOM;
  group.add(placed(prop('Dais'), DAIS.x, 0, DAIS.z));
  group.add(placed(prop('Lectern'), SPOTS.lectern.x, DAIS.top, SPOTS.lectern.z));
  group.add(placed(prop('TallWindow'), 0, 2.3, -d + 0.02));
  group.add(placed(prop('StudyDesk'), SPOTS.desk.x, 0, -d + 0.5));
  group.add(placed(prop('Chair'), SPOTS.desk.x, 0, -d + 1.3, Math.PI));
  group.add(placed(prop('TableLamp'), SPOTS.desk.x - 0.62, 0.78, -d + 0.42));
  group.add(placed(prop('Globe'), -4.6, 0, -8.8));
  group.add(placed(prop('BookStack'), -5.6, 0, -9.1, 0.6));
  group.add(placed(prop('LibraryDoor'), 0, 0, d - 0.02, Math.PI));
  for (const x of [-3.4, 3.4]) {
    group.add(placed(prop('Banner'), x, 6.9, -d + 0.04));
    group.add(placed(prop('Banner'), x, 6.9, d - 0.04, Math.PI));
  }
  for (const z of [3.6, -1.6]) group.add(placed(prop('Chandelier'), 0, h - 0.4, z));
  return group;
}

function buildLights(realm) {
  const lights = new THREE.Group();
  lights.add(new THREE.HemisphereLight('#ffe6c8', '#3a2a20', 0.55));
  for (const z of [3.6, -1.6]) {
    const candles = new THREE.PointLight('#ffc98a', 30, 17, 1.6);
    candles.position.set(0, ROOM.height - 2.6, z);
    lights.add(candles);
  }
  const lecternGlow = new THREE.PointLight(realm.palette.glow, 7, 8, 1.8);
  lecternGlow.position.set(0, 2.6, SPOTS.lectern.z + 0.6);
  lights.add(lecternGlow);
  return lights;
}

// What the player cannot walk through.
function solidThings() {
  const wallX = ROOM.halfWidth - 0.35;
  const blocks = [
    { x: SPOTS.lectern.x, z: SPOTS.lectern.z, r: 0.5 },
    { x: SPOTS.tutor.x, z: SPOTS.tutor.z, r: 0.45 },
    { x: SPOTS.desk.x, z: -ROOM.halfDepth + 0.5, hw: 1.0, hd: 0.5 },
    { x: SPOTS.desk.x, z: -ROOM.halfDepth + 1.3, r: 0.3 },
    { x: -4.6, z: -8.8, r: 0.5 },
  ];
  for (const [x, z] of TABLES) blocks.push({ x, z, hw: 1.1, hd: 1.3 });
  for (const side of [-1, 1]) blocks.push({ x: side * wallX, z: -0.1, hw: 0.35, hd: 7.6 });
  return blocks;
}

/**
 * @param {object} realm  the realm whose colours the room wears
 * @param {(name: string) => THREE.Object3D} prop  hands out the Blender props
 * @param {Array} chapters  [{ id, name, number, mastery, locked }]
 * @returns {{ group, shell, shelves, blocks }}
 */
export function buildLibraryRoom(realm, prop, chapters) {
  const group = new THREE.Group();
  const shell = buildShell(realm);
  const { group: shelfGroup, shelves } = buildShelves(prop, chapters);
  group.add(shell, shelfGroup, buildFurniture(prop), buildLights(realm));
  return { group, shell, shelves, blocks: solidThings() };
}
