/**
 * Episode 5's post-credits scene (kesslerCall.ts): the rules that keep Recovery's link and the Kessler channel apart,
 * the cold open's takes standing in for lines without one, and the mix freeing what it made.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeAudioContext, FakeSource, installFakeWebAudio, reaches, type FakeNode } from '../audio/testing/fakeWebAudio.ts';
import { readFileSync } from 'node:fs';
import { contentFile } from '../data/contentFolders.ts';
import type { TopsideCallScene } from '../data/types/cinematic.ts';
import { kesslerCallData, routeLines, startKesslerCallAudio } from './kesslerCall.ts';
import type { SceneClips } from './topsideCallAssets.ts';
import { timelineSchedule } from './topsideCallTimeline.ts';

after(installFakeWebAudio());

/** The shipped scene with its shots and phone changed by `edit`. */
function edited(edit: (scene: TopsideCallScene) => void): TopsideCallScene {
  const scene = structuredClone(kesslerCallData().data.scene) as TopsideCallScene;
  edit(scene);
  return scene;
}

const voicesOf = (): Map<string, string> => new Map([...kesslerCallData().data.lines].map(([id, l]) => [id, l.speaker]));
const seconds = (): number => 3;

test('Recovery is on the voice link, Evan and the masked voice on the Kessler channel, Topside in the room', () => {
  const { data, routes } = kesslerCallData();
  assert.equal(data.scene.phone.caller, 'evan_voice');
  for (const [id, line] of data.lines) {
    const want = line.speaker === 'meridian_recovery' ? 'link' : line.speaker === 'topside' ? 'room' : 'channel';
    assert.equal(routes.get(id), want, id);
  }
  assert.equal(routes.get('sl_tokyo_05'), 'channel');
  assert.equal(routes.get('sl_tokyo_07'), 'channel');
});

test('the Kessler channel\'s caller cannot be Recovery, and Recovery finishes before it rings', () => {
  assert.throws(() => routeLines(edited((s) => (s.phone.caller = 'meridian_recovery')), voicesOf(), seconds), /phone\.caller/);
  assert.throws(() => routeLines(edited((s) => (s.phone.caller = 'topside_voice')), voicesOf(), seconds), /phone\.caller/);
  // Recovery's second report pushed against the ring.
  const late = edited((s) => {
    const cue = s.shots.flatMap((shot) => shot.lines.map((l) => ({ shot, l }))).find(({ l }) => l.id === 'sl_tokyo_03')!;
    cue.l.at = s.phone.ring - cue.shot.start - 1;
  });
  assert.throws(() => routeLines(late, voicesOf(), seconds), /runs past the Kessler channel's ring/);
});

test('nothing is heard on the Kessler channel before it is answered, and its caller speaks first', () => {
  const early = edited((s) => (s.phone.answer = s.phone.ring + 0.1 + 20));
  assert.throws(() => routeLines(early, voicesOf(), seconds), /outside the call/);
  const voices = voicesOf();
  voices.set('sl_tokyo_05', 'topside_voice');
  assert.throws(() => routeLines(kesslerCallData().data.scene, voices, seconds), /first voice on the Kessler channel/);
});

test('the Tokyo lines reuse the cold open\'s takes; lines without any keep no recording, so their subtitles stay', () => {
  const chapter = JSON.parse(readFileSync(contentFile('dialogue', 'south_line.json'), 'utf8')) as { lines: Array<{ id: string; audio: string | string[] | null }> };
  const line = (id: string) => chapter.lines.find((l) => l.id === id)!;
  for (const l of chapter.lines) if (l.id.startsWith('sl_tokyo_')) l.audio = null;
  line('sl_opening_07').audio = 'assets/vo/sl_opening_07.mp3';
  line('sl_opening_05').audio = null;
  const { voiceUrls, data } = kesslerCallData(chapter);
  assert.deepEqual([...voiceUrls], [['sl_tokyo_07', 'assets/vo/sl_opening_07.mp3']]);
  assert.ok(voiceUrls.size < data.lines.size, 'an unvoiced line keeps the subtitles on');
  // A take of its own wins over the cold open's.
  line('sl_tokyo_07').audio = 'assets/vo/sl_tokyo_07.mp3';
  assert.equal(kesslerCallData(chapter).voiceUrls.get('sl_tokyo_07'), 'assets/vo/sl_tokyo_07.mp3');
});

function mix() {
  const ctx = new FakeAudioContext();
  const buffer = (s: number) => ctx.createBuffer(1, Math.ceil(s * ctx.sampleRate), ctx.sampleRate) as unknown as AudioBuffer;
  const { data, routes } = kesslerCallData();
  const plan = timelineSchedule(data.scene);
  const lines = new Map(plan.lines.map(({ id }) => [id, buffer(2)]));
  const clips: SceneClips = { music: buffer(4), crowd: buffer(4), bassHit: buffer(3), buzz: buffer(1), speaker: buffer(0.2), hangUp: buffer(0.1), lines };
  const timers: Array<() => void> = [];
  const output = { ctx: ctx as unknown as AudioContext, out: ctx.destination as unknown as AudioNode, volumes: { voice: 1, music: 1, sfx: 1 } };
  const sound = startKesslerCallAudio(output, clips, (_ms, fn) => void timers.push(fn), 0, plan, routes);
  const sourceOf = (id: string): FakeSource => ctx.nodes.find((n): n is FakeSource => n instanceof FakeSource && n.buffer === lines.get(id))!;
  const firstAfter = (id: string): FakeNode => [...sourceOf(id).outputs][0]!;
  return { ctx, plan, lines, sound, timers, sourceOf, firstAfter };
}

test('the two calls go through different chains out of the device; Topside is dry in the room', () => {
  const { ctx, lines, sourceOf, firstAfter } = mix();
  const link = firstAfter('sl_tokyo_01');
  const channel = firstAfter('sl_tokyo_05');
  assert.equal(link.kind, 'biquad');
  assert.equal(channel.kind, 'biquad');
  assert.ok(!reaches(link, channel) && !reaches(channel, link), 'the link and the channel are separate chains');
  assert.equal(firstAfter('sl_tokyo_03'), link);
  assert.equal(firstAfter('sl_tokyo_07'), channel, 'the masked voice comes back on the Kessler channel');
  assert.equal(firstAfter('sl_tokyo_06').kind, 'gain', 'Topside speaks in the room');
  for (const id of ['sl_tokyo_01', 'sl_tokyo_05', 'sl_tokyo_06', 'sl_tokyo_07']) {
    assert.ok(reaches(sourceOf(id), ctx.destination), `${id} is heard`);
    assert.equal(ctx.nodes.filter((n) => n instanceof FakeSource && n.buffer === lines.get(id)).length, 1, `${id} plays once`);
  }
});

test('a skip silences the room and both calls, and lets every node go', () => {
  const { ctx, sound, timers } = mix();
  sound.stop();
  const sources = ctx.nodes.filter((n): n is FakeSource => n instanceof FakeSource);
  assert.ok(sources.every((s) => s.stopAt !== null));
  for (const fn of timers.splice(0)) fn();
  assert.ok(ctx.nodes.every((n) => n.outputs.size === 0));
});

test('at the end the devices let go once the channel\'s carrier has stopped at the cut', () => {
  const { ctx, plan, sound, sourceOf } = mix();
  sound.end();
  const voice = sourceOf('sl_tokyo_05');
  assert.ok(voice.outputs.size > 0, 'still connected while the scene runs');
  ctx.advance(plan.bassHitAt + 1);
  assert.equal(voice.outputs.size, 0);
});
