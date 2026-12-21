import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  commit,
  finishDinner,
  packing,
  packingStage,
  remaining,
  roadJumps,
  seed,
  stageOf,
  validPortrait,
} from './joshEvening.ts';
import { trial, trialTarget } from './roadTrial.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';

test('evening destinations have real checkpoints and restore their stage', () => {
  const level = readLevel('josh_evening') as LevelData;
  for (const [key, jump] of Object.entries(roadJumps.jumps)) {
    assert.ok(
      level.checkpoints?.some((c) => c.id === jump.checkpoint),
      key
    );
    assert.equal(stageOf(jump.flags!), key.slice(5));
    if (key !== 'road_start') {
      assert.equal(jump.flags!.road_stable, true);
      assert.deepEqual(trial(jump.flags!).read(), [...trialTarget]);
    }
  }
});

test('joining Nick fills missing places once and leaves the chosen drink intact', () => {
  for (const tasks of [[], ['food', 'plates'], ['plates', 'drink', 'food'], ['drink', 'plates']]) {
    const f = seed('dinner');
    for (const key of tasks) {
      const value = key === 'drink' ? 'Beer' : true;
      assert.ok(commit(f, key, value));
      assert.ok(!commit(f, key, value));
    }
    finishDinner(f);
    const snapshot = structuredClone(f);
    finishDinner(f);
    assert.deepEqual(f, snapshot);
    assert.ok(f.road_plates && f.road_food);
    assert.equal(f.road_drink, tasks.includes('drink') ? 'Beer' : 'Water');
    assert.ok(!f.road_champagne);
  }
});

test('a timed photograph requires both people and a finite, forward-facing pose', () => {
  assert.ok(validPortrait(true, 0.5, -0.1));
  assert.ok(!validPortrait(false, 0, 0));
  assert.ok(!validPortrait(true, 2, 0));
  assert.ok(!validPortrait(true, 0.1, -Math.PI));
  assert.ok(!validPortrait(true, NaN, 0));
  assert.ok(!validPortrait(true, 0, NaN));
});

test('the case and conversation are independent of packing order and survive restore', () => {
  for (const order of [packing, [...packing].reverse()]) {
    let f = seed('pack');
    for (const item of order) {
      assert.equal(packingStage(f), 'pack');
      assert.ok(commit(f, item));
      assert.ok(!commit(f, item));
      if (item === 'case' && remaining(f).length) commit(f, 'asked');
      f = structuredClone(f);
    }
    assert.equal(packingStage(f), f.road_asked ? 'photo' : 'favour');
    commit(f, 'asked');
    commit(f, 'jumper', 'grey');
    commit(f, 'jumper', 'navy');
    assert.equal(packingStage(f), 'photo');
    assert.equal(remaining(f).length, 0);
  }
});
