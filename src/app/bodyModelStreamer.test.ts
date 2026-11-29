import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BodyModelState } from '../actors/bodyModelLibrary.ts';
import { BodyModelStreamer, type StreamerLibrary } from './bodyModelStreamer.ts';

/** A library whose loads finish when the test says so. */
class FakeLibrary implements StreamerLibrary {
  states = new Map<string, BodyModelState>();
  loads: string[] = [];
  releases: string[] = [];
  private waits = new Map<string, () => void>();
  /** A prepare waiting on the gate, as BodyModelLibrary does with `yieldTo`. */
  gate: (() => Promise<void>) | null = null;
  prepared: string[] = [];

  state(id: string): BodyModelState {
    return this.states.get(id) ?? 'absent';
  }
  ensure(id: string): Promise<void> {
    if (this.state(id) !== 'absent') return Promise.resolve();
    this.states.set(id, 'loading');
    this.loads.push(id);
    return new Promise<void>((resolve) => {
      this.waits.set(id, async () => {
        if (this.gate) await this.gate();
        if (this.state(id) !== 'loading') return resolve();
        this.prepared.push(id);
        this.states.set(id, 'ready');
        resolve();
      });
    });
  }
  release(id: string): void {
    this.releases.push(id);
    this.states.set(id, 'absent');
  }
  /** The fetch of `id` finished. */
  fetched(id: string): void {
    this.waits.get(id)?.();
    this.waits.delete(id);
  }
}

const flush = (): Promise<void> => new Promise((r) => setImmediate(r));

function rig(opts: { warmSteps?: number } = {}) {
  const lib = new FakeLibrary();
  const want = new Set<string>();
  const pinned = new Set<string>();
  const steps: string[] = [];
  const ready: string[] = [];
  const dropped: string[] = [];
  const streamer = new BodyModelStreamer({
    library: lib,
    streamed: ['heins', 'office1', 'hale'],
    inRange: (out) => {
      for (const m of want) out.add(m);
      return out;
    },
    pinned: (id) => pinned.has(id),
    warm: function* (id) {
      for (let i = 0; i < (opts.warmSteps ?? 2); i++) {
        steps.push(`${id}:${i}`);
        yield;
      }
    },
    drop: (id) => dropped.push(id),
    onReady: (id) => ready.push(id),
  });
  return { lib, want, pinned, steps, ready, dropped, streamer };
}

test('body model streamer: a model loads as it comes into range, and is ready after its warm steps', async () => {
  const r = rig();
  r.streamer.tick(0.016);
  assert.deepEqual(r.lib.loads, []);
  r.want.add('heins');
  r.streamer.roomChanged();
  r.streamer.tick(0.016);
  assert.deepEqual(r.lib.loads, ['heins'], 'a room change checks at once');
  assert.equal(r.streamer.isReady('heins'), false);
  assert.equal(r.streamer.isReady('bram'), true, 'a resident model is always ready');
  r.lib.fetched('heins');
  await flush();
  assert.equal(r.lib.state('heins'), 'ready');
  assert.equal(r.streamer.isReady('heins'), false, 'prepared but not warmed');
  for (let i = 0; i < 3; i++) r.streamer.tick(0.016);
  assert.deepEqual(r.steps, ['heins:0', 'heins:1']);
  assert.deepEqual(r.ready, ['heins']);
  assert.equal(r.streamer.isReady('heins'), true);
});

test('body model streamer: the range is checked every half second without a room change', () => {
  const r = rig();
  r.streamer.tick(0.016);
  r.want.add('office1');
  r.streamer.tick(0.2);
  assert.deepEqual(r.lib.loads, []);
  r.streamer.tick(0.31);
  assert.deepEqual(r.lib.loads, ['office1']);
});

async function loaded(r: ReturnType<typeof rig>, id: string): Promise<void> {
  r.want.add(id);
  r.streamer.roomChanged();
  r.streamer.tick(0.016);
  r.lib.fetched(id);
  await flush();
  for (let i = 0; i < 4; i++) r.streamer.tick(0.016);
  assert.equal(r.streamer.isReady(id), true);
}

test('body model streamer: stepping back into range within 30 s releases and reloads nothing', async () => {
  const r = rig();
  await loaded(r, 'heins');
  r.want.delete('heins');
  r.streamer.roomChanged();
  for (let t = 0; t < 25; t += 0.5) r.streamer.tick(0.5);
  r.want.add('heins');
  r.streamer.roomChanged();
  r.streamer.tick(0.016);
  for (let t = 0; t < 40; t += 0.5) r.streamer.tick(0.5);
  assert.deepEqual(r.lib.releases, []);
  assert.deepEqual(r.lib.loads, ['heins']);
  assert.equal(r.streamer.isReady('heins'), true);
});

test('body model streamer: a model out of range for 30 s is released, its bodies dropped first', async () => {
  const r = rig();
  await loaded(r, 'heins');
  r.want.delete('heins');
  r.streamer.roomChanged();
  r.streamer.tick(0.016);
  for (let t = 0; t < 29; t += 0.5) r.streamer.tick(0.5);
  assert.deepEqual(r.lib.releases, []);
  for (let t = 0; t < 2; t += 0.5) r.streamer.tick(0.5);
  assert.deepEqual(r.dropped, ['heins']);
  assert.deepEqual(r.lib.releases, ['heins']);
  assert.equal(r.streamer.isReady('heins'), false);
  // In range again: it loads again.
  await loaded(r, 'heins');
  assert.deepEqual(r.lib.loads, ['heins', 'heins']);
});

test('body model streamer: a pinned model is never released', async () => {
  const r = rig();
  await loaded(r, 'office1');
  r.pinned.add('office1');
  r.want.delete('office1');
  for (let t = 0; t < 120; t += 0.5) r.streamer.tick(0.5);
  assert.deepEqual(r.lib.releases, []);
  r.pinned.delete('office1');
  r.streamer.tick(0.5);
  assert.deepEqual(r.lib.releases, ['office1']);
});

test('body model streamer: at most one heavy step per tick', async () => {
  const r = rig({ warmSteps: 3 });
  r.lib.gate = r.streamer.gate;
  for (const id of ['heins', 'office1', 'hale']) r.want.add(id);
  r.streamer.tick(0.016);
  assert.deepEqual(r.lib.loads, ['heins', 'office1', 'hale']);
  for (const id of ['heins', 'office1', 'hale']) r.lib.fetched(id);
  await flush();
  assert.deepEqual(r.lib.prepared, [], 'the prepares wait for a frame each');
  const perTick: number[] = [];
  for (let i = 0; i < 20; i++) {
    const before = r.lib.prepared.length + r.steps.length;
    r.streamer.tick(0.016);
    await flush();
    perTick.push(r.lib.prepared.length + r.steps.length - before);
  }
  assert.equal(r.lib.prepared.length, 3);
  assert.equal(r.steps.length, 9);
  assert.ok(perTick.every((n) => n <= 1), `one step per tick: ${perTick.join(',')}`);
  assert.deepEqual(r.ready.sort(), ['hale', 'heins', 'office1']);
});

test('body model streamer: a failed model counts as ready, so nothing waits for it', () => {
  const r = rig();
  r.lib.states.set('hale', 'failed');
  assert.equal(r.streamer.isReady('hale'), true);
});

test('body model streamer: a load that leaves range while loading is dropped after 30 s', async () => {
  const r = rig();
  r.want.add('hale');
  r.streamer.tick(0.016);
  r.want.delete('hale');
  for (let t = 0; t < 31; t += 0.5) r.streamer.tick(0.5);
  assert.deepEqual(r.lib.releases, ['hale']);
  r.lib.fetched('hale');
  await flush();
  r.streamer.tick(0.016);
  assert.equal(r.lib.state('hale'), 'absent');
  assert.deepEqual(r.steps, []);
});
