import * as THREE from 'three';

/* Walking inside a room (the library, the house).
   There is no physics engine here: the room is a rectangle, and the furniture
   is a list of circles and boxes that the player is pushed out of. */

const BODY = 0.4;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function pushOutOfCircle(position, circle) {
  const dx = position.x - circle.x, dz = position.z - circle.z;
  const distance = Math.hypot(dx, dz), closest = circle.r + BODY;
  if (distance >= closest || distance === 0) return;
  position.x = circle.x + (dx / distance) * closest;
  position.z = circle.z + (dz / distance) * closest;
}

function pushOutOfBox(position, box) {
  const dx = position.x - box.x, dz = position.z - box.z;
  const insideX = box.hw + BODY - Math.abs(dx), insideZ = box.hd + BODY - Math.abs(dz);
  if (insideX <= 0 || insideZ <= 0) return;
  if (insideX < insideZ) position.x += Math.sign(dx) * insideX;
  else position.z += Math.sign(dz) * insideZ;
}

function turnTowards(player, angle, dt) {
  let turn = angle - player.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  player.rotation.y += turn * Math.min(1, dt * 12);
}

/**
 * @param {object} options
 * @param {Input} options.input
 * @param {THREE.Object3D} options.player
 * @param {object} options.room  { minX, maxX, minZ, maxZ, blocks: [{x, z, r} or {x, z, hw, hd}] }
 */
export function createRoomWalk({ input, player, room }) {
  const step = new THREE.Vector3();
  // `walk.player` can be swapped when the character is rebuilt
  const walk = { player, move };

  /** Move the player for one frame, relative to the camera's turn. Returns the speed for the walk animation. */
  function move(dt, cameraTurn) {
    const axis = input.axis();
    const sin = Math.sin(cameraTurn), cos = Math.cos(cameraTurn);
    step.set(-sin * axis.y + cos * axis.x, 0, -cos * axis.y - sin * axis.x);
    const push = Math.min(1, step.length());
    if (push < 0.01) return 0;
    const speed = (axis.run ? 5 : 3) * push;
    step.normalize();
    const position = walk.player.position;
    position.x += step.x * speed * dt;
    position.z += step.z * speed * dt;
    for (const block of room.blocks) (block.r ? pushOutOfCircle : pushOutOfBox)(position, block);
    position.x = clamp(position.x, room.minX + BODY, room.maxX - BODY);
    position.z = clamp(position.z, room.minZ + BODY, room.maxZ - BODY);
    turnTowards(walk.player, Math.atan2(step.x, step.z), dt);
    return speed;
  }

  return walk;
}

/** The closest thing in reach of the player, or null. Each thing is { pos, r, ... }. */
export function nearestUsable(things, position) {
  let nearest = null, best = Infinity;
  for (const thing of things) {
    const distance = Math.hypot(thing.pos.x - position.x, thing.pos.z - position.z);
    if (distance < thing.r && distance < best) { best = distance; nearest = thing; }
  }
  return nearest;
}

/** Returns a function that is true only on the frame the E key goes down. */
export function createUseKey(input) {
  let held = false;
  return () => {
    const down = input.keys.has('e');
    const pressed = down && !held;
    held = down;
    return pressed;
  };
}
