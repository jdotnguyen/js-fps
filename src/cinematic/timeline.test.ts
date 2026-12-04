// The shared cutscene timeline (openspec ep02-sub-descent-cinematic D2): a scene of more than one set and actor, as the
// post-credits scene never is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CinematicShot, CinematicShots } from '../data/types/cinematic.ts';
import { castAt, sampleShots } from './timeline.ts';

const shot = (id: string, start: number, extra: Partial<CinematicShot>): CinematicShot => ({
  id,
  start,
  cast: {},
  camera: { lens: 35, keys: [{ t: 0, position: [0, 1, 2], target: [0, 1, 0] }] },
  focus: { keys: [{ t: 0, distance: 2, range: 0.5, bokeh: 3 }] },
  lines: [],
  ...extra,
});

const scene: CinematicShots = {
  staging: {
    cast: { josh: { position: [0, 0, 0], yaw: 0 }, pilot: { position: [1, 0, 0], yaw: 0 } },
    marks: { case: [0.4, 0.5, 0], porthole: [-1, 1.2, 0] },
  },
  shots: [
    shot('outside', 0, { set: 'exterior' }),
    shot('wide', 5, { set: 'cabin', cast: { josh: { pose: 'sitPhone', look: null } } }),
    shot('case', 9, { set: 'cabin', cast: { josh: { pose: 'sitLook', look: 'case' }, pilot: { pose: 'standHelm', look: 'porthole' } } }),
    shot('surfacing', 12, { set: 'exterior' }),
  ],
};
const options = { reducedMotion: false, lineSeconds: () => 1 };

test('an actor a shot leaves out keeps the last body it was given, and before any shot names it, the first', () => {
  assert.deepEqual(castAt(scene, 0), { josh: { pose: 'sitPhone', look: null }, pilot: { pose: 'standHelm', look: [-1, 1.2, 0] } });
  assert.deepEqual(castAt(scene, 2).josh, { pose: 'sitLook', look: [0.4, 0.5, 0] });
  assert.deepEqual(castAt(scene, 3), castAt(scene, 2), 'the exterior names nobody: the cabin stays as it was');
});

test('a look turned within a shot starts on its look at the cut, eases to its mark, and stays there after', () => {
  const turning: CinematicShots = {
    staging: scene.staging,
    shots: [
      shot('beams', 0, { cast: { josh: { pose: 'sit', look: 'porthole' } } }),
      shot('glance', 4, { cast: { josh: { pose: 'sit', look: 'porthole', lookTo: { mark: 'case', at: 0.5, duration: 1 } } } }),
      shot('after', 8, {}),
    ],
  };
  const ends = { cut: 10, end: 11 };
  // The cut sees where the look starts; the turn is the frames' business.
  assert.deepEqual(castAt(turning, 1).josh, { pose: 'sit', look: [-1, 1.2, 0], lookTo: [0.4, 0.5, 0], lookBlend: 0 });
  const blend = (t: number): number => sampleShots(turning, t, ends, options).view!.cast['josh']!.lookBlend!;
  assert.equal(blend(4.4), 0, 'not yet');
  assert.equal(blend(5), 0.5, 'halfway through the turn');
  assert.ok(blend(4.6) < 0.1 && blend(5.4) > 0.9, 'eased in and out');
  assert.equal(blend(7.9), 1, 'and held');
  // A shot that leaves him out keeps him on the mark the turn ended on.
  assert.deepEqual(castAt(turning, 2).josh, { pose: 'sit', look: [0.4, 0.5, 0] });
  assert.deepEqual(sampleShots(turning, 9, ends, options).view!.cast['josh'], { pose: 'sit', look: [0.4, 0.5, 0] });
  // Shots without a turn carry neither field.
  assert.deepEqual(castAt(turning, 0).josh, { pose: 'sit', look: [-1, 1.2, 0] });
});

test('each shot\'s view carries its set, and the black follows the cut', () => {
  const ends = { cut: 15, end: 17 };
  assert.deepEqual(
    [1, 6, 10, 13].map((t) => sampleShots(scene, t, ends, options).view!.set),
    ['exterior', 'cabin', 'cabin', 'exterior'],
  );
  assert.deepEqual([15, 17].map((t) => sampleShots(scene, t, ends, options).phase), ['black', 'done']);
  assert.equal(sampleShots(scene, 15, ends, options).view, null);
});

test('a line runs on across a cut, and its subtitle with it, until it ends or the next line starts', () => {
  // The Sub Descent's "Three years of grant rejections" starts in one close-up of the papers and runs through four
  // (2026-12-03: its subtitle vanished at the first cut).
  const carried: CinematicShots = {
    staging: scene.staging,
    shots: [
      shot('a', 0, { lines: [{ id: 'long', at: 1 }] }),
      shot('b', 2, {}),
      shot('c', 4, { lines: [{ id: 'next', at: 0.5 }] }),
    ],
  };
  const ends = { cut: 10, end: 11 };
  const seconds = { reducedMotion: false, lineSeconds: (id: string) => (id === 'long' ? 3 : 1) };
  const at = (t: number): string | null => sampleShots(carried, t, ends, seconds).line?.id ?? null;
  assert.equal(at(0.5), null);
  assert.equal(at(1.5), 'long');
  assert.equal(at(3), 'long', 'carried into the next shot');
  assert.equal(sampleShots(carried, 3, ends, seconds).line!.elapsed, 2);
  assert.equal(at(4.2), null, 'it ended at 4, before the next line');
  assert.equal(at(4.6), 'next');
});
