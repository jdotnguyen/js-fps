import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CASE_H, TAG_CASE_PIECES } from './tagCase.ts';

// level-kit "The TAG case prop" (openspec ep02-jay-pass D10): the case Josh carried down, found open and empty.

const piece = TAG_CASE_PIECES[0]!;
const build = (params: Record<string, string | number | boolean> = {}) => piece.generate(params, undefined as never, undefined as never);
const meshes = (o: THREE.Object3D): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  o.traverse((c) => void ((c as THREE.Mesh).isMesh && out.push(c as THREE.Mesh)));
  return out;
};
const named = (o: THREE.Object3D, mat: string): number => meshes(o).filter((m) => (m.material as THREE.Material).name === `case-${mat}`).length;

test('closed and sealed: one shell, the seal whole across the latch, no prompt, a collider the size of the case', () => {
  const out = build();
  assert.equal(out.interactions?.length ?? 0, 0);
  assert.equal(named(out.object, 'seal'), 1);
  assert.equal(named(out.object, 'foam'), 0, 'the foam is inside');
  assert.equal(out.colliders.length, 1);
  const box = new THREE.Box3().setFromObject(out.object);
  assert.ok(box.max.y <= CASE_H + 0.01 && box.min.y >= -0.001, 'stands on its surface');
});

test('open, empty and cut: the lid stands back, the cut-out is bare, the seal hangs in two pieces', () => {
  const open = build({ open: true, empty: true, seal: 'cut' });
  assert.equal(named(open.object, 'seal'), 2);
  assert.equal(named(open.object, 'vial'), 0, 'nothing in the foam');
  assert.ok(named(open.object, 'foam') >= 2, 'foam in the base and the lid');
  const box = new THREE.Box3().setFromObject(open.object);
  assert.ok(box.max.y > 0.3, 'the lid stands up behind it');
  const full = build({ open: true, empty: false });
  assert.equal(named(full.object, 'vial'), 1);
});
