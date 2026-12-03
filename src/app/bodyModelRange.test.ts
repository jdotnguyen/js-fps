import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contentFiles } from '../data/contentFolders.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { streamedModelIds, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { BodyModelRange, roomGraph, roomsWithin, type RangeLevel, type RangeSequence } from './bodyModelRange.ts';

const level = readLevel('slice01') as RangeLevel;
const streamedSet = new Set(streamedModelIds(validateBodyModelTable(bodyModelsJson, 'data/bodyModelFiles.ts')));
const streamed = (m: string): boolean => streamedSet.has(m);

function readSequences(): RangeSequence[] {
  return contentFiles('sequences').flatMap((f) => JSON.parse(readFileSync(f.url, 'utf8')) as RangeSequence[]);
}

const range = new BodyModelRange(level, readSequences(), streamed);

test('body model range: R03 maps to Heins and R02 to the office crew (stream-cast-body-models D2)', () => {
  assert.deepEqual([...range.rooms.get('R03')!], ['heins']);
  const r02 = range.rooms.get('R02')!;
  for (const m of ['office1', 'office2', 'office3']) assert.ok(r02.has(m), `R02 uses ${m}`);
  assert.ok(!r02.has('bram'), 'the cook is resident, not streamed');
  assert.ok(!range.rooms.has('R01a'), 'the squad room streams nothing');
});

test('body model range: R11 is far from the commons', () => {
  const reach = range.reach('R11');
  assert.ok(!reach.has('R03'), "R03 is not in R11's two-step reach");
  assert.ok(!reach.has('R02'));
  assert.ok(reach.has('R10') && reach.has('R13d'));
  const near = range.modelsNear('R11');
  for (const m of ['heins', 'office1', 'office2', 'office3']) assert.ok(!near.has(m), `${m} is not near R11`);
});

test('body model range: rooms joined without a door are zero steps apart', () => {
  const g = roomGraph(level);
  assert.equal(roomsWithin(g, 'R01a', 0).get('R01w'), 0);
  assert.equal(range.reach('R01w').get('R01a'), 0);
  // R03 and the Lab B glass: Voss is in view from Heins' room.
  assert.equal(range.reach('R03').get('R04'), 0);
});

test('body model range: from the start, the commons and Heins are within two doors', () => {
  const near = range.modelsNear('R01');
  for (const m of ['guard1', 'heins', 'office1', 'office3']) assert.ok(near.has(m), `${m} is near the dock`);
  assert.ok(!near.has('hale'), "Hale's office is three doors past the commons");
});

test('body model range: a scene needs the streamed models of the NPCs it names', () => {
  assert.ok(range.scenes.get('admin_hale')?.has('hale'));
  const drop = range.scenes.get('drop')!;
  assert.ok(drop.has('heins') && drop.has('office3'), 'the drop uses Heins and Voss');
  assert.ok(range.scenes.get('dock_arch')?.has('guard1'));
  for (const [id, set] of range.scenes) for (const m of set) assert.ok(streamed(m), `${id}: ${m} streams`);
});

test('body model range: the far side of a door is its other room and what is open to it', () => {
  const door = level.doors.find((d) => d.id === 'D_R02_R03')!;
  assert.deepEqual(new Set(range.farSide(door, 'R02')), new Set(['R03', 'R04']));
  assert.deepEqual(range.farSide(door, 'R03'), ['R02']);
});

test('body model range: a scene streams the models of the actors it spawns, and so does the room it plays in', () => {
  const freight = readLevel('freight_storage') as RangeLevel;
  const r = new BodyModelRange(freight, readSequences(), streamed);
  assert.ok(streamed('freight_sci_a'), 'freight_sci_a is a streamed model');
  assert.ok(r.scenes.get('freight_storage_cutscene1')?.has('freight_sci_a'), 'Cutscene 1 needs Neil Ashby');
  const hall = r.rooms.get('freight_hall')!;
  assert.ok(hall.has('freight_sci_a'), 'he loads near the hall, before the scene runs');
});
