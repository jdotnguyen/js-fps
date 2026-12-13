import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRelayBuoyScene } from './relayBuoyScene.ts';

test('closing Relay credits frees the audio chain after the scheduled fade', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(new ArrayBuffer(1)));
  const stops: number[] = [];
  const freed: string[] = [];
  const node = (name: string) => ({ connect() {}, disconnect: () => freed.push(name) });
  const source = { ...node('source'), start() {}, stop: (at: number) => stops.push(at), onended: null as (() => void) | null };
  const gain = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} };
  const ctx = {
    currentTime: 4,
    decodeAudioData: async () => ({}),
    createBufferSource: () => source,
    createBiquadFilter: () => ({ ...node('filter'), frequency: {} }),
    createGain: () => ({ ...node('gain'), gain }),
  };
  const scene = createRelayBuoyScene({
    parent: {} as HTMLElement, baseUrl: '/', reducedMotion: () => false,
    audio: { ctx: ctx as unknown as AudioContext, out: {} as AudioNode },
  });
  await scene.prepare();
  scene.carry!.start(0);
  scene.carry!.fadeOut(2);
  scene.dispose();
  assert.deepEqual(stops, [ctx.currentTime + 2], 'disposal does not issue an immediate stop');
  assert.deepEqual(freed, []);
  source.onended!();
  assert.deepEqual(freed.sort(), ['filter', 'gain', 'source']);
});
