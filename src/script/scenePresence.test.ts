import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventBus } from '../core/events.ts';
import { roomContains } from '../data/types/level.ts';
import { DialogueLibrary } from '../dialogue/library.ts';
import { SpeechManager, type VoicePlayer } from '../dialogue/speech.ts';
import type { SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags } from './types.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { contentFiles } from '../data/contentFolders.ts';

// scene-presence spec: a scene tied to a room ends for everyone when the player leaves it.

const speakers: unknown = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
const L = (id: string, speaker: string): Record<string, unknown> => ({
  id, speaker, text: 'One two three.', emote: 'neutral', channel: 'local', priority: 'story', audio: null, minDuration: 1, choices: [],
});
const library = new DialogueLibrary(speakers, {
  't.json': { chapter: 't', lines: [L('hale_1', 'director'), L('jay_1', 'player'), L('hale_2', 'director'), L('sung_1', 'crew_sung')] },
});

const SCENE = [
  { do: 'npcAnim', npc: 'hale', anim: 'talk_gesture', wait: false },
  { do: 'npcLookAt', npc: 'hale', target: 'player' },
  { do: 'say', line: 'hale_1' },
  { do: 'say', line: 'jay_1' },
  { do: 'say', line: 'hale_2' },
  { do: 'setFlag', flag: 'scene_finished', value: true },
];

function setup(def: Record<string, unknown> = {}) {
  const speechBus = new EventBus();
  const log: string[] = [];
  const subs = new Set<string>();
  const voice: VoicePlayer = { play: () => ({ stop: () => undefined }) };
  speechBus.on('speech:started', (e) => log.push(`start ${e.id}`));
  speechBus.on('speech:ended', (e) => log.push(`end ${e.id} ${e.reason}`));
  speechBus.on('subtitle:show', (e) => subs.add(e.id));
  speechBus.on('subtitle:hide', (e) => subs.delete(e.id));
  const speech = new SpeechManager(speechBus, library, voice);

  // `at` set: the player stands in that room (a scene bound to several rooms); otherwise `inside` answers for R14c.
  const state: { inside: boolean; at: string | null } = { inside: true, at: null };
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const ended: Array<{ id: string; cancelled: boolean }> = [];
  const released: string[][] = [];
  const events: SequenceHost['events'] = {
    on(name, fn) {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      set.add(fn);
      return () => set.delete(fn);
    },
    emit(name, payload) {
      for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
    },
  };
  events.on('sequence:ended', (p) => {
    const e = p as { id: string; cancelled: boolean };
    ended.push({ id: e.id, cancelled: e.cancelled });
  });
  const host: SequenceHost = {
    events,
    flags: {} as Flags,
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => log.push(`warn ${m}`),
    npc: () => undefined,
    say: (line, opts) => speech.say(line, opts),
    stopSpeech: () => speech.stopAll(),
    stopSceneSpeech: (id) => speech.stopChannels((c) => c === `seq:${id}` || c.startsWith(`seq:${id}:`), true),
    releaseNpcs: (ids) => void released.push([...ids]),
    inRoom: (who, room) => {
      assert.equal(who, 'player');
      if (state.at !== null) return room === state.at;
      assert.equal(room, 'R14c');
      return state.inside;
    },
  };
  const defs = validateSequences({ 'test.json': [{ id: 'scene', steps: SCENE, ...def }] });
  const m = new SequenceManager(host, defs);
  const tick = async (s: number): Promise<void> => {
    for (let t = 0; t < s - 1e-9; t += 0.05) {
      speech.update(0.05);
      m.update(0.05);
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  return { m, host, state, log, subs, ended, released, tick, fire: (name: string) => events.emit(name, {}) };
}

test('the room field validates: a level room id, nothing else', () => {
  assert.equal(validateSequences({ 'a.json': [{ id: 'a', room: 'R14c', steps: [] }] })[0]!.room, 'R14c');
  assert.equal(validateSequences({ 'a.json': [{ id: 'a', steps: [] }] })[0]!.room, undefined);
  assert.throws(() => validateSequences({ 'a.json': [{ id: 'a', room: 14, steps: [] }] }), /room/);
  assert.throws(() => validateSequences({ 'a.json': [{ id: 'a', room: 'R 14c!', steps: [] }] }), /room/);
});

test('the room field also takes a list of level room ids', () => {
  assert.deepEqual(validateSequences({ 'a.json': [{ id: 'a', room: ['R12a', 'R12b'], steps: [] }] })[0]!.room, ['R12a', 'R12b']);
  assert.throws(() => validateSequences({ 'a.json': [{ id: 'a', room: [], steps: [] }] }), /room/);
  assert.throws(() => validateSequences({ 'a.json': [{ id: 'a', room: ['R12a', 'R 12b!'], steps: [] }] }), /room/);
});

const TWO = { room: ['R12a', 'R12b'] };

test('runningIn names the rooms of the running scenes only', async () => {
  const { m, state, tick } = setup(TWO);
  state.at = 'R12a';
  assert.equal(m.runningIn('R12a'), false);
  m.start('scene');
  assert.deepEqual(['R12a', 'R12b', 'R02'].map((r) => m.runningIn(r)), [true, true, false]);
  await tick(12);
  assert.equal(m.runningIn('R12a'), false);
});

test('a scene bound to two rooms carries on while the player walks from one into the other', async () => {
  const { m, state, host, log, ended, tick } = setup(TWO);
  state.at = 'R12a';
  m.start('scene');
  await tick(0.5);
  state.at = 'R12b';
  await tick(12);
  assert.deepEqual(log.filter((l) => l.startsWith('start')), ['start hale_1', 'start jay_1', 'start hale_2']);
  assert.equal(host.flags['scene_finished'], true);
  assert.deepEqual(ended, [{ id: 'scene', cancelled: false }]);
});

test('a scene bound to two rooms ends when the player is in neither', async () => {
  const { m, state, log, ended, released, tick } = setup(TWO);
  state.at = 'R12b';
  m.start('scene');
  await tick(0.5);
  state.at = 'R12c';
  await tick(12);
  assert.ok(!log.includes('start jay_1'), 'Jay never says his line');
  assert.equal(m.isRunning('scene'), false);
  assert.deepEqual(ended, [{ id: 'scene', cancelled: true }]);
  assert.deepEqual(released, [['hale']]);
});

test('a scene bound to two rooms starts when the player is only in the second one', async () => {
  const { m, state, fire, tick } = setup({ ...TWO, once: true, trigger: { event: 'enter' } });
  state.at = 'R12c';
  fire('enter');
  assert.equal(m.isRunning('scene'), false);
  state.at = 'R12b';
  fire('enter');
  assert.equal(m.isRunning('scene'), true);
  await tick(0.1);
});

test('a scene with a room list warns at load for each id that is not a room of the level', () => {
  const warnings: string[] = [];
  const host: SequenceHost = {
    events: { on: () => () => undefined, emit: () => undefined },
    flags: {} as Flags,
    resolve: () => null,
    warn: (m) => warnings.push(m),
    hasRoom: (room) => room === 'R12a',
  };
  new SequenceManager(host, validateSequences({ 'a.json': [{ id: 'hall', room: ['R12a', 'R12x'], steps: [] }] }));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0]!, /"hall".*"R12x"/);
});

test('a room scene plays through while the player stays in its room', async () => {
  const { m, host, log, ended, tick } = setup({ room: 'R14c' });
  m.start('scene');
  await tick(12);
  assert.deepEqual(log.filter((l) => l.startsWith('start')), ['start hale_1', 'start jay_1', 'start hale_2']);
  assert.equal(host.flags['scene_finished'], true);
  assert.deepEqual(ended, [{ id: 'scene', cancelled: false }]);
});

test('leaving mid-line lets that line finish by itself, drops the rest, and ends the scene for everyone', async () => {
  const { m, state, log, subs, ended, released, tick } = setup({ room: 'R14c' });
  m.start('scene');
  await tick(0.5);
  assert.ok(subs.has('hale_1'));
  state.inside = false;
  await tick(0.05);
  assert.ok(!log.includes('end hale_1 stopped'), 'the line is not cut off');
  assert.ok(subs.has('hale_1'), 'its subtitle stays while it plays');
  await tick(12);
  assert.ok(log.includes('end hale_1 finished'), 'it ends on its own');
  assert.ok(!subs.has('hale_1'), 'and its subtitle hides then');
  assert.ok(!log.includes('start jay_1'), 'Jay never says his line');
  assert.ok(!log.includes('start hale_2'), 'Hale says nothing more');
  assert.equal(m.isRunning('scene'), false);
  assert.deepEqual(ended, [{ id: 'scene', cancelled: true }]);
  assert.deepEqual(released, [['hale']], 'the NPCs the scene directed are released');
});

test('leaving in the pause before Jay answers: he never says it, nobody continues', async () => {
  const { m, state, log, tick } = setup({ room: 'R14c' });
  m.start('scene');
  await tick(1.9);
  assert.ok(log.includes('end hale_1 finished'));
  state.inside = false;
  await tick(12);
  assert.ok(!log.includes('start jay_1'));
  assert.ok(!log.includes('start hale_2'));
});

test('a scene that names no room carries on when the player leaves, as before', async () => {
  const { m, state, log, tick } = setup();
  state.inside = false;
  m.start('scene');
  await tick(12);
  assert.deepEqual(log.filter((l) => l.startsWith('start')), ['start hale_1', 'start jay_1', 'start hale_2']);
});

test('other conversations are untouched when a room scene ends', async () => {
  const { m, host, state, log, tick } = setup({ room: 'R14c' });
  m.start('scene');
  host.say!('sung_1', { channel: 'seq:other' });
  await tick(0.3);
  state.inside = false;
  await tick(3);
  assert.ok(log.includes('end sung_1 finished'), 'the other scene finishes its line');
});

test('an event that reaches a room scene while the player is outside does not start it or spend its once', async () => {
  const { m, state, host, fire, tick } = setup({ room: 'R14c', once: true, trigger: { event: 'enter_office' } });
  state.inside = false;
  fire('enter_office');
  assert.equal(m.isRunning('scene'), false);
  assert.equal(host.flags['seq:scene'], undefined);
  state.inside = true;
  fire('enter_office');
  assert.equal(m.isRunning('scene'), true);
  await tick(0.1);
});

test('an ended room scene stays finished: coming back does not restart it', async () => {
  const { m, state, log, host, fire, tick } = setup({ room: 'R14c', once: true, trigger: { event: 'enter_office' } });
  fire('enter_office');
  await tick(0.5);
  state.inside = false;
  await tick(0.2);
  assert.equal(m.isRunning('scene'), false);
  const started = log.filter((l) => l.startsWith('start')).length;
  state.inside = true;
  fire('enter_office');
  await tick(12);
  assert.equal(m.isRunning('scene'), false, 'the once flag holds');
  assert.equal(log.filter((l) => l.startsWith('start')).length, started, 'no line plays again');
  assert.equal(host.flags['scene_finished'], true, 'what was left of the scene landed on its end state');
});

test('leaving after the scene has finished changes nothing', async () => {
  const { m, state, host, ended, released, tick } = setup({ room: 'R14c' });
  m.start('scene');
  await tick(12);
  assert.equal(host.flags['scene_finished'], true);
  state.inside = false;
  await tick(1);
  assert.deepEqual(ended, [{ id: 'scene', cancelled: false }]);
  assert.deepEqual(released, []);
  assert.equal(m.isRunning('scene'), false);
});

test('a sequence room that is not a room of the level warns at load', () => {
  const warnings: string[] = [];
  const host: SequenceHost = {
    events: { on: () => () => undefined, emit: () => undefined },
    flags: {} as Flags,
    resolve: () => null,
    warn: (m) => warnings.push(m),
    hasRoom: (room) => room === 'R14c',
  };
  new SequenceManager(host, validateSequences({ 'a.json': [{ id: 'good', room: 'R14c', steps: [] }, { id: 'typo', room: 'R14x', steps: [] }, { id: 'none', steps: [] }] }));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0]!, /"typo".*"R14x"/);
});

// ---- the shipped scene, against the shipped level: Hale's office (R14c) and rounds.json's `admin_hale`

const readJson = (rel: string): unknown => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('slice01') as { rooms: Array<Record<string, unknown> & { id: string; pieces: never; anchors?: Array<{ id: string; pos: [number, number, number] }> }> };
const room = (id: string) => level.rooms.find((r) => r.id === id)!;
const anchor = (id: string): [number, number, number] => level.rooms.flatMap((r) => r.anchors ?? []).find((a) => a.id === id)!.pos;
/** Feet raised half a metre, as the game host tests rooms. */
const inRoom = (id: string, [x, y, z]: readonly [number, number, number]): boolean => roomContains(room(id) as never, [x, y + 0.5, z]);

test('every room a shipped sequence is bound to exists in a level', () => {
  const sequences = contentFiles('sequences').flatMap((f) => readJson(f.url.href) as Array<{ id: string; room?: string | string[] }>);
  const bound = sequences.filter((s) => s.room !== undefined);
  // A sequence may be bound to a room of any episode's level (Episode 2's freight scenes play in research_wing,
  // Episode 3's airlock in stairwell).
  const rooms = new Set([level, readLevel('research_wing') as typeof level, readLevel('stairwell') as typeof level].flatMap((l) => l.rooms.map((x) => x.id)));
  for (const s of bound) for (const r of [s.room!].flat()) assert.ok(rooms.has(r), `${s.id}: room ${r}`);
});

interface ShippedScene {
  event: string;
  flags: Flags;
  start: [number, number, number];
  out: [number, number, number];
}

// ---- the round conversations (room-bound-round-scenes): hydroponics, dive bay, reception, storeroom

const COMMONS: [number, number, number] = [20, 0, 18];
const HYDRO: ShippedScene = { event: 'trigger:hydro_enter', flags: { briefingSeen: true } as Flags, start: [36, 0, 20], out: COMMONS };
const HYDRO_HALL = anchor('botanist_1_spot');
const DIVE: ShippedScene = { event: 'trigger:dive_enter', flags: { briefingSeen: true } as Flags, start: [24, 0, 28], out: COMMONS };
const ADMIN: ShippedScene = { event: 'trigger:admin_enter', flags: { briefingSeen: true } as Flags, start: [36, 0, 12], out: COMMONS };
const STORE: ShippedScene = { event: 'trigger:hydro_store_enter', flags: {} as Flags, start: anchor('hydro_store_moment'), out: COMMONS };

test('round scene rooms: each trigger and each speaker spot is inside the scene rooms, the Commons is outside all of them', () => {
  assert.ok(inRoom('R12a', HYDRO.start) && inRoom('R12b', HYDRO_HALL), 'hydroponics: the vestibule trigger, the botanist in the hall');
  assert.ok(inRoom('R13a', DIVE.start) && inRoom('R13b', anchor('diver_1_spot')), 'dive bay: the vestibule trigger, Sung in the launch hall');
  assert.ok(inRoom('R14a', ADMIN.start), 'reception');
  assert.ok(inRoom('R12e', STORE.start), 'storeroom');
  for (const r of ['R12a', 'R12b', 'R12e', 'R13a', 'R13b', 'R14a']) assert.ok(!inRoom(r, COMMONS), `the Commons is not ${r}`);
});
