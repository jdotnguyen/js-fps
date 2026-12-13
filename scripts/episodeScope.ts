import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import pkg from '../package.json' with { type: 'json' };

// Node and Vite select the same entry, before either follows its imports.
const conditions = pkg.imports['#episode-world'];
export const episodeIds = Object.keys(conditions).filter(k => k.startsWith('thalassa-')).map(k => k.slice('thalassa-'.length));

export function episodeCondition(id: string): string {
  if (!episodeIds.includes(id)) throw new Error(`Unknown episode "${id}". Choose ${episodeIds.join(', ')}.`);
  return 'thalassa-' + id;
}

export function playtestLevel(id: string): string {
  episodeCondition(id);
  const root = join('src', 'data', 'episodes', id, 'levels');
  const [first] = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory());
  if (!first) throw new Error(`No level in ${root}`);
  return first.name;
}

/** Narrow the browser glob before Vite expands it, keeping the normal level reader and shared fixtures. */
export function scopeLevelGlob(source: string, id: string): string {
  episodeCondition(id);
  const glob = '../data/episodes/*/levels/*/*.level.ts';
  if (!source.includes(glob)) throw new Error('Update the scoped playtest glob to match src/app/levelFiles.ts');
  return source.replace(glob, glob.replace('episodes/*', 'episodes/' + id));
}
