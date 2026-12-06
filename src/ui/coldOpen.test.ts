/** The New Game cold open (cold-open spec, openspec intro-cold-open). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline } from './coldOpenTimeline.ts';

test('non-speech caption cues preserve their caption flag alongside speech and gap cues', () => {
  const tl = buildTimeline({
    lead: ['A', 'B'],
    aftermath: 'C',
    later: 'FOUR MONTHS LATER',
    gapDays: 120,
    caller: 'Meridian',
    clip: 'coldOpenCallEp03',
    call: {
      duration: 4,
      cues: [
        { at: 0, end: 1.5, text: 'Line.' },
        { at: 1.5, end: 2, text: '', gap: true },
        { at: 2, end: 4, text: '[ roar, screaming ]', caption: true },
      ],
    },
  });
  assert.deepEqual(
    tl.subtitles.map((s) => [s.gap, s.caption, s.text]),
    [
      [false, false, 'Line.'],
      [true, false, ''],
      [false, true, '[ roar, screaming ]'],
    ],
  );
});

