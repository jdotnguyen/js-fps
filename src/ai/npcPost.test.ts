import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Interactable } from '../actors/interaction.ts';
import type { TargetRef } from '../script/types.ts';
import { ctx } from './enemyTestKit.ts';
import { NpcDirector, type NpcSpawn } from './npcs.ts';

// ep02-research-spine-refinement D4: a level NPC's `post` keeps its stance there (Kerrigan's folded arms, Pruitt's lean).
// Scripted moves stand it up and win over the stance; it comes back only on the post; a held gaze wins over idle glances.

const POST = { pos: [2, 0, 0] as [number, number, number], yaw: Math.PI / 2 };
const ANCHORS: Record<string, { pos: [number, number, number]; yaw?: number }> = {
  post: POST,
  stop: { pos: [-1, 0, 4] },
};
const HEAD = /glance|look_down|look_up|head_tilt/;

function setup() {
  const feet = new THREE.Vector3(0, 0, 30);
  const talks: Interactable[] = [];
  const npcs = new NpcDirector({
    ctx: ctx(),
    nav: null,
    colliders: null,
    player: () => ({ feet, head: feet.clone().setY(1.62) }),
    interact: (item) => {
      talks.push(item);
      return () => void talks.splice(talks.indexOf(item), 1);
    },
  });
  npcs.setResolver((ref: TargetRef) => {
    if (Array.isArray(ref)) return { pos: { x: ref[0], y: ref[1], z: ref[2] } };
    const a = ref.startsWith('anchor:') ? ANCHORS[ref.slice(7)] : undefined;
    return a ? { pos: { x: a.pos[0], y: a.pos[1], z: a.pos[2] }, ...(a.yaw !== undefined ? { yaw: a.yaw } : {}) } : null;
  });
  return { npcs, talks };
}

const guard = (id: string, pose: string, post = true): NpcSpawn => ({
  id,
  look: 'jay',
  pos: new THREE.Vector3(...POST.pos),
  yaw: POST.yaw,
  pose,
  ...(post ? { post: true } : {}),
  talk: { prompt: 'Talk', event: `talk_${id}` },
});

function step(npcs: NpcDirector, seconds: number, each?: () => void): void {
  for (let i = 0; i < seconds * 60; i++) {
    npcs.update(1 / 60, null);
    each?.();
  }
}

async function walk(npcs: NpcDirector, id: string, to: string, each?: () => void): Promise<void> {
  let done = false;
  void npcs.command('npcMoveTo', { npc: id, to }).then(() => (done = true));
  for (let i = 0; i < 60 * 20 && !done; i++) {
    npcs.update(1 / 60, null);
    each?.();
    if (i % 3 === 0) await Promise.resolve();
  }
  assert.ok(done, `${id} reaches ${to}`);
}

test('a standing post stance is left for every walk and taken again only back at the post', async () => {
  const { npcs, talks } = setup();
  npcs.spawnFromLevel([guard('kerrigan', 'idle_crossed')]);
  const a = npcs.actor('kerrigan')!;
  assert.deepEqual(a.post, { x: 2, z: 0, yaw: POST.yaw, pose: 'idle_crossed' });
  assert.equal(a.basePose, 'idle_crossed');

  const walking = new Set<string>();
  await walk(npcs, 'kerrigan', 'anchor:stop', () => void (a.moving && walking.add(a.body.idlePose)));
  assert.deepEqual([...walking], ['idle'], 'no folded arms on the way');
  step(npcs, 6);
  assert.equal(a.basePose, 'idle', 'away from his post he stands plainly');

  await walk(npcs, 'kerrigan', 'anchor:post');
  assert.equal(a.basePose, 'idle', 'he stands a moment on arrival');
  a.body.speak('Checking in.', null, 2);
  step(npcs, 1);
  assert.equal(a.basePose, 'idle', 'the radio call keeps priority over the rest');
  step(npcs, 3);
  assert.equal(a.basePose, 'idle_crossed', 'back at his post he folds his arms again');
  assert.equal(talks.find((t) => t.id === 'talk:kerrigan')?.enabled?.(), true, 'his talk prompt is there at rest');
});

test('a leaning post stance stands up to walk, keeps off the post, and a reset or instant restore puts it back', async () => {
  const { npcs } = setup();
  npcs.spawnFromLevel([guard('pruitt', 'lean_wall'), { ...guard('leaner', 'lean_wall', false), pos: new THREE.Vector3(-2, 0, 0) }]);
  const a = npcs.actor('pruitt')!;
  assert.equal(a.basePose, 'lean_wall');

  await walk(npcs, 'pruitt', 'anchor:stop');
  step(npcs, 4);
  assert.equal(a.basePose, 'idle', 'stood up and stays standing off his post');

  npcs.reset();
  assert.equal(a.basePose, 'lean_wall', 'a reset leans him at his post again');
  await npcs.command('npcMoveTo', { npc: 'pruitt', to: 'anchor:post', instant: true });
  assert.equal(a.basePose, 'lean_wall', 'an instant restore onto his post keeps the lean');
  await npcs.command('npcMoveTo', { npc: 'pruitt', to: 'anchor:stop', instant: true });
  assert.equal(a.basePose, 'idle', 'an instant move elsewhere stands him up');

  // Without `post` nothing changes: a leaner walked off and back stays standing.
  const b = npcs.actor('leaner')!;
  await npcs.command('npcMoveTo', { npc: 'leaner', to: 'anchor:stop', instant: true });
  await npcs.command('npcMoveTo', { npc: 'leaner', to: [-2, 0, 0], instant: true });
  step(npcs, 3);
  assert.equal(b.post, null);
  assert.equal(b.basePose, 'idle');
});

for (const [stance, kept] of [['idle_crossed', []], ['lean_wall', ['lean_wall_hands']]] as const) {
  test(`a held gaze wins over a post's idle head gestures (${stance})`, () => {
    const { npcs } = setup();
    npcs.spawnFromLevel([guard('g', stance)]);
    const a = npcs.actor('g')!;
    const free = new Set<string>();
    step(npcs, 120, () => void free.add(a.body.idlePose));
    assert.ok([...free].some((p) => HEAD.test(p)), `glances while nothing holds his eye (${[...free].join(', ')})`);

    for (let i = 0; i < 60 * 60 && !HEAD.test(a.body.idlePose); i++) npcs.update(1 / 60, null);
    assert.ok(HEAD.test(a.body.idlePose), 'caught mid-glance');
    const josh = new THREE.Vector3(0, 1.6, 4);
    a.lookAt(() => josh);
    npcs.update(1 / 60, null);
    assert.ok(!HEAD.test(a.body.idlePose), 'a glance in flight ends when a script looks');
    const held = new Set<string>();
    step(npcs, 120, () => void held.add(a.body.idlePose));
    assert.deepEqual([...held].filter((p) => p !== stance).sort(), [...kept], 'only gestures that leave the head free');
    assert.equal(a.basePose, stance, 'and he keeps his stance');
  });
}
