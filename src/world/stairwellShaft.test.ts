import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { shaftBatch } from './stairwellShaft.ts';

test('each spot draws its intersecting shaft bands and leaves the full colour pass intact', () => {
  const parts = [6, 0, 4, 2, 14, 8, 12, 10].map(y => new THREE.BoxGeometry().translate(0, y, 0));
  // Starts below the light but crosses its frustum. A centre-only test would lose it.
  parts.push(new THREE.BoxGeometry(0.1, 9, 0.1).translate(0, 7, 0));
  const mesh = shaftBatch(parts, new THREE.MeshBasicMaterial());
  mesh.position.set(4, 3, -2);
  mesh.updateMatrixWorld();
  const light = new THREE.PerspectiveCamera(15, 1, 0.1, 6);
  const { geometry } = mesh;
  const args = [
    {} as THREE.WebGLRenderer, new THREE.Scene(), new THREE.Camera(), light, geometry,
    new THREE.MeshDepthMaterial(), new THREE.Group(),
  ] as const;
  function draw(y: number) {
    light.position.set(4, y + 3, 2);
    light.updateMatrixWorld();
    mesh.onBeforeShadow(...args);
    const { start, count } = geometry.drawRange;
    const indices = geometry.index!.array.slice(start, start + count);
    mesh.onAfterShadow(...args);
    assert.deepEqual(geometry.drawRange, { start: 0, count: Infinity });
    return Array.from(indices, i => geometry.getAttribute('position').getY(i));
  }
  const high = draw(10);
  assert.ok(high.includes(10.5) && high.includes(11.5), 'both the fitting and the crossing pipe must cast');
  assert.ok(!high.includes(0.5) && !high.includes(14.5), 'distant bands should be skipped');
  assert.deepEqual(draw(30), []);
  assert.ok(draw(0).includes(0.5), 'a subsequent light must get its own range');
  for (const part of parts) part.dispose();
  geometry.dispose();
  args[5].dispose();
  (mesh.material as THREE.Material).dispose();
});
