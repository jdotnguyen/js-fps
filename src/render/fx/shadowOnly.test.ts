import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AoSplit, skipsAo } from '../post.ts';
import { ShadowOnlySwap } from './shadowOnly.ts';

// research-wing "The shadow at the door" (openspec ep02-breach-hide-polish D3): the Stalker at the lab door is seen only
// by its shadow.

function body(): { root: THREE.Group; meshes: THREE.Mesh[]; skin: THREE.MeshStandardMaterial; eyes: THREE.MeshBasicMaterial } {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x553322 });
  const eyes = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skin);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), [skin, eyes]);
  torso.add(head);
  root.add(torso);
  return { root, meshes: [torso, head], skin, eyes };
}

test('shadow only: every mesh writes no colour and no depth, stays out of the AO depth, and still casts its shadow', () => {
  const b = body();
  const swap = new ShadowOnlySwap(b.root);
  swap.set(true);
  for (const mesh of b.meshes) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      assert.equal(m.colorWrite, false, 'no colour output');
      assert.equal(m.depthWrite, false, 'nothing in the depth buffer');
      assert.equal(m.transparent, false, 'not drawn with the see-through pass as a smudge');
      assert.equal(m.visible, true, 'the shadow pass draws only visible materials');
    }
    assert.equal(mesh.castShadow, true);
    assert.ok(skipsAo(mesh), 'nothing of it in the ambient-occlusion depth');
  }
  // Three draws the shadow maps inside the AO scene's render: the body stays in it (writing nothing), and is out of the
  // later passes.
  const scene = new THREE.Scene();
  scene.add(b.root);
  const split = new AoSplit();
  split.beginAoScene(scene);
  for (const mesh of b.meshes) assert.notEqual(mesh.layers.mask, 0, 'in the render the shadow maps are drawn in');
  split.beginBeforeFog();
  for (const mesh of b.meshes) assert.equal(mesh.layers.mask, 0);
  split.beginAfterAo();
  for (const mesh of b.meshes) assert.equal(mesh.layers.mask, 0, 'never drawn with the see-through meshes');
  split.end();
  for (const mesh of b.meshes) assert.equal(mesh.layers.mask, 1);
  // One copy per material, shared between meshes.
  assert.equal((b.meshes[0]!.material as THREE.Material), (b.meshes[1]!.material as THREE.Material[])[0]);
});

test('shadow only: off puts the body back as it was, and the originals are never changed', () => {
  const b = body();
  const swap = new ShadowOnlySwap(b.root);
  swap.set(true);
  swap.set(true);
  swap.set(false);
  assert.equal(b.meshes[0]!.material, b.skin);
  assert.deepEqual(b.meshes[1]!.material, [b.skin, b.eyes]);
  assert.equal(b.skin.colorWrite, true);
  assert.equal(b.skin.depthWrite, true);
  assert.equal(b.eyes.transparent, true);
  assert.ok(!skipsAo(b.meshes[0]!));
  assert.equal(b.meshes[0]!.userData['shadowOnly'], undefined);
  swap.set(true);
  swap.dispose();
  assert.equal(swap.on, false);
  assert.equal(b.meshes[0]!.material, b.skin, 'dispose leaves the body with its own materials');
});
