import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { coffeeTable } from './coffeeTable.ts';
import { PieceBuilder } from './types.ts';

test('the tabletop supports the placed props at collider height across the usable surface', () => {
  for (const [width, depth, finish] of [[1.1, 0.55, 'worn'], [1.4, 0.7, 'honey'], [1.2, 0.6, 'walnut']] as const) {
    const pb = new PieceBuilder();
    coffeeTable(pb, width, depth, finish);
    const { object, colliders } = pb.build();
    object.updateMatrixWorld();
    const surface = colliders[0]!.max[1];
    assert.equal(surface, 0.44, 'surface anchor for existing documents and mugs');
    for (const x of [-width / 2 + 0.08, 0, width / 2 - 0.08]) {
      for (const z of [-depth / 2 + 0.08, 0, depth / 2 - 0.08]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x, 1, z), new THREE.Vector3(0, -1, 0));
        const hit = ray.intersectObject(object)[0];
        assert.ok(hit && Math.abs(hit.point.y - surface) < 0.001);
      }
    }
    // The fire swap bypasses room batching. It must not issue a draw for every slat or fitting.
    assert.ok(object.children.length <= 5);
  }
});
