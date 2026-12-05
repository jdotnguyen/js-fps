import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../core/validate.ts';
import ep01Json from '../data/episodes/ep01/credits.json' with { type: 'json' };
import ep02Json from '../data/episodes/ep02/credits.json' with { type: 'json' };
import { validateCredits } from '../data/types/credits.ts';
import type { CreditsScene } from './creditsRun.ts';
import { createCreditsScene, type CreditsSceneMakers } from './creditsScenes.ts';

/** Makers that only note which scene was built (none is loaded). */
function makers(built: string[]): CreditsSceneMakers {
  const fake = (id: string) => async (): Promise<CreditsScene> => {
    built.push(id);
    return { prepare: async () => undefined, dispose: () => undefined };
  };
  return { topside_call: fake('topside_call'), security_room: fake('security_room') };
}

const gone = (): Promise<void> => Promise.resolve();
const postCredits = (json: unknown, path: string): string | undefined => validate(validateCredits, json, path).postCredits;

test("Episode 1's credits still build the Topside call (post-credits-scene spec)", async () => {
  const built: string[] = [];
  const scene = await createCreditsScene(makers(built), postCredits(ep01Json, 'ep01/credits.json')!, gone);
  assert.ok(scene);
  assert.deepEqual(built, ['topside_call']);
});

test("Episode 2's credits build the Security Room and never the Topside call (post-credits-scene delta)", async () => {
  const built: string[] = [];
  const scene = await createCreditsScene(makers(built), postCredits(ep02Json, 'ep02/credits.json')!, gone);
  assert.ok(scene);
  assert.deepEqual(built, ['security_room']);
});

test('an id the shell does not know means no scene, and nothing is loaded', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const built: string[] = [];
  for (const id of ['', 'nope', 'toString', '__proto__']) assert.equal(await createCreditsScene(makers(built), id, gone), null, id);
  assert.deepEqual(built, []);
  assert.equal(warn.mock.callCount(), 4);
});
