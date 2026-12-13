import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DEFAULT_MOTOR } from '../../actors/motor.ts';
import { Rng } from '../../core/rng.ts';
import { validate } from '../../core/validate.ts';
import { readLevel } from '../../data/levels/readLevel.ts';
import { levelValidator } from '../../data/types/level.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';

const kit = new KitRegistry({ glb: {} });
const generate = (id: string, jacket = false) => kit.create(id, { jacket }, new Rng('bench'), {} as Materials);
const bounds = (id: string) => {
  const box = generate(id).colliders[0]!;
  return new THREE.Box3(new THREE.Vector3(...box.min), new THREE.Vector3(...box.max));
};

test('both seat variants share the park bench obstacle and keep the draped coat inside its envelope', () => {
  const out = generate('park_bench');
  const box = bounds('park_bench').expandByScalar(1e-5);
  for (const jacket of [false, true]) {
    const seat = generate('sanctuary_bench', jacket);
    assert.deepEqual(seat.colliders, out.colliders);
    assert.ok(box.containsBox(new THREE.Box3().setFromObject(seat.object, true)));
    for (const child of seat.object.children) assert.ok(!child.userData.dynamic, 'the level can batch all clothing and castings');
  }
});

test('seats leave room to join Giles from the lobby walk and to stage the Stalker pause', () => {
  const level = validate(levelValidator(kit.ids()), readLevel('stairwell'), 'stairwell');
  const room = level.rooms.find((r) => r.id === 'C01_conservatory')!;
  const mark = (id: string) => new THREE.Vector3(...room.anchors!.find((a) => a.id === id)!.pos).setY(30.8);
  const pause = mark('cons_walkpast_pause');
  for (const prop of room.props ?? []) {
    if (prop.kit !== 'park_bench' && prop.kit !== 'sanctuary_bench') continue;
    const matrix = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(prop.rot ?? 0));
    matrix.setPosition(...prop.pos);
    const obstacle = bounds(prop.kit).applyMatrix4(matrix);
    for (const anchor of ['cons_bench', 'cons_bench_player', 'cons_clearing']) {
      const to = mark(anchor);
      for (let i = 0; i <= 20; i++) {
        const at = pause.clone().lerp(to, i / 20);
        assert.ok(obstacle.distanceToPoint(at) > DEFAULT_MOTOR.radius, 'clear approach to ' + anchor);
      }
    }
  }
});
