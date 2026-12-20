import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';
import type { PieceParams } from './types.ts';

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= new THREE.MeshStandardMaterial()),
}) as unknown as Materials;
const registry = new KitRegistry({ glb: {} });
const build = (id: string, params: PieceParams) => registry.create(id, params, new Rng(1), mats);

test('sofa variants keep the same hip marks and a supporting surface at every seat', () => {
  for (const width of [1, 1.8, 2, 2.6]) {
    const standard = build('sofa', { width });
    const club = build('sofa', { width, breakfast: true });
    assert.deepEqual(standard.spots, club.spots);
    for (const { object, spots } of [standard, club]) {
      object.updateMatrixWorld();
      assert.ok(spots?.length);
      for (const spot of spots) {
        const origin = new THREE.Vector3(...spot.pos);
        origin.y += spot.seat! + 0.05;
        const ray = new THREE.Raycaster(origin, new THREE.Vector3(0, -1, 0));
        const contact = ray.intersectObject(object)[0];
        assert.ok(contact && Math.abs(contact.distance - 0.05) < 0.01, 'seat supports the hip mark within 1 cm');
      }
    }
  }
});

test('a movable chair keeps the fixed chair footprint and all visible parts under one prop transform', () => {
  const fixed = build('chair', { fixed: true });
  const prop = build('chair', { id: 'test_chair' });
  assert.deepEqual(prop.colliders, fixed.colliders);
  const group = prop.object.getObjectByName('prop:test_chair');
  assert.ok(group?.userData.dynamic && group.userData.propId === 'test_chair');
  assert.equal(prop.object.children.length, 1);
  assert.ok(group.children.length <= 2);
  const a = new THREE.Box3().setFromObject(fixed.object, true);
  const b = new THREE.Box3().setFromObject(group, true);
  assert.ok(a.min.distanceTo(b.min) < 1e-5 && a.max.distanceTo(b.max) < 1e-5);
});
