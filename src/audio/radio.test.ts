import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Rng } from '../core/rng.ts';
import * as THREE from 'three';
import { RADIO_FX, RADIO_REACH, RADIO_TRACKS, RadioPlayer, crackleBuffer, radioReach, saturationCurve, startOfficeRadio } from './radio.ts';
import type { AudioEngine } from './engine.ts';
import { FakeAudioContext, FakeNode, FakeSource, installFakeWebAudio, reaches } from './testing/fakeWebAudio.ts';
import { readLevel } from '../data/levels/readLevel.ts';

test('the saturation curve is odd, monotonic and hits +/-1 at the ends', () => {
  const c = saturationCurve(2.2, 1025);
  assert.ok(Math.abs(c[0]! + 1) < 1e-6 && Math.abs(c[1024]! - 1) < 1e-6);
  assert.ok(Math.abs(c[512]!) < 1e-6);
  for (let i = 1; i < c.length; i++) assert.ok(c[i]! >= c[i - 1]!);
});

test('crackle is sparse, quiet and deterministic per seed', () => {
  const a = crackleBuffer(8000, 9, new Rng('x'));
  const b = crackleBuffer(8000, 9, new Rng('x'));
  assert.deepEqual(a, b);
  const busy = a.filter((v) => Math.abs(v) > 1e-4).length / a.length;
  assert.ok(busy < 0.02, `crackle fills ${(busy * 100).toFixed(2)} % of samples`);
  const peak = a.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  assert.ok(peak < 0.5 && peak > 0.005, `peak ${peak}`);
});

test('every radio track file exists', () => {
  for (const [id, url] of Object.entries(RADIO_TRACKS)) {
    assert.ok(existsSync(new URL(`../../public/${url}`, import.meta.url)), `${id}: ${url}`);
  }
});

test('the radio fills the Commons kitchen and is silent well before the R07 to R09 door', () => {
  assert.ok(RADIO_REACH.fadeFrom >= 20 && RADIO_REACH.silentAt <= 25);
  const level = readLevel('slice01') as { rooms: Array<{ id: string; anchors?: Array<{ id: string; pos: number[] }> }> };
  const commons = level.rooms.find((r) => r.id === 'R02')!;
  const [rx, ry, rz] = commons.anchors!.find((a) => a.id === 'radio')!.pos as [number, number, number];
  const from = (x: number, z: number): number => radioReach(Math.hypot(x - rx, 1.6 - ry, z - rz));
  assert.equal(from(25.6, 13.4), 1, 'at the kitchen stand');
  assert.equal(from(6, 44), 0, 'at the R07 to R09 door');
  assert.equal(radioReach(RADIO_REACH.silentAt), 0);
  assert.ok(radioReach(22.5) > 0 && radioReach(22.5) < 1, 'fades, no hard edge');
});

// ---------------------------------------------------------------- one sound for every radio (ep02-ending-and-credits D5)

/** The radio chain's own nodes, as a comparable description: filters by type, frequency and Q, gains, the shaper. */
function signature(nodes: readonly FakeNode[]): string[] {
  return nodes.map((n) => {
    const o = n as unknown as { type?: string; frequency?: { value: number }; Q?: { value: number }; gain?: { value: number }; delayTime?: { value: number }; loop?: boolean; curve?: Float32Array | null };
    if (n.kind === 'biquad') return `biquad ${o.type} ${o.frequency!.value} Q${o.Q!.value} ${o.gain!.value}`;
    if (n.kind === 'gain') return `gain ${o.gain!.value}`;
    if (n.kind === 'delay') return `delay ${o.delayTime!.value}`;
    if (n.kind === 'waveshaper') return `shaper ${o.curve?.length ?? 0}`;
    if (n.kind === 'source') return `source${o.frequency ? ` lfo ${o.frequency.value}` : ''}${o.loop ? ' loop' : ''}`;
    return n.kind;
  });
}

test('the office radio is the in-world radio with no panner: the same RADIO_FX chain, looping', async (t) => {
  const uninstall = installFakeWebAudio();
  t.after(uninstall);
  const ctx = new FakeAudioContext();
  const track = ctx.createBuffer(2, 8000 * 64, 8000) as unknown as AudioBuffer;
  const music = new FakeNode(ctx, 'music bus');
  const ambience = new FakeNode(ctx, 'ambience bus');

  // The in-world radio, played the way RadioPlayer does once its track is decoded.
  const engine = { ctx, buses: { ambience }, watchListener: () => () => undefined } as unknown as AudioEngine;
  const player = new RadioPlayer(engine);
  const before = ctx.nodes.length;
  const stopWorld = (player as unknown as { start: (b: AudioBuffer, at: THREE.Vector3 | null, gain: number) => () => void }).start(track, new THREE.Vector3(1, 1, 1), 1);
  const world = ctx.nodes.slice(before);
  const panner = world.find((n) => n.kind === 'panner');
  assert.ok(panner, 'the in-world radio sits at its place');

  const mark = ctx.nodes.length;
  const office = startOfficeRadio(ctx as unknown as BaseAudioContext, music as unknown as AudioNode, track, { level: 0.12, fadeIn: 0.5 });
  const room = ctx.nodes.slice(mark);
  assert.equal(room.filter((n) => n.kind === 'panner').length, 0, 'no panner: the credits are not in a place');

  // The in-world radio adds its panner and reach gain after the chain; the office radio its level gain.
  const chainOf = (nodes: readonly FakeNode[], extra: number): string[] => signature(nodes).slice(0, nodes.length - extra);
  assert.deepEqual(chainOf(room, 1), chainOf(world, 2), 'the same nodes in the same order');
  for (const f of [RADIO_FX.highpass, RADIO_FX.lowpass, RADIO_FX.peakHz, RADIO_FX.postLowpass]) {
    assert.ok(signature(room).some((s) => s.startsWith('biquad') && s.includes(` ${f} `)), `a filter at ${f} Hz`);
  }
  assert.ok(signature(room).includes(`gain ${RADIO_FX.outGain}`));
  const track0 = room.find((n) => n instanceof FakeSource && (n as unknown as { buffer: unknown }).buffer === track) as FakeSource;
  assert.ok(track0.loop, 'the track loops with no gap');
  assert.deepEqual(track0.started, [0, 0], 'from the top, at once');
  const level = room.at(-1)!;
  assert.ok(reaches(level, music), 'into the music bus');
  assert.ok(!reaches(level, ambience));
  assert.equal((level as unknown as { gain: { value: number } }).gain.value, 0.12, 'at its one faint level once faded in');

  t.mock.timers.enable({ apis: ['setTimeout'] });
  office.fadeOut(3);
  assert.equal((level as unknown as { gain: { value: number } }).gain.value, 0);
  assert.equal(track0.stopAt, null, 'still sounding while it fades');
  t.mock.timers.tick(3100);
  assert.notEqual(track0.stopAt, null, 'stopped once faded');
  assert.equal(level.outputs.size, 0, 'and disconnected');
  office.stop();
  stopWorld();
});
