import test from 'node:test';
import assert from 'node:assert/strict';
import { jogMotor, motorMarks, motorState } from './upperMotor.ts';
import type { Flags } from './upperDeck.ts';

const entry = { ud_card: true, ud_driven: true };

test('every reachable dial position has a finite solution using only the indicated controls', () => {
  for (let start = 1; start < motorMarks; start++) {
    const flags: Flags = { ...entry, ud_override: true, ud_index: start };
    const seen = new Set<number>();
    let state = motorState(flags);
    while (state.mark !== 0) {
      assert.ok(!seen.has(state.mark), 'pilot led back to an earlier position');
      seen.add(state.mark);
      assert.ok(state.guide);
      state = jogMotor(flags, state.guide)!;
      assert.equal(state.mark, motorState({ ...flags }).mark);
    }
    assert.equal(state.guide, null);
    assert.equal(jogMotor(flags, 'left'), null, 'the coupling holds once seated');
  }
});

test('a player without the extra feed can repair the wheel and recover from repeated mistakes', () => {
  const f: Flags = { ...entry };
  assert.equal(motorState(f).guide, null);
  const before = motorState(f).mark;
  const first = jogMotor(f, 'left')!;
  assert.equal(first.mark, (before + motorMarks - 3) % motorMarks);
  assert.equal(jogMotor(f, 'right')!.mark, (first.mark + 2) % motorMarks);
  for (let i = 0; i < motorMarks && !motorState(f).guide && motorState(f).mark; i++) jogMotor(f, 'right');
  assert.ok(motorState(f).guide || motorState(f).mark === 0);
  const stuck: Flags = { ...entry };
  for (let i = 0; i < motorMarks; i++) jogMotor(stuck, 'left');
  assert.ok(motorState(stuck).guide);
  assert.equal(motorState({ ...stuck }).travel, 0);
  for (const locked of [{ ud_card: false }, { ud_driven: false }, { ud_motor: true }]) {
    assert.equal(jogMotor({ ...entry, ...locked }, 'right'), null);
  }
});
