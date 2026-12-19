import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validate } from '../core/validate.ts';
import { validateCredits, type EpisodeCredits } from '../data/types/credits.ts';
import { openingHeadline } from './openingHeadline.ts';

const episodesDir = new URL('../data/episodes/', import.meta.url);
/** The episodes' credits from disk, as `loadEpisodeCredits` gives them in the game. */
const fromDisk = async (id: string): Promise<EpisodeCredits> => {
  const url = new URL(`${id}/credits.json`, episodesDir);
  if (!existsSync(url)) throw new Error(`Episode '${id}' has no credits.json`);
  return validate(validateCredits, JSON.parse(readFileSync(url, 'utf8')), `data/episodes/${id}/credits.json`);
};
const withCredits = readdirSync(episodesDir).filter((id) => existsSync(new URL(`${id}/credits.json`, episodesDir)));

test('the opening credits get the running episode\'s own headline, not Episode 1\'s', async () => {
  assert.ok(withCredits.length >= 2);
  const first = await openingHeadline('ep01', fromDisk);
  for (const id of withCredits) {
    const cards = await openingHeadline(id, fromDisk);
    assert.deepEqual(cards, (await fromDisk(id)).headline, id);
    if (id !== 'ep01') assert.notDeepEqual(cards, first, `${id} would show Episode 1's cards`);
  }
});

test('an episode with no credits yet loads with no opening cards', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.deepEqual(await openingHeadline('ep99', fromDisk), []);
  } finally {
    console.warn = warn;
  }
});
