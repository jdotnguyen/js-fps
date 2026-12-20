import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { KitRegistry } from '../registry.ts';
import { deskHeight } from './serviceDesk.ts';
import type { PieceParams } from './types.ts';

const registry = new KitRegistry({ glb: {} });
const build = (id: string, p: PieceParams = {}) => registry.create(id, p, new Rng(1), undefined as never);

test('the shared desk supports surface props across both returns at the placement height', () => {
  for (const exec of [false, true]) {
    const { object, colliders } = build('reception_desk', { exec, sign: false });
    const box = colliders[0]!;
    object.updateMatrixWorld();
    for (const x of [box.min[0] + 0.055, 0, box.max[0] - 0.055]) {
      for (const z of [-0.34, 0.34]) {
        const hit = new THREE.Raycaster(new THREE.Vector3(x, 1, z), new THREE.Vector3(0, -1, 0))
          .intersectObject(object)[0];
        assert.ok(hit && Math.abs(hit.point.y - deskHeight) < 0.005);
      }
    }
  }
});

test('standalone equipment uses a common worktop origin and requires no Signals state', () => {
  for (const id of ['desk_crt', 'desk_keyboard', 'desk_task_lamp']) {
    const piece = build(id);
    const box = new THREE.Box3().setFromObject(piece.object, true);
    assert.ok(Math.abs(box.min.y) < 0.001, id);
    assert.ok(!piece.listeners?.length && !piece.colliders.length, id);
  }
});

test('desktop pieces rest on the placement plane and retain their catalogue collision proxies', () => {
  for (const [id, old] of [['desk_telephone', 'office_phone'], ['desk_call_pad', 'notepad'],
    ['desk_reminders', 'sticky_notes'], ['desk_pencils', 'pencil_cup']] as const) {
    const model = build(id);
    const bounds = new THREE.Box3().setFromObject(model.object, true);
    assert.ok(Math.abs(bounds.min.y) < 0.001, id);
    const original = build(old).colliders[0]!;
    for (const corner of ['min', 'max'] as const) {
      const v = new THREE.Vector3(...model.colliders[0]![corner]);
      assert.ok(v.distanceTo(new THREE.Vector3(...original[corner])) < 1e-6, id);
    }
    assert.equal(build(id, { solid: false }).colliders.length, 0, id);
  }
});
