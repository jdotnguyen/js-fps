import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { ctx as enemyCtx } from './enemyTestKit.ts';
import { loadMainCast, makeLib } from '../actors/castModelTestKit.ts';
import type { BodyModelState } from '../actors/bodyModelLibrary.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { BodyModelRange, modelsInRange, type RangeLevel } from '../app/bodyModelRange.ts';
import { BodyModelStreamer } from '../app/bodyModelStreamer.ts';
import { NpcDirector } from './npcs.ts';

/**
 * Bodies built when their streamed model arrives (body-model-streaming, openspec stream-cast-body-models D4): a level NPC
 * whose model is not ready has no body, keeps its state and its scene steps, and gets a body matching that state once the
 * model is there; a released model's bodies go back to that state; a body a rebuild cannot restore pins its model.
 */

const poses = new PoseLibrary(loadPoseFile(posesJson));
const ANCHORS: Record<string, { pos: [number, number, number]; yaw?: number }> = {
  desk: { pos: [3, 0, -2], yaw: Math.PI / 2 },
  hall: { pos: [-6, 0, 1], yaw: 0 },
};

async function setup() {
  const bodyModels = makeLib({ office3: await loadMainCast('office_3') });
  const ready = new Set<string>();
  const npcs = new NpcDirector({
    ctx: { ...enemyCtx(), poses, bodyModels },
    nav: null,
    colliders: null,
    player: () => ({ feet: new THREE.Vector3(0, 0, 20), head: new THREE.Vector3(0, 1.62, 20) }),
    warn: () => undefined,
    bodyReady: (m) => ready.has(m),
  });
  npcs.setResolver((ref) => {
    if (Array.isArray(ref)) return { pos: { x: ref[0] as number, y: ref[1] as number, z: ref[2] as number } };
    if (typeof ref === 'string' && ref.startsWith('anchor:')) {
      const a = ANCHORS[ref.slice(7)];
      return a ? { pos: { x: a.pos[0], y: a.pos[1], z: a.pos[2] }, yaw: a.yaw } : null;
    }
    if (typeof ref === 'string' && ref === 'player') return { pos: { x: 0, y: 1.62, z: 20 } };
    return null;
  });
  npcs.spawnFromLevel([{ id: 'voss', look: 'voss', pos: { x: 0, y: 0, z: 0 }, yaw: 0, pose: 'idle', room: 'R04' }]);
  return { npcs, ready };
}

test('a delayed station body has the same appearance as the immediate visit and a separate actor', async () => {
  const { npcs, ready } = await setup();
  npcs.buildWaiting('office3');
  const body = {
    look: 'crew', model: 'office3', pose: 'corpseReaching', dead: true, blood: true, visualKey: 'dock:crew',
    pos: { x: 0, y: 0, z: 0 }, yaw: 0,
  };
  npcs.spawnFromLevel([{ ...body, id: 'first' }]);
  assert.equal(npcs.actor('first', false), null);
  assert.ok(npcs.buildWaiting('office3'));
  ready.add('office3');
  await npcs.spawnFromLevelAsync([{ ...body, id: 'return', pos: { x: 12, y: 0, z: 0 } }]);
  const a = npcs.actor('first')!, b = npcs.actor('return')!;
  assert.notEqual(a.body, b.body);
  assert.deepEqual(a.body.spec, b.body.spec);
  for (const id of ['first', 'return']) assert.ok(npcs.head(id)!.y < 0.6, id + ' lies down before the first tick');
  assert.notEqual(a.position.x, b.position.x);
  npcs.dispose();
});

test('streamed bodies: an NPC whose model is not ready has no body until it is', async () => {
  const { npcs, ready } = await setup();
  assert.equal(npcs.actor('voss', false), null, 'no body yet');
  assert.ok(npcs.has('voss'), 'the NPC is still there for the scenes');
  assert.deepEqual(npcs.waitingIds(), ['voss']);
  assert.ok(npcs.head('voss'), 'its head resolves for `npc:` targets');
  assert.equal(npcs.buildWaiting('office3'), true);
  assert.equal(npcs.buildWaiting('office3'), false, 'one body per call; none left');
  ready.add('office3');
  const a = npcs.actor('voss', false)!;
  assert.ok(a, 'built');
  assert.equal(a.body.modelId, 'office3');
});

test('streamed bodies: scene steps on a body-less NPC (pose, walk, look) apply once the body exists', async () => {
  const { npcs } = await setup();
  await npcs.command('npcMoveTo', { npc: 'voss', to: 'anchor:desk' });
  await npcs.command('npcAnim', { npc: 'voss', anim: 'typing' });
  await npcs.command('npcLookAt', { npc: 'voss', target: 'player' });
  assert.equal(npcs.actor('voss', false), null);
  const head = npcs.head('voss')!;
  assert.ok(Math.abs(head.x - 3) < 1e-6 && Math.abs(head.z + 2) < 1e-6, 'the walk already moved where it stands');
  npcs.buildWaiting('office3');
  const a = npcs.actor('voss', false)!;
  assert.ok(Math.hypot(a.position.x - 3, a.position.z + 2) < 1e-6, 'built where the walk ended');
  assert.ok(Math.abs(a.body.heading - Math.PI / 2) < 1e-6, 'facing the way it ended');
  assert.equal(a.basePose, 'typing', 'in the pose the scene gave it');
  assert.equal(a.body.idlePose, 'typing');
  npcs.update(1 / 60, new THREE.Vector3(0, 1.62, 20));
  assert.ok(a.body.lookTarget, 'looking where the scene said');
});

test('a reset drops transient actors still waiting for their model and restores departed level actors', async () => {
  const { npcs } = await setup();
  await npcs.command('spawn', { npc: 'visitor', kind: 'crew', model: 'office3', at: 'anchor:hall' });
  await npcs.command('despawn', { npc: 'voss', whenUnseen: true });
  assert.deepEqual(npcs.waitingIds(), ['visitor']);
  npcs.reset();
  assert.deepEqual(npcs.waitingIds(), ['voss']);
  npcs.buildWaiting('office3');
  assert.equal(npcs.actor('visitor', false), null);
  assert.ok(npcs.actor('voss', false));
});

test('streamed bodies: a released and rebuilt body matches the NPC it was', async () => {
  const { npcs } = await setup();
  npcs.buildWaiting('office3');
  const a = npcs.actor('voss', false)!;
  await npcs.command('npcMoveTo', { npc: 'voss', to: 'anchor:hall', instant: true });
  await npcs.command('npcAnim', { npc: 'voss', anim: 'panel_work', instant: true });
  await npcs.command('transform', { npc: 'voss', to: 1, instant: true });
  const pos = a.position.clone();
  const heading = a.body.heading;
  npcs.dropBodies('office3');
  assert.equal(npcs.actor('voss', false), null, 'the body went with the model');
  assert.ok(npcs.has('voss'));
  npcs.buildWaiting('office3');
  const b = npcs.actor('voss', false)!;
  assert.notEqual(b, a);
  assert.ok(b.position.distanceTo(pos) < 1e-6);
  assert.ok(Math.abs(b.body.heading - heading) < 1e-6);
  assert.equal(b.basePose, 'panel_work');
  assert.equal(b.body.infection, 1);
});

class StubLibrary {
  states = new Map<string, BodyModelState>([['office3', 'ready']]);
  released: string[] = [];
  state(id: string): BodyModelState {
    return this.states.get(id) ?? 'absent';
  }
  ensure(): Promise<void> {
    return Promise.resolve();
  }
  release(id: string): void {
    this.released.push(id);
    this.states.set(id, 'absent');
  }
}

test('streamed bodies: a dismembered crew body keeps its model loaded past 30 s out of range', async () => {
  const { npcs } = await setup();
  npcs.buildWaiting('office3');
  const lib = new StubLibrary();
  const streamer = new BodyModelStreamer({
    library: lib,
    streamed: ['office3'],
    inRange: (out) => out,
    pinned: (id) => npcs.modelPinned(id),
    warm: function* () {},
    drop: (id) => npcs.dropBodies(id),
  });
  streamer.adoptWarmed(['office3']);
  assert.equal(npcs.modelPinned('office3'), false, 'a whole body can be rebuilt');
  npcs.actor('voss', false)!.body.cut('foreArm_L', new THREE.Vector3(0, -1, 0));
  assert.equal(npcs.modelPinned('office3'), true);
  for (let t = 0; t < 90; t += 0.5) streamer.tick(0.5);
  assert.deepEqual(lib.released, []);
  assert.ok(npcs.actor('voss', false), 'the body is still in the scene');
});

test('streamed bodies: an unpinned model out of range releases, and its body waits again', async () => {
  const { npcs } = await setup();
  npcs.buildWaiting('office3');
  const lib = new StubLibrary();
  const streamer = new BodyModelStreamer({ library: lib, streamed: ['office3'], inRange: (out) => out, pinned: (id) => npcs.modelPinned(id), warm: function* () {}, drop: (id) => npcs.dropBodies(id) });
  streamer.adoptWarmed(['office3']);
  for (let t = 0; t < 31; t += 0.5) streamer.tick(0.5);
  assert.deepEqual(lib.released, ['office3']);
  assert.equal(npcs.actor('voss', false), null);
  assert.deepEqual(npcs.waitingIds(), ['voss']);
});

test('streamed bodies: the range follows an NPC who walks out of its authored room (D2)', async () => {
  const { npcs } = await setup();
  npcs.buildWaiting('office3');
  const level = readLevel('slice01') as RangeLevel;
  // A range in which nothing places office3: only where Voss stands puts her model in range.
  const range = new BodyModelRange({ ...level, rooms: level.rooms.map((r) => ({ ...r, npcs: [] })) }, [], () => true);
  // Rooms by x: Voss starts at x = 0, in R14c (far from the dock); the hall anchor is at x = -6, in R01w.
  const roomOf = (p: { x: number }): string => (p.x < -3 ? 'R01w' : 'R14c');
  const places = () => [...npcs.bodyPlaces()];
  assert.ok(!modelsInRange(range, 'R01', [], places(), roomOf).has('office3'), 'R14c is out of reach of the dock');
  await npcs.command('npcMoveTo', { npc: 'voss', to: 'anchor:hall', instant: true });
  assert.ok(modelsInRange(range, 'R01', [], places(), roomOf).has('office3'), 'where she stands now is in reach');
  // And the same for a body-less NPC.
  npcs.dropBodies('office3');
  assert.ok(modelsInRange(range, 'R01', [], places(), roomOf).has('office3'));
});
