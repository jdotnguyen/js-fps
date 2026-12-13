import test from 'node:test';
import assert from 'node:assert/strict';
import { firstUse, readyToSeparate, Release, returnChanges, seedVisit, stageOf, storyVisit, upperSection, upperVisit, visits, type Flags } from './upperDeck.ts';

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
      id.startsWith('ud_quarters') || id === 'ud_release' ? 'quarters' :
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

test('the direct path consumes no optional discoveries and saves each distinct phase', () => {
  const f: Flags = {};
  assert.equal(stageOf(f), 'stairs');
  returnChanges(f);
  assert.equal(stageOf(f), 'return');
  for (const [flag, stage] of [
    ['ud_ambush', 'attack'],
    ['ud_escaped', 'release'],
    ['ud_open', 'cross'],
    ['ud_split', 'apart'],
  ] as const) {
    assert.ok(firstUse(f, flag));
    assert.equal(firstUse({ ...f }, flag), false);
    assert.equal(stageOf({ ...f }), stage);
  }
});

test('both must engage continuously in either order, interruption resets and latch survives', () => {
  for (const side of [false, true]) {
    const r = new Release();
    assert.equal(r.step(20, side, !side, false), false);
    assert.equal(r.travel, 0);
    assert.equal(r.step(0.6, true, true, false), false);
    assert.ok(r.travel > 0);
    assert.equal(r.step(0.1, !side, side, false), false);
    assert.equal(r.travel, 0);
    assert.equal(r.step(0.4, true, true, false), false);
    assert.equal(r.step(0.5, true, true, false), true);
    assert.equal(r.step(1, true, true, true), false);
    assert.equal(r.step(1, false, false, true), false);
    assert.equal(r.travel, 1);
    assert.equal(new Release().travel, 0);
  }
});

test('the second bulkhead waits for both capsules on opposite sides', () => {
  const k = { x: 20, z: -11 };
  for (const z of [-15, -14, -13, 0]) assert.equal(readyToSeparate({ x: 20, z }, k), false);
  const jay = { x: 20, z: -15.3 };
  for (const z of [-15, -14, -13, 0]) assert.equal(readyToSeparate(jay, { x: 20, z }), false);
  assert.ok(readyToSeparate(jay, k));
});
