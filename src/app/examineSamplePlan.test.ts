import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { EXAMINE_SOUNDS } from '../audio/examineSounds.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { validateKillTable } from '../data/types/kills.ts';
import type { LevelData } from '../data/types/level.ts';
import { validateRoomFoley } from '../data/types/roomFoley.ts';
import { AudioSamplePlan, EXAMINE_SAMPLES } from './audioSamplePlan.ts';

// openspec examine-objects task 5.4 (D12): a level with examinables plans the foley of holding and working them, with
// the room that places one, instead of fetching it on first use.

const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const kills = validateKillTable(json('../data/kills.json'), 'data/kills.json');
const roomFoley = validateRoomFoley(json('../data/roomFoley.json'), 'data/roomFoley.json');
const kitTest = readLevel('kit_test') as LevelData;
const plan = (level: LevelData): AudioSamplePlan => new AudioSamplePlan({ level, sequences: [], kills, roomFoley, hasSquad: false });

test('the examine sounds are the whole bank of the examine sound area', () => {
  assert.deepEqual([...EXAMINE_SAMPLES].sort(), Object.values(EXAMINE_SOUNDS).sort());
});

test('the room with the examinables loads their foley at once', () => {
  const res = plan(kitTest).resolve({ room: 'R01', flags: {} });
  for (const s of EXAMINE_SAMPLES) assert.ok(res.immediate.includes(s), `${s} is planned for the room that places the objects`);
});

test('a level without examinables plans none of it', () => {
  const bare = structuredClone(kitTest);
  for (const r of bare.rooms) delete r.examinables;
  const res = plan(bare).resolve({ room: 'R01', flags: {} });
  const all = new Set<string>([...res.immediate, ...res.upcoming]);
  for (const s of EXAMINE_SAMPLES) assert.equal(all.has(s), false, `${s} is not planned`);
});
