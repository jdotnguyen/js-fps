import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { KitRegistry } from '../registry.ts';

const registry = new KitRegistry({ glb: {} });
const build = (id: string, solid = true, seed = 1) =>
  registry.create(id, { solid }, new Rng(seed), undefined as never);

test('archive cabinet keeps the imported collision and fits its South Line floor space', () => {
  const original = build('filing_cabinet');
  for (const seed of [1, 28]) {
    const cabinet = build('archive_cabinet', true, seed);
    assert.equal(cabinet.colliders.length, original.colliders.length);
    for (const corner of ['min', 'max'] as const) {
      const point = (piece: typeof original) => new THREE.Vector3(...piece.colliders[0]![corner]);
      assert.ok(point(cabinet).distanceTo(point(original)) < 1e-6);
    }
    const bounds = new THREE.Box3().setFromObject(cabinet.object, true);
    assert.ok(Math.abs(bounds.min.y) < 0.001);
    assert.ok(bounds.min.x >= -0.25 && bounds.max.x <= 0.25);
    assert.ok(bounds.min.z >= -0.35 && bounds.max.z <= 0.35, 'handles clear adjacent walkways');
  }
  assert.equal(build('archive_cabinet', false).colliders.length, 0);
});
