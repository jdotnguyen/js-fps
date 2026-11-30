import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import barksJson from '../data/episodes/ep01/dialogue/barks01.json' with { type: 'json' };
import { DialogueLibrary } from './library.ts';
import { EventBus } from '../core/events.ts';
import { audioUrls, validateChapter } from '../data/types/dialogue.ts';
import { BarkSystem, GLOBAL_COOLDOWN, HURT_LINES, hurtTier, whoOf, type BarkLine, type LooseBus } from './barks.ts';
import { SpeechManager } from './speech.ts';

function bus(): LooseBus {
  const h = new Map<string, Set<(p: unknown) => void>>();
  return {
    on(n, fn) {
      const s = h.get(n) ?? new Set();
      s.add(fn);
      h.set(n, s);
      return () => s.delete(fn);
    },
    emit(n, p) {
      for (const fn of [...(h.get(n) ?? [])]) fn(p);
    },
  };
}

const lines = barksJson.lines as BarkLine[];

function setup() {
  const b = bus();
  const said: Array<[string, string]> = [];
  let speaking: { priority: string } | null = null;
  let blocked = false;
  const sys = new BarkSystem({
    lines,
    bus: b,
    speech: { speaking: () => speaking, say: (id, sp) => said.push([id, sp]) },
    random: () => 0,
    blocked: () => blocked,
    idleAfter: 30,
  });
  return { b, sys, said, speak: (p: string | null) => (speaking = p ? { priority: p } : null), block: (v: boolean) => (blocked = v) };
}

test('barks01.json loads with the shipped speakers; ~50 barks and ~20 hints', () => {
  const speakers = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
  const lib = new DialogueLibrary(speakers, { 'barks01.json': barksJson });
  const all = lib.allLines();
  assert.ok(all.filter((l) => l.id.startsWith('bark_')).length >= 40);
  assert.ok(all.filter((l) => l.id.startsWith('hint_')).length >= 18);
  // Jay only makes short reaction sounds outside on-rails scenes.
  for (const l of all.filter((x) => x.speaker === 'player')) assert.ok(l.text.length <= 6, l.text);
  // Giles hints are questions, Okafor's statements of fact (ADR-0022).
  for (const l of all.filter((x) => x.priority === 'hint')) {
    if (l.speaker === 'engineer') assert.match(l.text, /\?/, l.id);
    if (l.speaker === 'medic') assert.doesNotMatch(l.text, /\?/, l.id);
  }
  for (const l of all.filter((x) => x.id.startsWith('bark_'))) assert.ok(l.priority === 'combat' || l.priority === 'idle', l.id);
});

test('squad events pick the right speaker', () => {
  const s = setup();
  s.b.emit('squad:reloading', { id: 'engineer' });
  assert.equal(s.said[0]![1], 'engineer');
  s.sys.update(GLOBAL_COOLDOWN + 0.1);
  s.b.emit('squad:downed', { id: 'medic' });
  assert.equal(s.said[1]![1], 'engineer', 'the other one calls it');
  assert.equal(whoOf({ id: 'okafor' }), 'medic');
  assert.equal(whoOf({ id: 'e12' }), null);
});

test('Giles barks about a panel only while he is the one working it', () => {
  const s = setup();
  s.b.emit('squad:taskProgress', { id: 'medic', task: 'biometric', panel: null, progress: 0.5 });
  assert.deepEqual(s.said, [], 'quiet while Okafor works');
  s.b.emit('squad:taskProgress', { id: 'engineer', task: 'bypass', panel: null, progress: 0.5 });
  assert.deepEqual(s.said, [['bark_task_01', 'engineer']]);
});

test('per-bark cooldown and global cooldown', () => {
  const s = setup();
  s.b.emit('enemy:died', { id: 'e1', x: 0, y: 0, z: 0 });
  assert.equal(s.said.length, 1);
  s.b.emit('group:cleared', { group: 'g' });
  assert.equal(s.said.length, 1, 'global cooldown holds the next bark');
  s.sys.update(GLOBAL_COOLDOWN + 0.1);
  s.b.emit('enemy:died', { id: 'e2', x: 0, y: 0, z: 0 });
  assert.equal(s.said.length, 1, 'per-bark cooldown (9 s) still running');
  s.b.emit('group:cleared', { group: 'g' });
  assert.equal(s.said.length, 2);
  s.sys.update(9);
  s.b.emit('enemy:died', { id: 'e3', x: 0, y: 0, z: 0 });
  assert.equal(s.said.length, 3);
  assert.notEqual(s.said[2]![0], s.said[0]![0], 'never the same line twice in a row');
});

test('Jay reacts on a grab without waiting for the global cooldown', () => {
  const s = setup();
  s.b.emit('enemy:died', { id: 'e1', x: 0, y: 0, z: 0 });
  s.b.emit('player:grabbed', {});
  const jay = s.said.filter(([, sp]) => sp === 'player');
  assert.equal(jay.length, 1);
  assert.match(jay[0]![0], /^bark_grab_jay_/);
});

test('barks are dropped, not queued, while a story or hint line plays, or blocked', () => {
  const s = setup();
  s.speak('story');
  s.b.emit('group:cleared', { group: 'g' });
  s.speak('hint');
  s.b.emit('group:cleared', { group: 'g' });
  s.speak(null);
  s.block(true);
  s.b.emit('group:cleared', { group: 'g' });
  assert.deepEqual(s.said, []);
  s.block(false);
  s.b.emit('group:cleared', { group: 'g' });
  assert.equal(s.said.length, 1, 'a skipped bark sets no cooldown');
});

test('torso hits teach "Legs!" after three in a row; a severed limb gets its own bark', () => {
  const s = setup();
  for (let i = 0; i < 2; i++) s.b.emit('enemy:hit', { id: 'e', region: 'torso', severed: null, killed: false });
  assert.equal(s.said.length, 0);
  s.b.emit('enemy:hit', { id: 'e', region: 'torso', severed: null, killed: false });
  assert.match(s.said[0]![0], /^bark_legs_/);
  assert.equal(s.said[0]![1], 'medic');
  s.sys.update(GLOBAL_COOLDOWN + 0.1);
  s.b.emit('enemy:hit', { id: 'e', region: 'leg_l', severed: 'leg_l', killed: false });
  assert.match(s.said[1]![0], /^bark_limb_/);
  assert.ok(s.sys.inCombat);
});

test('idle bark after a quiet stretch, never in combat', () => {
  const s = setup();
  s.b.emit('enemy:alerted', { id: 'e' });
  s.sys.update(10);
  assert.equal(s.said.length, 1, 'only the spotted bark');
  for (let i = 0; i < 70; i++) s.sys.update(0.5);
  assert.match(s.said[1]![0], /^bark_idle_/);
});

test('phase-gated idle barks never play morning jokes post-drop and contextual room commentary plays once', () => {
  const roomComm = JSON.parse(readFileSync(new URL('../data/episodes/ep01/dialogue/room_commentary.json', import.meta.url), 'utf8')) as { lines: BarkLine[] };
  const b = bus();
  const said: Array<[string, string]> = [];
  const flags = new Set<string>(['briefingSeen']);
  let phase: 'morning' | 'post_drop' = 'post_drop';
  let room: string | null = 'R07a';
  let scene = false;
  const sys = new BarkSystem({
    lines: [...lines, ...roomComm.lines],
    bus: b,
    speech: { speaking: () => null, say: (id, sp) => said.push([id, sp]) },
    random: () => 0,
    idleAfter: 20,
    phase: () => phase,
    playerRoom: () => room,
    sceneRunning: () => scene,
    flag: (n) => flags.has(n),
    setFlag: (n) => void flags.add(n),
  });

  // While a scripted scene runs in R07a, room commentary waits.
  scene = true;
  for (let i = 0; i < 10; i++) sys.update(0.5);
  assert.equal(said.length, 0);

  // Scene ends: after 3 s dwell, one-time Armory remark plays from Okafor.
  scene = false;
  for (let i = 0; i < 8; i++) sys.update(0.5);
  assert.deepEqual(said, [['room_comm_r07a_01', 'medic']]);
  assert.ok(flags.has('heard_room_comm_r07a_01'));

  // Re-entering R07a does not repeat the remark; quiet stretch plays only idle_dark post-drop.
  room = 'R07';
  sys.update(0.5);
  room = 'R07a';
  for (let i = 0; i < 50; i++) sys.update(0.5);
  assert.equal(said.length, 2);
  assert.match(said[1]![0], /^bark_idle_dark_/, 'post-drop uses dark idle pool, never morning jokes');

  // Switching to morning in R14b triggers the morning Admin remark once.
  phase = 'morning';
  room = 'R14b';
  for (let i = 0; i < 8; i++) sys.update(0.5);
  assert.equal(said[2]![0], 'room_comm_r14_01');
});

// ------------------------------------------------------------------ Jay's hit reactions (player-hit-feedback D6)

function hurtSetup(opts: { grabbed?: () => boolean } = {}) {
  const b = bus();
  const said: Array<{ id: string; overlap: boolean }> = [];
  const stopped: string[] = [];
  const sys = new BarkSystem({
    lines,
    bus: b,
    speech: { speaking: () => ({ priority: 'story' }), say: (id, _speaker, o) => said.push({ id, overlap: o?.overlap === true }), stop: (id) => stopped.push(id) },
    random: () => 0,
    idleAfter: null,
    rules: [],
    ...opts,
  });
  const hit = (severity: number, kind = 'swipe'): void => b.emit('player:damaged', { kind, severity, hp: 50 });
  return { b, sys, said, stopped, hit, ids: () => said.map((s) => s.id) };
}

test('the size of a hit picks the reaction', () => {
  assert.deepEqual([0, 0.29, 0.3, 0.69, 0.7, 1].map(hurtTier), [0, 0, 1, 1, 2, 2]);
});

test('four small hits in a second give one reaction, over whatever is being said', () => {
  const s = hurtSetup();
  s.hit(0.2);
  assert.deepEqual(s.said, [], 'the blow is heard first');
  for (let i = 0; i < 3; i++) {
    s.sys.update(0.25);
    s.hit(0.2);
  }
  s.sys.update(0.2);
  assert.deepEqual(s.said, [{ id: 'hurt_jay_light', overlap: true }]);
  s.sys.update(0.1);
  s.hit(0.2);
  s.sys.update(0.1);
  assert.equal(s.said.length, 2, 'a second later he reacts again');
});

test('a big hit cuts off a small one\'s breath; a smaller one does not cut a bigger', () => {
  const s = hurtSetup();
  s.hit(0.2);
  s.sys.update(0.1);
  s.hit(1);
  s.sys.update(0.1);
  assert.deepEqual(s.ids(), ['hurt_jay_light', 'hurt_jay_heavy']);
  assert.deepEqual(s.stopped, ['hurt_jay_light']);
  s.hit(0.5);
  s.sys.update(0.1);
  assert.equal(s.said.length, 2);
});

test('the hit that downs him draws the heavy cry', () => {
  const s = hurtSetup();
  s.hit(0.2);
  s.b.emit('player:downed', { bleedOut: 20 });
  s.sys.update(0.1);
  assert.deepEqual(s.ids(), ['hurt_jay_heavy']);
});

test('no hit reaction during a grab', () => {
  let held = false;
  const s = hurtSetup({ grabbed: () => held });
  s.hit(0.1, 'grab');
  held = true;
  s.hit(0.6); // another one claws him while he is held
  s.sys.update(0.1);
  assert.deepEqual(s.said, []);
  held = false;
  s.hit(0.6);
  s.sys.update(0.1);
  assert.deepEqual(s.ids(), ['hurt_jay_mid']);
});

test('Jay\'s hit reactions show no subtitle, and each size has several takes', () => {
  const chapter = validateChapter(barksJson, 'barks01.json');
  const speakers = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
  const events = new EventBus();
  const shown: string[] = [];
  events.on('subtitle:show', (s) => shown.push(s.id));
  const speech = new SpeechManager(events, new DialogueLibrary(speakers, { 'barks01.json': barksJson }), { play: () => ({ stop: () => undefined }) });
  for (const id of HURT_LINES) {
    const line = chapter.lines.find((l) => l.id === id)!;
    assert.equal(line.speaker, 'player');
    assert.ok(audioUrls(line.audio).length >= 4, id);
    for (const url of audioUrls(line.audio)) assert.ok(readFileSync(new URL(`../../public/${url}`, import.meta.url)).length > 1000, url);
    speech.say(id, { overlap: true });
    speech.update(0.1);
  }
  assert.deepEqual(shown, []);
  speech.say('bark_jay_up_01');
  assert.deepEqual(shown, ['bark_jay_up_01'], 'other lines still show');
});
