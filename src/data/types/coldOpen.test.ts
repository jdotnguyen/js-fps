/** Each episode's cold open (cold-open spec: "Each episode's cold open reaches further back"). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coldOpenEpisodeIds, readColdOpen } from '../readColdOpen.ts';
import { cardGapDays, coldOpenValidator, ladderProblems } from './coldOpen.ts';
import { SAMPLE_URLS } from '../../audio/sounds/index.ts';

const ok = { lead: ['A', 'B'], aftermath: 'C', later: 'THREE DAYS LATER', gapDays: 3, caller: 'Halcyon', clip: 'coldOpenCall' };

test('the card names a gap in days, months or years', () => {
  assert.equal(cardGapDays('THREE DAYS LATER'), 3);
  assert.equal(cardGapDays('SEVENTEEN DAYS LATER'), 17);
  assert.equal(cardGapDays('FOUR MONTHS LATER'), 120);
  assert.equal(cardGapDays('ONE YEAR LATER'), 365);
  assert.equal(cardGapDays('SOME TIME LATER'), null);
});

test('a card that says EARLIER names a negative gap', () => {
  assert.equal(cardGapDays('ONE DAY EARLIER'), -1);
  assert.equal(cardGapDays('TWO YEARS EARLIER'), -730);
  assert.equal(cardGapDays('SOME TIME EARLIER'), null);
});

test('a cold open needs exactly two lead lines', () => {
  assert.deepEqual(coldOpenValidator(ok, 'c').lead, ['A', 'B']);
  assert.throws(() => coldOpenValidator({ ...ok, lead: ['A'] }, 'c'), /exactly two lines/);
  assert.throws(() => coldOpenValidator({ ...ok, gapDays: 0 }, 'c'), /gapDays/);
  assert.equal(coldOpenValidator({ ...ok, gapDays: -1, later: 'ONE DAY EARLIER' }, 'c').gapDays, -1);
});

test('every cold open names a registered call clip and a card that matches its gap', () => {
  for (const id of coldOpenEpisodeIds()) {
    const c = readColdOpen(id)!;
    assert.ok(typeof (SAMPLE_URLS as Record<string, unknown>)[c.clip] === 'string', `${id}: clip "${c.clip}"`);
    assert.equal(cardGapDays(c.later), c.gapDays, `${id}: "${c.later}" against gapDays ${c.gapDays}`);
  }
});

test('each episode\'s cold open reaches further back than the one before', () => {
  const ids = coldOpenEpisodeIds();
  assert.ok(ids.includes('ep01'));
  assert.deepEqual(ladderProblems(ids.map((id) => ({ id, gapDays: readColdOpen(id)!.gapDays }))), []);
});

test('only the last episode\'s call may go forward', () => {
  assert.deepEqual(ladderProblems([{ id: 'a', gapDays: 3 }, { id: 'b', gapDays: 17 }, { id: 'c', gapDays: -1 }]), []);
  assert.deepEqual(ladderProblems([{ id: 'a', gapDays: 3 }, { id: 'b', gapDays: -1 }, { id: 'c', gapDays: 30 }]), [
    'b (-1 days) is a forward call, and only the last episode\'s may be',
  ]);
  assert.match(ladderProblems([{ id: 'a', gapDays: 17 }, { id: 'b', gapDays: 3 }])[0]!, /^b .* not earlier than a/);
});
