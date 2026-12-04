import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { episodeDir, episodeIds } from '../contentFolders.ts';
import { levelFileIds, readLevel } from '../levels/readLevel.ts';
import type { LevelData } from './level.ts';
import { mergeDocuments, validateDocuments } from './documents.ts';

// spec readable-documents (openspec ep02-vault-checkpoint D4): documents are data in the episode that uses them, ids are
// unique across files, and every `document` prop names one that exists.

test('a documents file validates; bad ids, empty titles and empty documents fail', () => {
  const ok = validateDocuments({ a_note: { title: 'NOTE', lines: ['one', '', 'two'], kind: 'memo' } }, 'x.json');
  assert.equal(ok['a_note']?.id, 'a_note');
  assert.deepEqual(ok['a_note']?.lines, ['one', '', 'two']);
  assert.throws(() => validateDocuments({ 'Bad-Id': { title: 'T', lines: ['x'] } }, 'x.json'), /lower_snake/);
  assert.throws(() => validateDocuments({ a: { title: ' ', lines: ['x'] } }, 'x.json'), /empty title/);
  assert.throws(() => validateDocuments({ a: { title: 'T', lines: [] } }, 'x.json'), /at least one line/);
  assert.throws(() => validateDocuments({ a: { title: 'T', lines: ['x'], kind: 'poster' } }, 'x.json'));
});

test('a document id defined twice fails, naming both files', () => {
  assert.throws(
    () => mergeDocuments({ 'a.json': { note: { title: 'A', lines: ['x'] } }, 'b.json': { note: { title: 'B', lines: ['y'] } } }),
    (e: Error) => /duplicate document id "note"/.test(e.message) && /a\.json/.test(e.message) && /b\.json/.test(e.message),
  );
});

/** Every documents file the game loads: the shared one, if any, and each episode's. */
function allDocuments() {
  const files: Record<string, unknown> = {};
  const shared = new URL('../documents.json', import.meta.url);
  if (existsSync(shared)) files['documents.json'] = JSON.parse(readFileSync(shared, 'utf8'));
  for (const ep of episodeIds()) {
    const url = new URL('documents.json', episodeDir(ep));
    if (existsSync(url)) files[`episodes/${ep}/documents.json`] = JSON.parse(readFileSync(url, 'utf8'));
  }
  return mergeDocuments(files);
}

test('every document prop in every level names a document that exists', () => {
  const docs = allDocuments();
  const missing: string[] = [];
  let props = 0;
  for (const id of levelFileIds()) {
    const level = readLevel(id) as LevelData;
    for (const r of level.rooms) {
      for (const p of r.props ?? []) {
        if (p.kit !== 'document') continue;
        props++;
        const doc = p.params?.['doc'];
        // No `doc`: unreadable paper dressing (the research offices' spilled sheets), drawn with no prompt.
        if (doc === undefined) continue;
        if (typeof doc !== 'string' || !(doc in docs)) missing.push(`${id} > ${r.id} > ${String(doc)}`);
      }
    }
  }
  assert.deepEqual(missing, []);
  assert.ok(props >= 2, 'the vault desk has its papers');
});
