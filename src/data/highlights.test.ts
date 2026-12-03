import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLevel } from './levels/readLevel.ts';
import { highlightHits, targetRoom } from './highlights.ts';
import { readFileSync } from 'node:fs';
import type { LevelData } from './types/level.ts';
import type { ObjectiveDef } from './types/objectives.ts';

const level = readLevel('slice01') as LevelData;
const objectives = JSON.parse(readFileSync(new URL('./episodes/ep01/objectives.json', import.meta.url), 'utf8')) as Record<string, ObjectiveDef>;
/** Objectives whose anchor is a spot Jay stands on, not an object. */
const STANDING = new Set(['brief_jay', 'drop_jay', 'r15a_train_inside']);

test('every Episode 1 highlight resolves to exactly one piece, in its target room', () => {
  let seen = 0;
  for (const [oid, o] of Object.entries(objectives)) {
    for (const [ref, target] of [[o.highlight, o.target], [o.targetWhenHeld?.highlight, o.targetWhenHeld?.target]] as const) {
      if (!ref) continue;
      seen++;
      const hits = highlightHits(level, ref);
      assert.equal(hits.length, 1, `${oid}: ${ref} names ${hits.length} pieces`);
      assert.equal(hits[0]!.room, targetRoom(level, target!), `${oid}: ${ref} is not in its target's room`);
    }
  }
  assert.ok(seen >= 9, 'the objective objects are all named');
});

test('every Episode 1 objective that targets an object anchor names it with a highlight', () => {
  for (const [oid, o] of Object.entries(objectives)) {
    if (!o.target?.startsWith('anchor:') || STANDING.has(o.target.slice(7))) continue;
    assert.ok(o.highlight, `${oid} targets ${o.target} but has no highlight`);
  }
});
