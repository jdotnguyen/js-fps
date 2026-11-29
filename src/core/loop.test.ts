import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Loop } from './loop.ts';

function counting(): { loop: Loop; updates: number[]; renders: number } {
  const state = { updates: [] as number[], renders: 0 };
  const loop = new Loop({ update: (dt) => state.updates.push(dt), render: () => void state.renders++ });
  return { loop, get updates() { return state.updates; }, get renders() { return state.renders; } };
}

test('runs fixed steps and carries the remainder', () => {
  const t = counting();
  assert.equal(t.loop.advance(1 / 60 + 0.001), 1);
  assert.equal(t.loop.advance(1 / 60 - 0.0005), 1);
  assert.ok(t.updates.every((dt) => dt === 1 / 60));
  assert.equal(t.renders, 2);
});

test('caps steps per frame and drops backlog', () => {
  const t = counting();
  assert.equal(t.loop.advance(0.25), 5);
  assert.equal(t.loop.advance(0), 0);
});

test('time scale 0 pauses the simulation but still renders', () => {
  const t = counting();
  t.loop.clock.scale = 0;
  assert.equal(t.loop.advance(0.1), 0);
  assert.equal(t.renders, 1);
});

/** Frames run in one second of display frames at `hz`, with the loop capped at `cap`. */
function framesRun(hz: number, cap: number): number {
  const loop = new Loop({ update: () => undefined, render: () => undefined }, undefined, undefined, () => cap);
  let n = 0;
  for (let i = 0; i < hz * 10; i++) if (loop.frameDue((i * 1000) / hz)) n++;
  return n / 10;
}

test('frame rate cap: off runs every display frame', () => {
  assert.equal(framesRun(144, 0), 144);
  assert.equal(framesRun(60, 0), 60);
});

test('frame rate cap: 60 and 30 hold their rate on displays they do and do not divide', () => {
  for (const hz of [60, 75, 120, 144, 165, 240]) {
    assert.ok(Math.abs(framesRun(hz, 60) - Math.min(60, hz)) <= 1, `60 on ${hz} Hz: ${framesRun(hz, 60)}`);
    assert.ok(Math.abs(framesRun(hz, 30) - 30) <= 1, `30 on ${hz} Hz: ${framesRun(hz, 30)}`);
  }
});

test('frame rate cap: a stall restarts the schedule instead of bursting to catch up', () => {
  const loop = new Loop({ update: () => undefined, render: () => undefined }, undefined, undefined, () => 30);
  assert.equal(loop.frameDue(0), true);
  assert.equal(loop.frameDue(500), true, 'after a half-second stall');
  assert.equal(loop.frameDue(507), false, 'no burst of make-up frames');
  assert.equal(loop.frameDue(534), true);
});
