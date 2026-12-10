import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { surfaceNets } from './surfaceNets.ts';

test('a ball comes out closed, round and facing outward', () => {
  const g = surfaceNets((x, y, z) => Math.hypot(x, y, z) - 0.1, new THREE.Box3(new THREE.Vector3(-0.15, -0.15, -0.15), new THREE.Vector3(0.15, 0.15, 0.15)), 0.01);
  const pos = g.getAttribute('position');
  const index = g.getIndex()!;
  assert.ok(index.count / 3 > 500);
  const edges = new Map<string, number>();
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  for (let t = 0; t < index.count; t += 3) {
    for (let k = 0; k < 3; k++) {
      p[k]!.fromBufferAttribute(pos, index.getX(t + k));
      assert.ok(Math.abs(p[k]!.length() - 0.1) < 0.003);
      const [a, b] = [index.getX(t + k), index.getX(t + ((k + 1) % 3))];
      edges.set(`${a},${b}`, (edges.get(`${a},${b}`) ?? 0) + 1);
    }
    const normal = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0]));
    assert.ok(normal.dot(p[0]) > 0, 'the triangle faces out');
  }
  for (const [edge, n] of edges) {
    assert.equal(n, 1);
    assert.equal(edges.get(edge.split(',').reverse().join(',')), 1, 'every edge is shared by two triangles');
  }
});
