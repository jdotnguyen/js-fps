import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildStairwellApproach } from './stairwellApproach.ts';
import { buildStalledLiftCar } from './stairwellLiftCar.ts';

for (const [name, build] of [['approach', buildStairwellApproach], ['lift car and shaft', buildStalledLiftCar]] as const) {
  test(`${name} releases the camera set resources once, without taking ownership of a visitor`, () => {
    const set = build();
    const freed = new Set<unknown>();
    const watch = (asset: THREE.BufferGeometry | THREE.Material | THREE.Texture) => {
      asset.addEventListener('dispose', () => {
        assert.ok(!freed.has(asset));
        freed.add(asset);
      });
    };
    const assets = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
    set.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      assets.add(o.geometry);
      assets.add(o.material);
      if (o.material.map) assets.add(o.material.map);
    });
    assets.forEach(watch);
    const visitor = new THREE.Mesh();
    watch(visitor.geometry);
    set.root.add(visitor);
    set.dispose();
    set.dispose();
    assert.deepEqual(freed, assets);
    assert.equal(visitor.parent, null);
  });
}
