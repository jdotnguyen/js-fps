import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTENT_GLOBS, contentFile, contentFiles, episodeDir, episodeIds } from './contentFolders.ts';
import { validateSequences } from '../script/schema.ts';
import { DialogueLibrary } from '../dialogue/library.ts';
import { checkObjectiveIdsUnique } from './types/objectives.ts';
import { levelFileIds } from './levels/readLevel.ts';

const DATA = fileURLToPath(new URL('./', import.meta.url));
const src = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const expand = (patterns: readonly string[]): string[] => patterns.flatMap((p) => globSync(p, { cwd: DATA })).map((p) => p.replaceAll('\\', '/')).sort();

// The browser loaders, with the prefix their globs carry (episode-content-folders D2).
const LOADERS: Array<[file: string, prefix: string, kind: keyof typeof CONTENT_GLOBS]> = [
  ['app/levelFiles.ts', '../data/', 'levels'],
  ['script/load.ts', '../data/', 'sequences'],
  ['dialogue/load.ts', '../data/', 'dialogue'],
  ['dialogue/debug/voicesPage.ts', '../../data/', 'dialogue'],
];

test('content folders: each browser loader globs exactly the listed patterns', () => {
  for (const [file, prefix, kind] of LOADERS) {
    const globs = [...src(file).matchAll(/import\.meta\.glob<[^>]*>\(\s*\[([^\]]*)\]/g)].flatMap((m) => [...m[1]!.matchAll(/'([^']+)'/g)].map((q) => q[1]!));
    assert.deepEqual(globs, CONTENT_GLOBS[kind].map((p) => prefix + p), file);
  }
});

test('content folders: the browser globs find the same files as the Node helper', () => {
  for (const kind of ['sequences', 'dialogue'] as const) {
    assert.deepEqual(expand(CONTENT_GLOBS[kind]), contentFiles(kind).map((f) => f.key).sort(), kind);
  }
  const levelIds = expand(CONTENT_GLOBS.levels).map((p) => p.replace(/^.*\/|\.level\.ts$|\.json$/g, '')).sort();
  assert.deepEqual(levelIds, levelFileIds());
});

test('content folders: Episode 1 holds the slice and shared content stays shared', () => {
  assert.deepEqual(episodeIds(), ['ep01', 'ep02']);
  assert.equal(contentFile('sequences', 'intro_shift_change.json').pathname.includes('/episodes/ep01/sequences/'), true);
  assert.equal(contentFile('sequences', 'test_drop.json').pathname.includes('/data/sequences/'), true);
  assert.equal(contentFile('dialogue', 'speakers.json').pathname.includes('/data/dialogue/'), true);
  assert.throws(() => contentFile('dialogue', 'nope.json'), /No dialogue file 'nope.json'/);
});

// D3: merging several folders makes a duplicate id possible; each kind fails naming both files.
test('content folders: a sequence id in two episodes fails naming both files', () => {
  const seq = { id: 'intro', steps: [] };
  assert.throws(() => validateSequences({ 'episodes/ep01/sequences/a.json': seq, 'episodes/ep02/sequences/b.json': seq }), (e: Error) =>
    /duplicate sequence id "intro"/.test(e.message) && e.message.includes('episodes/ep01/sequences/a.json') && e.message.includes('episodes/ep02/sequences/b.json'));
});

test('content folders: a dialogue line id in two episodes fails naming both files', () => {
  const chapter = { chapter: 'c', lines: [{ id: 'dup_01', speaker: 'medic', channel: 'local', priority: 'story', text: 'x', emote: 'neutral', audio: null, minDuration: 1, choices: [] }] };
  const speakers = JSON.parse(readFileSync(contentFile('dialogue', 'speakers.json'), 'utf8'));
  assert.throws(() => new DialogueLibrary(speakers, { 'episodes/ep01/dialogue/a.json': chapter, 'episodes/ep02/dialogue/b.json': chapter }), (e: Error) =>
    /duplicate line id "dup_01"/.test(e.message) && e.message.includes('episodes/ep01/dialogue/a.json') && e.message.includes('episodes/ep02/dialogue/b.json'));
});

test('content folders: objective ids are unique across every episode, and a shared one fails naming both files', () => {
  const files = Object.fromEntries(
    episodeIds()
      .filter((id) => existsSync(new URL('objectives.json', episodeDir(id))))
      .map((id) => [`episodes/${id}/objectives.json`, JSON.parse(readFileSync(new URL('objectives.json', episodeDir(id)), 'utf8'))]),
  );
  assert.ok('episodes/ep01/objectives.json' in files);
  checkObjectiveIdsUnique(files);
  assert.throws(() => checkObjectiveIdsUnique({ 'episodes/ep01/objectives.json': { find_x: {} }, 'episodes/ep02/objectives.json': { find_x: {} } }), {
    message: 'episodes/ep02/objectives.json > find_x: duplicate objective id "find_x" (also in episodes/ep01/objectives.json)',
  });
});
