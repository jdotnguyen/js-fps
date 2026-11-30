/**
 * Each playable episode places its title card exactly once in its own sequences (episode-title-card spec; D8), and
 * shared sequences place none.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { contentDirs, episodeDir, episodeIds } from './contentFolders.ts';

/** How many `episodeCard` steps a sequence file holds, at any depth. */
function cardSteps(v: unknown): number {
  if (Array.isArray(v)) return v.reduce((n: number, x) => n + cardSteps(x), 0);
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return (o['do'] === 'episodeCard' ? 1 : 0) + Object.values(o).reduce((n: number, x) => n + cardSteps(x), 0);
  }
  return 0;
}

/** Each playable episode's card count; the problems, naming the episode. */
function cardProblems(episodes: ReadonlyArray<{ id: string; files: unknown[] }>): string[] {
  return episodes.flatMap(({ id, files }) => {
    const n = files.reduce((sum: number, f) => sum + cardSteps(f), 0);
    return n === 1 ? [] : [`${id}: places its title card ${n} times, expected once`];
  });
}

const json = (u: URL): unknown => JSON.parse(readFileSync(u, 'utf8'));

test('each playable episode places its title card exactly once', () => {
  const playable = episodeIds().filter((id) => (json(new URL('episode.json', episodeDir(id))) as { status: string }).status === 'playable');
  assert.deepEqual(playable, ['ep01']);
  const episodes = playable.map((id) => {
    const dir = new URL('sequences/', episodeDir(id));
    return { id, files: existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => json(new URL(f, dir))) : [] };
  });
  assert.deepEqual(cardProblems(episodes), []);
  const shared = contentDirs('sequences')[0]!;
  assert.equal(readdirSync(shared).reduce((n, f) => n + cardSteps(json(new URL(f, shared))), 0), 0, 'shared sequences place none');
});

test('a playable episode that never places its card, or places it twice, fails and is named', () => {
  const step = { do: 'episodeCard' };
  assert.deepEqual(cardProblems([{ id: 'ep02', files: [{ id: 'a', steps: [] }] }]), ['ep02: places its title card 0 times, expected once']);
  assert.deepEqual(cardProblems([{ id: 'ep03', files: [{ id: 'a', steps: [step, { parallel: [step] }] }] }]), ['ep03: places its title card 2 times, expected once']);
});
