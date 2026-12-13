import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import { passages, studyRooms } from './rooms.ts';

test('study retains both chambers’ joins, glazing and routes without editing the source', () => {
  const source = readLevel('research_wing') as LevelData;
  const original = structuredClone(source);
  const study = studyRooms(source);
  assert.deepEqual(source, original);
  for (const id of ['W9', 'W0']) {
    const doors = (level: LevelData) => level.doors.filter(d => d.between.includes(id));
    assert.deepEqual(doors(study), doors(source));
    const chamber = (level: LevelData) => level.rooms.find(r => r.id === id)!;
    const panes = (level: LevelData) => chamber(level).pieces.filter(p => p.kit === 'wall_glass_partition');
    assert.deepEqual(panes(study), panes(source));
    for (const key of ['walks', 'anchors', 'triggers', 'visibleFrom'] as const) {
      assert.deepEqual(chamber(study)[key], chamber(source)[key]);
    }
  }
  for (const door of study.doors) for (const id of door.between) {
    assert.ok(study.rooms.some(r => r.id === id), door.id + ' missing ' + id);
  }
});

test('only the rinse locks both dock doors, emergency states retain the story exceptions', () => {
  const rinse = passages('rinse');
  assert.equal(rinse.dock, 'locked');
  assert.equal(rinse.spine, 'locked');
  for (const state of ['before', 'after', 'jay'] as const) {
    const route = passages(state);
    assert.ok(route.emergency);
    assert.equal(route.dock, 'open');
    assert.equal(route.spine, 'open');
    assert.equal(route.dispatch, 'jammed');
    assert.equal(route.service, state === 'before' ? 'locked' : 'open');
    assert.equal(route.lobby, state === 'jay' ? 'open' : 'sealed');
  }
});
