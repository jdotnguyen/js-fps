import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actBodies, actFlashlight, actsProblem, armsHidden, currentAct, type PlayerAct } from './playerActs.ts';

test('the current act can suppress unarmed arms without changing its successor', () => {
  const acts = [{ id: 'home', hideArms: true }, { id: 'station', flag: 'left' }];
  assert.equal(armsHidden(currentAct(acts, {}), false), true);
  assert.equal(armsHidden(currentAct(acts, { left: true }), false), false);
  assert.equal(armsHidden(null, true), true);
});

// first-person-body spec, "A level's acts name the player" (openspec ep02-josh-arrival D1).

const ACTS: PlayerAct[] = [
  { id: 'josh', body: 'josh', armed: false },
  { id: 'jay', flag: 'act_jay', body: 'jay', armed: true },
];

test('the first act is in force until a later act’s flag is set', () => {
  assert.equal(currentAct(ACTS, {})?.id, 'josh');
  assert.equal(currentAct(ACTS, { act_jay: false })?.id, 'josh');
  assert.equal(currentAct(ACTS, { act_jay: true })?.id, 'jay');
});

test('the last act whose flag is set wins', () => {
  const three: PlayerAct[] = [...ACTS, { id: 'later', flag: 'act_later' }];
  assert.equal(currentAct(three, { act_jay: true, act_later: true })?.id, 'later');
  assert.equal(currentAct(three, { act_later: true })?.id, 'later');
});

test('a level with no acts has none in force', () => {
  assert.equal(currentAct(undefined, { act_jay: true }), null);
  assert.equal(currentAct([], {}), null);
});

test('acts are checked: unique ids and flags, only the first flagless, known looks', () => {
  const known = (id: string): boolean => id === 'jay' || id === 'josh';
  assert.equal(actsProblem(ACTS, known), null);
  assert.deepEqual(actsProblem([{ id: 'a', flag: 'f' }], known)?.[0], 'acts[0] > flag');
  assert.deepEqual(actsProblem([{ id: 'a' }, { id: 'b' }], known)?.[0], 'acts[1] > flag');
  assert.deepEqual(actsProblem([{ id: 'a' }, { id: 'a', flag: 'f' }], known)?.[0], 'acts[1] > id');
  assert.deepEqual(actsProblem([{ id: 'a' }, { id: 'b', flag: 'f' }, { id: 'c', flag: 'f' }], known)?.[0], 'acts[2] > flag');
  assert.match(actsProblem([{ id: 'a', body: 'nobody' }], known)?.[1] ?? '', /no named look "nobody"/);
});

test('every body an act can show is pinned, with the episode’s when an act keeps it', () => {
  assert.deepEqual(actBodies(ACTS, 'jay').sort(), ['jay', 'josh']);
  assert.deepEqual(actBodies(undefined, 'jay'), ['jay']);
  assert.deepEqual(actBodies([{ id: 'a' }, { id: 'b', flag: 'f', body: 'josh' }], 'jay').sort(), ['jay', 'josh']);
  assert.deepEqual(actBodies(undefined, undefined), []);
});

// ep02-audit-fixes D6: an act can take the flashlight away (Josh's in the research wing); the others keep it.
test('actFlashlight: only an act with flashlight false takes the light away', () => {
  const acts = [{ id: 'josh', body: 'josh', flashlight: false }, { id: 'jay', flag: 'act_jay', body: 'jay' }];
  assert.equal(actFlashlight(acts, {}), false);
  assert.equal(actFlashlight(acts, { act_jay: true }), true);
  assert.equal(actFlashlight(undefined, {}), true, 'a level with no acts keeps it');
});
