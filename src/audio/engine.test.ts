import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import * as THREE from 'three';
import { installFakeWebAudio, reaches, type FakeAudioContext, type FakeNode } from './testing/fakeWebAudio.ts';
import { AudioEngine, UI_SAMPLE_NAMES, UI_SOUND_NAMES, type BusName, type VoiceOptions } from './engine.ts';
import { GLASS_CUTOFF_HZ, GLASS_GAIN_SCALE, OCCLUDED_CUTOFF_HZ, OCCLUDED_GAIN_SCALE, OCCLUDED_REVERB } from './occlusion.ts';
import { SAMPLE_URLS, type SoundName } from './sounds.ts';

let uninstall: () => void;
before(() => {
  uninstall = installFakeWebAudio();
});
after(() => uninstall());

const BUSES: BusName[] = ['ambience', 'sfx', 'ui', 'music', 'voice'];
const node = (n: unknown) => n as FakeNode;

test('engine exposes five buses, each feeding master and the output', () => {
  const engine = new AudioEngine();
  assert.deepEqual(Object.keys(engine.buses).sort(), [...BUSES].sort());
  for (const b of BUSES) {
    assert.ok(reaches(node(engine.buses[b]), node(engine.master)), `${b} reaches master`);
    assert.ok(reaches(node(engine.buses[b]), node(engine.ctx.destination)), `${b} reaches the output`);
  }
});

test('the damage muffle dulls the world and leaves speech clear (audio-mix: Damage muffle)', () => {
  const engine = new AudioEngine();
  const muffle = (engine as unknown as { muffleFilter: FakeNode }).muffleFilter;
  // With the filter cut out of the graph, only what goes round it still reaches the output.
  muffle.disconnect();
  const out = node(engine.ctx.destination);
  for (const b of BUSES) assert.equal(reaches(node(engine.buses[b]), out), b === 'voice', b);
  assert.equal(reaches(node(engine.reverbIn), out), false, 'the room reverb is muffled');
});

test('a sound with nothing loaded is silent with one warning, never a throw that would end the game loop', (t) => {
  const warn = t.mock.method(console, 'warn', () => undefined);
  const engine = new AudioEngine();
  for (const handle of [engine.play('squadPistolShot', { bus: 'sfx' }), engine.loop('squadPistolShot', { bus: 'sfx' })]) {
    handle.setGain(0.5);
    handle.setPosition?.(1, 2, 3);
    handle.stop(0.2);
  }
  const about = warn.mock.calls.filter((c) => String(c.arguments[0]).includes('squadPistolShot'));
  assert.equal(about.length, 1);
});

// --- World sound occlusion (in-world-audio: World sound occlusion) ---

const SOUND: SoundName = 'metalKnock';

/** An engine with one short buffer for SOUND (no full render) and the listener at the origin, eye height. */
function occlusionEngine(): AudioEngine {
  const engine = new AudioEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  (engine as unknown as { buffers: Map<SoundName, unknown[]> }).buffers.set(SOUND, [ctx.createBuffer(1, 800, ctx.sampleRate)]);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.7, 0);
  (engine.ctx.listener as unknown as Record<string, unknown>).setPosition = () => undefined;
  (engine.ctx.listener as unknown as Record<string, unknown>).setOrientation = () => undefined;
  engine.updateListener(camera);
  return engine;
}

interface Voice {
  cutoff: number | null;
  gain: number;
  reverb: number;
}

/** Play SOUND and read back the voice the engine built: its low-pass, its gain node and its reverb send. */
function playAndRead(engine: AudioEngine, opts: VoiceOptions, loop = false): Voice {
  const ctx = engine.ctx as unknown as FakeAudioContext;
  const before = ctx.nodes.length;
  if (loop) engine.loop(SOUND, opts);
  else engine.play(SOUND, opts);
  const made = ctx.nodes.slice(before) as Array<FakeNode & { frequency?: { value: number }; gain?: { value: number } }>;
  const biquad = made.find((n) => n.kind === 'biquad');
  const gains = made.filter((n) => n.kind === 'gain');
  const send = gains.find((n) => n.outputs.has(node(engine.reverbIn)));
  const voiceGain = gains.find((n) => n !== send)!;
  return { cutoff: biquad?.frequency?.value ?? null, gain: voiceGain.gain!.value, reverb: send?.gain?.value ?? 0 };
}

const behind = new THREE.Vector3(-6, 1.5, 0);
const OPTS: VoiceOptions = { bus: 'sfx', position: behind, gain: 0.8, reverb: 0.2 };

test('a playing one-shot can close its filter without reopening past world occlusion', () => {
  const engine = occlusionEngine();
  engine.setOccluder(() => 'wall');
  const ctx = engine.ctx as unknown as FakeAudioContext;
  const before = ctx.nodes.length;
  const voice = engine.play(SOUND, OPTS);
  const filter = ctx.nodes.slice(before).find(n => n.kind === 'biquad') as FakeNode & { frequency: { value: number } };
  voice.setCutoff!(OCCLUDED_CUTOFF_HZ / 2);
  assert.equal(filter.frequency.value, OCCLUDED_CUTOFF_HZ / 2);
  voice.setCutoff!(20000);
  assert.equal(filter.frequency.value, OCCLUDED_CUTOFF_HZ);
  voice.stop();
});

test('an occluded positional sfx one-shot is low-passed, quieter and wetter', () => {
  const engine = occlusionEngine();
  const calls: Array<[THREE.Vector3, THREE.Vector3]> = [];
  engine.setOccluder((from, to) => {
    calls.push([from.clone(), to.clone()]);
    return 'wall';
  });
  const v = playAndRead(engine, OPTS);
  assert.equal(v.cutoff, OCCLUDED_CUTOFF_HZ);
  assert.ok(Math.abs(v.gain - 0.8 * OCCLUDED_GAIN_SCALE) < 1e-9, `gain ${v.gain}`);
  assert.equal(v.reverb, OCCLUDED_REVERB);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0]![0].toArray(), [0, 1.7, 0], 'tested from the listener position');
  assert.deepEqual(calls[0]![1].toArray(), behind.toArray(), 'tested to the source position');
});

test('ineligible or clear sounds are untouched', () => {
  const engine = occlusionEngine();
  const untouched = (v: Voice, label: string): void => {
    assert.equal(v.cutoff, null, `${label}: no low-pass`);
    assert.equal(v.gain, 0.8, `${label}: gain`);
    assert.equal(v.reverb, 0.2, `${label}: reverb`);
  };
  untouched(playAndRead(engine, OPTS), 'no occluder set');
  engine.setOccluder(() => 'none');
  untouched(playAndRead(engine, OPTS), 'nothing in between');
  engine.setOccluder(() => 'wall');
  untouched(playAndRead(engine, { ...OPTS, occlude: false }), 'occlude: false');
  untouched(playAndRead(engine, { ...OPTS, bus: 'ambience' }), 'ambience bus');
  untouched(playAndRead(engine, { ...OPTS, bus: 'voice' }), 'voice bus');
  untouched(playAndRead(engine, { bus: 'sfx', gain: 0.8, reverb: 0.2 }), 'no position');
  untouched(playAndRead(engine, { ...OPTS, position: new THREE.Vector3(0.3, 1.7, 0.3) }), 'within 0.6 m');
  untouched(playAndRead(engine, OPTS, true), 'loop');
  engine.setOccluder(null);
  untouched(playAndRead(engine, OPTS), 'occluder cleared');
});

test('occlusion combines with muffled and custom cutoffs', () => {
  const engine = occlusionEngine();
  engine.setOccluder(() => 'wall');
  assert.equal(playAndRead(engine, { ...OPTS, muffled: true }).cutoff, OCCLUDED_CUTOFF_HZ, 'muffled 650 Hz becomes 520 Hz');
  assert.equal(playAndRead(engine, { ...OPTS, cutoff: 300 }).cutoff, 300, 'a lower cutoff is kept');
});

test('through glass only, a sound is slightly quieter and duller, far less than through a wall', () => {
  const engine = occlusionEngine();
  engine.setOccluder(() => 'glass');
  const glass = playAndRead(engine, OPTS);
  assert.equal(glass.cutoff, GLASS_CUTOFF_HZ);
  assert.ok(Math.abs(glass.gain - 0.8 * GLASS_GAIN_SCALE) < 1e-9, `gain ${glass.gain}`);
  assert.equal(glass.reverb, 0.2, 'reverb unchanged');
  engine.setOccluder(() => 'wall');
  const wall = playAndRead(engine, OPTS);
  assert.ok(glass.gain > wall.gain && glass.cutoff! > wall.cutoff!, 'glass is louder and brighter than a wall');
  assert.ok(glass.gain < 0.8, 'glass is still a little quieter than the open');
});

test('UI-only boot renders only UI sounds, then renderSoundsAsync finishes the rest in chunks', async () => {
  const engine = new AudioEngine();
  engine.renderSounds(UI_SOUND_NAMES);
  assert.equal(engine.hasSound('uiHover'), true);
  assert.equal(engine.hasSound('uiSelect'), true);
  assert.equal(engine.hasSound('pistolShot'), false, 'gameplay SFX deferred out of shell boot');

  const steps: number[] = [];
  await engine.renderSoundsAsync(undefined, {
    batchSize: 5,
    onProgress: (done, total) => steps.push(done / total),
  });
  assert.equal(engine.hasSound('pistolShot'), true);
  assert.equal(engine.hasSound('footConcrete'), true);
  assert.ok(steps.length > 5);
  assert.equal(steps.at(-1), 1);
});

test('a recorded sample that decodes mid-render is not overwritten by its procedural fallback', async () => {
  const engine = new AudioEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  const recorded = ctx.createBuffer(1, 64, ctx.sampleRate) as unknown as AudioBuffer;
  // Start the render first so its to-do list includes pistolShot, then let the sample land while it yields.
  const render = engine.renderSoundsAsync(undefined, { batchSize: 1 });
  await engine.loadSamples({ names: ['pistolShot'], fetchSample: async () => recorded });
  await render;
  assert.equal(engine.hasSample('pistolShot'), true);
  assert.equal(engine.variantCount('pistolShot'), 1, 'the one recorded take, not the 4 procedural variants');
});

test('loadSamples respects bounded concurrency and skips already loaded samples', async () => {
  const engine = new AudioEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  let active = 0;
  let maxActive = 0;
  const loaded: string[] = [];
  await engine.loadSamples({
    names: UI_SAMPLE_NAMES,
    concurrency: 2,
    fetchSample: async (name) => {
      active++;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active--;
      loaded.push(name);
      return ctx.createBuffer(1, 64, ctx.sampleRate) as unknown as AudioBuffer;
    },
  });
  assert.ok(maxActive <= 2, `concurrency capped at 2 (saw ${maxActive})`);
  assert.equal(loaded.length, UI_SAMPLE_NAMES.length);
  for (const name of UI_SAMPLE_NAMES) assert.equal(engine.hasSample(name), true);

  // Calling again does not re-fetch loaded samples.
  let secondCalls = 0;
  await engine.loadSamples({
    names: UI_SAMPLE_NAMES,
    fetchSample: async () => {
      secondCalls++;
      return null;
    },
  });
  assert.equal(secondCalls, 0);
});

// --- Station-wide sounds (audio-mix: Station-wide sounds are heard at the player) ---

test('a station-wide sound given a position plays at the player: no panner, no occlusion, full gain', () => {
  const engine = occlusionEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  const buffers = (engine as unknown as { buffers: Map<SoundName, unknown[]> }).buffers;
  buffers.set('powerDown', [ctx.createBuffer(1, 800, ctx.sampleRate)]);
  engine.setOccluder(() => 'wall');
  const far = new THREE.Vector3(14, 5.6, 0);
  const made = (name: SoundName): Array<FakeNode & { gain?: { value: number } }> => {
    const before = ctx.nodes.length;
    engine.play(name, { bus: 'sfx', position: far, gain: 2.6, reverb: 0.5 });
    return ctx.nodes.slice(before) as Array<FakeNode & { gain?: { value: number } }>;
  };
  const station = made('powerDown');
  assert.equal(station.some((n) => n.kind === 'panner'), false, 'a station-wide sound has no panner');
  assert.equal(station.some((n) => n.kind === 'biquad'), false, 'and is not muffled by a wall');
  assert.equal(station.find((n) => n.kind === 'gain')!.gain!.value, 2.6, 'at its set loudness');
  assert.equal(made(SOUND).some((n) => n.kind === 'panner'), true, 'a point sound still has one');
});

// in-world-audio "A scene can play sound through a wall" (openspec ep02-wing-pacing D8): the same fixed muffle as a voice.
test('through: "wall" low-passes at 900 Hz and scales gain by 0.55, whatever the occluder says; unmarked sounds are unchanged', () => {
  const engine = occlusionEngine();
  const far = new THREE.Vector3(12, 1.5, 0);
  engine.setOccluder(() => 'none');
  const marked = playAndRead(engine, { bus: 'sfx', position: far, gain: 1.5, through: 'wall' });
  assert.ok(marked.cutoff !== null && marked.cutoff < 2000, 'low-passed');
  assert.ok(marked.gain < 1.5, `gain ${marked.gain}`);
  engine.setOccluder(() => 'wall');
  const walled = playAndRead(engine, { bus: 'sfx', position: far, gain: 1.5, through: 'wall' });
  assert.equal(walled.cutoff, marked.cutoff, 'the world occluder does not stack on top');
  assert.equal(walled.gain, marked.gain);
  const near = playAndRead(engine, { bus: 'sfx', position: new THREE.Vector3(0.3, 1.7, 0.3), gain: 1.5, through: 'wall' });
  assert.equal(near.cutoff, null, 'never muffled within 0.6 m');
  assert.equal(near.gain, 1.5);
  engine.setOccluder(() => 'none');
  const plain = playAndRead(engine, { bus: 'sfx', position: far, gain: 1.5 });
  assert.equal(plain.cutoff, null);
  assert.equal(plain.gain, 1.5);
});

// --- URL coalescing, variant ordering, failure/retry, teardown & UI ownership (openspec stream-gameplay-audio) ---

function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('simultaneous aliases share one fetch/decode, reuse the same buffer, and avoid double-counting decodedBytes', async () => {
  const engine = new AudioEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  const fetches = new Map<string, number>();
  const gates = new Map<string, ReturnType<typeof deferred<AudioBuffer | null>>>();
  const made = new Map<string, AudioBuffer>();

  const fetchSample = (_name: string, url: string): Promise<AudioBuffer | null> => {
    fetches.set(url, (fetches.get(url) ?? 0) + 1);
    const gate = deferred<AudioBuffer | null>();
    gates.set(url, gate);
    return gate.promise;
  };

  // roomTone and ambHullHum alias bed-hull-hum.mp3; kill_crunch aliases head_crunch_1..3.
  const a = engine.loadSamples({ names: ['roomTone', 'kill_crunch'], concurrency: 4, fetchSample });
  const b = engine.loadSamples({ names: ['ambHullHum', 'head_crunch_3', 'head_crunch_1'], concurrency: 4, fetchSample });

  // Resolve in arbitrary order as fetches become pending (kill_crunch iterates its URLs sequentially).
  for (let round = 0; round < 6; round++) {
    await Promise.resolve();
    for (const [url, gate] of [...gates]) {
      gates.delete(url);
      const buf = ctx.createBuffer(1, 128 + made.size * 16, ctx.sampleRate) as unknown as AudioBuffer;
      made.set(url, buf);
      gate.resolve(buf);
    }
    await Promise.resolve();
  }
  await Promise.all([a, b]);

  // Every unique URL was fetched exactly once.
  const hullUrl = SAMPLE_URLS.roomTone;
  const crunchUrls = SAMPLE_URLS.kill_crunch;
  assert.equal(fetches.get(hullUrl), 1, 'roomTone and ambHullHum share one fetch');
  for (const u of crunchUrls) assert.equal(fetches.get(u), 1, `${u} fetched once`);

  const internalBuffers = (engine as unknown as { buffers: Map<SoundName, AudioBuffer[]> }).buffers;
  assert.equal(internalBuffers.get('roomTone')![0], internalBuffers.get('ambHullHum')![0], 'aliases share the exact AudioBuffer');
  assert.equal(internalBuffers.get('kill_crunch')![0], internalBuffers.get('head_crunch_3')![0]);
  assert.equal(internalBuffers.get('kill_crunch')![1], internalBuffers.get('head_crunch_1')![0]);

  // Subsequent request for the remaining alias (head_crunch_2 -> kill-crunch-4.mp3) hits the URL cache with 0 fetches.
  let extraFetches = 0;
  await engine.loadSamples({
    names: ['head_crunch_2'],
    fetchSample: async () => {
      extraFetches++;
      return null;
    },
  });
  assert.equal(extraFetches, 0);
  assert.equal(
    internalBuffers.get('head_crunch_2')![0],
    internalBuffers.get('kill_crunch')![crunchUrls.indexOf(SAMPLE_URLS.head_crunch_2)],
  );

  // decodedBytes counts each unique shared AudioBuffer once.
  const beforeReverbBytes = new AudioEngine().decodedBytes();
  const expectedSampleBytes = [...made.values()].reduce((sum, buf) => sum + buf.length * buf.numberOfChannels * 4, 0);
  assert.equal(engine.decodedBytes() - beforeReverbBytes, expectedSampleBytes);
});

test('multi-variant banks preserve exact SAMPLE_URLS variant order even when a later variant was pre-cached', async () => {
  const engine = new AudioEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  const crunchUrls = SAMPLE_URLS.kill_crunch;
  const tagByUrl = new Map<string, AudioBuffer>(
    crunchUrls.map((url, idx) => [url, ctx.createBuffer(1, (idx + 1) * 100, ctx.sampleRate) as unknown as AudioBuffer]),
  );

  // Pre-load the last variant first via its alias head_crunch_2, then load kill_crunch.
  await engine.loadSamples({ names: ['head_crunch_2'], fetchSample: async (_n, url) => tagByUrl.get(url) ?? null });
  await engine.loadSamples({ names: ['kill_crunch'], fetchSample: async (_n, url) => tagByUrl.get(url) ?? null });

  const internalBuffers = (engine as unknown as { buffers: Map<SoundName, AudioBuffer[]> }).buffers;
  assert.deepEqual(
    internalBuffers.get('kill_crunch')!.map((b) => b.length),
    crunchUrls.map((_, idx) => (idx + 1) * 100),
    'variant positions match SAMPLE_URLS order',
  );
});

test('a missing recording can retry without repeating its warning until the next session', async t => {
  const engine = new AudioEngine();
  const warn = t.mock.method(console, 'warn', () => undefined);
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }));
  const load = () => engine.loadSamples({ names: ['glass_squeak'] });
  await load();
  await load();
  assert.equal(request.mock.callCount(), 2);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(engine.hasSample('glass_squeak'), false);
  engine.releaseGameplayBuffers();
  await load();
  assert.equal(warn.mock.callCount(), 2);
});

test('failed loads preserve procedural fallback and permit retry (including partial multi-variant retries)', async () => {
  const engine = new AudioEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  engine.renderSounds(['pistolShot']);
  const proceduralCount = engine.variantCount('pistolShot');
  assert.ok(proceduralCount > 1);

  // Total failure (rejected promise) keeps procedural fallback intact and allows retry.
  await engine.loadSamples({
    names: ['pistolShot'],
    fetchSample: async () => {
      throw new Error('network error');
    },
  });
  assert.equal(engine.hasSound('pistolShot'), true, 'procedural fallback remains playable');
  assert.equal(engine.hasSample('pistolShot'), false, 'failed sample is not marked loaded');
  assert.equal(engine.variantCount('pistolShot'), proceduralCount);

  const recorded = ctx.createBuffer(1, 77, ctx.sampleRate) as unknown as AudioBuffer;
  await engine.loadSamples({ names: ['pistolShot'], fetchSample: async () => recorded });
  assert.equal(engine.hasSample('pistolShot'), true);
  assert.equal(engine.variantCount('pistolShot'), 1);

  // Partial failure on a 3-variant bank caches succeeded URLs and retries only the failed URL in order.
  const zUrls: readonly string[] = SAMPLE_URLS.zombieVoice;
  const calls: string[] = [];
  let failMiddle = true;
  const fetchZombie = async (_n: string, url: string): Promise<AudioBuffer | null> => {
    calls.push(url);
    if (failMiddle && url === zUrls[1]) return null;
    const idx = zUrls.indexOf(url);
    return ctx.createBuffer(1, 50 + idx * 10, ctx.sampleRate) as unknown as AudioBuffer;
  };
  await engine.loadSamples({ names: ['zombieVoice'], fetchSample: fetchZombie });
  assert.equal(engine.hasSample('zombieVoice'), false, 'incomplete variant bank stays retryable');
  assert.equal(calls.length, 3);

  calls.length = 0;
  failMiddle = false;
  await engine.loadSamples({ names: ['zombieVoice'], fetchSample: fetchZombie });
  assert.deepEqual(calls, [zUrls[1]], 'retry fetches only the previously failed variant URL');
  assert.equal(engine.hasSample('zombieVoice'), true);
  const zBuffers = (engine as unknown as { buffers: Map<SoundName, AudioBuffer[]> }).buffers.get('zombieVoice')!;
  assert.deepEqual(zBuffers.map((b) => b.length), [50, 60, 70], 'full variant order restored after retry');
});

test('teardown during decode discards stale completions and never pollutes a later session', async () => {
  const engine = new AudioEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  const staleGate = deferred<AudioBuffer | null>();
  const freshGate = deferred<AudioBuffer | null>();

  const session1 = engine.loadSamples({ names: ['wingDeconSpray'], fetchSample: () => staleGate.promise });
  await Promise.resolve();

  // Session 1 tears down while decode is in flight.
  engine.releaseGameplayBuffers();

  // Session 2 begins loading the same sample.
  const session2 = engine.loadSamples({ names: ['wingDeconSpray'], fetchSample: () => freshGate.promise });
  await Promise.resolve();

  const staleBuf = ctx.createBuffer(1, 111, ctx.sampleRate) as unknown as AudioBuffer;
  const freshBuf = ctx.createBuffer(1, 222, ctx.sampleRate) as unknown as AudioBuffer;

  // Stale completion lands first — must NOT populate buffers or loadedSamples.
  staleGate.resolve(staleBuf);
  await session1;
  assert.equal(engine.hasSample('wingDeconSpray'), false, 'stale completion does not publish');
  assert.equal(engine.hasSound('wingDeconSpray'), false);

  // Fresh session completion publishes cleanly.
  freshGate.resolve(freshBuf);
  await session2;
  assert.equal(engine.hasSample('wingDeconSpray'), true);
  const internalBuffers = (engine as unknown as { buffers: Map<SoundName, AudioBuffer[]> }).buffers;
  assert.equal(internalBuffers.get('wingDeconSpray')![0], freshBuf);
});

test('overlapping UI and session ownership preserves UI buffers across gameplay teardown even mid-decode', async () => {
  const engine = new AudioEngine();
  const ctx = engine.ctx as unknown as FakeAudioContext;
  const uiGate = deferred<AudioBuffer | null>();
  const gameplayGate = deferred<AudioBuffer | null>();
  const fetchCounts = new Map<string, number>();

  const fetchSample = (name: string, url: string): Promise<AudioBuffer | null> => {
    fetchCounts.set(url, (fetchCounts.get(url) ?? 0) + 1);
    if (name === 'uiSelect') return uiGate.promise;
    if (name === 'wingDeconLock') return gameplayGate.promise;
    return Promise.resolve(ctx.createBuffer(1, 32, ctx.sampleRate) as unknown as AudioBuffer);
  };

  // Session starts loading both a UI sample and a gameplay sample, while UI concurrently requests uiSelect.
  const sessionLoad = engine.loadSamples({ names: ['uiSelect', 'wingDeconLock'], concurrency: 2, fetchSample });
  const uiLoad = engine.loadSamples({ names: ['uiSelect'], concurrency: 1, fetchSample });
  await Promise.resolve();

  // Gameplay teardown occurs while both decodes are still in flight.
  engine.releaseGameplayBuffers();

  const uiBuf = ctx.createBuffer(1, 90, ctx.sampleRate) as unknown as AudioBuffer;
  const gameplayBuf = ctx.createBuffer(1, 180, ctx.sampleRate) as unknown as AudioBuffer;
  uiGate.resolve(uiBuf);
  gameplayGate.resolve(gameplayBuf);
  await Promise.all([sessionLoad, uiLoad]);

  assert.equal(fetchCounts.get(SAMPLE_URLS.uiSelect), 1, 'overlapping session + UI requests coalesce to one fetch');
  assert.equal(engine.hasSample('uiSelect'), true, 'UI buffer survives mid-decode gameplay teardown');
  assert.equal(engine.hasSample('wingDeconLock'), false, 'gameplay buffer is discarded on teardown');

  // Calling releaseGameplayBuffers again still preserves the completed UI sample and its URL cache.
  engine.releaseGameplayBuffers();
  assert.equal(engine.hasSample('uiSelect'), true);
  let refetched = 0;
  await engine.loadSamples({
    names: ['uiSelect'],
    fetchSample: async () => {
      refetched++;
      return null;
    },
  });
  assert.equal(refetched, 0, 'preserved UI sample requires zero re-fetches');
});
