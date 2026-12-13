import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { recoverObservationEye } from './wingRecovery.ts';

test('only old saves stranded behind the observation lock return to the spine', () => {
  const level = readLevel('research_wing') as LevelData;
  const roomAt = (x: number, _y: number, z: number) => level.rooms.find(r =>
    r.layout?.cells.some(([i, j]) => Math.round(x / 4) === i && Math.round(z / 4) === j))?.id ?? null;
  const recover = (x: number, z: number, batch = true, jay = false) => recoverObservationEye({
    level: level.id, flags: { wing_batch47_done: batch, act_jay: jay }, player: { position: [x, 1.7, z] },
  }, roomAt, 1.7);
  for (const x of [89.65, 92, 96]) {
    const eye = recover(x, 52);
    assert.ok(eye);
    assert.equal(roomAt(...eye.position), 'W2');
    assert.equal(recover(eye.position[0], eye.position[2]), null);
    assert.equal(recover(x, 52, false), null);
    assert.equal(recover(x, 52, true, true), null);
  }
  assert.equal(recover(89.4, 58), null);
});
