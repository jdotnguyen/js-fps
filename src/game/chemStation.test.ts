import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chemKeyAction, chemStateFor, chemVariant, chemVariantFlag } from './chemStation.ts';

// chem-synthesizer spec, "The synthesizer is played in the level" and "One batch per playthrough" (openspec
// ep02-synth-lab D3).

test('the state follows the ready and done flags', () => {
  assert.equal(chemStateFor({}, 'wing_lab_met', 'wing_batch47_done'), 'idle');
  assert.equal(chemStateFor({ wing_lab_met: true }, 'wing_lab_met', 'wing_batch47_done'), 'ready');
  assert.equal(chemStateFor({ wing_lab_met: true, wing_batch47_done: true }, 'wing_lab_met', 'wing_batch47_done'), 'solved');
  // Done wins even without the ready flag (a jump past the meeting).
  assert.equal(chemStateFor({ wing_batch47_done: true }, 'wing_lab_met', 'wing_batch47_done'), 'solved');
  // A machine with no flags is never ready.
  assert.equal(chemStateFor({ wing_lab_met: true }, null, null), 'idle');
});

test('the batch is picked once and kept in the flags', () => {
  const flags: Record<string, string | number | boolean> = {};
  assert.equal(chemVariant(flags, 'bs03', () => 0.7), 2);
  assert.equal(flags[chemVariantFlag('bs03')], 2);
  // Kept: a later call (a reload, the next frame) ignores the dice.
  assert.equal(chemVariant(flags, 'bs03', () => 0), 2);
  // Every pick is in range, even at the dice's edges.
  assert.equal(chemVariant({}, 'x', () => 0), 0);
  assert.equal(chemVariant({}, 'x', () => 0.999999), 2);
  // A broken kept value is picked again.
  const bad: Record<string, string | number | boolean> = { chem_variant_bs03: 7 };
  assert.equal(chemVariant(bad, 'bs03', () => 0.4), 1);
  assert.equal(bad['chem_variant_bs03'], 1);
});

test('the close-up keys match the sandbox', () => {
  assert.deepEqual(chemKeyAction('Digit1'), { kind: 'pour', from: 0, to: 1 });
  assert.deepEqual(chemKeyAction('Digit2'), { kind: 'pour', from: 1, to: 0 });
  assert.deepEqual(chemKeyAction('Digit3'), { kind: 'pour', from: 1, to: 2 });
  assert.deepEqual(chemKeyAction('Numpad4'), { kind: 'pour', from: 2, to: 1 });
  assert.deepEqual(chemKeyAction('KeyR'), { kind: 'reset' });
  assert.deepEqual(chemKeyAction('KeyE'), { kind: 'back' });
  assert.equal(chemKeyAction('KeyW'), null);
  assert.equal(chemKeyAction('Escape'), null, 'Esc pauses, as everywhere in the game');
});
