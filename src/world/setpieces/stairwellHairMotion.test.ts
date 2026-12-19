import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { hairMotion } from './stairwellHairMotion.ts';

// A straight strip with rows at the scalp, cheek and each guide point.
function strip() {
  const face = new THREE.Object3D();
  face.scale.setScalar(0.01);
  const geometry = new THREE.BufferGeometry();
  const rows = [0, -12, -42, -72, -102];
  const positions = new THREE.Float32BufferAttribute(rows.flatMap(y => [-3, y, 0, 3, y, 0]), 3);
  geometry.setAttribute('position', positions);
  geometry.setIndex([0, 2, 4, 6].flatMap(i => [i, i + 2, i + 1, i + 1, i + 2, i + 3]));
  geometry.computeVertexNormals();
  const update = hairMotion(face, geometry, [{ start: 0, response: 0 }], rows.length - 1);
  return { face, positions, update };
}

test('a moving strip stays pinned at the cheek and keeps its width and guide lengths', () => {
  const { face, positions, update } = strip();
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(positions, i);
  const pinned = positions.array.slice(0, 12);
  const tip = at(8);
  update(0);
  for (const dt of [1 / 60, 1 / 20, 1 / 120, 1 / 30]) {
    face.rotation.x += 0.12;
    face.position.y -= 0.1;
    update(dt);
    assert.deepEqual(positions.array.slice(0, 12), pinned);
    for (let i = 4; i < positions.count; i += 2) {
      assert.ok(Math.abs(at(i).distanceTo(at(i + 1)) - 6) < 1e-4);
      assert.ok(Math.abs(at(i).distanceTo(at(i - 2)) - 30) < 1e-4);
    }
  }
  assert.ok(at(8).distanceTo(tip) > 1e-4);
});

test('pause holds a swing and teleport discards its momentum', () => {
  const moving = strip();
  moving.update(0);
  moving.face.position.x += 0.2;
  moving.update(1 / 60);
  const paused = moving.positions.array.slice();
  moving.update(0);
  assert.deepEqual(moving.positions.array, paused);

  const fresh = strip();
  moving.face.position.set(10, 0, 0);
  fresh.face.position.copy(moving.face.position);
  for (let i = 0; i < 3; i++) {
    moving.update(1 / 60);
    fresh.update(1 / 60);
    assert.deepEqual(moving.positions.array, fresh.positions.array);
  }
});
