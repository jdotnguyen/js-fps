/**
 * Every episode's manifest, for the title menu and the session (add-episode-select D1): one eager glob, since the files
 * are tiny and the New Game list needs them at the title. Credits are fetched lazily, per showing.
 */
import { validate } from '../core/validate.ts';
import { validateCredits, type EpisodeCredits } from '../data/types/credits.ts';
import { episodeOfLevel, nextEpisode, validateEpisodes, type EpisodeManifest } from '../data/types/episode.ts';

const MANIFESTS = import.meta.glob<unknown>('../data/episodes/*/episode.json', { eager: true, import: 'default' });
const CREDITS = import.meta.glob<unknown>('../data/episodes/*/credits.json', { import: 'default' });

/**
 * The episodes in number order. That each playable episode's level exists is checked by the data tests
 * (`episode.test.ts`): the level loaders stay out of the title's chunk (startup-bundle spec).
 */
export const EPISODES: readonly EpisodeManifest[] = validateEpisodes(MANIFESTS);

export function episode(id: string): EpisodeManifest {
  const e = EPISODES.find((x) => x.id === id);
  if (!e) throw new Error(`No episode '${id}'. Known: ${EPISODES.map((x) => x.id).join(', ')}`);
  return e;
}

/** The episode after `id`, or null. */
export function episodeAfter(id: string): EpisodeManifest | null {
  return nextEpisode(EPISODES, id);
}

/** The episode that starts on `levelId`, or null (a test level). */
export function episodeForLevel(levelId: string): EpisodeManifest | null {
  return episodeOfLevel(EPISODES, levelId);
}

/** An episode's credits (`credits.json`), validated. */
export async function loadEpisodeCredits(id: string): Promise<EpisodeCredits> {
  const path = `../data/episodes/${id}/credits.json`;
  const load = CREDITS[path];
  if (!load) throw new Error(`Episode '${id}' has no credits.json`);
  return validate(validateCredits, await load(), `data/episodes/${id}/credits.json`);
}
