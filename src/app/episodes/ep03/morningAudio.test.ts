import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import type { VoiceOptions } from '../../../audio/engine.ts';
import { morningAudio } from './morningAudio.ts';

function harness(waiting: () => [number, number, number][] = () => [[-9, 33, -74]]) {
  const sources: { name: string; opts: VoiceOptions; stopped: boolean }[] = [];
  const start = (name: string, opts: VoiceOptions = {}) => {
    const source = { name, opts, stopped: false };
    sources.push(source);
    return { setGain() {}, stop() { source.stopped = true; } };
  };
  const visit = morningAudio({ play: start, loop: start, hasSample: () => true }, waiting);
  return { sources, visit };
}

test('a fresh morning has work sounds, attenuated during speech and retired with the workers', () => {
  const listener = new Vector3(43, 1.6, 5);
  const a = harness(), b = harness();
  a.visit.update(60, listener, 'desk', true, false, false);
  b.visit.update(60, listener, 'desk', true, true, false);
  assert.ok(a.sources.length > 0);
  assert.deepEqual(a.sources.map(s => s.name), b.sources.map(s => s.name));
  for (const [i, source] of a.sources.entries()) {
    assert.notEqual(source.name, 'officePhone');
    assert.ok(b.sources[i]!.opts.gain! < source.opts.gain!);
  }
  const count = a.sources.length;
  a.visit.update(60, listener, 'greeting', false, false, false);
  assert.equal(a.sources.length, count);
  assert.ok(a.sources.every(s => s.stopped));
  b.visit.reset();
  assert.ok(b.sources.every(s => s.stopped));
});

test('the rescue and departure cancel waiting sounds even on a direct jump', () => {
  const { sources, visit } = harness();
  const listener = new Vector3(-9, 33, -74);
  visit.update(60, listener, 'register', false, true, true);
  assert.equal(sources.length, 0);
  visit.update(60, listener, 'register', false, false, false);
  assert.ok(sources.length > 0);
  visit.update(60, listener, 'door', false, false, false);
  visit.update(60, listener, 'sign', false, false, false);
  assert.ok(sources.every(s => s.stopped));
});

test('registering the arrivals refreshes the waiting positions after collecting the list', () => {
  let x = -10;
  const { visit, sources } = harness(() => [[x, 33, -74]]);
  const listener = new Vector3(-9, 33, -74);
  visit.update(60, listener, 'list', false, false, false);
  const first = sources.filter(s => s.opts.position?.x === x);
  assert.ok(first.length > 0);
  x = -7;
  visit.update(60, listener, 'register', false, false, false);
  assert.ok(first.every(s => s.stopped));
  assert.ok(sources.some(s => s.opts.position?.x === x && !s.stopped));
});

test('interrupted travel stops once and a restore never restarts the motor by itself', () => {
  const { visit, sources } = harness();
  visit.travel(false);
  visit.travel(false);
  assert.equal(sources.length, 1);
  visit.reset();
  visit.update(1, new Vector3(-4, 33, -9), 'garden', false, false, false);
  assert.equal(sources.length, 1);
  assert.ok(sources[0]!.stopped);
  visit.travel(true);
  assert.ok(sources[1]!.opts.position);
  visit.stopLift();
  assert.ok(sources[1]!.stopped);
});
