import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';

// spec level-kit "A bookshelf can lie fallen" (openspec ep02-w4-story-archives D2).

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;
const reg = new KitRegistry({ glb: {} });

const shelf = (params: Record<string, unknown>, rngSeed = 1) => reg.create('bookshelf', { width: 1.2, height: 2, ...params }, new Rng(rngSeed), mats);

/** Every mesh's world-space bounding box, rounded, so two builds can be compared. */
const fingerprint = (g: THREE.Object3D): string[] => {
  g.updateMatrixWorld(true);
  const out: string[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const b = new THREE.Box3().setFromObject(m);
    out.push([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((v) => v.toFixed(3)).join(','));
  });
  return out.sort();
};

test('a standing shelf is one full-height solid', () => {
  const out = shelf({});
  assert.equal(out.colliders.length, 1);
  assert.equal(out.colliders[0]!.max[1], 2);
});

test('a fallen shelf blocks only as a 0.4 m obstacle lying out from the wall', () => {
  const out = shelf({ fallen: true, seed: 5 });
  assert.equal(out.colliders.length, 1);
  const box = out.colliders[0]!;
  assert.ok(box.max[1] <= 0.4 + 1e-9, `solid top ${box.max[1]}`);
  assert.ok(box.min[2] < -1.5, 'reaches out from the wall');
  const bounds = new THREE.Box3().setFromObject(out.object);
  assert.ok(bounds.max.y < 0.6, `lying, nothing above ${bounds.max.y}`);
});

test('a fallen shelf spills books within a metre of itself', () => {
  const out = shelf({ fallen: true, seed: 5 });
  const bounds = new THREE.Box3().setFromObject(out.object);
  assert.ok(bounds.min.y > -0.001, 'volumes and frame stay above the floor');
  assert.ok(bounds.min.x < -0.6 || bounds.max.x > 0.6 || bounds.min.z < 0.175 - 2, 'some volumes leave the frame');
  assert.ok(bounds.min.x > -0.6 - 1.0 - 0.3 && bounds.max.x < 0.6 + 1.0 + 0.3, `x ${bounds.min.x}..${bounds.max.x}`);
  assert.ok(bounds.min.z > 0.175 - 2 - 1.0 - 0.3, `z ${bounds.min.z}`);
  assert.ok(bounds.max.z < 0.4, 'nothing through the wall');
});

test('one seed builds the same shelf whatever rng is passed, standing or fallen', () => {
  for (const fallen of [false, true]) {
    const a = fingerprint(shelf({ fallen, seed: 11 }, 1).object);
    const b = fingerprint(shelf({ fallen, seed: 11 }, 99).object);
    assert.deepEqual(a, b, `fallen=${fallen}`);
    assert.notDeepEqual(a, fingerprint(shelf({ fallen, seed: 12 }, 1).object), 'another seed, another shelf');
  }
});

test('batching a swappable shelf preserves its geometry and collision in both states', () => {
  for (const fallen of [false, true]) {
    const params = { fallen, seed: 11 };
    const original = shelf(params);
    const merged = shelf({ ...params, batch: true });
    assert.ok(fingerprint(merged.object).length <= 6, 'flag swaps stay within the original six draws');
    assert.deepEqual(merged.colliders, original.colliders);
    const bounds = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o, true);
    const a = bounds(original.object);
    const b = bounds(merged.object);
    assert.ok(a.min.distanceTo(b.min) < 1e-5 && a.max.distanceTo(b.max) < 1e-5);
    const geometryByMaterial = (root: THREE.Object3D, unique: boolean) => {
      const counts = new Map<THREE.Material, number>();
      root.traverse(o => {
        if (!(o instanceof THREE.Mesh)) return;
        if (unique) assert.ok(!counts.has(o.material), 'one draw per material');
        const count = (o.geometry.index ?? o.geometry.getAttribute('position')).count;
        counts.set(o.material, count + (counts.get(o.material) ?? 0));
      });
      return counts;
    };
    assert.deepEqual(geometryByMaterial(merged.object, true), geometryByMaterial(original.object, false));
  }
});
