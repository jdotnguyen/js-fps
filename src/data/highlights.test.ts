import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLevel } from './levels/readLevel.ts';
import { highlightHits, targetRoom } from './highlights.ts';
import { CARRIED_PROPS } from '../game/guidance.ts';
import { objectivesValidator } from './types/objectives.ts';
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

test('every targetWhenHeld item is an inventory item or a carried prop guidance knows', () => {
  const items = Object.keys(JSON.parse(readFileSync(new URL('./items.json', import.meta.url), 'utf8')) as Record<string, unknown>);
  for (const [oid, o] of Object.entries(objectives)) {
    if (!o.targetWhenHeld) continue;
    const item = o.targetWhenHeld.item;
    assert.ok(items.includes(item) || CARRIED_PROPS.includes(item), `${oid}: "${item}" is neither an item nor a carried prop`);
  }
});

test('an objective may name a wall map station, and a malformed map ref is rejected', () => {
  const validate = objectivesValidator();
  const ok = validate({ opt_x: { title: 'Find it', required: false, target: 'map:hydro_map', highlight: 'map:hydro_map' } }, 'objectives');
  assert.equal(ok['opt_x']!.highlight, 'map:hydro_map');
  assert.throws(() => validate({ opt_x: { title: 'x', required: false, highlight: 'map:bad id' } }, 'objectives'), /highlight/);
  assert.throws(() => validate({ opt_x: { title: 'x', required: false, target: 'map:' } }, 'objectives'), /target/);
  assert.throws(() => validate({ opt_x: { title: 'x', required: false, targetWhenHeld: { item: 'a', target: 'map:no way' } } }, 'objectives'), /targetWhenHeld/);
});

test('map: refs resolve to the station room', () => {
  assert.deepEqual(highlightHits(level, 'map:hydro_map'), [{ kind: 'map', room: 'R12a' }]);
  assert.equal(targetRoom(level, 'map:dive_map'), 'R13a');
  assert.deepEqual(highlightHits(level, 'map:nowhere'), []);
});

test('a map objective glows the whole map_station prop in its station room, not guidance\'s small panel', () => {
  const mapObjectives = Object.entries(objectives).filter(([, o]) => o.target?.startsWith('map:'));
  assert.ok(mapObjectives.length >= 3);
  for (const [oid, o] of mapObjectives) {
    assert.ok(o.highlight?.startsWith('prop:'), `${oid}: highlight the map_station prop`);
    const room = level.rooms.find((r) => r.id === targetRoom(level, o.target!));
    const prop = room?.props?.find((p) => p.params?.['id'] === o.highlight!.slice(5));
    assert.equal(prop?.kit, 'map_station', `${oid}: ${o.highlight} is not a map_station in ${room?.id}`);
  }
});
