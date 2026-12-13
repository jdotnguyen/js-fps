import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bandageGeometry } from './bandage.ts';

/** A round sleeve of radius 0.05 m hanging from the shoulder, all of it skinned to joint 3. */
function sleeve(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.05, 0.05, 0.3, 12, 6, true).translate(0.2, -0.15, 0).toNonIndexed();
  const count = g.getAttribute('position').count;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 3 : 0)), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)), 4));
  return g;
}

const fit = (joint: number): THREE.BufferGeometry | null =>
  bandageGeometry([sleeve()], joint, new THREE.Vector3(0.2, 0, 0), new THREE.Vector3(0.2, -0.3, 0), new THREE.Vector3(1, 0, 0));

test('the dressing lies just clear of the sleeve, above the elbow, skinned as the sleeve is', () => {
  const out = fit(3)!;
  const at = out.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const r = Math.hypot(at.getX(i) - 0.2, at.getZ(i));
    assert.ok(r > 0.047 && r < 0.06, `radius ${r}`);
    assert.ok(at.getY(i) < -0.1 && at.getY(i) > -0.25, `height ${at.getY(i)}`);
    assert.equal(out.getAttribute('skinIndex').getX(i), 3);
  }
});

test('a body with no sleeve on that joint gets no dressing', () => {
  assert.equal(fit(9), null);
});
