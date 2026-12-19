import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { loadWithoutTextures } from '../../actors/castModelTestKit.ts';
import { Stalker } from '../../render/fx/stalker.ts';
import { fitStairwellBuild } from './stairwellBuild.ts';
import { fitStairwellHair } from './stairwellHair.ts';
import { lightStairwellStalker } from './stairwellLighting.ts';
import { scalpProjection } from './stairwellScalp.ts';
import { fitStairwellSnarl } from './stairwellSnarl.ts';

const model = new URL('../../../public/assets/models/infected/rusher.glb', import.meta.url);

test('the scalp projection stays in the hair frame when the head turns', async () => {
  const stalker = new Stalker(await loadWithoutTextures(model));
  try {
    fitStairwellBuild(stalker);
    const head = stalker.rig.lookAt.head.bone;
    const { face } = fitStairwellSnarl(head);
    const body = stalker.root.getObjectByProperty('isSkinnedMesh', true);
    assert.ok(body instanceof THREE.SkinnedMesh);
    const projection = scalpProjection(body, face);
    head.rotateX(0.6);
    stalker.root.updateMatrixWorld(true);
    const { position, skinIndex, skinWeight } = body.geometry.attributes;
    const headIndex = body.skeleton.bones.findIndex(bone => bone === head);
    const expected = new THREE.Vector3(), actual = new THREE.Vector3();
    let checked = 0;
    for (let i = 0; i < position.count; i++) {
      // Points with mixed weights also move with the neck.
      if (skinIndex.getX(i) !== headIndex || skinWeight.getX(i) !== 1) continue;
      expected.fromBufferAttribute(position, i).applyMatrix4(projection);
      face.worldToLocal(body.getVertexPosition(i, actual).applyMatrix4(body.matrixWorld));
      assert.ok(expected.distanceTo(actual) < 1e-4);
      checked++;
    }
    assert.ok(checked > 0);
  } finally {
    stalker.dispose();
  }
});

test('disposing the stairwell Stalker releases the hair and each skin texture exactly once', async () => {
  const stalker = new Stalker(await loadWithoutTextures(model));
  const releases = new Map<THREE.Texture | THREE.Material | THREE.BufferGeometry, number>();
  const track = (resource: THREE.Texture | THREE.Material | THREE.BufferGeometry) => {
    if (releases.has(resource)) return;
    releases.set(resource, 0);
    resource.addEventListener('dispose', () => releases.set(resource, releases.get(resource)! + 1));
  };
  try {
    const { face } = fitStairwellSnarl(stalker.rig.lookAt.head.bone);
    const light = new THREE.Vector2();
    lightStairwellStalker(stalker.root, light, face);
    fitStairwellHair(face, light);
    stalker.root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) track(value);
        }
      }
    });
    assert.ok(releases.size > 0);
    const hair = face.getObjectByName('stairwell_stalker_hair');
    assert.ok(hair instanceof THREE.Mesh);
    track(hair.geometry);
    track(hair.material);
  } finally {
    stalker.dispose();
  }
  for (const count of releases.values()) assert.equal(count, 1);
});
