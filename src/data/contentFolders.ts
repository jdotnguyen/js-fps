/**
 * Where each kind of content lives, for Node tests and tools (episode-content-folders D2): the shared folder plus one
 * folder per episode (`data/episodes/<id>/`). Browser loaders use Vite globs, which must be literals; CONTENT_GLOBS
 * lists them once and a test checks the loaders use them and find the same files as this module.
 */
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DATA = new URL('./', import.meta.url);
const EPISODES = new URL('episodes/', DATA);

/** Content kinds that merge a shared folder with every episode's folder of the same name. */
export type ContentKind = 'levels' | 'sequences' | 'dialogue' | 'cinematic';

/** The browser globs per kind, relative to `src/data/`. Loaders write them out with their own `../data/` prefix. */
export const CONTENT_GLOBS = {
  levels: ['levels/*.json', 'levels/*/*.level.ts', 'episodes/*/levels/*/*.level.ts'],
  sequences: ['sequences/*.json', 'episodes/*/sequences/*.json'],
  dialogue: ['dialogue/*.json', 'episodes/*/dialogue/*.json'],
} as const;

/** Every episode id with a folder (`ep01`, ...), in order. */
export function episodeIds(): string[] {
  if (!existsSync(EPISODES)) return [];
  return readdirSync(EPISODES, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(new URL(`${e.name}/episode.json`, EPISODES)))
    .map((e) => e.name)
    .sort();
}

/** An episode's folder. */
export function episodeDir(id: string): URL {
  return new URL(`${id}/`, EPISODES);
}

/** The folders holding `kind`: the shared one first, then each episode's that exists. */
export function contentDirs(kind: ContentKind): URL[] {
  return [new URL(`${kind}/`, DATA), ...episodeIds().map((id) => new URL(`${kind}/`, episodeDir(id)))].filter((u) => existsSync(u));
}

export interface ContentFile {
  /** File name (`drop.json`). */
  name: string;
  /** Path under `src/data/` (`episodes/ep01/sequences/drop.json`), for messages. */
  key: string;
  url: URL;
  /** Filesystem path, for tools that write the file back. */
  path: string;
}

/** Every `.json` file directly in `kind`'s folders, sorted by name (names are unique across folders; see D3). */
export function contentFiles(kind: ContentKind): ContentFile[] {
  return contentDirs(kind)
    .flatMap((dir) =>
      readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((name) => {
          const url = new URL(name, dir);
          return { name, url, path: fileURLToPath(url), key: decodeURIComponent(url.href.slice(DATA.href.length)) };
        }),
    )
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** Every dialogue chapter: the dialogue files other than `speakers.json` and `ui.json`. */
export function chapterFiles(): ContentFile[] {
  return contentFiles('dialogue').filter((f) => f.name !== 'speakers.json' && f.name !== 'ui.json');
}

/** The one file named `name` among `kind`'s folders, wherever it lives; throws when there is none. */
export function contentFile(kind: ContentKind, name: string): URL {
  const f = contentFiles(kind).find((c) => c.name === name);
  if (!f) throw new Error(`No ${kind} file '${name}' in ${contentDirs(kind).map((u) => u.href.slice(DATA.href.length)).join(', ')}`);
  return f.url;
}
