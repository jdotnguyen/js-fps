/**
 * The action half (ADR-0014 beats 3-8): first contact, cover me, the armory and Priya at the glass,
 * the biometric door, the tunnel and valve, the climax, the reveal, the title card and the stinger.
 * Every action sequence is checked against the real dialogue, sounds, anchors, doors, rooms,
 * objectives and spawn groups of slice01, and each chain is played headless on a host that
 * dispatches events like the game does (groups, panel tasks, checkpoints and deaths included).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { isParallel } from './actions.ts';
import { clampScriptDamage } from './gameHost.ts';
import type { CameraFeedOptions, SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags, Step } from './types.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { contentFiles } from '../data/contentFolders.ts';

const files: Record<string, unknown> = {};
for (const f of contentFiles('sequences')) files[f.name] = JSON.parse(readFileSync(f.url, 'utf8'));
const defs = validateSequences(files);
const ACTION_FILES = ['action_contact.json', 'action_security.json', 'action_tunnel.json', 'action_climax.json', 'action_restore.json'];
const actionDefs = ACTION_FILES.flatMap((f) => validateSequences({ [f]: files[f] }));
const level = readLevel('slice01') as any;
const groupIds = new Set<string>(level.rooms.flatMap((r: any) => (r.spawns ?? []).map((s: any) => s.group)).filter(Boolean));

function walk(steps: Step[], visit: (s: Record<string, unknown>) => void): void {
  for (const step of steps) {
    if (isParallel(step)) walk(step.parallel, visit);
    else {
      visit(step);
      for (const key of ['steps', 'then', 'else']) {
        const inner = (step as Record<string, unknown>)[key];
        if (Array.isArray(inner)) walk(inner as Step[], visit);
      }
    }
  }
}

// ------------------------------------------------------------------------------- data checks

// ------------------------------------------------------------------------------- harness

interface Task {
  step: Record<string, unknown>;
  resolve: () => void;
}

function makeGame(only?: string[], opts: { holdMauled?: boolean } = {}) {
  /** `holdMauled`: a mauled kill step stays running until the test ends it (`kills`), so its beats can be played. */
  const kills: Array<{ step: Record<string, unknown>; resolve: () => void }> = [];
  const log: string[] = [];
  const control = new ControlStack();
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const feeds: CameraFeedOptions[] = [];
  const tasks: Task[] = [];
  const groups = new Map<string, { triggered: boolean; cleared: boolean }>([...groupIds].map((id) => [id, { triggered: false, cleared: false }]));
  const cards: string[] = [];
  let ended = 0;
  const emitRaw = (name: string, payload?: unknown): void => {
    for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
  };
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
        emitRaw(name, payload);
      },
    },
    flags: {} as Flags,
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => void log.push(`warn ${m}`),
    pushControl: (over, owner) => control.push(over, owner),
    lookAt: () => undefined,
    clampLook: (at) => void log.push(at ? 'clamp' : 'unclamp'),
    frame: () => undefined,
    walkTo: () => (log.push('player walkTo'), Promise.resolve()),
    setFlashlight: (on) => void log.push(`flashlight ${on ? 'on' : 'off'}`),
    placePlayer: () => void log.push('place'),
    fade: (level) => void log.push(`fade ${level}`),
    cameraShake: () => void log.push('shake'),
    damagePlayer: (amount, o) => void log.push(`damage ${amount}${o?.minHp !== undefined ? ` min=${o.minHp}` : ''}`),
    intercom: (id, live) => (log.push(`intercom ${id} ${live ? 'on' : 'off'}`), true),
    projectVoice: (npc, at) => void log.push(`project ${npc} ${at ?? 'off'}`),
    sfx: (id) => void log.push(`sfx ${id}`),
    score: (id, o) => void log.push(`score ${id} ${o.cue ?? (o.stinger ? `stinger ${o.stinger}` : 'load')}`),
    say: (line, opts) => {
      log.push(`say ${line}${opts?.overlap ? ' overlap' : ''}`);
      return { done: Promise.resolve() };
    },
    markLinePlayed: (line) => void log.push(`played ${line}`),
    stopSpeech: () => void log.push('stopSpeech'),
    stopLine: (line) => void log.push(`stopLine ${line}`),
    checkpoint: (id) => void log.push(`checkpoint ${id}`),
    setDoor: (id, state) => (log.push(`door ${id} ${state}`), true),
    pryDoor: (id, open) => (log.push(`pry ${id} ${open}`), true),
    setLight: (room, pattern, tint) => (log.push(`light ${room} ${pattern}${tint ? ` ${tint}` : ''}`), true),
    glass: (id, state) => void log.push(`glass ${id} ${state}`),
    ventState: (id, state, instant) => void log.push(`vent ${id} ${state}${instant ? ' instant' : ''}`),
    water: (room, level, sec) => room === 'R09' && (log.push(`water ${room} ${level} ${sec}`), true),
    fogVolume: (room, density, sec) => room === 'R08' && (log.push(`fogVolume ${room} ${density} ${sec}`), true),
    light: (id, pattern, tint, power) => (log.push(`namedLight ${id} ${pattern}${tint ? ` ${tint}` : ''}${power !== undefined ? ` power=${power}` : ''}`), true),
    setPower: (state) => void log.push(`power ${state}`),
    cameraFeed: (id, opts) => (feeds.push(opts), void log.push(`feed ${id} ${opts.state}${opts.fullscreen ? ' fullscreen' : ''}`)),
    radio: (track) => void log.push(track ? `radio ${track}` : 'radio stop'),
    music: (id, _level, restart) => void log.push(id ? `music ${id}${restart ? ' restart' : ''}` : 'music stop'),
    gore: (kind) => void log.push(`gore ${kind}`),
    hush: (speakers) => void log.push(speakers ? `hush ${speakers.join(",")}` : "hush off"),
    titleCard: (title) => void cards.push(title),
    endEpisode: () => void ended++,
    spawnGroup: (g) => {
      const st = groups.get(g);
      if (!st || st.triggered) return false;
      st.triggered = true;
      log.push(`group ${g}`);
      return true;
    },
    hasSpawnGroup: (g) => groups.has(g),
    despawnGroup: (g) => (log.push(`despawnGroup ${g}`), groups.has(g)),
    alertGroup: (g) => (log.push(`alertGroup ${g}`), groups.has(g)),
    groupCleared: (g) => groups.get(g)?.cleared ?? false,
    // Squad placement steps (unify-checkpoint-restore): everyone counts as in the room.
    squadRegroup: () => [],
    inRoom: () => true,
    squadPlaceIn: () => [],
    squadCatchUpIn: (room, _entry, force) => {
      log.push(`catchUp ${room}${force ? ' force' : ''}`);
      return [];
    },
    npc: (action, step) => {
      log.push(`npc ${action} ${String(step['npc'])}${step['anim'] ? ` ${String(step['anim'])}` : ''}${step['task'] ? ` ${String(step['task'])}` : ''}${step['instant'] ? ' instant' : ''}`);
      if (action === 'npcTask' && step['wait'] !== false) return new Promise<void>((resolve) => tasks.push({ step, resolve }));
      if (opts.holdMauled && action === 'kill' && step['kind'] === 'mauled' && !step['instant']) return new Promise<void>((resolve) => kills.push({ step, resolve }));
      // Otherwise a mauled kill plays its beats in order, as the kill engine does, then ends (overhaul-priya-r08-death D16).
      if (action === 'kill' && step['kind'] === 'mauled' && !step['instant']) {
        return (async () => {
          for (const beat of ['plead', 'noticed', 'impale', 'carry', 'toss', 'crawl', 'stab', 'roar', 'throw', 'still']) {
            await Promise.resolve();
            emitRaw(`kill:${beat}`, { npc: step['npc'], beat });
          }
        })();
      }
      return undefined;
    },
  };
  const m = new SequenceManager(host, only ? defs.filter((d) => only.includes(d.id)) : defs);
  const clear = (g: string): void => {
    const st = groups.get(g)!;
    st.triggered = true;
    st.cleared = true;
    host.flags[`group:${g}`] = 'cleared';
    host.events.emit('group:cleared', { group: g });
  };
  /** The squad AI finishes the oldest panel job. */
  const finishTask = (): void => {
    const t = tasks.shift();
    assert.ok(t, 'a panel job is running');
    host.events.emit('squad:taskDone', { id: 'engineer', task: String(t.step['task']), panel: null, progress: 1 });
    t.resolve();
  };
  return { m, host, log, control, feeds, tasks, groups, cards, kills, clear, finishTask, ended: () => ended };
}
type Game = ReturnType<typeof makeGame>;

async function advance(g: Game, seconds: number): Promise<void> {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    g.m.update(1 / 60);
    if (i % 3 === 0) await Promise.resolve();
  }
}
/** What a level trigger does (Level.fire): `trigger:fired`, then the emit name itself. */
function fire(g: Game, emit: string, payload: Record<string, unknown> = {}): void {
  g.host.events.emit('trigger:fired', { id: `t_${emit}`, event: emit });
  g.host.events.emit(emit, { id: `t_${emit}`, ...payload });
}
async function until(g: Game, cond: () => boolean, max = 200): Promise<void> {
  for (let i = 0; i < max * 60 && !cond(); i++) {
    g.m.update(1 / 60);
    if (i % 3 === 0) await Promise.resolve();
  }
  assert.ok(cond(), 'condition not reached');
}
const said = (g: Game, line: string): number => g.log.filter((e) => e === `say ${line}` || e === `say ${line} overlap`).length;
const count = (g: Game, entry: string): number => g.log.filter((e) => e === entry).length;
const at = (g: Game, entry: string): number => g.log.indexOf(entry);
const noWarnings = (g: Game): void => assert.ok(!g.log.some((e) => e.startsWith('warn')), g.log.filter((e) => e.startsWith('warn')).join('\n'));
const setFlags = (g: Game, flags: Record<string, string | number | boolean>): void => void Object.assign(g.host.flags, flags);
function inOrder(g: Game, entries: string[]): void {
  let last = -1;
  for (const e of entries) {
    const i = g.log.findIndex((x, n) => n > last && x === e);
    assert.ok(i > last, `"${e}" comes after ${last >= 0 ? `"${g.log[last]}"` : 'the start'} (log: ${g.log.filter((x) => x.startsWith('say')).join(', ')})`);
    last = i;
  }
}

// ------------------------------------------------------------------------------- new actions

test('both boarding routes place the squad at the radio when Jay arrives, even if dialogue is still playing', async () => {
  for (const id of ['r13d_transit_walk', 'r15a_boarding']) {
    const g = makeGame([id]);
    const moves: string[] = [];
    g.host.npc = (action, step) => {
      const mate = String(step['npc']);
      if (action === 'npcMoveTo' && step['to'] === 'anchor:r15a_train_' + mate) {
        moves.push((step['instant'] ? 'place ' : 'walk ') + mate);
      }
    };
    let arrive!: () => void;
    let finishLine!: () => void;
    g.host.walkTo = () => new Promise<void>(resolve => { arrive = resolve; });
    g.host.say = line => ({ done: line === 'r15a_okafor_01' ? new Promise<void>(resolve => { finishLine = resolve; }) : Promise.resolve() });
    g.m.start(id);
    await until(g, () => !!arrive && !!finishLine);
    await advance(g, 1);
    assert.deepEqual(moves, ['walk giles', 'walk okafor']);
    arrive();
    await advance(g, 0.1);
    assert.deepEqual(moves, ['walk giles', 'walk okafor', 'place giles', 'place okafor']);
    finishLine();
    await until(g, () => !g.m.isRunning(id));
    assert.equal(count(g, 'event trigger:r15a_boarded'), 1);
  }
});

test('waitFor match and min: waits for the payload, not just the event name', async () => {
  const d = validateSequences({
    'x.json': { id: 'wf', steps: [{ do: 'waitFor', event: 'squad:taskProgress', match: { task: 'power_restore' }, min: { progress: 0.5 } }, { do: 'setFlag', flag: 'went' }] },
  });
  const g = makeGame();
  const m = new SequenceManager(g.host, d);
  m.start('wf');
  const emit = (p: unknown): void => g.host.events.emit('squad:taskProgress', p);
  emit({ task: 'bypass', progress: 0.9 });
  emit({ task: 'power_restore', progress: 0.3 });
  m.update(0.1);
  assert.equal(g.host.flags['went'], undefined);
  emit({ task: 'power_restore', progress: 0.5 });
  m.update(0.1);
  assert.equal(g.host.flags['went'], true);
  assert.throws(() => validateSequences({ 'x.json': { id: 'bad', steps: [{ do: 'waitFor', event: 'a', min: { progress: 'half' } }] } }));
});

test('spawnGroup: unlessSpawned makes a repeat quiet; an unknown group still warns', () => {
  const run = (step: Record<string, unknown>): Game => {
    const g = makeGame();
    const d = validateSequences({ 'x.json': { id: 'spawn', steps: [{ do: 'spawnGroup', group: 'r09_tunnel' }, step, { do: 'setFlag', flag: 'went' }] } });
    new SequenceManager(g.host, d).start('spawn');
    assert.equal(g.host.flags['went'], true);
    assert.equal(count(g, 'group r09_tunnel'), 1, 'spawned once');
    return g;
  };
  const warned = (g: Game): number => g.log.filter((e) => e.startsWith('warn')).length;
  noWarnings(run({ do: 'spawnGroup', group: 'r09_tunnel', unlessSpawned: true }));
  assert.equal(warned(run({ do: 'spawnGroup', group: 'r09_tunnel' })), 1, 'a plain repeat warns');
  assert.equal(warned(run({ do: 'spawnGroup', group: 'no_such_group', unlessSpawned: true })), 1, 'an unknown group warns');
});

// body-model-streaming (openspec stream-cast-body-models D7): scenes wait for a held door and a streamed body, at most 10 s.

test('doorState: opening a held door waits for the hold to lift, then opens it', () => {
  const d = validateSequences({ 'x.json': { id: 'open', steps: [{ do: 'doorState', id: 'D_R02_R03', state: 'open' }, { do: 'setFlag', flag: 'went' }] } });
  const g = makeGame();
  let holding = true;
  g.host.doorHolding = (id) => id === 'D_R02_R03' && holding;
  const m = new SequenceManager(g.host, d);
  m.start('open');
  for (let i = 0; i < 120; i++) m.update(1 / 60);
  assert.equal(count(g, 'door D_R02_R03 open'), 0, 'not opened while it holds');
  assert.equal(g.host.flags['went'], undefined, 'the scene waits at that step');
  holding = false;
  m.update(1 / 60);
  m.update(1 / 60);
  assert.equal(count(g, 'door D_R02_R03 open'), 1);
  assert.equal(g.host.flags['went'], true, 'then carries on');
  noWarnings(g);
  // Closing a holding door, or opening one that does not hold, does not wait.
  const g2 = makeGame();
  g2.host.doorHolding = () => true;
  new SequenceManager(g2.host, validateSequences({ 'y.json': { id: 'shut', steps: [{ do: 'doorState', id: 'D_R02_R03', state: 'closed' }] } })).start('shut');
  assert.equal(count(g2, 'door D_R02_R03 closed'), 1);
});

test('doorState: a door still holding after 10 s is opened anyway, with a warning', () => {
  const d = validateSequences({ 'x.json': { id: 'open', steps: [{ do: 'doorState', id: 'D_R02_R03', state: 'open' }, { do: 'setFlag', flag: 'went' }] } });
  const g = makeGame();
  g.host.doorHolding = () => true;
  const m = new SequenceManager(g.host, d);
  m.start('open');
  for (let i = 0; i < 9.9 * 60; i++) m.update(1 / 60);
  assert.equal(count(g, 'door D_R02_R03 open'), 0);
  for (let i = 0; i < 12; i++) m.update(1 / 60);
  assert.equal(count(g, 'door D_R02_R03 open'), 1);
  assert.equal(g.host.flags['went'], true);
  assert.ok(g.log.some((e) => e.startsWith('warn') && e.includes('D_R02_R03') && e.includes('10 s')), 'the fallback is warned about');
});

test('a scene step that shows a streamed character waits for its body', () => {
  const d = validateSequences({ 'x.json': { id: 'hale', steps: [{ do: 'npcAnim', npc: 'hale', anim: 'typing' }, { do: 'setFlag', flag: 'went' }] } });
  const g = makeGame();
  const waiting = new Set(['hale']);
  g.host.npcWaiting = (npc) => waiting.has(npc);
  const m = new SequenceManager(g.host, d);
  m.start('hale');
  for (let i = 0; i < 60; i++) m.update(1 / 60);
  assert.equal(count(g, 'npc npcAnim hale typing'), 0, 'not shown before the body is there');
  assert.equal(g.host.flags['went'], undefined);
  waiting.delete('hale');
  m.update(1 / 60);
  m.update(1 / 60);
  assert.equal(count(g, 'npc npcAnim hale typing'), 1);
  assert.equal(g.host.flags['went'], true);
  noWarnings(g);
  // An instant step (a restore) does not wait: the NPC system lands it on the body when it comes.
  const g2 = makeGame();
  g2.host.npcWaiting = () => true;
  new SequenceManager(g2.host, validateSequences({ 'y.json': { id: 'r', steps: [{ do: 'npcAnim', npc: 'hale', anim: 'typing', instant: true }] } })).start('r');
  assert.equal(count(g2, 'npc npcAnim hale typing instant'), 1);
});

test('a streamed body still loading after 10 s: the scene builds it without its model and goes on, with a warning', () => {
  const d = validateSequences({ 'x.json': { id: 'hale', steps: [{ do: 'npcMoveTo', npc: 'hale', to: [1, 0, 1] }, { do: 'setFlag', flag: 'went' }] } });
  const g = makeGame();
  const forced: string[] = [];
  g.host.npcWaiting = (npc) => !forced.includes(npc);
  g.host.npcForce = (npc) => void forced.push(npc);
  const m = new SequenceManager(g.host, d);
  m.start('hale');
  for (let i = 0; i < 9.9 * 60; i++) m.update(1 / 60);
  assert.deepEqual(forced, []);
  for (let i = 0; i < 12; i++) m.update(1 / 60);
  assert.deepEqual(forced, ['hale']);
  assert.equal(count(g, 'npc npcMoveTo hale'), 1);
  assert.equal(g.host.flags['went'], true);
  assert.ok(g.log.some((e) => e.startsWith('warn') && e.includes('hale') && e.includes('10 s')));
});

test('waitGroup waits for a group (or returns at once if it is cleared), honours its timeout, and skips', async () => {
  const d = validateSequences({ 'x.json': [{ id: 'wg', steps: [{ do: 'waitGroup', group: 'r06_cover', timeout: 5 }, { do: 'setFlag', flag: 'after' }] }] });
  const g = makeGame();
  const m = new SequenceManager(g.host, d);
  m.start('wg');
  m.update(1);
  assert.equal(g.host.flags['after'], undefined);
  g.clear('r06_cover');
  m.update(0.1);
  assert.equal(g.host.flags['after'], true);
  // Already cleared (restored from a save): no wait.
  const g2 = makeGame();
  g2.host.flags['group:r06_cover'] = 'cleared';
  new SequenceManager(g2.host, d).start('wg');
  assert.equal(g2.host.flags['after'], true);
  // Timeout.
  const g3 = makeGame();
  const m3 = new SequenceManager(g3.host, d);
  m3.start('wg');
  for (let i = 0; i < 6 * 60; i++) m3.update(1 / 60);
  assert.equal(g3.host.flags['after'], true);
  assert.throws(() => validateSequences({ 'x.json': { id: 'bad', steps: [{ do: 'waitGroup' }] } }));
});

test('gore and titleCard validate, reach the host, and warn (not crash) without one', () => {
  const d = validateSequences({
    'x.json': { id: 'dress', steps: [{ do: 'gore', at: [1, 2, 3], kind: 'splash', dir: 'player', count: 40, size: 1.2 }, { do: 'titleCard', title: 'T', sub: 'S', s: 4 }] },
  });
  const g = makeGame();
  new SequenceManager(g.host, d).start('dress');
  assert.deepEqual(g.log.filter((e) => e === 'gore splash'), ['gore splash']);
  assert.deepEqual(g.cards, ['T']);
  const bare = makeGame();
  delete (bare.host as { gore?: unknown }).gore;
  delete (bare.host as { titleCard?: unknown }).titleCard;
  new SequenceManager(bare.host, d).start('dress');
  assert.equal(bare.log.filter((e) => e.startsWith('warn')).length, 2);
  assert.throws(() => validateSequences({ 'x.json': { id: 'bad', steps: [{ do: 'gore', at: [0, 0, 0], kind: 'gush' }] } }));
  assert.throws(() => validateSequences({ 'x.json': { id: 'bad', steps: [{ do: 'titleCard' }] } }));
});

test('ventState: reaches the host, snaps when skipped or instant, and validates its state', () => {
  const d = validateSequences({
    'x.json': [
      { id: 'burst', skippable: true, steps: [{ do: 'wait', s: 5 }, { do: 'ventState', id: 'r06_vent', state: 'fallen' }] },
      { id: 'tear', steps: [{ do: 'ventState', id: 'labb_vent', state: 'open' }, { do: 'ventState', id: 'labb_vent', state: 'open', instant: true }] },
    ],
  });
  const g = makeGame();
  const m = new SequenceManager(g.host, d);
  m.start('tear');
  assert.deepEqual(g.log.filter((e) => e.startsWith('vent')), ['vent labb_vent open', 'vent labb_vent open instant']);
  m.start('burst');
  assert.equal(m.skip(), true);
  assert.equal(g.log.filter((e) => e.startsWith('vent')).at(-1), 'vent r06_vent fallen instant', 'a skip lands on the state without the fall');
  const bare = makeGame();
  delete (bare.host as { ventState?: unknown }).ventState;
  new SequenceManager(bare.host, d).start('tear');
  assert.ok(bare.log.some((e) => e.startsWith('warn')), 'warns without a host');
  assert.throws(() => validateSequences({ 'x.json': { id: 'bad', steps: [{ do: 'ventState', id: 'v', state: 'broken' }] } }));
});

test('water: a timed rise reaches the host, an unknown room warns, and a skip lands on the final level', () => {
  const d = validateSequences({
    'x.json': [
      { id: 'flood', skippable: true, steps: [{ do: 'water', room: 'R09', level: 0.05, s: 3.5, wait: true }, { do: 'water', room: 'R09', level: 2.2, s: 2 }] },
      { id: 'dry', steps: [{ do: 'water', room: 'R07', level: 1 }] },
    ],
  });
  const g = makeGame();
  const m = new SequenceManager(g.host, d);
  m.start('flood');
  assert.ok(g.log.includes('water R09 0.05 3.5'));
  assert.equal(g.log.includes('water R09 2.2 2'), false, 'the second step waits for the rise');
  assert.equal(m.skip(), true);
  assert.equal(g.log.filter((e) => e.startsWith('water')).at(-1), 'water R09 2.2 0', 'skip snaps to the final level');
  m.start('dry');
  assert.ok(g.log.some((e) => e.startsWith('warn') && /no water in room "R07"/.test(e)));
  assert.throws(() => validateSequences({ 'x.json': { id: 'bad', steps: [{ do: 'water', level: 1 }] } }), /room/);
});

test('fogVolume: timed fade reaches the host, unknown room warns, and skip snaps to target density', () => {
  const d = validateSequences({
    'x.json': [
      { id: 'thin', skippable: true, steps: [{ do: 'fogVolume', room: 'R08', density: 1, s: 2, wait: true }, { do: 'fogVolume', room: 'R08', density: 0.38, s: 20 }] },
      { id: 'none', steps: [{ do: 'fogVolume', room: 'R07', density: 0.5 }] },
    ],
  });
  const g = makeGame();
  const m = new SequenceManager(g.host, d);
  m.start('thin');
  assert.ok(g.log.includes('fogVolume R08 1 2'));
  assert.equal(g.log.includes('fogVolume R08 0.38 20'), false, 'second step waits');
  assert.equal(m.skip(), true);
  assert.equal(g.log.filter((e) => e.startsWith('fogVolume')).at(-1), 'fogVolume R08 0.38 0', 'skip snaps immediately');
  m.start('none');
  assert.ok(g.log.some((e) => e.startsWith('warn') && /no fog volume in room "R07"/.test(e)));
});

test('power: switches station power, records it for saves, and validates its state', () => {
  const d = validateSequences({ 'x.json': { id: 'blackout', skippable: true, steps: [{ do: 'wait', s: 5 }, { do: 'power', state: 'backup' }] } });
  const g = makeGame();
  const m = new SequenceManager(g.host, d);
  m.start('blackout');
  assert.equal(g.log.includes('power backup'), false);
  assert.equal(m.skip(), true);
  assert.ok(g.log.includes('power backup'), 'a skipped scene still lands on backup power');
  assert.equal(g.host.flags['station_power'], 'backup');
  assert.throws(() => validateSequences({ 'x.json': { id: 'bad', steps: [{ do: 'power', state: 'half' }] } }));
});

test('a restart puts standing water back at the level the checkpoint save recorded', () => {
  const g = makeGame();
  g.host.flags['water:R09'] = 2.2;
  g.host.events.emit('game:restarted', { checkpoint: 'cp_valve' });
  assert.ok(g.log.includes('water R09 2.2 0'));
});

test('R09 never floods: a load past the valve keeps the tunnel at its authored water', () => {
  const g = makeGame();
  g.host.flags['valve_done'] = true;
  g.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.equal(g.log.some((e) => e.startsWith('water')), false);
  const fresh = makeGame();
  fresh.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.equal(fresh.log.some((e) => e.startsWith('water')), false, 'before the valve the tunnel keeps its authored water');
});

// ------------------------------------------------------------------------------- beat 3: first contact

test('restarting mid first contact replays the beat from its checkpoint; restarting after its checkpoint does not', async () => {
  const g = makeGame();
  setFlags(g, { drop_done: true });
  fire(g, 'trigger:r05_enter');
  await until(g, () => count(g, 'sfx ductBang') >= 1);
  g.host.events.emit('player:died', {});
  assert.equal(g.m.isRunning('contact'), false);
  g.host.events.emit('game:restarted', { checkpoint: 'cp_first_contact' });
  assert.equal(g.m.isRunning('contact'), true, 'replayed from step 0');
  await until(g, () => !g.m.isRunning('contact'));
  g.host.events.emit('player:died', {});
  g.host.events.emit('game:restarted', { checkpoint: 'cp_contact_clear' });
  assert.equal(g.m.isRunning('contact'), false, 'the beat is done, the checkpoint holds it');
});

// ------------------------------------------------------------------------------- beat 4: cover me

test('cover me survives the last enemy dying before the bypass finishes', async () => {
  const g = makeGame(['cover_me']);
  setFlags(g, { contact_done: true });
  fire(g, 'trigger:r06_door');
  await until(g, () => g.tasks.length === 1);
  g.clear('r06_cover');
  await advance(g, 2);
  assert.equal(g.m.isRunning('cover_me'), true, 'still waiting for the panel');
  g.finishTask();
  await until(g, () => !g.m.isRunning('cover_me'));
  assert.equal(g.host.flags['cover_done'], true);
});

// ------------------------------------------------------------------------------- beat 5: security, armory, Priya

const COVER_DONE = { drop_done: true, contact_done: true, cover_done: true };

/** Into the security office after the cover fight: the R07 scene starts (overhaul-priya-r08-death D23). */
function toScene(g: Game): void {
  setFlags(g, COVER_DONE);
  fire(g, 'trigger:r07_enter');
}

test('playerWalkTo with distance: a few steps from where Jay stands toward the target, never past it', async () => {
  const g = makeGame();
  const goals: Array<{ x: number; z: number }> = [];
  g.host.resolve = (ref) => (ref === 'player' ? { x: 0, y: 0, z: 39 } : { x: 4, y: 0, z: 45 });
  g.host.walkTo = (at) => (goals.push({ x: at.x, z: at.z }), Promise.resolve());
  const d = validateSequences({ 'x.json': { id: 'w', steps: [{ do: 'playerWalkTo', to: 'anchor:r07_medbay_door', distance: 2.8, wait: true }, { do: 'playerWalkTo', to: 'anchor:r07_medbay_door', distance: 20 }] } });
  const m = new SequenceManager(g.host, d);
  m.start('w');
  for (let i = 0; i < 6; i++) {
    m.update(1 / 60);
    await Promise.resolve();
  }
  assert.equal(goals.length, 2);
  assert.ok(Math.abs(Math.hypot(goals[0]!.x, goals[0]!.z - 39) - 2.8) < 1e-6, 'walks 2.8 m');
  assert.ok(goals[0]!.x > 0 && goals[0]!.z > 39, 'toward the door');
  assert.deepEqual(goals[1], { x: 4, z: 45 }, 'a distance past the target stops at it');
  const sec = actionDefs.find((s) => s.id === 'sec_glass')!;
  let follow: Record<string, unknown> | null = null;
  walk(sec.steps, (st) => void (st['do'] === 'playerWalkTo' && st['distance'] !== undefined && (follow = st)));
  assert.ok(follow && (follow['distance'] as number) >= 2.4 && (follow['distance'] as number) <= 3.2, 'Jay takes 3-4 steps after her');
});

test('dying during the Priya scene replays it from the start; the control stack always comes back', async () => {
  const g = makeGame();
  toScene(g);
  await advance(g, 7);
  assert.equal(g.control.state.move, 'slow');
  g.host.events.emit('player:died', {});
  assert.equal(g.control.state.move, 'free', 'control released on death');
  g.host.events.emit('game:restarted', { checkpoint: 'cp_security' });
  assert.equal(g.m.isRunning('sec_glass'), true);
  for (let i = 0; i < 200 * 60 && g.m.isRunning('sec_glass'); i++) {
    g.m.update(1 / 60);
    if (i % 3 === 0) await Promise.resolve();
    if (g.tasks.length) g.finishTask();
  }
  assert.equal(g.host.flags['sec_done'], true);
  assert.equal(g.control.state.move, 'free');
});

// ------------------------------------------------------------------------------- beat 6: biometric door, tunnel, valve

test('the tunnel: with the group not spawned in this run (restart, load, r09 jump), walking in spawns it', async () => {
  const g = makeGame();
  setFlags(g, { ...COVER_DONE, sec_done: true, medlab_open: true });
  assert.equal(g.groups.get('r09_tunnel')!.triggered, false);
  fire(g, 'trigger:r09_enter');
  assert.equal(count(g, 'group r09_tunnel'), 1);
  await until(g, () => !g.m.isRunning('tunnel_enter'));
  noWarnings(g);
});

/** What the enemy director does on a restart or a load, before the sequences hear of it: only cleared groups stay triggered. */
function resetGroups(g: Game): void {
  for (const [id, st] of g.groups) {
    st.cleared = g.host.flags[`group:${id}`] === 'cleared';
    st.triggered = st.cleared;
  }
}

test('the tunnel: a death after tunnel_enter finished restarts with the group out, its level trigger already spent', async () => {
  const g = makeGame();
  setFlags(g, { ...COVER_DONE, sec_done: true, medlab_open: true });
  fire(g, 'trigger:r09_enter');
  await until(g, () => !g.m.isRunning('tunnel_enter'));
  g.host.events.emit('player:died', {});
  delete g.host.flags['tunnel_started'];
  resetGroups(g);
  g.host.events.emit('game:restarted', { checkpoint: 'cp_flooded' });
  assert.equal(g.groups.get('r09_tunnel')!.triggered, true);
  assert.equal(count(g, 'group r09_tunnel'), 2);
  noWarnings(g);
});

test('the tunnel: a death while tunnel_enter runs spawns the group once more, quietly', async () => {
  const g = makeGame();
  setFlags(g, { ...COVER_DONE, sec_done: true, medlab_open: true });
  fire(g, 'trigger:r09_enter');
  await advance(g, 1);
  g.host.events.emit('player:died', {});
  resetGroups(g);
  g.host.events.emit('game:restarted', { checkpoint: 'cp_flooded' });
  assert.equal(g.m.isRunning('tunnel_enter'), true);
  assert.equal(count(g, 'group r09_tunnel'), 2);
  noWarnings(g);
});

test('tunnel_restore: a load spawns the group only between the door and the valve, never a cleared one, and not on a pause', () => {
  const load = (flags: Record<string, string | boolean>, from = 'title'): number => {
    const g = makeGame();
    setFlags(g, flags);
    resetGroups(g);
    g.host.events.emit('game:mode', { mode: 'playing', from });
    noWarnings(g);
    return count(g, 'group r09_tunnel');
  };
  assert.equal(load({ medlab_open: true }), 1);
  assert.equal(load({ sec_done: true }), 0, 'the door is shut: medlab_door spawns it');
  assert.equal(load({ medlab_open: true, valve_done: true }), 0, 'flooded');
  assert.equal(load({ medlab_open: true, 'group:r09_tunnel': 'cleared' }), 0, 'all dead');
  assert.equal(load({ medlab_open: true }, 'paused'), 0, 'a pause restores nothing');
});

// flooded-tunnel spec (overhaul-flooded-tunnel D9): the flood cutscene.
const FLOOD_END = ['despawnGroup r09_tunnel', 'npc spawn r09_flood_shambler', 'namedLight r10_beacon alarm emergency', 'event flood:klaxon', 'door D_R09_R10 sealed', 'checkpoint cp_valve'];
const VALVE_READY_FLAGS = { ...COVER_DONE, sec_done: true, medlab_open: true, tunnel_started: true };
const valveReady = (g: Game): void => setFlags(g, VALVE_READY_FLAGS);

test('once watched, skipping the flood cutscene at any point lands on the full end state', async () => {
  for (const at of [0.5, 5, 9, 11, 12.5, 15, 18]) {
    const g = makeGame();
    valveReady(g);
    const seen = new Set(['flood_cutscene']);
    g.host.seen = (id) => seen.has(id);
    fire(g, 'valve:r10_main');
    for (let t = 0; t < at; t += 1 / 60) g.m.update(1 / 60);
    assert.equal(g.m.skip(), true, `skippable at ${at} s`);
    await until(g, () => !g.m.isRunning('valve_turn'));
    for (const e of FLOOD_END) assert.ok(g.log.includes(e), `${e} (skipped at ${at} s)`);
    assert.equal(g.log.some((e) => e.startsWith('water')), false, `no flood (skipped at ${at} s)`);
    assert.equal(g.host.flags['valve_done'], true);
    assert.equal(g.control.state.move, 'free');
  }
});

// ------------------------------------------------------------------------------- beat 7: R11 Power Bay

const VALVE_DONE = { ...COVER_DONE, sec_done: true, medlab_open: true, tunnel_started: true, valve_done: true };
/** Jay opens the Power Bay's door (the scene's trigger). */
const openR11 = (g: Game): void => g.host.events.emit('door:opened', { id: 'D_R10_R11' });
// ------------------------------------------------------------------------------- beat 8: title card & stinger

/** slice-stinger: the bloom turns Priya's corpse on camera; she says nothing (her one breath is her kill's beat line). */

test('skipping the stinger ends the slice at once with the feed off', async () => {
  const g = makeGame(['title_card', 'stinger_priya']);
  g.host.events.emit('story:cliffhanger', {});
  await until(g, () => g.m.isRunning('stinger_priya'), 60);
  await advance(g, 1);
  assert.equal(g.ended(), 0);
  assert.equal(g.m.skip(), true);
  assert.equal(g.ended(), 1);
  assert.equal(g.feeds.at(-1)!.state, 'off');
  assert.equal(g.m.isRunning('stinger_priya'), false);
  assert.equal(g.control.state.move, 'free');
  assert.equal(count(g, 'npc spawn r08_thing instant') + count(g, 'npc spawn r08_thing'), 0, 'slice-stinger: nobody else in the surgery');
  await advance(g, 30);
  assert.equal(g.ended(), 1, 'never twice');
});

// ------------------------------------------------------------------------------- the whole chain

/** Plays the action half the way a player would: walk into each trigger, finish panel jobs, kill every group. */
async function playThrough(g: Game, events: string[]): Promise<void> {
  const beatDone = (flag: string): boolean => g.host.flags[flag] === true;
  const settle = async (flag: string, max = 200): Promise<void> => {
    for (let i = 0; i < max * 60 && !beatDone(flag); i++) {
      g.m.update(1 / 60);
      if (i % 3 === 0) await Promise.resolve();
      if (g.tasks.length) g.finishTask();
      for (const [id, st] of g.groups) if (st.triggered && !st.cleared && i % 120 === 119) g.clear(id);
    }
    assert.ok(beatDone(flag), `${flag} reached (events so far: ${events.join(', ')})`);
  };
  g.host.events.emit('drop:done', {});
  g.host.flags['drop_done'] = true;
  fire(g, 'trigger:r05_enter');
  await settle('contact_done');
  fire(g, 'trigger:r06_enter');
  fire(g, 'trigger:r06_door');
  await settle('cover_done');
  // A player who lets the R06 talk finish (stepping in early cuts it: D14, 2026-11-23).
  await until(g, () => !g.m.isRunning('cover_me'));
  fire(g, 'trigger:r07_enter');
  await settle('sec_done');
  g.host.events.emit('door:denied', { id: 'D_R07_R09', reason: 'x' });
  await settle('medlab_open');
  fire(g, 'trigger:r09_enter');
  await settle('tunnel_started');
  fire(g, 'trigger:r10_enter');
  fire(g, 'valve:r10_main');
  await settle('valve_done');
  await until(g, () => !g.m.isRunning('valve_turn'));
  fire(g, 'trigger:r10_ambush');
  await settle('ambush_done');
  for (let i = 0; i < 12 * 60 && g.m.isRunning('r10_ambush'); i++) g.m.update(1 / 60);
  openR11(g);
  await until(g, () => g.log.includes('event terminal:enable'), 30);
  await advance(g, 0.5);
  g.host.events.emit('terminal:solved', { id: 'r11_phase1_terminal', puzzleId: 'r11_phase1' });
  await until(g, () => g.log.includes('event cell:enable'), 30);
  await advance(g, 0.2);
  g.host.events.emit('dock:powered' as never, { id: 'r11_battery_dock' } as never);
  await settle('r11_powered');
  await until(g, () => !g.m.isRunning('r11_power_bay'));
  await until(g, () => !g.m.isRunning('r13d_transit_walk'));
  // r13d_transit_walk opens the train door, walks Jay in on cutscene rails, releases control, and emits trigger:r15a_boarded.
  await until(g, () => g.host.flags['r15a_boarded'] === true);
  g.host.events.emit('transit:stage:pullout' as never, { stage: 'pullout' } as never);
  await until(g, () => g.log.includes('sfx trainPullout'));
  g.host.events.emit('transit:stage:sea_tunnel' as never, { stage: 'sea_tunnel' } as never);
  await until(g, () => said(g, 'r16_pa_01') >= 1);
  g.host.events.emit('transit:stage:arrival' as never, { stage: 'arrival' } as never);
  await until(g, () => said(g, 'r15a_okafor_03') >= 1);
  g.host.events.emit('transit:stage:arrived' as never, { stage: 'arrived' } as never);
  await settle('transit_ride_done');
  await until(g, () => !g.m.isRunning('r15a_train_ride'));
  await settle('r16_finale_done');
  await until(g, () => !g.m.isRunning('r16_arrival_finale'));
  await until(g, () => !g.m.isRunning('title_card'));
  await settle('reveal_done');
  await until(g, () => !g.m.isRunning('stinger_priya'));
}

test('the whole action half runs from drop:done through R16 arrival finale, title card, and Priya stinger with every checkpoint, in order, no warnings', async () => {
  const g = makeGame();
  const events: string[] = [];
  await playThrough(g, events);
  const cps = g.log.filter((e) => e.startsWith('checkpoint ')).map((e) => e.slice(11));
  assert.deepEqual(cps, ['cp_contact_clear', 'cp_cover_done', 'cp_security_done', 'cp_valve', 'cp_r11_powered', 'cp_r16_arrived']);
  assert.equal(g.host.flags['r16_finale_done'], true);
  assert.equal(g.host.flags['reveal_done'], true);
  assert.equal(g.m.running().length, 0, 'nothing left running');
  noWarnings(g);
});

// ------------------------------------------------------------------------------- loads and restarts

test('a load or restart puts the doors the finished beats opened back, from the saved flags, and does nothing on a fresh game', () => {
  const fresh = makeGame(['action_restore']);
  fresh.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.equal(fresh.log.filter((e) => e.startsWith('door ')).length, 0);
  const g = makeGame(['action_restore']);
  setFlags(g, { ...COVER_DONE, drop_started: true, armory_open: true, sec_done: true, medlab_open: true, valve_done: true });
  g.host.events.emit('game:mode', { mode: 'title' });
  assert.equal(g.log.filter((e) => e.startsWith('door ')).length, 0, 'only on playing');
  g.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  for (const d of ['D_R03_R05 closed', 'D_R05_R06 closed', 'D_R06_R07 open', 'D_R07_R07a open', 'D_R07_R09 open', 'D_R10_R11 closed']) assert.ok(at(g, `door ${d}`) >= 0, d);
  assert.equal(at(g, 'door D_R10_R11 sealed'), -1);
  setFlags(g, { r11_powered: true });
  g.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.ok(at(g, 'door D_R13d_R11 open') >= 0 && at(g, 'door D_R13d_R15a closed') >= 0);
  assert.equal(at(g, 'door D_R13d_R11 sealed'), -1);
  noWarnings(g);
});

test('the Lab B objective is met once the pressure door is held, so its nudge cannot play later; an older save is put right on load', () => {
  const steps: Array<Record<string, unknown>> = [];
  walk(actionDefs.find((d) => d.id === 'cover_me')!.steps, (st) => void steps.push(st));
  const done = steps.filter((s) => s['do'] === 'completeObjective').map((s) => s['id']);
  assert.deepEqual(done, ['obj_hold_door', 'obj_survive_lab']);
  const g = makeGame(['action_restore']);
  setFlags(g, { ...COVER_DONE, 'obj:obj_survive_lab': 'active' });
  g.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.equal(g.host.flags['obj:obj_survive_lab'], 'done');
});

test('checkpoint-restore "Resume after a pause": returning from pause mid-scene restores nothing; a death restart still does', () => {
  const g = makeGame(['action_restore', 'quiet_restore', 'action_tunnel', 'action_climax']);
  setFlags(g, COVER_DONE);
  const before = g.log.length;
  g.host.events.emit('game:mode', { mode: 'paused', from: 'playing' });
  g.host.events.emit('game:mode', { mode: 'playing', from: 'paused' });
  for (let i = 0; i < 30; i++) g.m.update(1 / 30);
  assert.deepEqual(g.log.slice(before).filter((e) => e !== 'event game:mode'), [], 'Priya, the intercom and the doors are left as the scene put them');
  g.host.events.emit('game:restarted', { checkpoint: 'cp_cover_done' });
  for (let i = 0; i < 30; i++) g.m.update(1 / 30);
  assert.ok(at(g, 'door D_R06_R07 open') >= 0, 'death restart: the restore runs');
});

test('station-power "Power state survives checkpoints": a load after the blackout is on backup power, one before it is not', () => {
  const before = makeGame(['action_restore']);
  setFlags(before, { drop_started: true, drop_done: true });
  before.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.equal(at(before, 'power backup'), -1, 'cp_drop loads on main power');
  const after = makeGame(['action_restore']);
  setFlags(after, { drop_started: true, drop_done: true, contact_done: true, station_power: 'backup' });
  after.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.ok(at(after, 'power backup') >= 0);
  // A save made after the contact fight but before this change has no station_power flag.
  const old = makeGame(['action_restore']);
  setFlags(old, { drop_started: true, drop_done: true, contact_done: true });
  old.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.ok(at(old, 'power backup') >= 0, 'an older save loads dark too');
  noWarnings(after);
});

test('a counted loop inside a skipped sequence applies its body (a block, not an event loop)', () => {
  const d = validateSequences({
    'x.json': { id: 'blk', skippable: true, steps: [{ do: 'wait', s: 99 }, { do: 'loop', count: 1, steps: [{ do: 'say', line: 'climax_giles_02' }, { do: 'setFlag', flag: 'blockDone' }] }] },
  });
  const g = makeGame();
  const m = new SequenceManager(g.host, d);
  m.start('blk');
  assert.equal(m.skip(), true);
  assert.equal(g.host.flags['blockDone'], true);
  assert.ok(g.log.includes('played climax_giles_02'));
});

test('r11: powering the dock mid-line cuts the battery line before the next one, and his arms stay at his sides', async () => {
  const g = makeGame(['r11_power_bay']);
  setFlags(g, VALVE_DONE);
  openR11(g);
  await until(g, () => g.log.includes('event terminal:enable'), 30);
  await advance(g, 0.5);
  g.host.events.emit('terminal:solved', { id: 'r11_phase1_terminal', puzzleId: 'r11_phase1' });
  await until(g, () => g.log.includes('event cell:enable'), 30);
  await advance(g, 0.3);
  assert.ok(at(g, 'say r11_giles_phase2_battery') >= 0, 'the battery line plays');
  assert.ok(!g.log.includes('npc npcAnim giles point'), 'Giles does not point');
  assert.equal(count(g, 'stopLine r11_giles_phase2_battery'), 0, 'not cut before the dock is powered');
  g.host.events.emit('dock:powered' as never, { id: 'r11_battery_dock' } as never);
  await until(g, () => said(g, 'r11_giles_05') >= 1, 0.1);
  const stop = at(g, 'stopLine r11_giles_phase2_battery');
  assert.ok(stop > at(g, 'event dock:powered') && stop < at(g, 'say r11_giles_05'), 'the line is cut after the dock powers and before "Phase two"');
});

test('loading a save after cp_r11_powered restores R11 online with D_R13d_R11 open and does not replay r11_power_bay', async () => {
  const saved = { ...VALVE_DONE, r11_started: true, r11_powered: true, climax_done: true, 'cp:cp_r11_powered': true };
  const r = makeGame(['action_restore', 'r11_power_bay']);
  setFlags(r, saved);
  r.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.ok(at(r, 'door D_R13d_R11 open') >= 0, 'north transit door stays open');
  assert.ok(at(r, 'event r11:power_state') >= 0, 'terminal restored to online');
  assert.ok(at(r, 'event r11:hum_on') >= 0, 'generator hum restored');
  assert.ok(at(r, 'event terminal:set') >= 0, 'Phase 1 wall terminal restored solved');
  assert.ok(at(r, 'event dock:set') >= 0, 'Phase 2 battery dock restored locked_live instant');
  assert.ok(at(r, 'event cell:set') >= 0, 'Phase 2 spare cell hidden on restore');
  openR11(r);
  assert.equal(r.m.isRunning('r11_power_bay'), false, 'power bay sequence does not replay');
  noWarnings(r);
});

// -------------------------------------------------------------------- speaker (conversation) shots

function shotHost() {
  const frames: Array<{ at: { x: number; y: number; z: number } | null; duration: number; follow: boolean }> = [];
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const spots: Record<string, { x: number; y: number; z: number }> = {
    'npc:okafor': { x: 1, y: 1.6, z: 0 },
    'npc:giles': { x: 2, y: 1.6, z: 0 },
    'npc:start': { x: 9, y: 1.6, z: 9 },
  };
  const host: SequenceHost = {
    events: {
      on(name, fn) {
        const set = handlers.get(name) ?? new Set();
        handlers.set(name, set);
        set.add(fn);
        return () => set.delete(fn);
      },
      emit(name, payload) {
        for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
      },
    },
    flags: {} as Flags,
    resolve: (t) => (typeof t === 'string' ? (spots[t] ?? null) : null),
    warn: () => undefined,
    frame: (at, duration, _give, follow) => void frames.push({ at, duration, follow: follow !== undefined }),
    speakerTarget: (sp) => ({ medic: 'npc:okafor', engineer: 'npc:giles' })[sp] ?? null,
  };
  const speak = (speaker: string): void => host.events.emit('speech:started', { id: 'x', speaker });
  const def = (steps: unknown[]) => validateSequences({ 'shot.json': { id: 'shot', skippable: true, steps } })[0]!;
  const lastAt = () => frames.filter((f) => f.at).at(-1)?.at;
  return { host, frames, speak, def, lastAt, spots };
}

test('speaker shot: starts on the initial aim, turns to each NPC speaker (tracked) and holds on Jay', () => {
  const g = shotHost();
  const m = new SequenceManager(g.host, [g.def([{ do: 'playerFrame', target: 'speaker', initial: 'npc:start', duration: 0.5 }, { do: 'wait', s: 100 }])]);
  m.start('shot');
  assert.deepEqual(g.lastAt(), g.spots['npc:start']);
  g.speak('medic');
  assert.deepEqual(g.lastAt(), g.spots['npc:okafor']);
  const last = g.frames.at(-1)!;
  assert.equal(last.duration, 0.5);
  assert.equal(last.follow, true, 'the shot follows the NPC');
  g.speak('player');
  g.speak('pa');
  assert.deepEqual(g.lastAt(), g.spots['npc:okafor'], 'Jay and the PA keep the shot');
  g.speak('engineer');
  assert.deepEqual(g.lastAt(), g.spots['npc:giles']);
});

test('speaker shot: Jay talking to someone turns to the addressee; NPC lines still show the speaker', () => {
  const g = shotHost();
  const m = new SequenceManager(g.host, [g.def([{ do: 'playerFrame', target: 'speaker', initial: 'npc:start', duration: 0.5 }, { do: 'wait', s: 100 }])]);
  m.start('shot');
  const say = (speaker: string, to?: string): void => g.host.events.emit('speech:started', { id: 'x', speaker, ...(to ? { to } : {}) });
  say('player', 'giles');
  assert.deepEqual(g.lastAt(), g.spots['npc:giles'], 'an NPC id addressee');
  assert.equal(g.frames.at(-1)!.follow, true);
  say('player', 'medic');
  assert.deepEqual(g.lastAt(), g.spots['npc:okafor'], 'a speaker id addressee');
  const n = g.frames.length;
  say('player');
  say('player', 'player');
  say('player', 'nobody_here');
  assert.equal(g.frames.length, n, 'unaddressed, self-addressed or unknown addressees keep the shot');
  say('engineer', 'okafor');
  assert.deepEqual(g.lastAt(), g.spots['npc:giles'], 'an NPC speaking to someone is still shown speaking');
});

test('speaker shot: overheard background talk never turns the view', () => {
  const g = shotHost();
  const m = new SequenceManager(g.host, [g.def([{ do: 'playerFrame', target: 'speaker', initial: 'npc:start' }, { do: 'wait', s: 100 }])]);
  m.start('shot');
  const n = g.frames.length;
  g.host.events.emit('speech:started', { id: 'x', speaker: 'medic', priority: 'background' });
  assert.equal(g.frames.length, n);
});

test('speaker shot: a later explicit playerFrame ends it', () => {
  const g = shotHost();
  const m = new SequenceManager(g.host, [g.def([{ do: 'playerFrame', target: 'speaker' }, { do: 'wait', s: 1 }, { do: 'playerFrame', target: 'npc:giles', duration: 0 }, { do: 'wait', s: 100 }])]);
  m.start('shot');
  g.speak('medic');
  assert.deepEqual(g.lastAt(), g.spots['npc:okafor']);
  m.update(1.1);
  assert.deepEqual(g.lastAt(), g.spots['npc:giles']);
  const n = g.frames.length;
  g.speak('medic');
  assert.equal(g.frames.length, n, 'no longer listening');
});

test('speaker shot: skipping or ending the sequence releases the view', () => {
  const g = shotHost();
  const m = new SequenceManager(g.host, [g.def([{ do: 'playerFrame', target: 'speaker', initial: 'npc:okafor' }, { do: 'wait', s: 100 }])]);
  m.start('shot');
  assert.equal(m.skip(), true);
  assert.equal(g.frames.at(-1)!.at, null, 'cleared');
  const n = g.frames.length;
  g.speak('engineer');
  assert.equal(g.frames.length, n, 'listener gone');
});

// flooded-tunnel spec "The flood cutscene can be skipped once seen" (overhaul-flooded-tunnel D9).
test('skippableAfter: not skippable the first time, skippable once watched to the end', async () => {
  const d = validateSequences({ 'x.json': { id: 'flood', skippableAfter: 'flood_cutscene', steps: [{ do: 'wait', s: 2 }, { do: 'setFlag', flag: 'flooded', value: true }] } });
  const g = makeGame();
  const seen = new Set<string>();
  g.host.seen = (id) => seen.has(id);
  g.host.markSeen = (id) => void seen.add(id);
  const m = new SequenceManager(g.host, d);
  m.start('flood');
  assert.equal(m.skippable, false);
  assert.equal(m.skip(), false, 'the first time it plays through');
  for (let i = 0; i < 180; i++) m.update(1 / 60);
  assert.equal(m.isRunning('flood'), false);
  assert.ok(seen.has('flood_cutscene'), 'watched to the end is remembered');
  m.start('flood');
  assert.equal(m.skippable, true);
  assert.equal(m.skip(), true);
  assert.equal(g.host.flags['flooded'], true, 'the skip applies the end state');
});

test('light step forwards optional auxiliary power scale to host.light', () => {
  const d = validateSequences({
    'x.json': {
      id: 'lpow',
      steps: [
        { do: 'light', id: 'r11_bank_1a', pattern: 'steady', power: 1 },
        { do: 'light', id: 'r11_beacon_ne', pattern: 'off', power: 0 },
        { do: 'light', id: 'r10_beacon', pattern: 'alarm', tint: 'emergency' },
      ],
    },
  });
  const g = makeGame();
  new SequenceManager(g.host, d).start('lpow');
  assert.ok(g.log.includes('namedLight r11_bank_1a steady power=1'));
  assert.ok(g.log.includes('namedLight r11_beacon_ne off power=0'));
  assert.ok(g.log.includes('namedLight r10_beacon alarm emergency'));
});

test('the Juggernaut is present on the first CAM 10 update and never on CAM 09', async () => {
  const g = makeGame(['r16_arrival_finale']);
  let visible = false;
  g.host.events.on('transit:juggernaut_reveal', (payload) => {
    const { show } = payload as { show?: boolean };
    if (show === undefined) return;
    visible = show;
    if (visible) assert.match(g.feeds.at(-1)?.label ?? '', /^CAM 10/);
  });
  g.m.start('r16_arrival_finale');
  await until(g, () => g.feeds.at(-1)?.label?.startsWith('CAM 09') === true);
  assert.equal(visible, false);
  await until(g, () => g.feeds.at(-1)?.label?.startsWith('CAM 10') === true);
  assert.equal(visible, true);
  await until(g, () => g.feeds.at(-1)?.state === 'off');
  assert.equal(visible, false);
});

// transit-wing "Restoring the Arrival Terminal checkpoint starts the finale" (fix-r13d-r16-finale).
test('a load at cp_r16_arrived replays the arrival finale once, from a dark R16 with the squad in the car', async () => {
  const only = ['action_restore', 'r16_restore', 'r16_arrival_finale'];
  const saved: Flags = { station_power: 'backup', contact_done: true, tunnel_started: true, valve_done: true, r11_powered: true, transit_ride_done: true };
  const started = (g: Game): number => count(g, 'event transit:arrived_r16');
  // A load as the game does it: play begins from the title (restore scripts start), then the restart cancels and re-runs them.
  const load = async (g: Game): Promise<void> => {
    g.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
    g.host.events.emit('game:restarted', { checkpoint: 'cp_r16_arrived' });
    await advance(g, 0.5);
  };
  const g = makeGame(only);
  setFlags(g, saved);
  await load(g);
  assert.equal(started(g), 1);
  assert.equal(g.m.isRunning('r16_arrival_finale'), true);
  inOrder(g, ['light R16a off black', 'npc npcMoveTo giles instant', 'npc npcMoveTo okafor instant', 'event transit:arrived_r16']);
  assert.ok(g.log.includes('light R16b off black') && g.log.includes('namedLight r16a_train_cabin_a steady #ffb974 power=1'));
  g.host.events.emit('game:mode', { mode: 'paused', from: 'playing' });
  g.host.events.emit('game:mode', { mode: 'playing', from: 'paused' });
  await advance(g, 0.5);
  assert.equal(started(g), 1, 'a pause and resume does not start it again');
  // Quit to title during the finale, then Continue: the same save plays it again.
  g.host.events.emit('game:mode', { mode: 'title' });
  g.m.cancelAll();
  for (const key of Object.keys(g.host.flags)) delete g.host.flags[key];
  setFlags(g, saved);
  await load(g);
  assert.equal(started(g), 2);
  assert.equal(g.m.isRunning('r16_arrival_finale'), true);

  const done = makeGame(only);
  setFlags(done, { ...saved, r16_finale_done: true });
  await load(done);
  assert.equal(started(done), 0, 'a finished finale does not play again');
  assert.equal(done.m.isRunning('r16_arrival_finale'), false);
  const early = makeGame(only);
  setFlags(early, { station_power: 'backup', r11_powered: true });
  await load(early);
  assert.equal(started(early), 0, 'nothing before the ride has finished');
});

test('playerDamage action dispatches with minHp/source and clampScriptDamage enforces non-lethal floor across difficulties', async () => {
  assert.equal(clampScriptDamage(18, 100, 1.0, 15), 18, 'normal full hit above floor');
  assert.equal(clampScriptDamage(18, 25, 1.0, 15), 10, 'clamped to minHp on normal');
  assert.equal(clampScriptDamage(18, 25, 1.5, 15), 10 / 1.5, 'clamped accurately under 1.5x hard difficulty scaling');
  assert.equal(clampScriptDamage(18, 15, 1.0, 15), 0, 'zero damage when already at minHp');
  assert.equal(clampScriptDamage(18, 10, 1.0, 15), 0, 'zero damage when already below minHp');
  assert.equal(clampScriptDamage(40, 20, 1.0), 40, 'unbounded when minHp omitted');

  const calls: Array<{ amount: number; minHp?: number; source?: { x: number; y: number; z: number } | null }> = [];
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const host: SequenceHost = {
    events: {
      on(name, fn) {
        const s = handlers.get(name) ?? new Set();
        handlers.set(name, s);
        s.add(fn);
        return () => s.delete(fn);
      },
      emit(name, payload) {
        for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
      },
    },
    flags: {},
    resolve: (ref) => (ref === 'anchor:vent' ? { x: 1, y: 3.45, z: 2 } : null),
    warn: () => undefined,
    damagePlayer: (amount, o) => void calls.push({ amount, ...o }),
  };
  const seqs = validateSequences({
    test: [
      {
        id: 'dmg_test',
        trigger: { event: 'go' },
        steps: [
          { do: 'playerDamage', amount: 18, minHp: 15, source: 'anchor:vent' },
          { do: 'playerDamage', amount: 12 },
        ],
      },
    ],
  });
  const m = new SequenceManager(host, seqs);
  host.events.emit('go', {});
  m.update(0.016);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], { amount: 18, minHp: 15, source: { x: 1, y: 3.45, z: 2 } });
  assert.deepEqual(calls[1], { amount: 12 });
});
