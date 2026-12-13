/**
 * Level data from disk, for tests and tools (split-level-data D2). The game's browser reader is each level folder's
 * `<id>.level.ts`. A level is either one `<id>.json` file or an `<id>/` folder of part files, in the shared
 * `data/levels/` or an episode's `levels/` (episode-content-folders D2).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { assembleLevel, levelPartsFromFiles, type LevelParts } from './assembleLevel.ts';
import { contentDirs } from '../contentFolders.ts';
import { pickLevel } from './pickLevel.ts';

const parse = (url: URL): unknown => JSON.parse(readFileSync(url, 'utf8'));

/** Every level as `[id, where]`: a folder holding `level.json`, or a single `.json` file. */
function levelEntries(): Array<[string, URL]> {
  return contentDirs('levels').flatMap((dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e): Array<[string, URL]> => {
      if (e.isDirectory()) return existsSync(new URL(`${e.name}/level.json`, dir)) ? [[e.name, new URL(`${e.name}/`, dir)]] : [];
      return e.name.endsWith('.json') ? [[e.name.slice(0, -'.json'.length), new URL(e.name, dir)]] : [];
    }),
  );
}

/** Where level `id` lives; throws with both places when two define it (D3), or with the known ids when none does. */
function levelUrl(id: string): URL {
  return pickLevel(levelEntries().map(([k, url]) => [k, url.pathname, url] as const), id);
}

/** The part files of the level folder `<id>/`. */
export function readLevelParts(id: string): LevelParts {
  const folder = levelUrl(id);
  const files = ['', 'rooms/'].flatMap((dir) =>
    readdirSync(new URL(dir, folder))
      .filter((f) => f.endsWith('.json'))
      .map((f) => `${dir}${f}`),
  );
  const parts = levelPartsFromFiles(Object.fromEntries(files.map((f) => [f, parse(new URL(f, folder))])));
  parts.getDefinition = file => {
    const url = new URL('../' + file, import.meta.url);
    return existsSync(url) ? parse(url) : undefined;
  };
  return parts;
}

/** A level's data as the game loads it, unvalidated: its `<id>.json`, or its folder's parts put together. */
export function readLevel(id: string): unknown {
  const url = levelUrl(id);
  return url.pathname.endsWith('/') ? assembleLevel(readLevelParts(id)) : parse(url);
}

/** Every level id, shared and in every episode (`kit_test`, `slice01`, ...). */
export function levelFileIds(): string[] {
  return levelEntries()
    .map(([id]) => id)
    .sort();
}
