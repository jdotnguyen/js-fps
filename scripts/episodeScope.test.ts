import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { existsSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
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
    const root = new URL('../src/data/episodes/' + id + '/', import.meta.url);
    const manifest = JSON.parse(readFileSync(new URL('episode.json', root), 'utf8'));
    const start = playtestLevel(id);
    if (manifest.status === 'playable') assert.equal(start, manifest.level);
    for (const { level } of [{ level: start }, ...(manifest.additionalLevels ?? [])]) {
      assert.ok(existsSync(new URL(`levels/${level}/${level}.level.ts`, root)), `${id} needs a lazy entry for ${level}`);
    }
  }
});

test('the two Arrival scopes resolve the same station pieces without importing the other episode', async () => {
  const { SHARED_PIECES } = await import('../src/world/kit/shared.ts');
  const { readLevel } = await import('../src/data/levels/readLevel.ts');
  const first = await import('../src/world/episodes/ep01.ts');
  const second = await import('../src/world/episodes/ep02.ts');
  const source = readFileSync(new URL('../src/app/levelFiles.ts', import.meta.url), 'utf8');
  for (const [episode, name, own, other] of [
    ['ep01', 'slice01', first, second], ['ep02', 'research_wing', second, first],
  ] as const) {
    const scoped = scopeLevelGlob(source, episode);
    assert.ok(!scoped.includes('episodes/' + (episode === 'ep01' ? 'ep02' : 'ep01') + '/'));
    const kit = new Set([...SHARED_PIECES, ...own.pieces].map(p => p.id));
    assert.ok(other.pieces.every(p => !kit.has(p.id)));
    const scenes = new Set(own.scenes.map(s => s.id));
    assert.ok(other.scenes.every(s => !scenes.has(s.id)));
    const level = readLevel(name) as import('../src/data/types/level.ts').LevelData;
    const dock = level.rooms.find(r => r.location === 'thalassa/arrival-track-dock')!;
    for (const p of [...dock.pieces, ...dock.props ?? []]) assert.ok(kit.has(p.kit), episode + ' ' + p.kit);
  }
});

test('a typo or absent test list cannot silently start a full run', () => {
  assert.throws(() => episodeCondition('ep99999'), /Unknown episode/);
  assert.throws(() => testArgs(['ep05'], 4), /explicit test files/);
  assert.throws(() => scopeLevelGlob('unrelated', 'ep05'), /glob/);
  assert.ok(!testArgs([], 4).some(arg => arg.startsWith('--conditions=')));
});

test('the full registry includes each episode definition once and keeps duplicate ID checks', async () => {
  const { pieces, scenes, sessionModules } = await import('../src/world/episodes/all.ts');
  const { KitRegistry } = await import('../src/world/registry.ts');
  const { SHARED_PIECES } = await import('../src/world/kit/shared.ts');
  const seen = new Set<string>();
  const moduleIds = new Set<string>();
  for (const id of episodeIds) {
    const entry = await import(new URL('../src/world/episodes/' + id + '.ts', import.meta.url).href);
    for (const piece of entry.pieces) {
      assert.ok(pieces.includes(piece), id + ': missing ' + piece.id);
      assert.ok(!seen.has(piece.id), 'move reused piece to the shared kit: ' + piece.id);
      seen.add(piece.id);
    }
    for (const scene of entry.scenes) assert.ok(scenes.includes(scene), id + ': missing ' + scene.id);
    for (const mod of entry.sessionModules) {
      assert.ok(sessionModules.includes(mod), id + ': missing session module ' + mod.id);
      assert.ok(!moduleIds.has(mod.id), 'session module registered twice: ' + mod.id);
      moduleIds.add(mod.id);
    }
  }
  assert.equal(moduleIds.size, sessionModules.length);
  assert.equal(seen.size, pieces.length);
  const defs = [...SHARED_PIECES, ...pieces];
  assert.doesNotThrow(() => new KitRegistry({ glb: {} }, defs));
  assert.throws(() => new KitRegistry({ glb: {} }, [...defs, defs[0]!]), /registered twice/);
});

/** Every source file a scoped build reaches from `entry`, following static, side-effect and dynamic imports. */
function reachedFrom(entry: string, world: string): Set<string> {
  const seen = new Set<string>();
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (!file.endsWith('.ts')) continue;
    for (const m of readFileSync(file, 'utf8').matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|^\s*import\s+)['"]([^'"]+)['"]/gm)) {
      const spec = m[1]!;
      const target = spec === '#episode-world' ? world : spec.startsWith('.') ? resolve(dirname(file), spec) : null;
      if (target && existsSync(target)) stack.push(target);
    }
  }
  return seen;
}

test('a scoped play session reaches only its own episode modules, including lazy bodies', () => {
  const session = fileURLToPath(new URL('../src/app/session.ts', import.meta.url));
  const root = fileURLToPath(new URL('../src/app/episodes/', import.meta.url));
  for (const id of episodeIds) {
    const world = fileURLToPath(new URL('../src/world/episodes/' + id + '.ts', import.meta.url));
    const reached = [...reachedFrom(session, world)].filter(file => file.startsWith(root));
    assert.ok(reached.length > 0, id + ': did not follow lazy session imports');
    const own = resolve(root, id) + sep;
    assert.deepEqual(reached.filter(file => !file.startsWith(own)), [], id);
    if (id === 'ep02') assert.ok(reached.includes(own + 'freight.ts'));
  }
});
