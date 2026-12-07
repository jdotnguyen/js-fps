/** The cold open's clips are a title-preload item (openspec intro-cold-open D5). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_URLS } from '../audio/sounds.ts';
import { loadColdOpenClips } from './coldOpenClips.ts';
import { ITEMS, ITEM_GROUP, armShared, type SharedLoaders } from './titlePrepare.ts';
import { TitlePreload } from './titlePreload.ts';

const buffer = (url: string) => ({ url }) as unknown as AudioBuffer;

test('the title arms the cold open clips with the shared items, so they are decoded before New Game', async () => {
  assert.equal(ITEM_GROUP[ITEMS.coldOpenAudio], 'shared');
  const p = new TitlePreload({ levelId: 'slice01', quality: 'high', gpu: 'g' }, { warn: () => undefined });
  const loaders = {} as SharedLoaders;
  for (const item of Object.values(ITEMS)) loaders[item] = async () => null;
  const decoded: string[] = [];
  loaders[ITEMS.coldOpenAudio] = () => loadColdOpenClips(async (url) => (decoded.push(url), buffer(url)), '/base/');
  armShared(p, loaders);
  const clips = (await p.peek(ITEMS.coldOpenAudio)) as Awaited<ReturnType<typeof loadColdOpenClips>>;
  assert.ok(clips, 'ready');
  assert.deepEqual(decoded.sort(), [SAMPLE_URLS.coldOpenCall, SAMPLE_URLS.coldOpenSquelch, SAMPLE_URLS.coldOpenStatic].map((u) => `/base/${u}`).sort());
  // Discarded with the holder, like every other prepared item.
  p.dispose();
  assert.equal(p.peek(ITEMS.coldOpenAudio), null);
});

test('one clip failing leaves the cold open text-only', async () => {
  assert.equal(await loadColdOpenClips(async (url) => (url.includes('squelch') ? null : buffer(url))), null);
  assert.equal(await loadColdOpenClips(async () => Promise.reject(new Error('network'))), null);
});

test("the episode's own call clip is decoded with the shared static and squelch, and tells which call it holds", async () => {
  const decoded: string[] = [];
  const clips = await loadColdOpenClips(async (url) => (decoded.push(url), buffer(url)), '/base/', 'coldOpenCallEp02');
  assert.equal(clips?.clip, 'coldOpenCallEp02');
  assert.deepEqual(decoded.sort(), [SAMPLE_URLS.coldOpenCallEp02, SAMPLE_URLS.coldOpenSquelch, SAMPLE_URLS.coldOpenStatic].map((u) => `/base/${u}`).sort());
  assert.equal((await loadColdOpenClips(async (url) => buffer(url)))?.clip, 'coldOpenCall', 'Episode 1: the Halcyon call by default');
  assert.equal(await loadColdOpenClips(async (url) => buffer(url), '', 'noSuchClip'), null, 'an unknown clip name plays the cold open as text on silence');
  const skipped: string[] = [];
  assert.equal(await loadColdOpenClips(async (url) => (skipped.push(url), buffer(url)), '/base/', null), null, 'null clip skips fetching cold open audio');
  assert.deepEqual(skipped, []);
});
