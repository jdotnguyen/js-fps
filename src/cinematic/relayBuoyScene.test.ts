import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRelayBuoyScene } from './relayBuoyScene.ts';

test('closing Relay credits frees both loops after the scheduled fade, even on a repeated start', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(new ArrayBuffer(1)));
  const stops: number[] = [];
  const freed: string[] = [];
  const node = (name: string) => ({ connect() {}, disconnect: () => freed.push(name) });
  const sources: Array<{ onended: (() => void) | null }> = [];
  const gain = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} };
  const ctx = {
    currentTime: 4,
    decodeAudioData: async () => ({ numberOfChannels: 1, sampleRate: 24000, getChannelData: () => new Float32Array(5) }),
    createBuffer: () => ({ copyToChannel() {} }),
    createBufferSource: () => {
      const src = { ...node('source'), start() {}, stop: (at: number) => stops.push(at), onended: null };
      sources.push(src);
      return src;
    },
    createBiquadFilter: () => ({ ...node('filter'), frequency: {} }),
    createGain: () => ({ ...node('gain'), gain }),
  };
  const scene = createRelayBuoyScene({
    parent: {} as HTMLElement, baseUrl: '/', reducedMotion: () => false,
    audio: { ctx: ctx as unknown as AudioContext, out: {} as AudioNode, voice: {} as AudioNode },
    subtitles: () => true,
  });
  await scene.prepare();
  scene.carry!.start(0);
  scene.carry!.start(0);
  scene.carry!.fadeOut(2);
  scene.dispose();
  assert.deepEqual(stops, [ctx.currentTime + 2, ctx.currentTime + 2], 'disposal does not issue an immediate stop');
  assert.deepEqual(freed, []);
  for (const src of sources) src.onended!();
  assert.deepEqual(freed.sort(), ['filter', 'filter', 'gain', 'gain', 'source', 'source']);
});

test('closing during the reply cancels the radio and clears its caption even with no water or ping', async t => {
  t.mock.method(globalThis, 'fetch', async (url: string) => url.endsWith('buoy_receipt_01.mp3')
    ? new Response(new ArrayBuffer(1)) : new Response(null, { status: 404 }));
  let removed = 0, stopped = 0, disconnected = 0, cancelled = 0;
  for (const [key, value] of Object.entries({
    document: { createElement: () => ({ appendChild() {}, remove() { removed++; } }) },
    requestAnimationFrame: (): number => 1, cancelAnimationFrame: (): void => { cancelled++; },
  })) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    });
    Object.defineProperty(globalThis, key, { configurable: true, value });
  }
  const node = { connect() {}, disconnect() { disconnected++; } };
  const ctx = {
    currentTime: 1, decodeAudioData: async () => ({ duration: 2 }),
    createBufferSource: () => ({ ...node, start() {}, stop() { stopped++; } }),
    createBiquadFilter: () => ({ ...node, frequency: {} }),
  };
  const scene = createRelayBuoyScene({
    parent: { appendChild() {} } as unknown as HTMLElement, baseUrl: '', reducedMotion: () => true, subtitles: () => true,
    audio: { ctx: ctx as unknown as AudioContext, out: {} as AudioNode, voice: {} as AudioNode },
  });
  const close = new AbortController();
  await scene.prepare();
  const playing = scene.afterCards!(close.signal);
  await new Promise<void>(resolve => setImmediate(resolve));
  close.abort();
  await playing;
  scene.dispose();
  assert.equal(stopped, 1);
  assert.equal(disconnected, 3);
  assert.equal(removed, 1);
  assert.equal(cancelled, 1);
});
