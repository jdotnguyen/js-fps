/**
 * No two episodes end on the same credits (ep02-ending-and-credits D3, end-credits spec): every playable episode's
 * `credits.json` names a `postCredits` scene the shell can build, and no two episodes name the same one. The music
 * treatment belongs to the scene, so a scene of its own gives each episode a treatment of its own; failures name both.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CREDITS_SCENES, isCreditsScene } from '../app/creditsScenes.ts';
import { episodeDir, episodeIds } from './contentFolders.ts';

interface EpisodeEnding {
  id: string;
  status: string;
  /** The credits' `postCredits`, or undefined when the episode has no credits or names no scene. */
  postCredits: string | undefined;
}

const treatment = (scene: string): string => (isCreditsScene(scene) ? CREDITS_SCENES[scene].music : 'no scene the shell knows');

/** What is wrong with the episodes' endings, one line each. */
function endingProblems(episodes: readonly EpisodeEnding[]): string[] {
  const out: string[] = [];
  const byScene = new Map<string, EpisodeEnding[]>();
  for (const e of episodes) {
    if (e.status !== 'playable') continue;
    if (!e.postCredits) {
      out.push(`${e.id}: a playable episode names no postCredits scene`);
      continue;
    }
    if (!isCreditsScene(e.postCredits)) out.push(`${e.id}: postCredits "${e.postCredits}" is not a scene the shell can build (${Object.keys(CREDITS_SCENES).join(', ')})`);
    byScene.set(e.postCredits, [...(byScene.get(e.postCredits) ?? []), e]);
  }
  for (const [scene, same] of byScene) {
    if (same.length < 2) continue;
    out.push(`${same.map((e) => e.id).join(' and ')} both end on "${scene}": ${same.map((e) => `${e.id} with ${treatment(scene)}`).join('; ')}`);
  }
  return out;
}

function readEnding(id: string): EpisodeEnding {
  const dir = episodeDir(id);
  const episode = JSON.parse(readFileSync(new URL('episode.json', dir), 'utf8')) as { status: string };
  const file = new URL('credits.json', dir);
  const credits = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { postCredits?: string }) : {};
  return { id, status: episode.status, postCredits: credits.postCredits };
}

test('every playable episode ends on a credits scene of its own', () => {
  const endings = episodeIds().map(readEnding);
  assert.ok(endings.filter((e) => e.status === 'playable').length >= 2, 'Episodes 1 and 2 are playable');
  assert.deepEqual(endingProblems(endings), []);
});

test('a second episode reusing topside_call fails, naming both episodes and the music treatment', () => {
  const problems = endingProblems([
    { id: 'ep01', status: 'playable', postCredits: 'topside_call' },
    { id: 'ep02', status: 'playable', postCredits: 'topside_call' },
  ]);
  assert.equal(problems.length, 1);
  assert.match(problems[0]!, /^ep01 and ep02 both end on "topside_call"/);
  assert.ok(problems[0]!.includes(CREDITS_SCENES.topside_call.music), problems[0]);
});

test('a playable episode without a scene, or with one the shell cannot build, fails; a planned one may have none', () => {
  assert.deepEqual(
    endingProblems([
      { id: 'ep01', status: 'playable', postCredits: undefined },
      { id: 'ep02', status: 'playable', postCredits: 'harbour_call' },
      { id: 'ep03', status: 'planned', postCredits: undefined },
    ]),
    [
      'ep01: a playable episode names no postCredits scene',
      `ep02: postCredits "harbour_call" is not a scene the shell can build (${Object.keys(CREDITS_SCENES).join(', ')})`,
    ],
  );
});
