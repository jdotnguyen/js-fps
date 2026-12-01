import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JUGGERNAUT_DEF } from './juggernaut.ts';
import { STALKER_DEF } from './stalker.ts';
import { bodyModelsJson } from '../../data/bodyModelFiles.ts';

// openspec rig-juggernaut & rig-stalker, spec creature-rig "Creatures are posed through their own rig": creatures are not
// humanoid bodies, and no humanoid motion capture plays on them.

const SRC = fileURLToPath(new URL('../../', import.meta.url));
const JUGGERNAUT_FILE = JUGGERNAUT_DEF.model.split('/').pop()!;
const STALKER_FILE = STALKER_DEF.model.split('/').pop()!;

function files(dir: string, ext: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p, ext) : p.endsWith(ext) ? [p] : [];
  });
}

test('the body model library does not list the Juggernaut or the Stalker', () => {
  const lib = JSON.stringify(bodyModelsJson);
  assert.ok(!lib.includes(JUGGERNAUT_FILE), 'the body model table has no entry for Juggernaut');
  assert.ok(!/juggernaut/i.test(lib));
  assert.ok(!lib.includes(STALKER_FILE), 'the body model table has no entry for Stalker / rusher.glb');
  assert.ok(!/stalker/i.test(lib));
});

test('no motion capture names the Juggernaut or the Stalker', () => {
  for (const f of [join(SRC, 'data/mocap-core.json'), ...files(join(SRC, 'data/cast'), '.json')]) {
    const text = readFileSync(f, 'utf8');
    assert.ok(!/juggernaut/i.test(text), f);
    assert.ok(!/stalker/i.test(text), f);
  }
});

test('only each creature\'s own modules load its model, and they stay off the humanoid pipeline', () => {
  const rel = (f: string) => f.slice(SRC.length).replace(/\\/g, '/');
  const juggOwners = files(SRC, '.ts').filter((f) => !f.endsWith('.test.ts') && !f.endsWith('TestKit.ts') && readFileSync(f, 'utf8').includes(JUGGERNAUT_FILE)).map(rel);
  assert.deepEqual(juggOwners.sort(), ['render/fx/juggernaut.ts']);
  const stalkerOwners = files(SRC, '.ts').filter((f) => !f.endsWith('.test.ts') && !f.endsWith('TestKit.ts') && readFileSync(f, 'utf8').includes(STALKER_FILE)).map(rel);
  assert.deepEqual(stalkerOwners.sort(), ['render/fx/stalker.ts']);
  const creature = [
    ...files(join(SRC, 'actors/creature'), '.ts'),
    join(SRC, 'render/fx/juggernaut.ts'),
    join(SRC, 'render/fx/stalker.ts'),
  ].filter((f) => !f.endsWith('.test.ts') && !f.endsWith('TestKit.ts'));
  for (const f of creature) {
    const imports = [...readFileSync(f, 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1]!);
    for (const banned of ['bodyModel', 'bodyModelLibrary', 'humanoid', 'skeleton.ts', 'mocap', 'animator']) {
      assert.ok(!imports.some((i) => i.includes(banned)), `${rel(f)} imports ${banned}`);
    }
  }
});
