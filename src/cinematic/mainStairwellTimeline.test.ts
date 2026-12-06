/** Pure timeline tests for Episode 3's Main Stairwell cutscene (main-stairwell-scene spec). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_URLS } from '../audio/sounds/index.ts';
import { validate } from '../core/validate.ts';
import sceneJson from '../data/episodes/ep03/cinematic/main_stairwell.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep03/dialogue/main_stairwell.json' with { type: 'json' };
import { posesJson } from '../data/poseFiles.ts';
import { validateChapter } from '../data/types/dialogue.ts';
import { validateMainStairwell } from './mainStairwellData.ts';
import { mainStairwellEnds, sampleMainStairwell } from './mainStairwellTimeline.ts';

const chapter = validate(validateChapter, chapterJson, 'data/episodes/ep03/dialogue/main_stairwell.json');
const scene = validate(
  validateMainStairwell({
    lines: new Map(chapter.lines.map((l) => [l.id, l.speaker])),
    poses: new Set(Object.keys(posesJson.poses)),
    sounds: new Set(Object.keys(SAMPLE_URLS)),
  }),
  sceneJson,
  'data/episodes/ep03/cinematic/main_stairwell.json',
);
const lineSeconds = () => 2.5;
const sample = (t: number, opts: { reducedMotion?: boolean; reducedFlashing?: boolean } = {}) =>
  sampleMainStairwell(scene, t, {
    reducedMotion: !!opts.reducedMotion,
    reducedFlashing: !!opts.reducedFlashing,
    lineSeconds,
  });

test('scene cuts to black at cut and finishes after blackSeconds', () => {
  const ends = mainStairwellEnds(scene);
  assert.equal(sample(ends.cut - 0.1).phase, 'shot');
  assert.equal(sample(ends.cut).phase, 'black');
  assert.equal(sample(ends.cut).black, 1);
  assert.equal(sample(ends.end).phase, 'done');
});
