import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BulletMarks } from './bulletMarks.ts';

test('impact effects reuse a fixed pool, expire on game time and release their GPU resources', () => {
  const scene = new THREE.Scene();
  const fx = new BulletMarks(scene);
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 300; i++) {
    fx.hit(point, normal, i % 2 ? 'glass' : 'metal');
    fx.update(0.01);
  }
  const meshes = scene.children as THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
  assert.equal(meshes.length, 2);
  let released = 0;
  for (const mesh of meshes) {
    assert.ok(mesh.count > 0 && mesh.count <= mesh.instanceMatrix.count);
    mesh.addEventListener('dispose', () => released++);
    mesh.material.addEventListener('dispose', () => released++);
    mesh.geometry.addEventListener('dispose', () => released++);
  }
  fx.update(1);
  fx.update(0);
  assert.equal(meshes.filter(mesh => mesh.count === 0).length, 1);
  fx.dispose();
  assert.equal(released, 6);
  assert.equal(scene.children.length, 0);
});
