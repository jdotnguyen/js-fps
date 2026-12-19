import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AudioEngine, HOLD_SUSPEND_MS } from '../audio/engine.ts';
import { FakePanner, installFakeWebAudio, reaches, type FakeAudioContext, type FakeNode, type FakeSource } from '../audio/testing/fakeWebAudio.ts';
import { EventBus } from '../core/events.ts';
import { DialogueLibrary } from './library.ts';
import { SpeechManager } from './speech.ts';
import { WebAudioVoicePlayer } from './voicePlayer.ts';

test('a queued PA resolves its grille once at audible start while local voices track their speakers', t => {
  t.after(installFakeWebAudio());
  const audio = new AudioEngine();
  const ctx = audio.ctx as unknown as FakeAudioContext;
  const wet = audio.voiceReverbIn as unknown as FakeNode;
  const dry = audio.buses.voice as unknown as FakeNode;
  const speakers = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
  const lines = ['local', 'pa', 'radio'].map(channel => ({
    id: channel, channel, speaker: channel === 'pa' ? 'pa' : 'engineer', priority: 'story',
    emote: 'neutral', audio: null, choices: [], minDuration: 0, text: 'Testing.',
  }));
  const library = new DialogueLibrary(speakers, { test: { chapter: 'test', lines } });
  const player = new WebAudioVoicePlayer({ ctx: audio.ctx, master: audio.buses.voice, reverbIn: audio.voiceReverbIn });
  const speech = new SpeechManager(new EventBus(), library, player);
  const panners = () => ctx.nodes.filter(n => n instanceof FakePanner);
  let x = 1;
  const at = () => ({ x, y: 2.3, z: 3 });
  speech.say('local', { at });
  let reads = 0;
  speech.say('pa', { at: () => { reads++; return at(); } });
  assert.equal(reads, 0);
  x = 4;
  speech.update(0.2);
  assert.equal(panners()[0]!.positionX.value, 4);
  speech.update(2);
  speech.update(0.3);
  const grille = panners()[1]!;
  assert.equal(grille.positionX.value, 4);
  x = 20;
  speech.update(0.2);
  assert.equal(reads, 1);
  assert.equal(grille.positionX.value, 4);
  assert.ok(reaches(grille, dry) && reaches(grille, wet));
  speech.stopAll();
  const beforeRadio = ctx.nodes.length;
  speech.say('radio', { at });
  speech.update(0.3);
  const radio = ctx.nodes.slice(beforeRadio).find(n => n.kind === 'source')!;
  assert.ok(reaches(radio, dry));
  assert.equal(reaches(radio, wet), false);
  assert.equal(panners().length, 2);
  speech.stopAll();
  const beforeMissing = ctx.nodes.length;
  const missing = speech.say('pa', { at: () => null });
  speech.update(0.3);
  assert.equal(speech.speaking()?.id, missing.id);
  assert.equal(ctx.nodes.length, beforeMissing, 'missing fixture keeps the subtitle without a centred audio source');
});

// voice-playback "Announcement aboard the train" (fix-r13d-r16-finale).
test('a following PA travels with the listener, across a jump, while a wall PA stays on its grille', t => {
  t.after(installFakeWebAudio());
  const audio = new AudioEngine();
  const ctx = audio.ctx as unknown as FakeAudioContext;
  const speakers = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
  // Two speakers, so the overlapping line does not cut the first one off.
  const lines = [['aboard', 'pa'], ['wall', 'engineer']].map(([id, speaker]) => ({
    id, channel: 'pa', speaker, priority: 'story', emote: 'neutral', audio: null, choices: [], minDuration: 4, text: 'Testing.',
  }));
  const library = new DialogueLibrary(speakers, { test: { chapter: 'test', lines } });
  const player = new WebAudioVoicePlayer({ ctx: audio.ctx, master: audio.buses.voice, reverbIn: audio.voiceReverbIn });
  const speech = new SpeechManager(new EventBus(), library, player);
  const listener = { x: 128, y: 2.4, z: 40 };
  const at = () => ({ ...listener });
  speech.say('aboard', { at, follow: true });
  speech.say('wall', { at, overlap: true });
  speech.update(0.1);
  const [aboard, wall] = ctx.nodes.filter(n => n instanceof FakePanner);
  Object.assign(listener, { x: 88, z: 20 });
  speech.update(0.1);
  assert.deepEqual([aboard!.positionX.value, aboard!.positionZ.value], [88, 20], 'overhead after the jump');
  assert.deepEqual([wall!.positionX.value, wall!.positionZ.value], [128, 40], 'the grille does not move');
  speech.stopAll();
});

test('WebAudioVoicePlayer.loadLines prioritizes matching lines, caps concurrency, and stops on dispose', async (t) => {
  t.after(installFakeWebAudio());
  const audio = new AudioEngine();
  const ctx = audio.ctx as unknown as FakeAudioContext;
  (ctx as unknown as { decodeAudioData: (buf: ArrayBuffer) => Promise<AudioBuffer> }).decodeAudioData = async () =>
    ctx.createBuffer(1, 32, ctx.sampleRate) as unknown as AudioBuffer;

  const order: string[] = [];
  let active = 0;
  let maxActive = 0;
  const origFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = origFetch;
  });
  globalThis.fetch = (async (url: string | URL | Request) => {
    active++;
    maxActive = Math.max(maxActive, active);
    order.push(String(url));
    await Promise.resolve();
    active--;
    return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) } as Response;
  }) as typeof fetch;

  const player = new WebAudioVoicePlayer({ ctx: audio.ctx, master: audio.buses.voice, reverbIn: audio.voiceReverbIn }, { baseUrl: '/' });
  const lines = [
    { id: 'late_01', channel: 'local' as const, speaker: 'engineer', priority: 'story' as const, emote: 'neutral' as const, audio: 'assets/vo/late_01.mp3', choices: [], minDuration: 0, text: 'Late.' },
    { id: 'intro_01', channel: 'local' as const, speaker: 'engineer', priority: 'story' as const, emote: 'neutral' as const, audio: 'assets/vo/intro_01.mp3', choices: [], minDuration: 0, text: 'Intro.' },
    { id: 'intro_02', channel: 'local' as const, speaker: 'engineer', priority: 'story' as const, emote: 'neutral' as const, audio: 'assets/vo/intro_02.mp3', choices: [], minDuration: 0, text: 'Intro 2.' },
  ];

  const count = await player.loadLines(lines, { concurrency: 1, idle: true, priority: (l) => l.id.startsWith('intro_') });
  assert.equal(count, 3);
  assert.equal(maxActive, 1);
  assert.deepEqual(order, ['/assets/vo/intro_01.mp3', '/assets/vo/intro_02.mp3', '/assets/vo/late_01.mp3']);
  assert.ok(player.hasRecorded(lines[1]!));

  player.dispose();
  assert.equal(player.hasRecorded(lines[1]!), false, 'dispose releases recorded VO buffers');
});

// game-pause: a voice line holds with the engine, stops at once when asked while held, and is dropped with the moment.
const CHIMED = 'assets/vo/chimed.mp3';

function holdRig(t: TestContext) {
  t.after(installFakeWebAudio());
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const audio = new AudioEngine();
  const ctx = audio.ctx as unknown as FakeAudioContext;
  const player = new WebAudioVoicePlayer({ ctx: audio.ctx, master: audio.buses.voice, reverbIn: audio.voiceReverbIn, hold: audio });
  (player as unknown as { recorded: Map<string, unknown> }).recorded.set(CHIMED, ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate));
  const speakers = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
  const line = (id: string, channel: string, extra: object = {}) => ({
    id, channel, speaker: channel === 'pa' ? 'pa' : 'engineer', priority: 'story', emote: 'neutral', audio: null, choices: [], minDuration: 0, text: 'Testing.', ...extra,
  });
  const library = new DialogueLibrary(speakers, { test: { chapter: 'test', lines: [line('radio', 'radio'), line('pa', 'pa', { audio: CHIMED, paChime: true })] } });
  /** Play a line and return its playback with the sources it started. */
  const play = (id: string) => {
    const made = ctx.nodes.length;
    const l = library.line(id);
    const playback = player.play({ line: l, profile: library.speaker(l.speaker), at: () => ({ x: 1, y: 2, z: 3 }), babble: false });
    const sources = ctx.nodes.slice(made).filter((n) => n.kind === 'source') as FakeSource[];
    return { playback, sources };
  };
  const heard = (n: FakeNode) => reaches(n, audio.ctx.destination as unknown as FakeNode);
  const hold = (): void => {
    audio.setHeld(true);
    t.mock.timers.tick(HOLD_SUSPEND_MS);
  };
  return { audio, ctx, play, heard, hold, player, library };
}

test('a radio excerpt reuses the decoded take and can be stopped without starting a new line', t => {
  const { ctx, player, library, heard } = holdRig(t);
  const line = { ...library.line('radio'), audio: CHIMED };
  assert.equal(player.radioExcerpt(line, 0.9, 0.2), undefined);
  const before = ctx.nodes.length;
  const stop = player.radioExcerpt(line, 0.4, 0.25);
  assert.ok(stop);
  const sources = ctx.nodes.slice(before).filter(n => n.kind === 'source') as FakeSource[];
  assert.equal(sources.length, 1);
  const source = sources[0]!;
  assert.equal(source.buffer, player.recordedBuffer(CHIMED));
  assert.deepEqual(source.started, [ctx.currentTime, 0.4, 0.25]);
  assert.ok(heard(source));
  stop();
  source.settle();
  assert.ok(!heard(source));
  player.dispose();
  assert.equal(player.radioExcerpt(line, 0, 0.1), undefined);
});

test('a radio line stopped while held goes at once: voice, static and squelch, with no closing squelch', (t) => {
  const { ctx, play, heard, hold } = holdRig(t);
  const { playback, sources } = play('radio');
  assert.equal(sources.length, 3, 'opening squelch, static bed and voice');
  assert.ok(sources.every(heard));
  hold();
  const before = ctx.nodes.length;
  playback.stop(true);
  assert.deepEqual(sources.map(heard), [false, false, false]);
  assert.equal(ctx.nodes.length, before);
});

test('a PA line stopped while held goes at once, chime included', (t) => {
  const { play, heard, hold } = holdRig(t);
  const { playback, sources } = play('pa');
  assert.equal(sources.length, 2, 'chime and voice');
  assert.ok(sources.every(heard));
  hold();
  playback.stop(true);
  assert.deepEqual(sources.map(heard), [false, false]);
});

test('a line stopped in play still fades, and what is left of it is dropped with a held moment', (t) => {
  const { audio, play, heard, hold } = holdRig(t);
  const { playback, sources } = play('radio');
  playback.stop(false);
  assert.ok(sources.every(heard), 'the fade is heard');
  hold();
  audio.discardHeld();
  assert.deepEqual(sources.map(heard), [false, false, false]);
});

test('a held line that is never stopped stays connected, to carry on at release', (t) => {
  const { play, heard, hold } = holdRig(t);
  const { sources } = play('radio');
  hold();
  assert.ok(sources.every(heard));
});

test('local voices use equalpower panning with 4 m full-clarity radius and 0.6 rolloff (voice-playback: Local channel)', (t) => {
  t.after(installFakeWebAudio());
  const audio = new AudioEngine();
  const ctx = audio.ctx as unknown as FakeAudioContext;
  const speakers = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
  const lines = [
    { id: 'loc', channel: 'local', speaker: 'engineer', priority: 'story', emote: 'neutral', audio: null, choices: [], minDuration: 0, text: 'Behind you.' },
    { id: 'pa_line', channel: 'pa', speaker: 'pa', priority: 'story', emote: 'neutral', audio: null, choices: [], minDuration: 0, text: 'Notice.' },
  ];
  const library = new DialogueLibrary(speakers, { test: { chapter: 'test', lines } });
  const player = new WebAudioVoicePlayer({ ctx: audio.ctx, master: audio.buses.voice, reverbIn: audio.voiceReverbIn });
  player.play({ line: library.line('loc'), profile: library.speaker('engineer'), at: () => ({ x: 0, y: 1.7, z: 1 }), babble: false });
  player.play({ line: library.line('pa_line'), profile: library.speaker('pa'), at: () => ({ x: 4, y: 2.5, z: 0 }), babble: false });
  const [localPanner, paPanner] = ctx.nodes.filter((n) => n instanceof FakePanner);
  assert.equal(localPanner!.panningModel, 'equalpower');
  assert.equal(localPanner!.distanceModel, 'inverse');
  assert.equal(localPanner!.refDistance, 4);
  assert.equal(localPanner!.rolloffFactor, 0.6);
  assert.equal(paPanner!.panningModel, 'HRTF');
  assert.equal(paPanner!.refDistance, 3);
  assert.equal(paPanner!.rolloffFactor, 1);
});

// ep02-security-room-hails D10: a radio key-up, the squelch and the static with no voice.
test('a key-up is an opening squelch, static for its length and a closing squelch, with no voice, at the level it is given', (t) => {
  t.after(installFakeWebAudio());
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const audio = new AudioEngine();
  const ctx = audio.ctx as unknown as FakeAudioContext;
  const player = new WebAudioVoicePlayer({ ctx: audio.ctx, master: audio.buses.voice });
  const made = ctx.nodes.length;
  const playback = player.keyUp(0.6, 0.5);
  const fresh = ctx.nodes.slice(made);
  const sources = fresh.filter((n) => n.kind === 'source') as FakeSource[];
  assert.equal(sources.length, 3, 'opening squelch, static bed and closing squelch: no voice');
  const heard = (n: FakeNode): boolean => reaches(n, audio.ctx.destination as unknown as FakeNode);
  assert.ok(sources.every(heard), 'all through the radio chain to the voice bus');
  const looped = sources.filter((s) => s.loop);
  assert.equal(looped.length, 1, 'one static bed');
  const [bed] = looped;
  const squelches = sources.filter((s) => !s.loop);
  assert.ok(Math.abs(squelches[0]!.started![0]! - bed!.started![0]!) < 1e-9, 'the opening squelch starts with the static');
  assert.ok(Math.abs(squelches[1]!.started![0]! - bed!.started![0]! - 0.6) < 1e-9, 'the closing squelch comes after the static, 0.6 s on');
  assert.ok(bed!.stopAt! > squelches[1]!.started![0]!, 'the static stops just after the closing squelch');
  assert.ok(Math.abs(playback.duration! - (0.6 + 0.16)) < 1e-9, 'its length with the closing squelch');
  assert.ok(fresh.some((n) => n.kind === 'gain' && (n as unknown as { gain: { value: number } }).gain.value === 0.3), 'the squelches at the level asked for (0.6 of 0.5)');
  playback.stop(true);
  assert.deepEqual(sources.map(heard), [false, false, false], 'stopped, nothing of it is left, the closing squelch not yet played included');
  playback.stop(true);
});

test('a handset line\'s voice, hiss and click all come out of the speaker in the room, never the player\'s own radio', (t) => {
  t.after(installFakeWebAudio());
  const audio = new AudioEngine();
  const ctx = audio.ctx as unknown as FakeAudioContext;
  const speakers = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
  const radio = { id: 'radio', channel: 'radio', speaker: 'engineer', priority: 'story', emote: 'neutral', audio: null, choices: [], minDuration: 0, text: 'Testing.' };
  const library = new DialogueLibrary(speakers, { test: { chapter: 'test', lines: [radio] } });
  const player = new WebAudioVoicePlayer({ ctx: audio.ctx, master: audio.buses.voice, reverbIn: audio.voiceReverbIn });
  const speech = new SpeechManager(new EventBus(), library, player);
  const before = ctx.nodes.length;
  speech.say('radio', { handset: 'handheld', at: () => ({ x: 1, y: 1.2, z: 3 }) });
  speech.update(0.3);
  const made = ctx.nodes.slice(before);
  const panner = made.find((n) => n instanceof FakePanner)!;
  const sources = made.filter((n) => n.kind === 'source');
  assert.equal(sources.length, 3, 'opening squelch, static bed and voice');
  assert.ok(sources.every((s) => reaches(s, panner)));
  assert.ok(reaches(panner, audio.buses.voice as unknown as FakeNode));
});
