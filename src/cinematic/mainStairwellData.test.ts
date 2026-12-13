/** Validation of Episode 3's Main Stairwell cutscene data contracts (main-stairwell-scene spec). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { SAMPLE_URLS } from '../audio/sounds/index.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import sceneJson from '../data/episodes/ep03/cinematic/main_stairwell.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep03/dialogue/main_stairwell.json' with { type: 'json' };
import { posesJson } from '../data/poseFiles.ts';
import { audioUrls, validateChapter } from '../data/types/dialogue.ts';
import { MAIN_STAIRWELL_BODIES } from './mainStairwellAssets.ts';
import { validateMainStairwell } from './mainStairwellData.ts';

const chapter = validate(validateChapter, chapterJson, 'data/episodes/ep03/dialogue/main_stairwell.json');
const names = {
  lines: new Map(chapter.lines.map((l) => [l.id, l.speaker])),
  poses: new Set(Object.keys(posesJson.poses)),
  sounds: new Set(Object.keys(SAMPLE_URLS)),
};

test('main_stairwell.json satisfies cast, sound, line, audio-file, and tail-bound contracts', () => {
  const scene = validate(validateMainStairwell(names), sceneJson, 'data/episodes/ep03/cinematic/main_stairwell.json');
  assert.ok(scene.blackSeconds <= 4, 'audio tail over black stays within 4 s');
  // Every spoken line in the chapter is cued once and has an audio file on disk.
  const ids = scene.shots.flatMap((s) => s.lines.map((l) => l.id));
  const cued = new Set(ids);
  assert.equal(ids.length, cued.size, 'no duplicate line cues');
  for (const line of chapter.lines) {
    assert.ok(cued.has(line.id), `line ${line.id} is cued`);
    for (const url of audioUrls(line.audio)) {
      assert.ok(existsSync(new URL(`../../public/${url}`, import.meta.url)), `missing audio ${url}`);
    }
  }
});

test('validator rejects a cut within 0.6 s of a spoken line and unknown sound names', () => {
  const check = validateMainStairwell(names);
  const badCut = structuredClone(sceneJson);
  badCut.shots[1]!.lines[0]!.at = 0.2;
  assert.throws(() => check(badCut, 'scene'), /within 0\.6 s of the cut/);

  const badRise = structuredClone(sceneJson);
  badRise.standAt = (sceneJson.standAt + sceneJson.cut) / 2;
  assert.throws(() => check(badRise, 'scene'), /rise pose/);

  const badSound = structuredClone(sceneJson);
  badSound.sounds.panel = 'notARealSound';
  assert.throws(() => check(badSound, 'scene'), /unknown sound "notARealSound"/);
});

test('MAIN_STAIRWELL_BODIES lists valid body model ids from bodyModelFiles.ts', () => {
  const known = new Set(Object.keys(bodyModelsJson));
  for (const id of MAIN_STAIRWELL_BODIES) {
    assert.ok(known.has(id), `unknown body model "${id}"`);
  }
});
