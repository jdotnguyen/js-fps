/**
 * The new-game opening (openspec/specs/intro-sequence) (data/episodes/ep01/sequences/intro_shift_change.json). These tests keep it
 * honest: valid schema, every line and sound it names exists, and it plays through
 * headless and skips to the same end state.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import type { SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags, SequenceDef } from './types.ts';

const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const draft = json('../data/episodes/ep01/sequences/intro_shift_change.json');
const [intro] = validateSequences({ 'intro_shift_change.json': draft }) as [SequenceDef];

function makeHost() {
  const log: string[] = [];
  const control = new ControlStack();
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const channels = new Map<string, string | undefined>();
  const host: SequenceHost = {
    events: {
      on(name, fn) {
        const set = handlers.get(name) ?? new Set();
        handlers.set(name, set);
        set.add(fn);
        return () => set.delete(fn);
      },
      emit(name, payload) {
        log.push(`event ${name}`);
        for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
      },
    },
    flags: {} as Flags,
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => log.push(`warn ${m}`),
    pushControl: (over, owner) => {
      if (over.move === 'free') log.push('control free');
      return control.push(over, owner);
    },
    lookAt: () => undefined,
    clampLook: () => undefined,
    frame: (at) => log.push(at ? 'frame' : 'unframe'),
    frameHeading: () => log.push('frame heading'),
    walkTo: () => Promise.resolve(),
    music: () => undefined,
    radio: () => undefined,
    fade: (level, s) => log.push(`fade ${level} ${s}`),
    placePlayer: () => log.push('place'),
    sfx: () => undefined,
    say: (line, opts) => {
      log.push(`say ${line}`);
      channels.set(line, opts?.channel);
      return { done: Promise.resolve() };
    },
    markLinePlayed: (line) => log.push(`played ${line}`),
    credit: (card) => log.push(`credit ${card}`),
    clearCredits: () => log.push('clear credits'),
    episodeCard: () => log.push('episode card'),
    stopSpeech: () => log.push('stopSpeech'),
    checkpoint: (id) => log.push(`checkpoint ${id}`),
    setDoor: (id, state) => (log.push(`door ${id} ${state}`), true),
    npc: (action) => {
      log.push(`npc ${action}`);
    },
  };
  return { host, log, control, channels };
}

test('skipping the intro from the first second lands in the same end state', () => {
  const { host, log, control } = makeHost();
  const m = new SequenceManager(host, [intro]);
  m.start('intro_shift_change');
  for (let i = 0; i < 60; i++) m.update(1 / 60);
  assert.equal(m.skippable, true);
  assert.equal(m.skip(), true);
  assert.deepEqual(m.running(), []);
  assert.equal(host.flags['introSeen'], true);
  assert.equal(host.flags['pa_quarantine_played'], undefined, 'the quarantine PA no longer plays in the intro');
  assert.equal(host.flags['giles_forearm_seen'], undefined);
  assert.equal(host.flags['mara_mentioned'], undefined);
  assert.equal(host.flags['priya_met'], true);
  assert.equal(control.state.move, 'free');
  assert.equal(log.filter((e) => e === 'checkpoint cp_intro').length, 1);
  assert.ok(log.includes('played intro_okafor_09'), 'late lines are marked played');
  assert.ok(log.includes('event intro:coffee_done'), 'the coffee prompt is closed');
  assert.ok(log.includes('stopSpeech'));
  assert.equal(log.filter((e) => e.startsWith('frame') || e === 'unframe').at(-1), 'unframe', 'the view is released after a skip');
  // The scene fades back in and ends clear, not black.
  assert.equal(log.filter((e) => e.startsWith('fade')).at(-1), 'fade 0 0');
  // Opening credits: the skipped cues clear the overlay and none shows after the skip.
  const skippedAt = log.lastIndexOf('stopSpeech');
  assert.ok(log.includes('clear credits'), 'a skip clears the credits');
  assert.ok(!log.slice(skippedAt).some((e) => e.startsWith('credit ')), 'no card shows after the skip');
});

// ---- intro-sequence spec, "Skip ends in the watched end state": the same NPC spots and poses, flags, checkpoint and
// played lines whether the intro is watched or skipped at the start, mid-scan or mid-walk.

interface EndState {
  flags: Record<string, unknown>;
  spot: Record<string, string>;
  pose: Record<string, string>;
  lines: string[];
  checkpoints: string[];
}

async function runIntro(skipWhen: ((log: string[]) => boolean) | null, opts: { walkHangs?: boolean } = {}): Promise<EndState> {
  const { host, log } = makeHost();
  const spot: Record<string, string> = {};
  const pose: Record<string, string> = {};
  host.npc = (action, step) => {
    log.push(`npc ${action}`);
    const who = String(step['npc']);
    if (action === 'npcMoveTo' || action === 'spawn') spot[who] = String(step['to'] ?? step['at']);
    if (action === 'npcAnim') {
      const a = String(step['anim']);
      // Timed gestures end back on the base pose; held ones become it (npcActor.playAnim).
      if (!['wand_up', 'wand_down', 'drink', 'glance', 'cough', 'gesture', 'flex_hand'].includes(a)) pose[who] = a;
      log.push(`anim ${who} ${a}`);
    }
    if (action === 'npcTask' && who === 'dock_guard' && step['task'] === 'return_to_desk') {
      spot[who] = 'anchor:guard_seat';
      pose[who] = 'sit_typing';
      log.push(`task ${who} ${String(step['task'])}${step['instant'] ? ' instant' : ''}`);
    }
  };
  let walking = false;
  host.walkTo = () => {
    walking = true;
    log.push('walk');
    return opts.walkHangs ? new Promise<void>(() => undefined) : Promise.resolve();
  };
  const m = new SequenceManager(host, [intro]);
  m.start('intro_shift_change');
  let skipped = false;
  let entered = false;
  for (let i = 0; i < 60 * 400 && m.running().length > 0; i++) {
    if (skipWhen && !skipped && skipWhen(log)) {
      assert.equal(m.skip(), true);
      skipped = true;
      break;
    }
    // Once Jay has control he walks into the Commons (the trigger box), so the watched run does not wait out the 45 s.
    if (!entered && log.includes('control free')) {
      entered = true;
      host.events.emit('trigger:commons_enter');
    }
    m.update(1 / 60);
    if (i % 4 === 0) await Promise.resolve();
  }
  assert.deepEqual(m.running(), [], 'the intro ended');
  if (skipWhen) assert.ok(skipped, 'the skip point was reached');
  void walking;
  const lines = [...new Set(log.filter((e) => e.startsWith('say ') || e.startsWith('played ')).map((e) => e.slice(e.indexOf(' ') + 1)))].sort();
  return { flags: { ...host.flags }, spot, pose, lines, checkpoints: log.filter((e) => e.startsWith('checkpoint')) };
}

test('skipping mid-scan or mid-walk ends exactly like watching the intro through', async () => {
  const watched = await runIntro(null);
  assert.equal(watched.spot['dock_guard'], 'anchor:guard_seat');
  assert.equal(watched.pose['dock_guard'], 'sit_typing');
  assert.equal(watched.pose['ruiz'], 'idle');
  const points: Array<[string, ((log: string[]) => boolean), { walkHangs?: boolean }]> = [
    ['at the first second', (log) => log.includes('fade 0 2.5'), {}],
    ['mid-scan (Ruiz arms out)', (log) => log.includes('anim ruiz arms_out'), {}],
    ["at Giles's scan (the last arrival)", (log) => log.filter((e) => e === 'event detector:scan').length === 4, {}],
    ['during the free walk (Jay has control)', (log) => log.includes('control free'), {}],
    ['mid-walk to the kitchen', (log) => log.includes('walk'), { walkHangs: true }],
    ['during the hand-off (Priya holding out the mug)', (log) => log.includes('event intro:coffee_ready'), {}],
  ];
  // "Skip during the hand-off" / "She walks out": Priya ends off-stage at the medical bay, not in a Commons doorway.
  assert.equal(watched.spot['priya'], 'anchor:priya_offstage');
  for (const [label, when, opts] of points) {
    const skipped = await runIntro(when, opts);
    assert.deepEqual(skipped.flags, watched.flags, `${label}: flags`);
    assert.deepEqual(skipped.spot, watched.spot, `${label}: everyone ends on the same spot`);
    assert.deepEqual(skipped.pose, watched.pose, `${label}: everyone ends in the same pose (guard seated at desk)`);
    assert.deepEqual(skipped.lines, watched.lines, `${label}: every line counts as played`);
    assert.deepEqual(skipped.checkpoints, watched.checkpoints, `${label}: cp_intro once`);
  }
});


test('the dock arch passes everyone: one scan per arrival, none an alarm, no cut line', async () => {
  const { host, log } = makeHost();
  const sounds: string[] = [];
  host.sfx = (id) => void sounds.push(String(id));
  const events: Array<[string, unknown]> = [];
  const emit = host.events.emit.bind(host.events);
  host.events.emit = (name, payload) => (events.push([name, payload]), emit(name, payload));
  const m = new SequenceManager(host, [intro]);
  m.start('intro_shift_change');
  let entered = false;
  for (let i = 0; i < 60 * 400 && m.running().length > 0; i++) {
    if (!entered && log.includes('control free')) {
      entered = true;
      host.events.emit('trigger:commons_enter');
    }
    m.update(1 / 60);
    if (i % 4 === 0) await Promise.resolve();
  }
  const scans = events.filter(([n]) => n === 'detector:scan').map(([, p]) => (p as { result: string }).result);
  assert.equal(scans.length, 4);
  assert.ok(scans.every((r) => r === 'pass'), scans.join());
  assert.ok(!sounds.includes('archAlarm'));
  const cut = ['intro_giles_01', 'intro_guard_05', 'intro_guard_06', 'intro_giles_alarm_01', 'intro_okafor_alarm_01', 'intro_cook_01', 'intro_giles_09', 'intro_okafor_06', 'intro_cook_03', 'intro_okafor_10', 'intro_giles_15', 'intro_giles_10', 'intro_priya_04', 'intro_giles_11', 'intro_giles_14', 'pa_quarantine_01'];
  for (const id of cut) assert.ok(!log.includes(`say ${id}`), `${id} is cut from the intro`);
  assert.equal(host.flags['bram_coffee_served'], true);
});
