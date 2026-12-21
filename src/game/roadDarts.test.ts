import assert from 'node:assert/strict';
import test from 'node:test';
import { clearVisit, commitDart, houseRecord, impact, laneReady, nickAim, releaseError, restoreVisit, saveVisit, startDarts, tape } from './roadDarts.ts';

test('board beds, sector orientation, wire strikes and misses share the rendered dimensions', () => {
  const top = (y: number) => impact({ x: 0, y });
  assert.equal(top(.005).points, 50);
  assert.equal(top(.01).points, 25);
  assert.equal(top(.04).points, 20);
  assert.equal(top(-.04).points, 3);
  assert.equal(top(.103).points, 60);
  assert.equal(top(.165).points, 40);
  assert.equal(top(.17).wire, true);
  assert.equal(top(.17).points, 0);
  assert.equal(top(.3).points, 0);
  assert.equal(impact({ x: .11, y: 0 }).points, 6);
  assert.equal(impact({ x: .15 * Math.tan(Math.PI / 20), y: .15 }).wire, true);
});

test('both throws respect tape, obstacles and timing mode', () => {
  const at = { x: tape + .2, z: 0 };
  assert.equal(laneReady(at, { x: tape, z: .1 }), false);
  assert.equal(laneReady(at, { x: tape, z: 1 }), true);
  assert.equal(laneReady({ x: tape - .01, z: 0 }), false);
  assert.equal(laneReady({ x: tape, z: 3 }), false);
  assert.ok(releaseError(0, false) < 0);
  assert.ok(releaseError(1, false) > 0);
  assert.equal(releaseError(0, true), 0);
  assert.equal(releaseError(1, true), 0);
});

test('an interrupted turn resumes committed hits and cannot reroll Nick or add another throw', () => {
  const game = startDarts();
  const flags = {};
  for (const y of [.17, .16, .16]) commitDart(game, { x: 0, y }, flags);
  assert.equal(game.score.josh, 40);
  assert.equal(commitDart(game, { x: 0, y: 0 }, flags), null);
  const restored = restoreVisit(flags)!;
  assert.deepEqual(restored, game);
  clearVisit(restored);
  saveVisit(restored, flags);
  assert.equal(restored.turn, 'nick');
  assert.deepEqual(nickAim(restored, 0), nickAim(restoreVisit(flags)!, 0));
  assert.deepEqual(houseRecord(flags), [38, 38]);
  saveVisit(null, flags);
  assert.equal(restoreVisit(flags), null);
  assert.equal(restoreVisit({ road_match: 'bad' }), null);
});

test('a tie requires both throws, including after equal distances, and banked matches cannot be counted twice', () => {
  const flags = {};
  const game = startDarts();
  const throwOne = (x: number) => {
    commitDart(game, { x, y: 0 }, flags);
    clearVisit(game);
    saveVisit(game, flags);
  };
  for (let n = 0; n < 18; n++) throwOne(.05);
  assert.equal(game.round, 4);
  throwOne(.03);
  throwOne(-.03);
  assert.equal(game.round, 5);
  throwOne(.025);
  const saved = restoreVisit(flags)!;
  assert.equal(saved.winner, null);
  commitDart(saved, { x: .05, y: 0 }, flags);
  assert.equal(saved.winner, 'josh');
  assert.equal(restoreVisit(flags), null);
  assert.equal(commitDart(saved, { x: .001, y: 0 }, flags), null);
  assert.deepEqual(houseRecord(flags), [39, 38]);
  const rematch = startDarts();
  for (let n = 0; n < 18; n++) {
    commitDart(rematch, { x: rematch.turn === 'nick' ? 0 : .4, y: 0 }, flags);
    clearVisit(rematch);
  }
  assert.equal(rematch.winner, 'nick');
  assert.deepEqual(houseRecord(flags), [39, 39]);
});

test('practice never changes the chalk totals', () => {
  const flags = {};
  const practice = startDarts(true);
  for (let n = 0; n < 30; n++) {
    commitDart(practice, { x: 0, y: 0 }, flags);
    clearVisit(practice);
  }
  assert.deepEqual(houseRecord(flags), [38, 38]);
  assert.equal(restoreVisit(flags), null);
});
