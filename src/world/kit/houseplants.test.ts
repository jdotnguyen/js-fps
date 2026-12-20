import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { KitRegistry } from '../registry.ts';
import type { PieceParams } from './types.ts';

const registry = new KitRegistry({ glb: {} });
const build = (id: string, params: PieceParams, seed = 1) =>
  registry.create(id, params, new Rng(seed), undefined as never);

test('plant variants scale geometry and collision together without varying the solid with the seed', () => {
  for (const kind of ['fern', 'palm', 'shrub', 'tall', 'succulent']) {
    const plant = (size: number, seed: number) => build('potted_plant', { kind, size }, seed);
    const a = plant(1, 4), b = plant(1.34, 4);
    assert.deepEqual(a.colliders, plant(1, 8).colliders);
    const dimensions = (out: typeof a) => new THREE.Box3().setFromObject(out.object, true).getSize(new THREE.Vector3());
    assert.ok(dimensions(a).multiplyScalar(1.34).distanceTo(dimensions(b)) < 0.0001);
    const box = (out: typeof a) => new THREE.Vector3(...out.colliders[0]!.max);
    assert.ok(box(a).multiplyScalar(1.34).distanceTo(box(b)) < 0.0001);
    let draws = 0;
    a.object.traverse(mesh => { if (mesh instanceof THREE.Mesh) draws++; });
    assert.ok(draws <= 6, 'plants swapped by story flags must batch even outside the room merge');
  }
});

test('a hanging plant stays attached when the ceiling changes and leaves the floor traversable', () => {
  for (const ceiling of [3.2, 4.5]) {
    const plant = build('hanging_plant', { ceiling, drop: 0.65 });
    assert.equal(plant.colliders.length, 0);
    const box = new THREE.Box3().setFromObject(plant.object, true);
    assert.ok(Math.abs(box.max.y - ceiling) < 0.005);
  }
});
