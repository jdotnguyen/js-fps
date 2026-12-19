import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLevel } from '../../../data/levels/readLevel.ts';
import { EP02_JUMPS, upTo, WING_STORY_FLAGS } from './jumps.ts';

const wing = readLevel('research_wing') as { rooms: Array<{ anchors?: Array<{ id: string }> }>; doors: Array<{ id: string }> };

test('every Episode 2 jump lands at an anchor the research wing has', () => {
  const anchors = new Set(wing.rooms.flatMap((r) => (r.anchors ?? []).map((a) => a.id)));
  for (const [key, jump] of Object.entries(EP02_JUMPS.jumps)) {
    if (jump.anchor === null) {
      // A jump with no landing restarts a scene that places the player itself.
      assert.ok(jump.scenes?.length, `${key}: no anchor and no scene to place the player`);
      continue;
    }
    assert.ok(anchors.has(jump.anchor), `${key}: no anchor '${jump.anchor}' in research_wing`);
  }
});

test('every door a wing jump opens is one of the research wing\'s', () => {
  const doors = new Set(wing.doors.map((d) => d.id));
  for (const [key, jump] of Object.entries(EP02_JUMPS.jumps)) {
    for (const id of jump.doors ?? []) assert.ok(doors.has(id), `${key}: no door '${id}' in research_wing`);
  }
});

test('upTo takes only Episode 2 story flags, and each jump sets the story in play order', () => {
  assert.throws(() => upTo('not_a_story_flag' as never), /story flags/);
  const story = new Set<string>(WING_STORY_FLAGS);
  for (const [key, jump] of Object.entries(EP02_JUMPS.jumps)) {
    const set = WING_STORY_FLAGS.filter((f) => jump.flags[f]);
    // The story flags a jump sets are everything before its landing, never a gap (the flags upTo gives).
    assert.deepEqual(set, WING_STORY_FLAGS.slice(0, set.length), `${key}: story flags out of play order`);
    for (const f of Object.keys(jump.flags)) {
      if (f.startsWith('wing_') || f === 'act_jay') assert.ok(story.has(f), `${key}: '${f}' is not a story flag`);
    }
  }
});

test('every jump clears the whole story first', () => {
  for (const f of WING_STORY_FLAGS) assert.ok(EP02_JUMPS.clearFlags.includes(f), f);
  for (const jump of Object.values(EP02_JUMPS.jumps)) {
    for (const item of jump.items ?? []) assert.ok(EP02_JUMPS.takeItems.includes(item), item);
    for (const id of jump.objectives ?? []) assert.ok(EP02_JUMPS.clearFlags.includes(`obj:${id}`), id);
  }
});
