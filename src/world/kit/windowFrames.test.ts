import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { SHARED_PIECES } from './shared.ts';
import { WALL_MOUNTED_PROPS, type PieceParams } from './types.ts';

const slots = new Map<string, THREE.Material>();
const mats = new Proxy({} as Materials, {
  get(_, key: string) {
    if (!slots.has(key)) slots.set(key, key === 'antiGlareGlass'
      ? new THREE.MeshPhysicalMaterial({ transparent: true, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial());
    return slots.get(key);
  },
});

function build(id: string, params: PieceParams = {}) {
  const piece = SHARED_PIECES.find(d => d.id === id);
  assert.ok(piece, id);
  const result = piece.generate(params, new Rng(7), mats);
  result.object.updateMatrixWorld(true);
  return result;
}

test('a raised blind leaves seated and standing sightlines clear through both sides of the partition', () => {
  const plain = build('wall_glass_partition', { antiGlare: true });
  const shaded = build('wall_glass_partition', { antiGlare: true, blind: true });
  assert.deepEqual(shaded.colliders, plain.colliders);
  for (const side of [-1, 1]) {
    for (const y of [1.2, 1.7]) {
      for (const x of [-1.4, 0.6, 1.4]) {
        const ray = new THREE.Raycaster(new THREE.Vector3(x, y, -1.85 + side), new THREE.Vector3(0, 0, -side));
        const hits = ray.intersectObject(shaded.object, true);
        assert.ok(hits.length && hits.every(h => h.object instanceof THREE.Mesh && h.object.material === mats.antiGlareGlass));
      }
    }
  }
});

test('standalone blinds and privacy windows are wall dressings with no extra blocking volume', () => {
  for (const kit of ['privacy_window', 'venetian_blind']) {
    assert.ok(WALL_MOUNTED_PROPS.includes(kit));
    const piece = build(kit);
    assert.equal(piece.colliders.length, 0);
    const bounds = new THREE.Box3().setFromObject(piece.object);
    assert.ok(!bounds.isEmpty() && bounds.max.z <= 0, kit + ' stays in front of its wall');
  }
});
