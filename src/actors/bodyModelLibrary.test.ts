import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bodyModelsJson } from '../data/bodyModelFiles.ts';
import { Rng } from '../core/rng.ts';
import type { PreparedBodyModel } from './bodyModel.ts';
import { BodyModelLibrary, residentModelIds, streamedModelIds, validateBodyModelTable, type BodyModelDef, type BodyModelLoader, type BodyModelTable } from './bodyModelLibrary.ts';

test('body model table: the game table validates and every model has a gender', () => {
  const table = validateBodyModelTable(bodyModelsJson, 'data/bodyModelFiles.ts');
  for (const [id, def] of Object.entries(table)) assert.ok(def.gender === 'm' || def.gender === 'f', `${id} has a gender`);
  assert.equal(table['priya']!.gender, 'f');
  assert.equal(table['mechanic']!.gender, 'm');
});

test('body model table: a model without a gender is rejected', () => {
  const first = Object.entries(bodyModelsJson)[0]!;
  const { gender: _drop, ...rest } = first[1] as Record<string, unknown>;
  assert.throws(() => validateBodyModelTable({ [first[0]]: rest }, 'data/bodyModelFiles.ts'), /gender/);
  assert.throws(() => validateBodyModelTable({ [first[0]]: { ...rest, gender: 'x' } }, 'data/bodyModelFiles.ts'), /unknown value "x"/);
});

test('body model table: the resident set is the squad plus every enemy and creature body (stream-cast-body-models D1)', () => {
  const table = validateBodyModelTable(bodyModelsJson, 'data/bodyModelFiles.ts');
  // Bram, Ruiz, Sung, Priya, and the bodies Giles' and Okafor's looks use.
  const squad = ['bram', 'ruiz', 'sung', 'priya', 'mechanic', 'doctor'];
  for (const id of squad) assert.equal(table[id]?.resident, true, `${id} is marked resident`);
  const enemies = Object.entries(table)
    .filter(([, d]) => d.variants.length > 0 || d.rig !== undefined)
    .map(([id]) => id);
  assert.ok(enemies.length >= 3, 'the infected and creature bodies are there');
  assert.deepEqual(new Set(residentModelIds(table)), new Set([...squad, ...enemies]));
  const streamed = streamedModelIds(table);
  assert.equal(streamed.length + residentModelIds(table).length, Object.keys(table).length);
  for (const id of ['heins', 'hale', 'office1', 'office2', 'office3', 'guard1']) assert.ok(streamed.includes(id), `${id} streams`);
});

// ------------------------------------------------------------------ per-model state (D3)

const DEF: BodyModelDef = { url: 'm.glb', variants: [], share: 0, gender: 'm', credit: { title: '', author: '', source: '', license: '' } };

function fakeModel(): PreparedBodyModel {
  const tex = new THREE.Texture({ width: 4, height: 4 } as unknown as HTMLImageElement);
  return {
    parts: [{ joint: 'pelvis', surface: 's', geometry: new THREE.BufferGeometry() }],
    surfaces: { s: { map: tex, normalMap: null } },
    triangles: 12,
  } as unknown as PreparedBodyModel;
}

interface Harness {
  lib: BodyModelLibrary;
  infos: string[];
  warns: string[];
  /** Finish the fetch of `url` (or fail it). */
  finish(url: string, ok?: boolean): Promise<void>;
  prepared: PreparedBodyModel[];
  clock: { t: number };
}

function harness(table: BodyModelTable, prepareMs = 5): Harness {
  const waits = new Map<string, { resolve: () => void; reject: (e: Error) => void }>();
  const clock = { t: 0 };
  const prepared: PreparedBodyModel[] = [];
  const infos: string[] = [];
  const warns: string[] = [];
  const loader: BodyModelLoader = {
    loadAsync: (url) =>
      new Promise((resolve, reject) => {
        waits.set(url, {
          resolve: () => {
            clock.t += 1000; // the fetch takes a second
            resolve({ scene: new THREE.Group() });
          },
          reject,
        });
      }),
  };
  const lib = new BodyModelLibrary(table, {
    loader: async () => loader,
    prepare: () => {
      clock.t += prepareMs;
      const m = fakeModel();
      prepared.push(m);
      return m;
    },
    now: () => clock.t,
    info: (m) => infos.push(m),
    warn: (m) => warns.push(m),
  });
  const tick = (): Promise<void> => new Promise((r) => setImmediate(r));
  return {
    lib,
    infos,
    warns,
    prepared,
    clock,
    async finish(url, ok = true) {
      for (let i = 0; i < 5 && !waits.has(url); i++) await tick();
      const w = waits.get(url);
      assert.ok(w, `a fetch of ${url} is in flight`);
      waits.delete(url);
      if (ok) w.resolve();
      else w.reject(new Error('404'));
      await tick();
    },
  };
}

test('body model library: a model goes absent, loading, ready', async () => {
  const h = harness({ heins: { ...DEF, url: 'heins.glb' } });
  assert.equal(h.lib.state('heins'), 'absent');
  const done = h.lib.ensure('heins');
  assert.equal(h.lib.state('heins'), 'loading');
  assert.equal(h.lib.ensure('heins'), done, 'a second ensure joins the load in flight');
  await h.finish('heins.glb');
  await done;
  assert.equal(h.lib.state('heins'), 'ready');
  assert.ok(h.lib.get('heins'));
  assert.equal(h.prepared.length, 1);
  await h.lib.ensure('heins');
  assert.equal(h.prepared.length, 1, 'a ready model is not loaded again');
  assert.equal(h.lib.state('nobody'), 'failed', 'an id the table does not have');
});

test('body model library: a failed fetch is failed, with one warning naming the model', async () => {
  const h = harness({ heins: { ...DEF, url: 'heins.glb' } });
  const done = h.lib.ensure('heins');
  await h.finish('heins.glb', false);
  await done;
  assert.equal(h.lib.state('heins'), 'failed');
  assert.equal(h.lib.get('heins'), undefined);
  await h.lib.ensure('heins');
  assert.equal(h.warns.length, 1);
  assert.match(h.warns[0]!, /heins/);
});

test('body model library: release frees the geometry and textures, and the model can load again', async () => {
  const h = harness({ heins: { ...DEF, url: 'heins.glb' } });
  const done = h.lib.ensure('heins');
  await h.finish('heins.glb');
  await done;
  const model = h.lib.get('heins')!;
  let geometryFreed = false;
  let textureFreed = false;
  model.parts[0]!.geometry.addEventListener('dispose', () => (geometryFreed = true));
  const tex = model.surfaces['s']!.map!;
  tex.addEventListener('dispose', () => (textureFreed = true));
  h.lib.release('heins');
  assert.equal(h.lib.state('heins'), 'absent');
  assert.equal(h.lib.get('heins'), undefined);
  assert.ok(geometryFreed && textureFreed);
  assert.equal(tex.image, null, 'a released texture holds no image data');
  const again = h.lib.ensure('heins');
  await h.finish('heins.glb');
  await again;
  assert.equal(h.lib.state('heins'), 'ready');
  assert.notEqual(h.lib.get('heins'), model);
});

test('body model library: release during the fetch drops the load', async () => {
  const h = harness({ heins: { ...DEF, url: 'heins.glb' } });
  const done = h.lib.ensure('heins');
  h.lib.release('heins');
  assert.equal(h.lib.state('heins'), 'absent');
  await h.finish('heins.glb');
  await done;
  assert.equal(h.lib.state('heins'), 'absent');
  assert.equal(h.prepared.length, 0);
});

test('body model library: pick ignores models that are not ready', async () => {
  const h = harness({ crowd: { ...DEF, url: 'crowd.glb', variants: ['shambler'], share: 1 } });
  const rng = new Rng('pick');
  assert.equal(h.lib.pick('shambler', rng), null, 'absent');
  const done = h.lib.ensure('crowd');
  assert.equal(h.lib.pick('shambler', rng), null, 'loading');
  await h.finish('crowd.glb');
  await done;
  assert.equal(h.lib.pick('shambler', rng), 'crowd');
});

test('body model library: loadSet loads the given models only, and load is loadSet of the table', async () => {
  const table = { a: { ...DEF, url: 'a.glb' }, b: { ...DEF, url: 'b.glb' } };
  const h = harness(table);
  const set = h.lib.loadSet(['a']);
  await h.finish('a.glb');
  await set;
  assert.equal(h.lib.state('a'), 'ready');
  assert.equal(h.lib.state('b'), 'absent');
  const all = h.lib.load('base/');
  await h.finish('base/b.glb');
  await all;
  assert.equal(h.lib.state('b'), 'ready');
});

test('body model library: the log times the prepare from after the fetch, and says resident or streamed (D8)', async () => {
  const h = harness({ heins: { ...DEF, url: 'heins.glb' }, crowd: { ...DEF, url: 'crowd.glb', variants: ['shambler'] } }, 7);
  const done = h.lib.loadSet(['heins', 'crowd']);
  await h.finish('heins.glb');
  await h.finish('crowd.glb');
  await done;
  assert.ok(h.clock.t >= 2000, 'the stub fetches took two seconds');
  const heins = h.infos.find((m) => m.includes('heins'))!;
  const crowd = h.infos.find((m) => m.includes('crowd'))!;
  assert.match(heins, /\(streamed\)/);
  assert.match(crowd, /\(resident\)/);
  assert.match(heins, /prepared in 7 ms/, 'the fetch delay is not in the time');
});

test('body model library: a stepped prepare waits for yieldTo before each step, and the log counts the steps (task 2.4)', async () => {
  const waits = new Map<string, () => void>();
  const clock = { t: 0 };
  const infos: string[] = [];
  let ran = 0;
  const lib = new BodyModelLibrary(
    { heins: { ...DEF, url: 'heins.glb' } },
    {
      loader: async () => ({ loadAsync: (url) => new Promise((resolve) => waits.set(url, () => resolve({ scene: new THREE.Group() }))) }),
      prepareSteps: function* (_root, _opts, slices) {
        assert.equal(slices.sliceMs, 8, 'the library passes its slice');
        for (let i = 0; i < 3; i++) {
          clock.t += 6;
          ran++;
          yield;
        }
        clock.t += 2;
        ran++;
        return fakeModel();
      },
      now: () => clock.t,
      info: (m) => infos.push(m),
    },
  );
  lib.sliceMs = 8;
  const gates: Array<() => void> = [];
  lib.yieldTo = () => new Promise<void>((r) => gates.push(r));
  const done = lib.ensure('heins');
  await new Promise((r) => setImmediate(r));
  waits.get('heins.glb')!();
  const flush = (): Promise<void> => new Promise((r) => setImmediate(r));
  await flush();
  for (let step = 1; step <= 4; step++) {
    assert.equal(ran, step - 1, `step ${step} waits for its turn`);
    assert.equal(gates.length, 1);
    gates.shift()!();
    await flush();
  }
  await done;
  assert.equal(lib.state('heins'), 'ready');
  assert.match(infos[0]!, /prepared in 20 ms over 4 steps, longest 6 ms/);
});

test('body model library: during play the GLB is fetched, then parsed on a turn of its own (task 2.4)', async () => {
  const realFetch = globalThis.fetch;
  const fetched: string[] = [];
  globalThis.fetch = (async (url: string) => {
    fetched.push(url);
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) } as Response;
  }) as typeof fetch;
  try {
    const parsed: string[] = [];
    const lib = new BodyModelLibrary(
      { heins: { ...DEF, url: 'models/heins.glb' } },
      {
        loader: async () => ({
          loadAsync: () => Promise.reject(new Error('not during play')),
          parseAsync: async (_data, path) => {
            parsed.push(path);
            return { scene: new THREE.Group() };
          },
        }),
        prepare: () => fakeModel(),
        info: () => undefined,
      },
    );
    lib.baseUrl = 'base/';
    const gates: Array<() => void> = [];
    lib.yieldTo = () => new Promise<void>((r) => gates.push(r));
    const done = lib.ensure('heins');
    const flush = (): Promise<void> => new Promise((r) => setImmediate(r));
    await flush();
    assert.deepEqual(fetched, ['base/models/heins.glb']);
    assert.deepEqual(parsed, [], 'the parse waits for its turn');
    gates.shift()!();
    await flush();
    assert.deepEqual(parsed, ['base/models/']);
    gates.shift()!(); // the prepare's turn
    await done;
    assert.equal(lib.state('heins'), 'ready');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('body model library: a release during a stepped prepare drops it', async () => {
  let steps = 0;
  const lib = new BodyModelLibrary(
    { heins: { ...DEF, url: 'heins.glb' } },
    {
      loader: async () => ({ loadAsync: async () => ({ scene: new THREE.Group() }) }),
      prepareSteps: function* () {
        for (;;) {
          steps++;
          yield;
        }
      },
      info: () => undefined,
    },
  );
  const gates: Array<() => void> = [];
  lib.yieldTo = () => new Promise<void>((r) => gates.push(r));
  const done = lib.ensure('heins');
  const flush = (): Promise<void> => new Promise((r) => setImmediate(r));
  await flush();
  gates.shift()!();
  await flush();
  gates.shift()!();
  await flush();
  assert.equal(steps, 2);
  lib.release('heins');
  gates.shift()!();
  await done;
  assert.equal(steps, 2, 'no step after the release');
  assert.equal(lib.state('heins'), 'absent');
});

test('body model library: preparing waits for yieldTo, one model at a time', async () => {
  const h = harness({ a: { ...DEF, url: 'a.glb' }, b: { ...DEF, url: 'b.glb' } });
  const gates: Array<() => void> = [];
  h.lib.yieldTo = () => new Promise<void>((r) => gates.push(r));
  const done = h.lib.loadSet(['a', 'b']);
  await h.finish('a.glb');
  await h.finish('b.glb');
  assert.equal(gates.length, 1, 'the second prepare waits for the first');
  assert.equal(h.prepared.length, 0);
  gates.shift()!();
  await new Promise((r) => setImmediate(r));
  assert.equal(h.prepared.length, 1);
  assert.equal(gates.length, 1);
  gates.shift()!();
  await done;
  assert.equal(h.prepared.length, 2);
});
