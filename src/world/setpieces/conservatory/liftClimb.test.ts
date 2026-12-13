import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIFT_CLIMB, liftClimbCues, liftClimbLength, liftClimbProblems } from './liftClimb.ts';

// ep03-rootworks-to-relay D2: the lift follows the bench conversation and reaches the dome in about 20 seconds.

test('the climb keeps its rules in about 20 seconds: nine decks, a whole hail with static back, doors after Deck 9', () => {
  assert.deepEqual(liftClimbProblems(LIFT_CLIMB), []);
  assert.ok(liftClimbLength() >= 17 && liftClimbLength() <= 23, `climb of ${liftClimbLength()} s`);
  const cues = liftClimbCues();
  const deck9 = cues.findIndex((c) => c.kind === 'deck' && c.deck === 9);
  assert.ok(cues.findIndex((c) => c.kind === 'pry') > deck9 && cues.findIndex((c) => c.kind === 'open') > deck9);
});

test('both Episode 4 hail recordings are called once each, in order, with room for the whole clip', () => {
  const lines = (path: string): Array<{ id: string; audio: string; minDuration: number }> =>
    JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')).lines;
  const ours = lines('../../../data/episodes/ep03/dialogue/conservatory.json');
  const later = lines('../../../data/episodes/ep04/dialogue/quarters.json');
  assert.deepEqual(LIFT_CLIMB.lines.map((l) => l.line), ['cons_giles_hail_01', 'cons_giles_hail_02']);
  for (const l of LIFT_CLIMB.lines) {
    const line = ours.find((d) => d.id === l.line)!;
    assert.ok(l.length >= line.minDuration, `${l.line} has ${l.length} s for ${line.minDuration} s`);
    assert.ok(later.some((d) => d.audio === line.audio), `Episode 4 still plays ${line.audio}`);
  }
});

test('the checker catches a climb that slows down, a call that runs into Deck 9, and overlapping radio sound', () => {
  assert.match(liftClimbProblems({ ...LIFT_CLIMB, decks: [0.1, 2, 6, 8, 10, 12, 14, 16, 18] }).join(), /longer than/);
  const [first, second] = LIFT_CLIMB.lines;
  assert.match(liftClimbProblems({ ...LIFT_CLIMB, lines: [first!, { ...second!, length: 30 }] }).join(), /between Deck 1 and Deck 9/);
  assert.match(liftClimbProblems({ ...LIFT_CLIMB, radioStatic: [3, 15.6] }).join(), /overlaps/);
  assert.match(liftClimbProblems({ ...LIFT_CLIMB, radioStatic: [8.5] }).join(), /unanswered/);
});
