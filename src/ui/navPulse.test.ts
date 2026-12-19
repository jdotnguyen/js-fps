import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BoxColliders } from '../actors/motor.ts';
import { NavGraph } from '../ai/nav.ts';
import { NavPulse, PULSE_SECONDS } from './navPulse.ts';

test('the pulse crosses a raised span on a straight route and stays under an overhead deck', () => {
  const world = new BoxColliders([
    { min: [-1, -1, -1], max: [9, 0, 1] },
    { min: [1, 0, -1], max: [7, 0.25, 1] },
    { min: [2, 0.25, -1], max: [6, 0.5, 1] },
    { min: [3, 3, -1], max: [5, 3.2, 1] },
  ]);
  const nav = new NavGraph({ world, nodes: [] });
  nav.findPath = (_from, to) => [to];
  const pulse = new NavPulse(() => nav);
  assert.ok(pulse.fire({ x: 0, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }));
  for (const [x, floor] of [[0.4, 0], [1.5, 0.25], [4, 0.5], [6.5, 0.25], [7.7, 0]] as const) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 4, 0), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(pulse.group)[0]!;
    assert.ok(hit.point.y > floor && hit.point.y < floor + 0.1);
  }
  pulse.update(PULSE_SECONDS);
});

test('a requested pulse faces the player above the floor and disappears after the pulse', () => {
  const pulse = new NavPulse(() => null);
  const down = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  for (const z of [-4, 4]) {
    assert.ok(pulse.fire({ x: 0, y: 4, z: 0 }, { x: 0, y: 4, z }));
    for (const x of [-0.05, 0.05]) {
      down.ray.origin.set(x, 5.7, z / 2);
      assert.ok(down.intersectObject(pulse.group).length, 'each half is visible from above');
    }
    pulse.update(PULSE_SECONDS);
    assert.equal(pulse.group.children.length, 0);
    pulse.update(10);
  }
});
