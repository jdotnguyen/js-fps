import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { CollisionWorld } from '../collision.ts';
import { STRUCTURE_PIECES } from './structure.ts';
import { transformBox } from './types.ts';

// in-world-audio "Glass muffles lightly": glass partitions carry an acoustic marker from the kit to the collision world.

const mats = new Proxy({} as Record<string | symbol, THREE.Material>, {
  get: (t, k) => (t[k] ??= new THREE.MeshStandardMaterial()),
}) as unknown as Materials;

const piece = (id: string, params: Record<string, string> = {}) => STRUCTURE_PIECES.find((p) => p.id === id)!.generate(params, new Rng('glass-acoustic'), mats);

test('every wall_glass_partition collider is marked glass, and a panel wall is not', () => {
  const glass = piece('wall_glass_partition');
  assert.ok(glass.colliders.length > 0);
  for (const c of glass.colliders) assert.equal(c.acoustic, 'glass');
  for (const c of piece('wall_panel').colliders) assert.equal(c.acoustic, undefined);
});

test('the glass marker survives transformBox and CollisionWorld.add', () => {
  const [box] = piece('wall_glass_partition').colliders;
  const moved = transformBox(box!, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(8, 0, 4));
  assert.equal(moved.acoustic, 'glass');
  const world = new CollisionWorld();
  const placed = world.add(moved, 'room:test');
  assert.equal(placed.acoustic, 'glass');
  assert.equal(placed.impact, 'glass');
  assert.equal(world.add({ min: [0, 0, 0], max: [1, 3, 1] }, 'room:test').acoustic, undefined);
});

test('a glass partition marked sealed carries it to the collision world; any other value is refused', () => {
  const [box] = piece('wall_glass_partition', { acoustic: 'sealed' }).colliders;
  assert.equal(box!.acoustic, 'sealed');
  const moved = transformBox(box!, new THREE.Matrix4().makeRotationY(Math.PI).setPosition(8, 0, 20));
  assert.equal(new CollisionWorld().add(moved, 'room:test').acoustic, 'sealed');
  assert.throws(() => piece('wall_glass_partition', { acoustic: 'Sealed' }), /acoustic is glass \| sealed/);
});

test('a one-way glass partition adds a mirror facing its own room; plain glass has none', () => {
  const find = (params: Record<string, string | boolean>) => {
    const out = STRUCTURE_PIECES.find((p) => p.id === 'wall_glass_partition')!.generate(params as Record<string, string>, new Rng('one-way'), mats);
    return out.object.getObjectByName('one_way_glass') as THREE.Mesh | undefined;
  };
  assert.equal(find({}), undefined);
  const pane = find({ oneWay: true });
  assert.ok(pane);
  // Drawn from the front only, and the front faces into the cell (+Z), where the room is.
  assert.equal((pane.material as THREE.Material).side, THREE.FrontSide);
  pane.updateMatrixWorld(true);
  const normal = new THREE.Vector3(0, 0, 1).transformDirection(pane.matrixWorld);
  assert.ok(normal.z > 0.99);
});
