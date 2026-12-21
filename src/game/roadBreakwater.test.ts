import assert from 'node:assert/strict';
import test from 'node:test';
import { Breakwater, initialBoard, readBoard } from './roadBreakwater.ts';

test('a run drains power, pauses, can refuel and cannot bank on exit', () => {
  const game = new Breakwater();
  game.update(0, 0, 1);
  assert.equal(game.power, 100);
  game.update(.05, 1, 0);
  assert.ok(game.power < 100);
  game.power = 80;
  game.targets.push({ x: game.scroll + game.x, y: game.y, cell: true });
  game.update(.01, 0, 0);
  assert.ok(game.power > 80 && game.power <= 100);
  game.targets.push({ x: game.scroll + game.x, y: game.y, cell: false });
  game.update(.01, 0, 0);
  assert.ok(game.score > 0);
  game.y = -10;
  const before = game.power;
  game.update(.01, 0, 0);
  assert.ok(game.power < before - 1);
  assert.equal(game.finish(initialBoard), null);
});

test('a completed high score persists in sorted order exactly once', () => {
  const game = new Breakwater();
  game.score = initialBoard[0]!.score + 100;
  for (let i = 0; i < 5000 && !game.over; i++) game.update(.02, 0, 1);
  assert.equal(game.power, 0);
  const scores = game.finish(initialBoard)!;
  assert.equal(scores[0]!.score, game.score);
  assert.deepEqual(scores.slice(1), initialBoard.slice(0, 3));
  assert.deepEqual(readBoard(JSON.stringify(scores)), scores);
  assert.equal(game.finish(scores), null);
  assert.equal(readBoard('malformed'), initialBoard);
});
