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
    assert.ok(playtestLevel(id));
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

test('an Episode 4 scope does not reach Episode 2\'s session modules (episode-session-contract)', () => {
  const world = (id: string) => fileURLToPath(new URL('../src/world/episodes/' + id + '.ts', import.meta.url));
  const ep02Modules = fileURLToPath(new URL('../src/app/episodes/ep02/', import.meta.url));
  const reached = (id: string) => [...reachedFrom(world(id), world(id))];
  // The walk follows the lazy bodies: Episode 2's own scope reaches its freight module.
  assert.ok(reached('ep02').some((f) => f === ep02Modules + 'freight.ts'));
  const into = reached('ep04').filter((f) => f.startsWith(ep02Modules.endsWith(sep) ? ep02Modules : ep02Modules + sep));
  assert.deepEqual(into, []);
});
