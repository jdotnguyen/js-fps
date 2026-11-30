import { test } from 'node:test';
import assert from 'node:assert/strict';
import { memoryStore, persistentStore } from '../core/storage.ts';
import { ProfileStore } from './profile.ts';
import { SaveStore } from './save.ts';

test('profile: Episode 1 starts unlocked and nothing is finished', () => {
  const p = new ProfileStore(memoryStore());
  assert.deepEqual(p.read(), { version: 1, completed: [], unlocked: ['ep01'] });
  assert.equal(p.isUnlocked('ep01'), true);
  assert.equal(p.isUnlocked('ep02'), false);
});

test('profile: finishing an episode marks it completed and unlocks the next, once', () => {
  const p = new ProfileStore(memoryStore());
  p.complete('ep01', 'ep02');
  p.complete('ep01', 'ep02');
  assert.deepEqual(p.read(), { version: 1, completed: ['ep01'], unlocked: ['ep01', 'ep02'] });
  p.complete('ep02', null);
  assert.equal(p.isCompleted('ep02'), true);
});

test('profile: clearing or overwriting a save slot leaves the record alone', () => {
  const store = memoryStore();
  const p = new ProfileStore(store);
  p.complete('ep01', 'ep02');
  const saves = new SaveStore(store);
  for (let slot = 0; slot < 3; slot++) saves.clearSlot(slot);
  assert.equal(p.isCompleted('ep01'), true);
});

test('profile: a damaged record reads as Episode 1 unlocked instead of blocking the menu', () => {
  const store = memoryStore();
  const p = new ProfileStore(store);
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const raw of ['{', '{"version":1,"completed":"ep01","unlocked":[]}', '{"version":9,"completed":[],"unlocked":[]}']) {
      store.set('js-fps:profile', raw);
      assert.deepEqual(p.read(), { version: 1, completed: [], unlocked: ['ep01'] }, raw);
    }
  } finally {
    console.warn = warn;
  }
});

test('profile: a scratch session keeps its record in memory (the player record is not touched)', () => {
  const scratch = new ProfileStore(persistentStore(true));
  scratch.complete('ep01', 'ep02');
  assert.equal(scratch.isCompleted('ep01'), true);
  assert.equal(new ProfileStore(persistentStore(true)).isCompleted('ep01'), false, 'another memory store sees nothing');
});
