import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, Vector3 } from 'three';
import { BoxColliders, DEFAULT_MOTOR, moveBody, type MotorState } from '../actors/motor.ts';
import { initNavmesh, NavMeshNav } from '../ai/navmesh.ts';
import { segmentBox } from '../ai/nav.ts';
import { Rng } from '../core/rng.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { powerState, type Circuit } from '../game/upperPower.ts';
import { objectivePosition } from '../game/upperDeck.ts';
import type { Materials } from '../render/materials.ts';
import { at } from './kit/geom.ts';
import { transformBox } from './kit/types.ts';
import { OPS_TERRACE, UPPER_OPERATIONS_PIECES } from './kit/upperOperations.ts';

// Use the actual room solids and panel placements without loading the campaign.
const plain = new MeshStandardMaterial();
const materials = { carpet: plain, paintBone: plain, woodPanel: plain } as Materials;
const solids = (id: string) => UPPER_OPERATIONS_PIECES.find((piece) => piece.id === id)!
  .generate({}, new Rng(id), materials).colliders;
const deck = readLevel('upper_deck') as LevelData;
const theatre = deck.rooms.find(r => r.id === 'U16')!;
const panels = theatre.props!.filter(p => p.kit === 'ops_transfer_panel').map(p => ({
  pose: at(p.pos[0] - 68, p.pos[1] - 4, p.pos[2] + 4, 0, (p.rot ?? 0) * Math.PI / 180),
  piece: UPPER_OPERATIONS_PIECES.find(piece => piece.id === p.kit)!.generate(p.params ?? {}, new Rng(p.kit), materials),
}));
const world = new BoxColliders([
  { min: [-10, -0.2, -10], max: [10, 0, 10] },
  ...solids('ops_command_floor'),
  ...solids('ops_observation_galleries'),
  ...panels.flatMap(({ piece, pose }) => piece.colliders.map(box => transformBox(box, pose))),
]);

test('restarting on a raised Operations floor leaves the player at the saved spot', () => {
  for (const cp of deck.checkpoints.filter(cp => cp.room === theatre.id)) {
    const [x, y, z] = cp.pos;
    const body = { x: x - 68, y: y - 4, z: z + 4, vy: 0, grounded: true };
    for (let i = 0; i < 30; i++) moveBody(body, 0, 0, 1 / 60, DEFAULT_MOTOR, world);
    assert.ok(body.grounded, cp.id);
    assert.ok(Math.hypot(body.x + 68 - x, body.y + 4 - y, body.z - 4 - z) < 0.01, cp.id);
  }
});

test('gallery use targets line up with their own switches and are clear of the cabinet', () => {
  const handles: Record<Circuit, string> = { ud_reserve: 'reserve', ud_sump: 'sump', ud_transfer: 'lift', ud_lights: 'lights' };
  for (const [id, name] of Object.entries(handles)) {
    const anchor = theatre.anchors!.find(a => a.id === id);
    assert.ok(anchor, id);
    const target = new Vector3(...anchor.pos).sub(new Vector3(68, 4, -4));
    const panel = panels.find(p => p.piece.object.getObjectByName(name));
    assert.ok(panel, id);
    const pivot = panel.piece.object.getObjectByName(name)!.position.clone().applyMatrix4(panel.pose);
    assert.ok(pivot.distanceTo(target) < 0.15, id + ' missed its handle');
    const marker = objectivePosition('obj_ud_power', { ud_reserve: name === 'lift' || name === 'lights' })!;
    const eye = new Vector3(marker.x - 68, marker.y - 4 + 1.62, marker.z + 4);
    assert.ok(eye.distanceTo(target) < 1.8, id + ' unreachable from the guide');
    assert.ok(!world.boxes.some(box => segmentBox(eye.x, eye.y, eye.z, target.x, target.y, target.z, box)), id + ' blocked');
  }
});

test('restoring a transfer and resetting the level replace all previous panel states', () => {
  const callbacks = panels.flatMap(({ piece }) => piece.listeners ?? []);
  const active = () => panels.flatMap(({ piece }) => piece.soundLoops ?? []).filter(loop => loop.active?.()).length;
  const restore = (lights: boolean) => {
    const state = powerState({ ud_card: true, ud_motor: true, ud_lights: lights, ud_reserve: true, ud_sump: true, ud_transfer: true });
    for (const { event, fn } of callbacks) if (event === 'upper:power') fn(state);
  };
  restore(false);
  const balanced = active();
  restore(true);
  assert.ok(active() < balanced, 'overloaded lift contactor stayed live');
  restore(false);
  assert.equal(active(), balanced);
  for (const { event, fn } of callbacks) if (event === 'level:reset') fn(undefined);
  assert.equal(active(), 0);
});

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
