import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { EP01_TRANSIT_PROPS } from './ep01Transit.ts';
import type { PieceParams } from './types.ts';

const materials = new Proxy({} as Record<string, THREE.MeshStandardMaterial>, {
  get: (m, k: string) => (m[k] ??= new THREE.MeshStandardMaterial()),
}) as unknown as Materials;

function make(id: string, params: PieceParams = {}) {
  return EP01_TRANSIT_PROPS.find(def => def.id === id)!.generate({ area: 'transit', ...params }, new Rng(1), materials);
}

test('the trim travels with the car and the tunnel, including a scroll reset', () => {
  const coach = make('ep01_coach', { id: 'test_car', length: 9 });
  const car = coach.object.getObjectByName('prop:test_car');
  assert.ok(car?.userData.dynamic);
  assert.ok(car?.getObjectByName('line-01-livery'));
  const rig = make('ep01_crossing', { autoScroll: true });
  const crosshead = rig.object.getObjectByName('rail-crosshead');
  assert.ok(crosshead);
  const start = crosshead.getWorldPosition(new THREE.Vector3());
  rig.tick!(1, 0.25);
  assert.notDeepEqual(crosshead.getWorldPosition(new THREE.Vector3()), start);
  for (const listener of rig.listeners ?? []) if (listener.event === 'level:reset') listener.fn({});
  assert.deepEqual(crosshead.getWorldPosition(new THREE.Vector3()), start);
});

test('the new terminal fixtures remain bound to room blackout controls after static merging', () => {
  for (const kit of ['ep01_platform', 'ep01_vault']) {
    const out = make(kit, { arrival: true });
    const lenses = new Set(out.lightSlots.map(slot => slot.emissive));
    assert.ok(lenses.size > 0 && !lenses.has(undefined));
    for (const child of out.object.children) {
      child.traverse(mesh => {
        if (!(mesh instanceof THREE.Mesh) || mesh.material.emissive?.getHex() === 0) return;
        assert.ok(child.userData.dynamic, 'static merging would replace the bound lens material');
        assert.ok(out.lightSlots.some(slot => slot.emissive === mesh.material));
        lenses.delete(mesh.material);
      });
    }
    assert.equal(lenses.size, 0);
  }
});
