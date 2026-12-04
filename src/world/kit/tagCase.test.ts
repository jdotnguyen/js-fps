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

// level-kit "Tamper seal strip" (openspec ep02-keeper-and-track-escape D1): the seal on the keeper's hatch.
const seal = TAG_CASE_PIECES.find((p) => p.id === 'tamper_seal')!;
const buildSeal = (params: Record<string, string | number | boolean> = {}) => seal.generate(params, undefined as never, undefined as never);

test('tamper_seal: an intact strip runs level across the seam; no collider, no prompt', () => {
  const out = buildSeal({ width: 0.6, y: 1.2 });
  assert.equal(out.colliders.length, 0);
  assert.equal(out.interactions?.length ?? 0, 0);
  assert.equal(named(out.object, 'seal'), 1);
  const box = new THREE.Box3().setFromObject(out.object);
  assert.ok(Math.abs(box.max.x - 0.3) < 0.01 && Math.abs(box.min.x + 0.3) < 0.01, 'spans the width');
  assert.ok(box.min.y > 1.15 && box.max.y < 1.25, 'one level strip at its height');
  assert.ok(box.max.z <= 0 && box.min.z > -0.01, 'flat on the wall, in front of it');
});

test('tamper_seal: a cut seal hangs in two pieces with a gap over the seam', () => {
  const out = buildSeal({ seal: 'cut', width: 0.6, y: 1.2 });
  assert.equal(out.colliders.length, 0);
  const pieces = meshes(out.object).filter((m) => (m.material as THREE.Material).name === 'case-seal');
  assert.equal(pieces.length, 4, 'two stuck stubs and two hanging ends');
  const box = new THREE.Box3().setFromObject(out.object);
  assert.ok(box.min.y < 1.0, 'the ends hang below the line of the strip');
  const centres = pieces.map((m) => new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()).x);
  assert.ok(!centres.some((x) => Math.abs(x) < 0.03), 'nothing bridges the seam');
});
