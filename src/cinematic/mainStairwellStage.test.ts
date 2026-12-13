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
    clips: {} as MainStairwellAssets['clips'],
    dispose: () => bodies.dispose(),
  };
}

test('direct seeks restore the radio and desk and release the handheld even after it is hidden', () => {
  const assets = fakeAssets();
  const stage = new MainStairwellStage(assets, scene);
  let freed = 0;
  const radio = stage.radioProp.children[0] as THREE.Mesh;
  radio.geometry.addEventListener('dispose', () => freed++);
  const frame = (t: number) => {
    const s = sampleMainStairwell(scene, t, { reducedMotion: false, reducedFlashing: false, lineSeconds: () => 2.5 });
    stage.frame(s, t);
    stage.update(1 / 30);
  };
  const screen = stage.tower.deck1Bulkhead!.monitor.material as THREE.MeshBasicMaterial;
  frame(scene.cut - 0.1);
  assert.equal(stage.radioProp.visible, false);
  assert.equal(screen.color.getHex(), 0xffffff);
  frame(0);
  assert.equal(stage.radioProp.visible, true);
  assert.notEqual(screen.color.getHex(), 0xffffff);
  frame(scene.cut - 0.1);
  stage.dispose();
  assert.equal(stage.scene.children.length, 0);
  stage.dispose();
  assert.equal(freed, 1);
  assets.dispose();
});
