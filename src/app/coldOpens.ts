/**
 * Every episode's cold open (cold-open spec): its text (`coldOpen.json`) and its baked call's cues (`coldOpenCall.json`).
 * Two eager globs, since the files are tiny and the title prepares the call's clip. An episode with neither has none.
 */
import { validate } from '../core/validate.ts';
import { coldOpenValidator, type CallCues, type ColdOpenSpec } from '../data/types/coldOpen.ts';

const TEXTS = import.meta.glob<unknown>('../data/episodes/*/coldOpen.json', { eager: true, import: 'default' });
const CALLS = import.meta.glob<CallCues>('../data/episodes/*/coldOpenCall.json', { eager: true, import: 'default' });

/** The cold open of `episodeId`, or null when it has no `coldOpen.json`. */
export function coldOpenFor(episodeId: string): ColdOpenSpec | null {
  const text = TEXTS[`../data/episodes/${episodeId}/coldOpen.json`];
  if (text === undefined) return null;
  const call = CALLS[`../data/episodes/${episodeId}/coldOpenCall.json`];
  if (!call) throw new Error(`Episode '${episodeId}' has a coldOpen.json but no coldOpenCall.json (node scripts/cold-open-bake.ts ${episodeId})`);
  return { ...validate(coldOpenValidator, text, `data/episodes/${episodeId}/coldOpen.json`), call };
}
