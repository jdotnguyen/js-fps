import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import { stairwellJumps } from './jumps.ts';
import { stairwellJumpCheckpoint } from './stairwellCheckpoints.ts';

test('every stairwell jump lands on the level and restarts at a real checkpoint', () => {
  const level = readLevel('stairwell') as LevelData;
  const checkpoints = new Set(level.checkpoints.map(c => c.id));
  const anchors = new Set(level.rooms.flatMap(r => r.anchors ?? []).map(a => a.id));
  for (const [key, jump] of Object.entries(stairwellJumps.jumps)) {
    assert.ok(jump.anchor ? anchors.has(jump.anchor) : checkpoints.has(jump.checkpoint!), key);
    const restart = stairwellJumpCheckpoint(key);
    assert.ok(restart && checkpoints.has(restart.id), key);
  }
});
