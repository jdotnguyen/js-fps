import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Level } from './level.ts';
import type { PlayerView } from './playerView.ts';

// openspec examine-objects task 5.3 (D8): while the player examines an object he sees nothing, and after it he sees again.

/** The player at the origin looking down -z, a lamp over a body 6 m ahead. */
function view(): PlayerView {
  const camera = new THREE.PerspectiveCamera(80, 16 / 9, 0.05, 200);
  camera.position.set(0, 1.6, 0);
  camera.lookAt(0, 1.6, -10);
  camera.updateMatrixWorld();
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  return { eye: { x: 0, y: 1.6, z: 0 }, frustum, lights: [{ x: 0, y: 3, z: -6, range: 10, intensity: 20 }], blocked: () => false };
}

test('seenByPlayer reports false while examining and true after', () => {
  // The level's own seen test, on a stand-in for a built level (building one is a level test's worth of memory).
  const level = { examining: false, playerView: view } as unknown as Level;
  const body = { x: 0, y: 1.1, z: -6 };
  assert.equal(Level.prototype.seenByPlayer.call(level, body, 1.25), true, 'in front and lit');
  level.examining = true;
  assert.equal(Level.prototype.seenByPlayer.call(level, body, 1.25), false, 'not while examining');
  level.examining = false;
  assert.equal(Level.prototype.seenByPlayer.call(level, body, 1.25), true, 'seen again once it is put away');
});
