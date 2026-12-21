import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSurfacePackets } from '../cinematic/surfacePackets.ts';
import { validate } from '../core/validate.ts';
import ep01Json from '../data/episodes/ep01/credits.json' with { type: 'json' };
import ep02Json from '../data/episodes/ep02/credits.json' with { type: 'json' };
import ep03Json from '../data/episodes/ep03/credits.json' with { type: 'json' };
import ep04Json from '../data/episodes/ep04/credits.json' with { type: 'json' };
import descent from '../data/episodes/ep02/cinematic/sub_descent.json' with { type: 'json' };
import receiver from '../data/episodes/ep04/cinematic/surface_packets.json' with { type: 'json' };
import ep05Json from '../data/episodes/ep05/credits.json' with { type: 'json' };
import { validateCredits } from '../data/types/credits.ts';
import type { CreditsScene } from './creditsRun.ts';
import { createCreditsScene, creditsStaging, type CreditsSceneMakers } from './creditsScenes.ts';

/** Makers that only note which scene was built (none is loaded). */
function makers(built: string[]): CreditsSceneMakers {
  const fake = (id: string) => async (): Promise<CreditsScene> => {
    built.push(id);
    return { prepare: async () => undefined, dispose: () => undefined };
  };
  return {
    topside_call: fake('topside_call'), security_room: fake('security_room'), relay_buoy: fake('relay_buoy'),
    surface_packets: fake('surface_packets'), kessler_call: fake('kessler_call'),
  };
}

const gone = (): Promise<void> => Promise.resolve();
const postCredits = (json: unknown, path: string): string | undefined => validate(validateCredits, json, path).postCredits;

test('the last shift runs before Tokyo without changing earlier credit rolls', async () => {
  const built: string[] = [];
  const id = postCredits(ep05Json, 'ep05/credits.json')!;
  assert.ok(await createCreditsScene(makers(built), id, gone));
  assert.deepEqual(built, ['kessler_call']);
  assert.deepEqual(creditsStaging(id), { roll: 'last_shift', afterRoll: true });
  for (const other of [ep01Json, ep02Json, ep03Json, ep04Json]) {
    assert.equal(creditsStaging(other.postCredits).roll, undefined);
  }
  for (const other of [ep01Json, ep02Json]) assert.equal(creditsStaging(other.postCredits).afterRoll, undefined);
});

test("Episode 1's credits still build the Topside call (post-credits-scene spec)", async () => {
  const built: string[] = [];
  const scene = await createCreditsScene(makers(built), postCredits(ep01Json, 'ep01/credits.json')!, gone);
  assert.ok(scene);
  assert.deepEqual(built, ['topside_call']);
});

test("Episode 2's credits build the Security Room and never the Topside call (post-credits-scene delta)", async () => {
  const built: string[] = [];
  const scene = await createCreditsScene(makers(built), postCredits(ep02Json, 'ep02/credits.json')!, gone);
  assert.ok(scene);
  assert.deepEqual(built, ['security_room']);
});

test("Episode 3's relay receipt follows the roll", async () => {
  assert.equal(creditsStaging(ep03Json.postCredits).afterRoll, true);
  const built: string[] = [];
  const scene = await createCreditsScene(makers(built), postCredits(ep03Json, 'ep03/credits.json')!, gone);
  assert.ok(scene);
  assert.deepEqual(built, ['relay_buoy']);
});

test('Nick receives all seven packets after the roll without fetching voice takes', async t => {
  assert.equal(creditsStaging(ep04Json.postCredits).afterRoll, true);
  assert.equal(receiver.packets.length, 7);
  assert.equal(receiver.warning, descent.personal.message.text);
  const paths: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => { paths.push(url); return { ok: false }; });
  const scene = createSurfacePackets({ baseUrl: '' } as Parameters<typeof createSurfacePackets>[0]);
  await scene.prepare();
  assert.ok(paths.length && paths.every(path => !path.includes('/vo/')));
  assert.equal(scene.midRoll, undefined);
  await scene.afterCards!(AbortSignal.abort());
  scene.dispose();
});

test('reduced motion shows the complete receipt immediately and skip releases the phone scene once', async t => {
  const text: string[] = [];
  let render!: FrameRequestCallback;
  let removed = 0, cancelled = 0;
  const painter = {
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    fillText(value: string) { text.push(value); },
  };
  const canvas = { style: {}, getContext: () => painter, remove() { removed++; } };
  for (const [name, value] of Object.entries({
    document: { createElement: () => canvas },
    requestAnimationFrame(callback: FrameRequestCallback) { render = callback; return 1; },
    cancelAnimationFrame() { cancelled++; },
  })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    });
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  t.mock.method(globalThis, 'fetch', async () => ({ ok: false }));
  const scene = createSurfacePackets({
    baseUrl: '', parent: { appendChild() {} }, reducedMotion: () => true,
  } as unknown as Parameters<typeof createSurfacePackets>[0]);
  const skip = new AbortController();
  await scene.prepare();
  const playing = scene.afterCards!(skip.signal);
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.ok(text.includes('07 / 07'));
  render(performance.now() + 18000);
  assert.ok(text.includes('SENDING…'));
  render(performance.now() + 21000);
  assert.ok(text.includes(receiver.delivery));
  skip.abort();
  await playing;
  scene.dispose();
  assert.equal(removed, 1);
  assert.equal(cancelled, 1);
});

test('an id the shell does not know means no scene, and nothing is loaded', async (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const built: string[] = [];
  for (const id of ['', 'nope', 'toString', '__proto__']) assert.equal(await createCreditsScene(makers(built), id, gone), null, id);
  assert.deepEqual(built, []);
  assert.equal(warn.mock.callCount(), 4);
});
