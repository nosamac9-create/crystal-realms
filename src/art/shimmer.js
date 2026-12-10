import * as THREE from 'three';
import { glowTexture } from './companion.js';

/* The crystal shimmer a guide arrives and leaves in: small shards that
   spiral up around them and a soft flash of light. It is drawn with
   glowing materials only. A real light would make the scene rebuild its
   shaders every time it is switched on. */

const SHARDS = 18;
const SECONDS = 0.9;
const HEIGHT = 2.1;
const RADIUS = 0.6;

function makeShards() {
  const shape = new THREE.OctahedronGeometry(0.055, 0);
  shape.scale(1, 1.9, 1);
  const glow = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const shards = new THREE.InstancedMesh(shape, glow, SHARDS);
  shards.frustumCulled = false;
  return shards;
}

function makeFlash() {
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  flash.position.y = HEIGHT / 2;
  return flash;
}

/**
 * Build the shimmer. It stays hidden until play() is called.
 * @returns {THREE.Group} with userData.play(position, colour) and userData.update(dt)
 */
export function makeShimmer() {
  const shimmer = new THREE.Group();
  const shards = makeShards(), flash = makeFlash();
  const shard = new THREE.Object3D();
  let age = SECONDS;
  shimmer.add(shards, flash);
  shimmer.visible = false;

  shimmer.userData.play = (position, colour) => {
    shimmer.position.copy(position);
    shards.material.color.set(colour);
    flash.material.color.set(colour);
    age = 0;
    shimmer.visible = true;
  };

  shimmer.userData.update = (dt) => {
    if (!shimmer.visible) return;
    age += dt;
    const progress = Math.min(1, age / SECONDS);
    // grows to full strength in the middle, then fades out
    const strength = Math.sin(Math.PI * progress);
    for (let i = 0; i < SHARDS; i++) {
      const turn = i * 2.4 + progress * 5;
      shard.position.set(Math.cos(turn) * RADIUS, ((i / SHARDS + progress) % 1) * HEIGHT, Math.sin(turn) * RADIUS);
      shard.rotation.set(0, turn, 0.3);
      shard.scale.setScalar(strength);
      shard.updateMatrix();
      shards.setMatrixAt(i, shard.matrix);
    }
    shards.instanceMatrix.needsUpdate = true;
    flash.scale.set(0.01 + strength * 1.7, 0.01 + strength * 2.8, 1);
    flash.material.opacity = strength * 0.65;
    if (progress >= 1) shimmer.visible = false;
  };
  return shimmer;
}
