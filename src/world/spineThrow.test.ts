import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PhysicsProps } from '../physics/interaction.ts';
import { createRapierEngine } from '../physics/rapierAdapter.ts';
import { PhysicsWorld } from '../physics/world.ts';
import { ACTIONS } from '../script/actions.ts';
import type { ActionContext } from '../script/actions.ts';
import { loadLevel } from './headlessSlice.ts';

// physical-interaction "A scene can throw, tip or roll a named prop", "A thrown prop is placed silently on skip or load";
// research-wing "Hallway equipment is overturned during the breach" (openspec ep02-breach-hide-polish D4). The real
// research wing, its spine carts thrown as `wing_breach_hide` throws them.

const STEP = 1 / 60;
const { level, events } = loadLevel('research_wing');
const thrown: string[] = [];
events.on('prop:thrown', ({ id }) => void thrown.push(id));
/** Josh in the synthesis lab, well away from every cart. */
const LAB_EYE = new THREE.Vector3(94, 1.62, 76);
const SPINE = { x0: 82.25, x1: 89.75, z0: 50.25, z1: 85.75 };

const restOf = (id: string) => level.afterPose(id)!;
const poseOf = (id: string) => level.propPose(id)!;
const reset = (): void => {
  events.emit('level:reset', {} as never);
  thrown.length = 0;
};
const run = (seconds: number): void => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) level.update(i * STEP, STEP, LAB_EYE, false);
};

test('every prop the breach throws is a named movable prop with a resting pose', () => {
  for (const id of ['spine_cart_a', 'spine_cart_b', 'spine_transfer_cart', 'spine_case_a', 'spine_case_b']) {
    assert.ok(level.propPose(id), `${id} is movable`);
    assert.ok(level.afterPose(id), `${id} has a resting pose`);
  }
  const ids = new Map(level.physicsProps().map((p) => [p.id, p]));
  for (const id of ['spine_cart_a', 'spine_cart_b', 'spine_transfer_cart']) {
    assert.equal(ids.get(id)?.kinematic, true, `${id} is a scripted body until thrown, an obstacle in the spine`);
    assert.equal(ids.get(id)?.sound, 'cart');
  }
  for (const id of ['spine_case_a', 'spine_case_b']) assert.equal(ids.get(id)?.loose, true, `${id} never blocks movement`);
});

/** The hide scene's throws, with when each comes (its `wait`s summed), as `wing_breach_hide` plays them. */
const hide = (JSON.parse(readFileSync(new URL('../data/episodes/ep02/sequences/wing_breach.json', import.meta.url), 'utf8')) as Array<{ id: string; steps: Array<Record<string, unknown>> }>).find((d) => d.id === 'wing_breach_hide')!;
const throws: Array<{ at: number; id: string; from: { x: number; y: number; z: number }; strength: number; tumble: 'tip' | 'roll'; s: number }> = [];
{
  let t = 0;
  for (const step of hide.steps) {
    if (step['do'] === 'wait') t += step['s'] as number;
    if (step['do'] === 'propThrow') {
      const [x, y, z] = step['from'] as [number, number, number];
      throws.push({ at: t, id: step['id'] as string, from: { x, y, z }, strength: step['strength'] as number, tumble: step['tumble'] as 'tip' | 'roll', s: step['s'] as number });
    }
  }
}
const t0 = throws[0]?.at ?? 0;
const IDS = ['spine_cart_a', 'spine_cart_b', 'spine_transfer_cart', 'spine_case_a', 'spine_case_b'];

/** Play the scene's throws on the level from the first one, for `seconds`, calling `tick` after each 60 Hz step. */
function playThrows(seconds: number, tick: () => void): string[] {
  const results: string[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    for (const th of throws) {
      if (Math.round((th.at - t0) / STEP) === i) results.push(`${th.id} ${level.throwProp(th.id, { from: th.from, strength: th.strength, tumble: th.tumble, seconds: th.s, eye: LAB_EYE })}`);
    }
    level.update(i * STEP, STEP, LAB_EYE, false);
    tick();
  }
  return results;
}

test('the hide scene throws every cart and case once, in view of the lab door and while the juggernaut is out', () => {
  assert.deepEqual([...throws.map((t) => t.id)].sort(), [...IDS].sort());
  assert.ok(throws.every((t) => t.at - t0 < 4), 'all within a few seconds');
});

test('physics off: each cart and case tumbles on its scripted track to its resting pose, its collision with it', () => {
  reset();
  const start = new Map(IDS.map((id) => [id, poseOf(id).pos]));
  let mid = 0;
  const results = playThrows(6, () => {
    if (Math.abs(level.propPose('spine_cart_a')!.pos.z - (start.get('spine_cart_a')!.z + restOf('spine_cart_a').pos.z) / 2) < 0.3) mid++;
  });
  assert.deepEqual(results.map((r) => r.split(' ')[1]), IDS.map(() => 'tumbling'));
  assert.deepEqual([...thrown].sort(), [...IDS].sort(), 'their own impacts are ducked under the scene');
  assert.ok(mid > 0, 'cart a passes down the spine on its way');
  for (const id of IDS) {
    const end = poseOf(id);
    assert.ok(end.pos.distanceTo(restOf(id).pos) < 1e-6 && end.rotation.angleTo(restOf(id).rotation) < 1e-6, `${id} at rest`);
  }
  const box = level.propState('spine_cart_a')!.colliders[0]!;
  assert.ok(Math.abs((box.min[0] + box.max[0]) / 2 - poseOf('spine_cart_a').pos.x) < 0.2 && Math.abs((box.min[2] + box.max[2]) / 2 - poseOf('spine_cart_a').pos.z) < 0.2, 'its collision lies where it lies');
  for (const id of ['spine_transfer_cart', 'spine_cart_b']) assert.ok(new THREE.Vector3(0, 1, 0).applyQuaternion(poseOf(id).rotation).y < 0.1, `${id} on its side`);
});

test('skip or load: a thrown prop is put at rest at once, silently; a level restart stands it up again', () => {
  reset();
  assert.equal(level.throwProp('spine_cart_b', { instant: true }), 'placed');
  assert.ok(poseOf('spine_cart_b').pos.distanceTo(restOf('spine_cart_b').pos) < 1e-6, 'at rest at once');
  assert.deepEqual(thrown, [], 'nothing ducked: it makes no sound at all');
  // A skipped `propThrow` step does the same.
  const placed: string[] = [];
  const ctx = { seqId: 'test', host: { throwProp: (id: string, o: { instant?: boolean }) => (placed.push(`${id} ${o.instant === true}`), 'placed') } } as unknown as ActionContext;
  ACTIONS['propThrow']!.skip!({ do: 'propThrow', id: 'spine_cart_a', from: [81.6, 0.5, 62.5], strength: 11 } as never, ctx);
  assert.deepEqual(placed, ['spine_cart_a true']);
  reset();
  assert.ok(poseOf('spine_cart_b').pos.distanceTo(new THREE.Vector3(82.8, 0, 63)) < 1e-6, 'a restart puts it back as placed');
});

test('a throw never starts while the prop overlaps the player, and the scene carries on', () => {
  reset();
  const start = poseOf('spine_cart_b');
  const eye = { x: start.pos.x + 0.2, y: 1.62, z: start.pos.z };
  assert.equal(level.throwProp('spine_cart_b', { from: { x: 81.9, y: 0.5, z: 63 }, strength: 2.2, tumble: 'tip', eye }), 'overlap');
  run(1.2);
  assert.ok(poseOf('spine_cart_b').pos.distanceTo(start.pos) < 1e-6, 'not thrown');
  assert.deepEqual(thrown, []);
});

test('physics on: the carts fly as bodies, go over and come to rest inside the spine near their resting poses', async () => {
  reset();
  const world = await PhysicsWorld.create(createRapierEngine, level.collision);
  const impacts: string[] = [];
  const props = new PhysicsProps(world, level, (i) => void impacts.push(i.id));
  try {
    const before = poseOf('spine_cart_a').pos;
    const results = playThrows(8, () => {
      world.step(STEP);
      props.sync(STEP);
    });
    assert.deepEqual(results.map((r) => r.split(' ')[1]), IDS.map(() => 'thrown'));
    const a = poseOf('spine_cart_a').pos;
    assert.ok(a.distanceTo(before) > 6, `cart a flew down the spine, (${before.x.toFixed(1)}, ${before.z.toFixed(1)}) -> (${a.x.toFixed(1)}, ${a.z.toFixed(1)})`);
    for (const id of IDS) {
      const p = poseOf(id).pos;
      assert.ok(p.x > SPINE.x0 && p.x < SPINE.x1 && p.z > SPINE.z0 && p.z < SPINE.z1, `${id} stayed in the spine at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
      assert.ok(p.y > -0.05 && p.y < 1, `${id} is on the floor (y ${p.y.toFixed(2)})`);
      // Physics leaves it about where the scripted tumble does (physics off: "they come to rest at the same places").
      assert.ok(p.distanceTo(restOf(id).pos) < 2.5, `${id} lies ${p.distanceTo(restOf(id).pos).toFixed(2)} m from its resting pose`);
    }
    for (const id of ['spine_transfer_cart', 'spine_cart_b']) {
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(poseOf(id).rotation);
      assert.ok(up.y < 0.5, `${id} went over (up.y ${up.y.toFixed(2)})`);
    }
    assert.ok(impacts.includes('spine_cart_a'), 'heard landing');
    // A load afterwards puts them at their resting poses, bodies and all.
    for (const id of IDS) assert.equal(level.throwProp(id, { instant: true }), 'placed');
    for (let i = 0; i < 30; i++) {
      world.step(STEP);
      props.sync(STEP);
    }
    assert.ok(poseOf('spine_cart_a').pos.distanceTo(restOf('spine_cart_a').pos) < 0.05, 'cart a laid out where the scene leaves it');
  } finally {
    world.destroy();
    reset();
  }
});
