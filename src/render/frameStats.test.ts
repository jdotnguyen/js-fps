import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FrameStats } from './frameStats.ts';

test('1% low is the slowest 1% of frames; frame rate is the mean (performance-overlay spec)', () => {
  const s = new FrameStats(600);
  for (let i = 0; i < 600; i++) s.push(i % 100 === 0 ? 50 : 1000 / 60);
  const r = s.read();
  assert.equal(r.count, 600);
  assert.ok(Math.abs(r.low1 - 20) < 1e-9, `1% low ${r.low1}`);
  assert.ok(r.fps > 57 && r.fps < 60, `fps ${r.fps}`);
});

test('the ring keeps only the most recent frames, and ignores bad intervals', () => {
  const s = new FrameStats(10);
  for (let i = 0; i < 10; i++) s.push(100);
  for (let i = 0; i < 10; i++) s.push(10);
  s.push(Number.NaN);
  s.push(-5);
  s.push(0);
  const r = s.read();
  assert.equal(r.count, 10);
  assert.equal(r.meanMs, 10);
  assert.equal(r.low1, 100, 'the old 100 ms frames are gone: 1000 / 10 ms');
});

test('an empty ring reads zero', () => {
  assert.deepEqual(new FrameStats(4).read(), { fps: 0, meanMs: 0, low1: 0, count: 0 });
});
