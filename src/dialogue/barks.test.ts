import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import barksJson from '../data/episodes/ep01/dialogue/barks01.json' with { type: 'json' };
import { DialogueLibrary } from './library.ts';
import { EventBus } from '../core/events.ts';
import { audioUrls, validateChapter } from '../data/types/dialogue.ts';
import { BarkSystem, GLOBAL_COOLDOWN, HURT_DELAY, HURT_LINES, MATE_HURT_POOL, hurtTier, whoOf, type BarkLine, type LooseBus } from './barks.ts';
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

// ------------------------------------------------------------------ squad-gun-discipline D6: every reload is called out

/** Barks with a speech stub that says who is talking, and separate busy (on rails) and paused switches. */
function urgentSetup() {
  const b = bus();
  const said: Array<[string, string]> = [];
  let speaking: { priority: string; speaker?: string } | null = null;
  let busy = false;
  let paused = false;
  let r = 0;
  const sys = new BarkSystem({
    lines,
    bus: b,
    speech: { speaking: () => speaking, say: (id, sp) => said.push([id, sp]) },
    random: () => (r = (r + 0.37) % 1),
    blocked: () => busy || paused,
    paused: () => paused,
    idleAfter: null,
  });
  return {
    b,
    sys,
    said,
    speak: (p: { priority: string; speaker?: string } | null) => (speaking = p),
    rails: (v: boolean) => (busy = v),
    pause: (v: boolean) => (paused = v),
  };
}

test('Giles has four reload callouts and Okafor none', () => {
  const reload = lines.filter((l) => /^bark_reload_/.test(l.id));
  assert.equal(reload.length, 4);
  assert.ok(reload.every((l) => l.speaker === 'engineer'), 'all his');
});

test('two reloads 5 s apart are both called out, with different lines, whatever barked just before', () => {
  const s = urgentSetup();
  s.b.emit('enemy:died', { id: 'e1' }); // a bark just went: the global cooldown is running
  const before = s.said.length;
  s.b.emit('squad:reloading', { id: 'engineer' });
  s.sys.update(5);
  s.b.emit('squad:reloading', { id: 'engineer' });
  const calls = s.said.slice(before);
  assert.equal(calls.length, 2, 'both called');
  assert.ok(calls.every(([id, sp]) => /^bark_reload_/.test(id) && sp === 'engineer'));
  assert.notEqual(calls[0]![0], calls[1]![0], 'not the same line twice');
});

test('a reload during an on-rails move is still called out; while paused it is silent', () => {
  const s = urgentSetup();
  s.rails(true);
  s.b.emit('squad:reloading', { id: 'engineer' });
  assert.equal(s.said.length, 1, 'called on rails');
  s.b.emit('group:cleared', { group: 'g' });
  assert.equal(s.said.length, 1, 'other barks still keep quiet on rails');
  s.rails(false);
  s.pause(true);
  s.b.emit('squad:reloading', { id: 'engineer' });
  for (let i = 0; i < 30; i++) s.sys.update(0.1);
  assert.equal(s.said.length, 1, 'paused: silent');
});

test('a reload during an audible story line waits up to 2 s, then is dropped; one that clears in time is called', () => {
  const s = urgentSetup();
  s.speak({ priority: 'story', speaker: 'medic' });
  s.b.emit('squad:reloading', { id: 'engineer' });
  for (let i = 0; i < 25; i++) s.sys.update(0.1);
  s.speak(null);
  for (let i = 0; i < 10; i++) s.sys.update(0.1);
  assert.equal(s.said.length, 0, 'dropped after 2 s');
  s.speak({ priority: 'story', speaker: 'medic' });
  s.b.emit('squad:reloading', { id: 'engineer' });
  for (let i = 0; i < 10; i++) s.sys.update(0.1);
  assert.equal(s.said.length, 0, 'waiting');
  s.speak(null);
  s.sys.update(0.1);
  assert.equal(s.said.length, 1, 'called once the line ends');
  // Giles already talking (a combat line of his own): it waits for him too.
  s.speak({ priority: 'combat', speaker: 'engineer' });
  s.b.emit('squad:reloading', { id: 'engineer' });
  assert.equal(s.said.length, 1);
  s.speak(null);
  s.sys.update(0.1);
  assert.equal(s.said.length, 2);
});

// ------------------------------------------------------------------ squad-hit-reactions D10: a squadmate's own hurt voice

/** Barks hearing the squad's hurt events, with a story-line switch, a scripted switch per mate and the stops recorded. */
function mateSetup() {
  const b = bus();
  const said: Array<{ id: string; speaker: string; overlap: boolean }> = [];
  const stopped: string[] = [];
  let speaking: { priority: string; speaker?: string } | null = null;
  const scripted = new Set<string>();
  const sys = new BarkSystem({
    lines,
    bus: b,
    speech: { speaking: () => speaking, say: (id, speaker, o) => said.push({ id, speaker, overlap: o?.overlap === true }), stop: (id) => stopped.push(id) },
    random: () => 0,
    idleAfter: null,
    mateScripted: (id) => scripted.has(id),
  });
  const hit = (id: string, severity: number, kind = 'swipe'): void => b.emit('squad:hurt', { id, kind, amount: 15, severity, at: { x: 0, y: 1, z: 0 } });
  const tick = (s: number): void => {
    for (let t = 0; t < s - 1e-9; t += 0.05) sys.update(0.05);
  };
  return { b, sys, said, stopped, hit, tick, scripted, speak: (p: typeof speaking) => (speaking = p) };
}

test('each squadmate has three hurt reactions, a grab call and a latch call of his own', () => {
  const chapter = validateChapter(barksJson, 'barks01.json');
  for (const speaker of ['engineer', 'medic']) {
    const of = (pool: string) => chapter.lines.filter((l) => new RegExp(`^bark_${pool}_[^_]+$`).test(l.id) && l.speaker === speaker);
    assert.equal(of(MATE_HURT_POOL).length, 3, speaker);
    assert.deepEqual(of('mate_grabbed').map((l) => l.text).sort(), ['Get off me!', 'Jay, help!']);
    assert.deepEqual(of('mate_latched').map((l) => l.text).sort(), ["Get it off me!", "It's on my leg!"]);
    for (const l of [...of(MATE_HURT_POOL), ...of('mate_grabbed'), ...of('mate_latched')]) {
      assert.equal(l.priority, 'combat', l.id);
      assert.ok(typeof l.audio === 'string' && readFileSync(new URL(`../../public/${l.audio}`, import.meta.url)).length > 1000, l.id);
    }
    for (const l of of(MATE_HURT_POOL)) assert.equal(l.subtitle, false, `${l.id}: a grunt is not subtitled`);
  }
});

test('a hit on Okafor draws a grunt of his own, just after the blow, over whatever else is said', () => {
  const s = mateSetup();
  s.speak({ priority: 'combat', speaker: 'engineer' });
  s.hit('medic', 0.4);
  assert.equal(s.said.length, 0, 'the blow is heard first');
  s.tick(HURT_DELAY + 0.01);
  assert.equal(s.said.length, 1);
  assert.match(s.said[0]!.id, /^bark_mate_hurt_/);
  assert.equal(s.said[0]!.speaker, 'medic');
  assert.equal(s.said[0]!.overlap, true);
});

test('a lighter second hit within 1 s plays nothing; a heavier one replaces it; each mate keeps his own gap', () => {
  const s = mateSetup();
  s.hit('engineer', 0.5);
  s.tick(0.2);
  s.hit('engineer', 0.2);
  s.tick(0.3);
  assert.equal(s.said.length, 1, 'lighter: nothing');
  s.hit('medic', 0.2);
  s.tick(0.2);
  assert.equal(s.said.length, 2, 'Okafor has his own gap');
  assert.equal(s.said[1]!.speaker, 'medic');
  s.hit('engineer', 0.9);
  s.tick(0.2);
  assert.equal(s.said.length, 3, 'heavier: a new reaction');
  assert.deepEqual(s.stopped, [s.said[0]!.id], 'cutting off the lighter one');
  assert.notEqual(s.said[2]!.id, s.said[0]!.id, 'not the same take twice running');
  s.tick(1);
  s.hit('engineer', 0.1);
  s.tick(0.2);
  assert.equal(s.said.length, 4, 'after the gap any hit reacts again');
});

test('no mate grunt over a story line, while he is scripted, or for a grab or latch', () => {
  const s = mateSetup();
  s.speak({ priority: 'story', speaker: 'medic' });
  s.hit('engineer', 0.8);
  s.tick(0.2);
  s.speak(null);
  s.hit('engineer', 0.2, 'grab');
  s.hit('engineer', 0.2, 'latch');
  s.scripted.add('medic');
  s.hit('medic', 0.8);
  s.tick(0.2);
  assert.deepEqual(s.said.filter((l) => l.id.startsWith('bark_mate_hurt_')), []);
  // A story line that starts between the blow and the voice stops it too.
  s.hit('engineer', 0.8);
  s.speak({ priority: 'story', speaker: 'medic' });
  s.tick(0.2);
  assert.deepEqual(s.said.filter((l) => l.id.startsWith('bark_mate_hurt_')), []);
});

test('a grabbed or latched mate calls for help in his own voice, at most every 4 s, never while scripted', () => {
  const s = mateSetup();
  s.b.emit('squad:grabbed', { id: 'engineer', enemy: 'e1', at: { x: 0, y: 1, z: 0 } });
  assert.match(s.said[0]!.id, /^bark_mate_grabbed_/);
  assert.equal(s.said[0]!.speaker, 'engineer');
  s.b.emit('squad:latched', { id: 'medic', enemy: 'e2', at: { x: 0, y: 0.1, z: 0 } });
  assert.match(s.said[1]!.id, /^bark_mate_latched_/);
  assert.equal(s.said[1]!.speaker, 'medic');
  s.tick(2);
  s.b.emit('squad:grabbed', { id: 'engineer', enemy: 'e1', at: { x: 0, y: 1, z: 0 } });
  assert.equal(s.said.length, 2, 'inside the 4 s cooldown');
  s.tick(2.1);
  s.scripted.add('engineer');
  s.b.emit('squad:grabbed', { id: 'engineer', enemy: 'e1', at: { x: 0, y: 1, z: 0 } });
  assert.equal(s.said.length, 2, 'scripted: silent');
  s.scripted.clear();
  s.b.emit('squad:grabbed', { id: 'engineer', enemy: 'e1', at: { x: 0, y: 1, z: 0 } });
  assert.equal(s.said.length, 3);
  assert.notEqual(s.said[2]!.id, s.said[0]!.id, 'the other call this time');
});
