/**
 * Every level's data, loaded on demand (Vite glob): a `<id>.json` file, or the `<id>/<id>.level.ts` module that puts
 * a level folder together, shared or in an episode (episode-content-folders D2). Shared by the session and the title
 * preload.
 */
import { levelIdOf, pickLevel } from '../data/levels/pickLevel.ts';

// A private episode build narrows the last glob before Vite expands it (scripts/episodeScope.ts).
export const LEVEL_FILES = import.meta.glob<unknown>(['../data/levels/*.json', '../data/levels/*/*.level.ts', '../data/episodes/*/levels/*/*.level.ts'], { import: 'default' });

/** The loader for `levelId`'s data, or throws with the known ids, or with both files when two define it. */
export function levelFileLoader(levelId: string): () => Promise<unknown> {
  return pickLevel(Object.entries(LEVEL_FILES).map(([path, load]) => [levelIdOf(path), path, load] as const), levelId);
}
