import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import { validate } from '../core/validate.ts';
import objectives from '../data/episodes/ep04/objectives.json' with { type: 'json' };
import { objectivesValidator } from '../data/types/objectives.ts';
import { ObjectiveTracker, type LooseBus } from '../ui/objectives.ts';
import { firstUse, objectivePosition, readyToSeparate, returnChanges, seedVisit, stageOf, storyVisit, upperSection, upperVisit, visits, type Flags } from './upperDeck.ts';

test('a manual pulse finds the key without giving away the search on the HUD', () => {
  const defs = validate(objectivesValidator(), objectives, 'ep04/objectives.json');
  const flags: Flags = {};
  const events = new EventBus();
  const tracker = new ObjectiveTracker(defs, () => flags, events as unknown as LooseBus);
  events.emit('upper:stage', { stage: 'search' });
  const [key, stairs] = tracker.active();
  // Without hint dialogue, the first active objective receives the manual nav pulse.
  assert.equal(key!.id, 'obj_ud_key');
  assert.ok(stairs!.target);
  assert.equal(key!.target ?? key!.area, undefined, 'even an area alone draws a fallback marker');
  assert.equal(objectivePosition(key!.id, flags), null);
  assert.ok(objectivePosition(key!.id, flags, true));
  assert.equal(objectivePosition(key!.id, flags), null, 'a pulse must leave no permanent target');
  flags.ud_key = true;
  events.emit('upper:stage', { stage: 'key' });
  assert.equal(objectivePosition(key!.id, flags, true), null);
  assert.deepEqual(tracker.active(), [stairs]);
  tracker.dispose();
});

test('the marker follows the actual card drop across restores and disappears at pickup', () => {
  const drop = { ud_defeated: true, ud_drop_x: 22, ud_drop_z: -19 };
  assert.deepEqual(objectivePosition('obj_ud_card', { ...drop }), { x: 22, y: 4, z: -19 });
  assert.equal(objectivePosition('obj_ud_card', { ...drop, ud_card: true }), null);
  assert.equal(objectivePosition('obj_ud_plant', drop), null);
});

test('walking and reloading the solo route leaves one live objective through the railway', () => {
  const flags: Flags = {};
  const events = new EventBus();
  const tracker = new ObjectiveTracker(validate(objectivesValidator(), objectives, 'ep04/objectives.json'),
    () => flags, events as unknown as LooseBus);
  const stages = ['laundry', 'card', 'plant', 'annex', 'motor', 'lock', 'power', 'rail', 'lift', 'arrival'];
  for (const [index, stage] of stages.entries()) {
    for (const repeated of stages.slice(0, index + 1)) events.emit('upper:stage', { stage: repeated });
    assert.deepEqual(tracker.active().map(def => def.id), ['obj_ud_' + stage]);
  }
  events.emit('upper:stage', { stage: 'complete' });
  assert.deepEqual(tracker.active(), []);
  tracker.dispose();
});

test('menu starts and unknown jumps enter the campaign, review visits need debug', () => {
  for (const id of Object.keys(visits)) {
    assert.equal(upperVisit('upper_deck', true, id), id);
    assert.equal(upperVisit('upper_deck', false, id), 'ud_start');
    assert.equal(upperVisit('slice01', true, id), null);
  }
  for (const id of [null, '', 'drop', 'toString', '__proto__']) assert.equal(upperVisit('upper_deck', true, id), 'ud_start');
  assert.equal(storyVisit('ud_window'), false);
  assert.equal(storyVisit('ud_release'), true);
});

test('restored outcomes take precedence over the original entry point', () => {
  for (const id of Object.keys(visits) as (keyof typeof visits)[]) {
    if (!storyVisit(id)) continue;
    const flags: Flags = {};
    seedVisit(id, flags);
    const expected = id === 'ud_start' || id === 'ud_security' ? 'opening' :
      id.startsWith('ud_quarters') || id === 'ud_release' || id === 'ud_services' ? 'quarters' :
      id === 'ud_lift' || id === 'ud_rail' ? 'ending' : 'hunt';
    assert.equal(upperSection(flags), expected);
    assert.equal(upperSection({ ...flags, ud_split: true, ud_lift_power: false }), 'hunt');
    assert.equal(upperSection({ ...flags, ud_split: true, ud_lift_power: true }), 'ending');
  }
});

test('the dip only changes eligible fixtures and cannot replay after a restore', () => {
  for (const open of [false, true])
    for (const lit of [false, true]) {
      const before = { ud_jay_curtain: open, ud_jay_lamp: lit, ud_supply_drawer_taken: true, ud_other_lamp: lit };
      const f: Flags = structuredClone(before);
      returnChanges(f);
      assert.deepEqual(f, { ...before, ud_jay_curtain: false, ud_jay_lamp: false, ud_window: true, ud_ajar: true, ud_hall_locker: true });
      const restored = { ...f, ud_jay_curtain: true, ud_hall_locker: false };
      returnChanges(restored);
      assert.equal(restored.ud_jay_curtain, true);
      assert.equal(restored.ud_hall_locker, false);
    }
});

test('the key and sighting are independent and the passage stays open through restore', () => {
  for (const keyFirst of [true, false]) {
    const f: Flags = {};
    assert.equal(stageOf(f), 'key');
    if (keyFirst) {
      firstUse(f, 'ud_key');
      assert.equal(stageOf(f), 'stairs');
    }
    returnChanges(f);
    if (!keyFirst) {
      assert.equal(stageOf(f), 'key');
      assert.ok(firstUse(f, 'ud_key'));
    }
    assert.equal(stageOf({ ...f }), 'return');
    assert.equal(firstUse(f, 'ud_key'), false);
    f.ud_open = true;
    assert.equal(stageOf({ ...f }), 'cross');
    f.ud_split = true;
    assert.equal(stageOf(f), 'apart');
  }
});

test('Laundry starts live and later visits carry the card without a second fight', () => {
  for (const id of ['ud_laundry', 'ud_plant', 'ud_ring', 'ud_lock'] as const) {
    const flags: Flags = {};
    seedVisit(id, flags);
    assert.equal(upperSection(flags), 'hunt');
    assert.equal(!!flags.ud_key, true);
    assert.equal(!!flags.ud_card, id !== 'ud_laundry');
    assert.equal(!!flags.ud_defeated, !!flags.ud_card);
  }
});

test('the second bulkhead waits for both capsules on opposite sides', () => {
  const k = { x: 20, z: -11 };
  for (const z of [-15, -14, -13, 0]) assert.equal(readyToSeparate({ x: 20, z }, k), false);
  const jay = { x: 20, z: -15.3 };
  for (const z of [-15, -14, -13]) assert.equal(readyToSeparate(jay, { x: 20, z }), false);
  assert.ok(readyToSeparate(jay, k));
  assert.ok(readyToSeparate(jay, { x: 33, z: 0 }));
});
