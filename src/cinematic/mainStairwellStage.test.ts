/** Stage construction, state updates, and disposal tests for Main Stairwell (main-stairwell-scene spec). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BodyModelLibrary, validateBodyModelTable } from '../actors/bodyModelLibrary.ts';
import { MocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { SAMPLE_URLS } from '../audio/sounds/index.ts';
import { validate } from '../core/validate.ts';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import mocapCore from '../data/mocapCore.ts';
import sceneJson from '../data/episodes/ep03/cinematic/main_stairwell.json' with { type: 'json' };
import chapterJson from '../data/episodes/ep03/dialogue/main_stairwell.json' with { type: 'json' };
import { posesJson } from '../data/poseFiles.ts';
import { validateChapter } from '../data/types/dialogue.ts';
import type { MainStairwellAssets } from './mainStairwellAssets.ts';
import { validateMainStairwell } from './mainStairwellData.ts';
import { MainStairwellStage } from './mainStairwellStage.ts';
import { sampleMainStairwell } from './mainStairwellTimeline.ts';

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

function fakeAssets(): MainStairwellAssets {
  const bodies = new BodyModelLibrary(validate(validateBodyModelTable, bodyModelsJson, 'data/bodyModelFiles.ts'), {
    loader: async () => ({ loadAsync: async () => ({ scene: new THREE.Group() }) }),
    info: () => undefined,
  });
  return {
    bodies,
    mocap: new MocapLibrary(mocapCore as unknown as RawMocapFile),
    stalker: null,
    clips: {} as MainStairwellAssets['clips'],
    dispose: () => bodies.dispose(),
  };
}

test('MainStairwellStage builds the landing, CCTV feed, radio prop, and disposes cleanly', () => {
  const assets = fakeAssets();
  const stage = new MainStairwellStage(assets, scene);
  assert.ok(stage.scene.getObjectByName('feed:stairwell_cam'), 'terminal monitor screen is named for CameraFeeds');
  assert.ok(stage.feeds.get('stairwell_cam'), 'CCTV feed is registered');

  const s0 = sampleMainStairwell(scene, 2.0, { reducedMotion: false, reducedFlashing: false, lineSeconds: () => 2.5 });
  stage.frame(s0, 2.0);
  assert.equal(stage.radioProp.visible, true);

  const sImpact = sampleMainStairwell(scene, 44.5, { reducedMotion: false, reducedFlashing: false, lineSeconds: () => 2.5 });
  stage.frame(sImpact, 44.5);
  assert.equal(stage.radioProp.visible, false);

  stage.update(1 / 30);
  stage.dispose();
  assert.equal(stage.scene.children.length, 0);
  // Safe to call dispose twice.
  stage.dispose();
  assets.dispose();
});
