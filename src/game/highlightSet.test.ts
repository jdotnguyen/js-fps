import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { ObjectiveDef } from '../data/types/objectives.ts';
import { HighlightOverlay, type HighlightSource } from '../render/highlightOverlay.ts';
import { activeHighlights, highlightRefOf } from './highlightSet.ts';

const dive: ObjectiveDef = {
  id: 'round_dive',
  title: 'x',
  required: true,
  highlight: 'pickup:P_sample_case',
  targetWhenHeld: { item: 'sample_case', target: 'anchor:dive_case_locker', highlight: 'prop:sample_locker' },
};
const valve: ObjectiveDef = { id: 'obj_valve', title: 'x', required: false, highlight: 'prop:r10_main' };
const rooms: Record<string, string> = { 'pickup:P_sample_case': 'R13b', 'prop:sample_locker': 'R13e', 'prop:r10_main': 'R10' };
const roomOf = (ref: string): string | null => rooms[ref] ?? null;

test('a highlight shows only in the object room, and drops out when the objective completes', () => {
  const none = (): boolean => false;
  assert.deepEqual(activeHighlights([dive, valve], none, 'R02', roomOf), []);
  assert.deepEqual(activeHighlights([dive, valve], none, 'R13b', roomOf), [{ ref: 'pickup:P_sample_case', required: true }]);
  assert.deepEqual(activeHighlights([valve], none, 'R10', roomOf), [{ ref: 'prop:r10_main', required: false }]);
  // Completed: no longer in the active list.
  assert.deepEqual(activeHighlights([], none, 'R13b', roomOf), []);
});

test('targetWhenHeld swaps the highlight to the locker in the same frame', () => {
  const holds = (i: string): boolean => i === 'sample_case';
  assert.equal(highlightRefOf(dive, () => false), 'pickup:P_sample_case');
  assert.equal(highlightRefOf(dive, holds), 'prop:sample_locker');
  assert.deepEqual(activeHighlights([dive], holds, 'R13b', roomOf), []);
  assert.deepEqual(activeHighlights([dive], holds, 'R13e', roomOf), [{ ref: 'prop:sample_locker', required: true }]);
});

test('the overlay draws and clears with the set, and never adds a light', () => {
  const scene = new THREE.Scene();
  const overlay = new HighlightOverlay(scene);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const live = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  scene.add(live);
  const source: HighlightSource = { room: 'R1', parts: [{ geometry, matrix: new THREE.Matrix4().makeTranslation(1, 2, 3) }], live: [live] };
  const lights = (): number => {
    let n = 0;
    scene.traverse((o) => { if ((o as THREE.Light).isLight) n++; });
    return n;
  };
  const before = lights();
  overlay.set([{ key: 'prop:a', source, required: true }]);
  assert.equal(overlay.count, 2, 'one static part and one live mesh');
  overlay.update(1.25);
  assert.equal(lights(), before, 'the glow adds no real light');
  live.position.set(5, 0, 0);
  live.updateMatrixWorld(true);
  overlay.update(1.3);
  assert.equal(overlay.group.children.at(-1)!.matrixWorld.elements[12], 5, 'a live mesh is followed');
  live.visible = false;
  overlay.update(1.4);
  assert.equal(overlay.group.children.at(-1)!.visible, false, 'hidden with its object');
  overlay.set([]);
  assert.equal(overlay.count, 0, 'cleared in the frame the set empties');
  overlay.dispose();
});
