import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import * as THREE from 'three';
import { loadMainCast, loadWithoutTextures } from './castModelTestKit.ts';
import { heldGripFor, WRAP_FINGER_HALF, WRAP_MARGIN } from './heldGrip.ts';
import { makeHeldPistol, PISTOL_MARKERS, pistolDistance, pistolParts } from './squadPistol.ts';

/** The squad pistol's constants against its model, and the slide kick (squad-sidearms D1, D2, D4). */

const GLB = join(resolve(import.meta.dirname, '../..'), 'public/assets/models/weapons/squad_pistol.glb');

test('the cached index fit follows the loaded surface within one finger radius and margin', async () => {
  const rig = await loadMainCast('mechanic');
  const grip = heldGripFor(rig.handBones, 'pistol')!;
  const points = grip.pointsAt('index', grip.contact.index, grip.splay.index);
  const scene = await loadWithoutTextures(pathToFileURL(GLB));
  scene.updateMatrixWorld(true);
  const toGrip = scene.getObjectByName('grip')!.matrixWorld.clone().invert();
  const tri = new THREE.Triangle();
  const closest = new THREE.Vector3();
  const samples = points.flatMap((p, i) => i ? [p.clone().lerp(points[i - 1]!, 0.5), p] : [p]);
  const distances = samples.map(() => Infinity);
  scene.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh)) return;
    const local = toGrip.clone().multiply(mesh.matrixWorld);
    const { index, attributes } = mesh.geometry as THREE.BufferGeometry;
    const positions = attributes.position!;
    const vertex = (i: number) => index ? index.getX(i) : i;
    for (let i = 0; i < (index?.count ?? positions.count); i += 3) {
      tri.setFromAttributeAndIndices(positions, vertex(i), vertex(i + 1), vertex(i + 2));
      tri.a.applyMatrix4(local);
      tri.b.applyMatrix4(local);
      tri.c.applyMatrix4(local);
      samples.forEach((p, j) => {
        distances[j] = Math.min(distances[j]!, tri.closestPointToPoint(p, closest).distanceTo(p));
      });
    }
  });
  const tolerance = WRAP_FINGER_HALF + WRAP_MARGIN;
  samples.forEach((p, i) => {
    const error = Math.abs(distances[i]! - pistolDistance(p));
    assert.ok(error <= tolerance, `index sample ${i} proxy error ${error} m`);
    assert.ok(distances[i]! >= WRAP_FINGER_HALF - 0.003, `index sample ${i} enters the mesh`);
  });
  assert.ok(distances.at(-1)! <= WRAP_FINGER_HALF + tolerance, 'tip too far from the visible surface');
});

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
