import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import * as THREE from 'three';
import { makeHeldPistol, PISTOL_MARKERS, pistolParts } from './squadPistol.ts';

/** The squad pistol's constants against its model, and the slide kick (squad-sidearms D1, D2, D4). */

const GLB = join(resolve(import.meta.dirname, '../..'), 'public/assets/models/weapons/squad_pistol.glb');

test('marker constants match the model\'s markers', async () => {
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(GLB);
  const node = (name: string) => doc.getRoot().listNodes().find((n) => n.getName() === name)!;
  for (const name of ['muzzle', 'ejectPort', 'grip'] as const) {
    const t = new THREE.Vector3(...(node(name).getTranslation() as [number, number, number]));
    assert.ok(t.distanceTo(PISTOL_MARKERS[name]) < 1e-4, `${name} ${t.toArray()} vs ${PISTOL_MARKERS[name].toArray()}`);
  }
  const q = new THREE.Quaternion(...(node('grip').getRotation() as [number, number, number, number]));
  assert.ok(q.angleTo(PISTOL_MARKERS.gripRotation) < 1e-3, 'grip rotation');
});

test('a held pistol has its markers before the model loads, with its grip marker on the given frame', () => {
  const frame = { position: new THREE.Vector3(0.01, -0.07, 0.02), quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, -0.2, 1.1)) };
  const held = makeHeldPistol(frame);
  const parts = pistolParts(held);
  held.updateMatrixWorld(true);
  const p = parts.grip.getWorldPosition(new THREE.Vector3());
  const q = parts.grip.getWorldQuaternion(new THREE.Quaternion());
  assert.ok(p.distanceTo(frame.position) < 1e-6, 'grip marker at the frame');
  assert.ok(q.angleTo(frame.quaternion) < 1e-5, 'grip marker turned to the frame');
  assert.ok(parts.muzzle.position.distanceTo(PISTOL_MARKERS.muzzle) < 1e-9);
});
