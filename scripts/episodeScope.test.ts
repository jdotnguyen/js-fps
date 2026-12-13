import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { episodeIds, episodeCondition, playtestLevel, scopeLevelGlob } from './episodeScope.ts';
import { testArgs } from './run-tests.ts';

test('a focused run selects exactly its own world before following imports', () => {
  const source = readFileSync(new URL('../src/app/levelFiles.ts', import.meta.url), 'utf8');
  for (const id of episodeIds) {
    const args = testArgs([id, 'example.test.ts'], 2);
    assert.equal(args[0], '--conditions=' + episodeCondition(id));
    assert.equal(args.at(-1), 'example.test.ts');
    const url = execFileSync(process.execPath, [args[0]!, '--input-type=module', '-e', "console.log(import.meta.resolve('#episode-world'))"], { encoding: 'utf8' });
    assert.ok(url.trim().endsWith('/src/world/episodes/' + id + '.ts'), url);
    const scoped = scopeLevelGlob(source, id);
    assert.ok(scoped.includes('../data/episodes/' + id + '/levels/*/*.level.ts'));
    assert.ok(!scoped.includes('episodes/*/levels/'));
    assert.ok(scoped.includes('../data/levels/*.json'));
    assert.ok(playtestLevel(id));
  }
});

test('a typo or absent test list cannot silently start a full run', () => {
  assert.throws(() => episodeCondition('ep99999'), /Unknown episode/);
  assert.throws(() => testArgs(['ep04'], 4), /explicit test files/);
  assert.throws(() => scopeLevelGlob('unrelated', 'ep04'), /glob/);
  assert.ok(!testArgs([], 4).some(arg => arg.startsWith('--conditions=')));
});

test('the full registry includes each episode definition once and keeps duplicate ID checks', async () => {
  const { pieces, scenes, sessions } = await import('../src/world/episodes/all.ts');
  const { KitRegistry } = await import('../src/world/registry.ts');
  const { SHARED_PIECES } = await import('../src/world/kit/shared.ts');
  const seen = new Set<string>();
  for (const id of episodeIds) {
    const entry = await import(new URL('../src/world/episodes/' + id + '.ts', import.meta.url).href);
    for (const piece of entry.pieces) {
      assert.ok(pieces.includes(piece), id + ': missing ' + piece.id);
      assert.ok(!seen.has(piece.id), 'move reused piece to the shared kit: ' + piece.id);
      seen.add(piece.id);
    }
    for (const scene of entry.scenes) assert.ok(scenes.includes(scene), id + ': missing ' + scene.id);
    for (const [key, loader] of Object.entries(entry.sessions)) assert.equal(Reflect.get(sessions, key), loader);
  }
  assert.equal(seen.size, pieces.length);
  const defs = [...SHARED_PIECES, ...pieces];
  assert.doesNotThrow(() => new KitRegistry({ glb: {} }, defs));
  assert.throws(() => new KitRegistry({ glb: {} }, [...defs, defs[0]!]), /registered twice/);
});
