/**
 * An episode's cold open for Node tests and tools (the game reads it through `src/app/coldOpens.ts`'s globs): its
 * `coldOpen.json` validated, joined with its baked `coldOpenCall.json`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { validate } from '../core/validate.ts';
import { episodeDir, episodeIds } from './contentFolders.ts';
import { coldOpenValidator, type CallCues, type ColdOpenSpec } from './types/coldOpen.ts';

/** The cold open of `episodeId`, or null when its folder has no `coldOpen.json`. */
export function readColdOpen(episodeId: string): ColdOpenSpec | null {
  const dir = episodeDir(episodeId);
  const textUrl = new URL('coldOpen.json', dir);
  if (!existsSync(textUrl)) return null;
  const callUrl = new URL('coldOpenCall.json', dir);
  if (!existsSync(callUrl)) throw new Error(`Episode '${episodeId}' has a coldOpen.json but no coldOpenCall.json`);
  const text = validate(coldOpenValidator, JSON.parse(readFileSync(textUrl, 'utf8')), `data/episodes/${episodeId}/coldOpen.json`);
  return { ...text, call: JSON.parse(readFileSync(callUrl, 'utf8')) as CallCues };
}

/** The episodes that have a cold open, in episode order. */
export function coldOpenEpisodeIds(): string[] {
  return episodeIds().filter((id) => readColdOpen(id) !== null);
}
