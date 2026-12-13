import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial } from 'three';
import { BoxColliders, DEFAULT_MOTOR, moveBody, type MotorState } from '../actors/motor.ts';
import { initNavmesh, NavMeshNav } from '../ai/navmesh.ts';
import { segmentBox } from '../ai/nav.ts';
import { Rng } from '../core/rng.ts';
import type { Materials } from '../render/materials.ts';
import { OPS_TERRACE, UPPER_OPERATIONS_PIECES } from './kit/upperOperations.ts';

// Only the floor and the gallery contribute to these paths on the west
// terrace. Use their actual generated solids without loading the campaign.
const plain = new MeshStandardMaterial();
const materials = { carpet: plain, paintBone: plain, woodPanel: plain } as Materials;
const solids = (id: string) => UPPER_OPERATIONS_PIECES.find((piece) => piece.id === id)!
  .generate({}, new Rng(id), materials).colliders;
const world = new BoxColliders([
  { min: [-10, -0.2, -10], max: [10, 0, 10] },
  ...solids('ops_command_floor'),
  ...solids('ops_observation_galleries'),
]);

function walk(s: MotorState, x: number, z: number) {
  const steps = Math.ceil(Math.hypot(x - s.x, z - s.z) / 0.055);
  const dx = (x - s.x) / steps;
  const dz = (z - s.z) / steps;
  for (let i = 0; i < steps; i++) {
    const result = moveBody(s, dx, dz, 1 / 60, DEFAULT_MOTOR, world);
    assert.ok(!result.blocked && s.grounded, `obstruction or drop at ${s.x}, ${s.y}, ${s.z}`);
    assert.ok(result.stepUp <= DEFAULT_MOTOR.stepHeight + 1e-5);
  }
}

test('the Operations Lock remains a standing walk under the north landing to the encounter floor', () => {
  for (const z of [-8.55, -8, -7.45]) {
    const s = { x: -9.7, y: 0, z, vy: 0, grounded: true };
    assert.ok(!world.boxes.some((box) => segmentBox(-8.7, 1.62, z, -5, OPS_TERRACE + 1.6, -4.3, box)), 'clear lock sightline');
    walk(s, -5, z);
    walk(s, -5, -4.3);
    assert.equal(s.y, OPS_TERRACE);
    walk(s, -5, z);
    walk(s, -9.7, z);
    assert.equal(s.y, 0);
  }
});

test('pursuers can path to the elevated offices and back without snapping to the floor underneath', async () => {
  await initNavmesh();
  const nav = new NavMeshNav({ world, boxes: world.boxes });
  try {
    const floor = { x: -5, y: OPS_TERRACE, z: -4.3 };
    for (const side of [-1, 1]) {
      const office = { x: 4, y: 3.25, z: side * 8.35 };
      const up = nav.findPath(floor, office);
      assert.ok(up?.some((p) => p.y > floor.y + DEFAULT_MOTOR.height), 'upper route');
      assert.ok(nav.findPath(office, floor)?.length, 'return route');
    }
  } finally {
    nav.destroy();
  }
});

for (const side of [-1, 1]) {
  test(`walk up, through both office doors and back down the ${side < 0 ? 'north' : 'south'} gallery`, () => {
    const s = { x: -8.7, y: OPS_TERRACE, z: 0, vy: 0, grounded: true };
    walk(s, -8.7, side * 6.54);
    const top = s.y;
    assert.ok(top - OPS_TERRACE > DEFAULT_MOTOR.height, 'reached a separate overhead deck');
    walk(s, -6.38, side * 6.54);
    walk(s, -6.38, side * 8.52);
    walk(s, 2.4, side * 8.52);
    const probe = { ...s };
    moveBody(probe, 0, -side * 2.1, 1 / 60, DEFAULT_MOTOR, world);
    assert.ok(side * probe.z > 7.2 && probe.grounded, 'the observation pane stops a walk');
    walk(s, 6.38, side * 8.52);
    walk(s, 6.38, side * 6.54);
    walk(s, 1, side * 6.54);
    const rail = { ...s };
    moveBody(rail, 0, -side * 1.6, 1 / 60, DEFAULT_MOTOR, world);
    assert.ok(side * rail.z > 5.86 && rail.grounded, 'the rail stops a walk');
    walk(s, -8.7, side * 6.54);
    assert.equal(s.y, top);
    walk(s, -8.7, 0);
    assert.equal(s.y, OPS_TERRACE);
  });
}
