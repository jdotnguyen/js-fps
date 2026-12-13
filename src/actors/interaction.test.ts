import assert from 'node:assert/strict';
import test from 'node:test';
import { Interactions, type Interactable } from './interaction.ts';

const eye = { x: 0, y: 0, z: 0 };
const ahead = { x: 0, y: 0, z: -1 };
const box = { min: [-0.5, -0.5, -1.5], max: [0.5, 0.5, -1] } as Interactable['box'];

/** Hold for `seconds`, then let go; returns how often it was used. */
function hold(i: Interactions, seconds: number, dir = ahead): number {
  let used = 0;
  for (let t = 0, first = true; t < seconds - 1e-6; t += 0.1, first = false) if (i.update(0.1, eye, dir, first, true, true)) used++;
  i.update(0.1, eye, dir, false, false, true);
  return used;
}

// openspec ep03-left-outside D8: a breaker half thrown goes on from where it was.
test('a hold that keeps its progress goes on from where it was broken, and starts over once used', () => {
  const kept = { held: 0 };
  let used = 0;
  const i = new Interactions();
  i.add({ id: 'breaker', prompt: 'Throw', box, hold: 2, kept, use: () => used++ });
  assert.equal(hold(i, 1.2), 0);
  assert.ok(kept.held > 1, 'kept on release');
  assert.ok(i.focus!.progress > 0.5, 'and shown');
  i.update(0.1, eye, { x: 0, y: 0, z: 1 }, false, false, true);
  assert.ok(kept.held > 1, 'kept on looking away');
  assert.equal(hold(i, 1), 1, 'the rest is enough');
  assert.equal(used, 1);
  assert.equal(kept.held, 0);
});

test('a plain hold starts over when it is broken', () => {
  const i = new Interactions();
  i.add({ id: 'crate', prompt: 'Open', box, hold: 2, use: () => undefined });
  assert.equal(hold(i, 1.2), 0);
  assert.equal(i.focus!.progress, 0);
  assert.equal(hold(i, 1), 0);
  assert.equal(hold(i, 2.2), 1);
});
