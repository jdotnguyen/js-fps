import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { WALL_RELIEF, pilasterSpans, wallReliefDepth } from './detail.ts';
import { boundRug } from './floorFinishes.ts';
import { SLICE_STRUCTURE } from './slice.ts';
import { STRUCTURE_PIECES } from './structure.ts';
import { PieceBuilder, WALL_T, type PieceParams } from './types.ts';

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

function piece(id: string, params: PieceParams) {
  const out = [...SLICE_STRUCTURE, ...STRUCTURE_PIECES].find(p => p.id === id)!.generate(params, new Rng(3), mats);
  out.object.updateMatrixWorld(true);
  return out;
}

test('different rug dyes share the pile without tinting each other or the fitted carpet', () => {
  const map = new THREE.Texture();
  const wool = new THREE.MeshStandardMaterial({ map, normalMap: new THREE.Texture() });
  const warm = new THREE.MeshStandardMaterial({ color: 0x803010 });
  const cool = new THREE.MeshStandardMaterial({ color: 0x104050 });
  function field(dye: THREE.MeshStandardMaterial) {
    const pb = new PieceBuilder();
    boundRug(pb, 3, 2, wool, dye, mats.black, mats.steel);
    const mesh = pb.object.children.find(m => m instanceof THREE.Mesh && m.material.normalMap === wool.normalMap);
    assert.ok(mesh instanceof THREE.Mesh);
    return mesh.material as THREE.MeshStandardMaterial;
  }
  const a = field(warm), b = field(cool);
  assert.equal(a, field(warm));
  assert.ok(a.color.equals(warm.color) && b.color.equals(cool.color));
  assert.equal(a.map, null);
  assert.equal(wool.map, map);
});

test('wall hardware stays behind the decal plane, including over the pilasters', () => {
  for (const style of ['plain', 'panel'] as const) {
    const spans = pilasterSpans(style, 4);
    const wall = piece('wall_' + style, { height: 3.6 });
    const v = new THREE.Vector3();
    wall.object.traverse(mesh => {
      if (!(mesh instanceof THREE.Mesh)) return;
      const position = mesh.geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
        const post = spans.some(([l, r]) => v.x >= l - 1e-6 && v.x <= r + 1e-6);
        const limit = post ? WALL_RELIEF.pilaster : wallReliefDepth(style, 3.6, v.y - 1e-6, v.y + 1e-6);
        assert.ok(v.z + 2 - WALL_T <= limit + 1e-6, style + ' protrudes at ' + v.toArray());
      }
    });
  }
});

test('floor profiles clear decals and leave no holes in the walking plane at panel joints', () => {
  for (const [id, params] of [
    ['floor', { area: 'dock' }], ['floor_grate', {}],
    ['floor_carpet', { bareEdge: 's', bareWidth: 1.25 }],
    ['floor_tiles', { material: 'concretePainted', waxed: true, patina: true }],
  ] as const) {
    const floor = piece(id, params);
    const bounds = new THREE.Box3().setFromObject(floor.object);
    assert.ok(Math.abs(bounds.max.y) < 1e-6, id + ' must be flush with the collider');
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 1.02);
    for (const x of [-1.999, -1.94, -0.5, 0, 1.5, 1.999]) for (const z of [0, 0.75, 1.94, 1.999]) {
      ray.ray.origin.set(x, 1, z);
      assert.ok(ray.intersectObject(floor.object).length > 0, id + ' open at ' + x + ', ' + z);
    }
  }
});
