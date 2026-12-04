/** Each episode's cold open (cold-open spec: "Each episode's cold open reaches further back"). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coldOpenEpisodeIds, readColdOpen } from '../readColdOpen.ts';
import { cardGapDays, coldOpenValidator } from './coldOpen.ts';
import { SAMPLE_URLS } from '../../audio/sounds/index.ts';

const ok = { lead: ['A', 'B'], aftermath: 'C', later: 'THREE DAYS LATER', gapDays: 3, caller: 'Halcyon', clip: 'coldOpenCall' };

test('the card names a gap in days, months or years', () => {
  assert.equal(cardGapDays('THREE DAYS LATER'), 3);
  assert.equal(cardGapDays('SEVENTEEN DAYS LATER'), 17);
  assert.equal(cardGapDays('FOUR MONTHS LATER'), 120);
  assert.equal(cardGapDays('ONE YEAR LATER'), 365);
  assert.equal(cardGapDays('SOME TIME LATER'), null);
});

test('a cold open needs exactly two lead lines', () => {
  assert.deepEqual(coldOpenValidator(ok, 'c').lead, ['A', 'B']);
  assert.throws(() => coldOpenValidator({ ...ok, lead: ['A'] }, 'c'), /exactly two lines/);
  assert.throws(() => coldOpenValidator({ ...ok, gapDays: 0 }, 'c'), /gapDays/);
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
  const gaps = ids.map((id) => readColdOpen(id)!.gapDays);
  gaps.forEach((g, i) => i > 0 && assert.ok(g > gaps[i - 1]!, `${ids[i]} (${g} days) is not earlier than ${ids[i - 1]} (${gaps[i - 1]} days)`));
});
