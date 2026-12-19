/**
 * The quiet half (ADR-0023, intro-sequence spec): commons free time and the dawdle catch, the briefing trigger,
 * three morning rounds in any order, the Level 2 Card backtrack, TAG FM in rooms, the camera feed
 * glimpse, the PA call back and the drop. Every sequence loaded from data/sequences is checked against
 * the real dialogue, objectives, items, sounds and the slice01 level data (anchors, NPCs, doors), and
 * the chains are played headless on a host that dispatches events like the game does.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { sidearmAllowed } from '../game/sidearm.ts';
import { commonsStage, restoreCommons } from '../game/commonsStage.ts';
import { deskProgress } from '../world/setpieces/tagDesks.ts';
import { SAMPLE_URLS, SOUND_SPECS } from '../audio/sounds.ts';
import { DialogueLibrary } from '../dialogue/library.ts';
import { isParallel } from './actions.ts';
import type { CameraFeedOptions, SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags, Step } from './types.ts';
import { levelFileIds, readLevel } from '../data/levels/readLevel.ts';
import { contentFiles, episodeDir, episodeIds } from '../data/contentFolders.ts';

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const files: Record<string, unknown> = {};
for (const f of contentFiles('sequences')) files[f.name] = JSON.parse(readFileSync(f.url, 'utf8'));
const defs = validateSequences(files);
const byId = new Map(defs.map((d) => [d.id, d]));
const dialogueChapters: Record<string, unknown> = {};
for (const f of contentFiles('dialogue')) {
  if (f.name === 'speakers.json' || f.name === 'ui.json') continue;
  dialogueChapters[f.name.slice(0, -'.json'.length)] = JSON.parse(readFileSync(f.url, 'utf8'));
}
const library = new DialogueLibrary(json('../data/dialogue/speakers.json'), dialogueChapters);
const allLevels = levelFileIds().map((id) => readLevel(id) as any);
const anchors = new Set<string>(allLevels.flatMap((lv: any) => lv.rooms.flatMap((r: any) => (r.anchors ?? []).map((a: any) => a.id))));
const npcIds = new Set<string>(allLevels.flatMap((lv: any) => lv.rooms.flatMap((r: any) => (r.npcs ?? []).map((n: any) => n.id))));
const doorIds = new Set<string>(allLevels.flatMap((lv: any) => (lv.doors ?? []).map((d: any) => d.id)));
const roomIds = new Set<string>(allLevels.flatMap((lv: any) => lv.rooms.map((r: any) => r.id)));
const objectives: Record<string, any> = Object.assign(
  {},
  ...episodeIds()
    .filter((id) => existsSync(new URL('objectives.json', episodeDir(id))))
    .map((id) => JSON.parse(readFileSync(new URL('objectives.json', episodeDir(id)), 'utf8'))),
);
const groupIds = new Set<string>(allLevels.flatMap((lv: any) => lv.rooms.flatMap((r: any) => (r.spawns ?? []).map((sp: any) => sp.group)).filter(Boolean)));
const items = json('../data/items.json');
const triggerEmits = new Set<string>(allLevels.flatMap((lv: any) => lv.rooms.flatMap((r: any) => (r.triggers ?? []).map((t: any) => t.emit))));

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

test('every shipped sequence names only things that exist: lines, sounds, anchors, NPCs, doors, rooms, objectives, items', () => {
  assert.ok(byId.size >= 25);
  const npcSet = new Set([...npcIds, 'medbay_figure', 'r08_thing', 'researcher_a', 'giles', 'okafor', 'r09_flood_shambler', 'freight_sci_a']);
  // A `grownInside` kill spawns the creature that comes out of the victim (infection-kills spec).
  for (const def of defs) walk(def.steps, (s) => {
    if (s['do'] === 'kill') npcSet.add(typeof s['creatureId'] === 'string' ? s['creatureId'] : `${String(s['npc'])}_creature`);
    // A scene may lay down a body of its own (ep02-josh-death: Josh where he fell).
    if (s['do'] === 'spawn' && typeof s['npc'] === 'string') npcSet.add(s['npc']);
  });
  for (const def of defs.filter((d) => !d.id.startsWith('test_') && !d.id.startsWith('cutscene_test'))) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      if (s['do'] === 'say') {
        // A say may be a pool of lines said in turn (medbay-attack: Jay's shouts at the glass).
        for (const line of Array.isArray(s['line']) ? (s['line'] as string[]) : [s['line'] as string]) {
          assert.ok(library.hasLine(line), `${where} line ${line}`);
          assert.equal(library.line(line).priority, 'story', `${where} ${line} must be story priority`);
        }
      }
      if (s['do'] === 'sfx') assert.ok((s['id'] as string) in SOUND_SPECS || (s['id'] as string) in SAMPLE_URLS, `${where} sound ${String(s['id'])}`);
      if (s['do'] === 'setObjective' || s['do'] === 'completeObjective') assert.ok(String(s['id']) in objectives, `${where} objective ${String(s['id'])}`);
      if (s['do'] === 'giveItem') assert.ok(String(s['item']) in items, `${where} item`);
      if (s['do'] === 'doorState' || s['do'] === 'doorPry') assert.ok(doorIds.has(s['id'] as string), `${where} door ${String(s['id'])}`);
      if (['spawnGroup', 'despawnGroup', 'alertGroup', 'waitGroup'].includes(String(s['do']))) assert.ok(groupIds.has(s['group'] as string), `${where} group ${String(s['group'])}`);
      if (s['do'] === 'lightState') assert.ok(roomIds.has(s['room'] as string), `${where} room ${String(s['room'])}`);
      if (typeof s['npc'] === 'string') assert.ok(npcSet.has(s['npc']), `${where} npc ${s['npc']}`);
      if (s['do'] === 'kill') for (const l of Object.values((s['lines'] as Record<string, string> | undefined) ?? {})) assert.ok(library.hasLine(l), `${where} cue line ${l}`);
      for (const field of ['to', 'target', 'at', 'from', 'lookAt', 'glass']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchors.has(v.slice(7)), `${where}.${field} ${v}`);
        if (typeof v === 'string' && v.startsWith('door:')) assert.ok(doorIds.has(v.slice(5)), `${where}.${field} ${v}`);
        if (typeof v === 'string' && v.startsWith('npc:')) assert.ok(npcSet.has(v.slice(4)), `${where}.${field} ${v}`);
      }
      const args = s['args'] as Record<string, unknown> | undefined;
      if (typeof args?.['at'] === 'string') assert.ok(anchors.has((args['at'] as string).slice(7)), `${where} task anchor ${String(args['at'])}`);
    });
    const ev = def.trigger?.event;
    if (ev && /^(trigger|round|commons|area):/.test(ev) && !ev.startsWith('round:complete') && !ev.startsWith('trigger:fired')) {
      assert.ok(triggerEmits.has(ev) || ev === 'commons:dawdle', `${def.id}: trigger ${ev} is not emitted by any level trigger`);
    }
  }
});

// ------------------------------------------------------------------------------- harness

function makeGame(only?: string[]) {
  const log: string[] = [];
  const checkpoints = new Map<string, Flags>();
  const control = new ControlStack();
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const feeds: CameraFeedOptions[] = [];
  /** Every NPC step as the director would get it. */
  const npcSteps: Array<{ action: string; step: Readonly<Record<string, unknown>> }> = [];
  const host: SequenceHost = {
    events: {
      on(name, fn) {
        const set = handlers.get(name) ?? new Set();
        handlers.set(name, set);
        set.add(fn);
        return () => set.delete(fn);
      },
      emit(name, payload) {
        log.push(`event ${name}${payload && (payload as any).which ? ` ${(payload as any).which}` : ''}`);
        for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
      },
    },
    flags: {} as Flags,
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => void log.push(`warn ${m}`),
    pushControl: (over, owner) => control.push(over, owner),
    lookAt: () => undefined,
    clampLook: () => undefined,
    frame: (at) => void log.push(at ? 'frame' : 'unframe'),
    walkTo: () => Promise.resolve(),
    placePlayer: () => void log.push('place'),
    fade: () => undefined,
    cameraShake: () => void log.push('shake'),
    sfx: (id) => void log.push(`sfx ${id}`),
    score: (id, o) => void log.push(`score ${id} ${o.cue ?? (o.stinger ? `stinger ${o.stinger}` : 'load')}`),
    radio: (track, at) => void log.push(track ? `radio ${track}${at ? '' : ' nowhere'}` : 'radio stop'),
    say: (line, opts) => {
      log.push(`say ${line}${opts?.overlap ? ' overlap' : ''}`);
      return { done: Promise.resolve() };
    },
    markLinePlayed: (line) => void log.push(`played ${line}`),
    stopSpeech: () => void log.push('stopSpeech'),
    checkpoint: (id) => {
      checkpoints.set(id, { ...host.flags });
      log.push(`checkpoint ${id}`);
    },
    setDoor: (id, state) => (log.push(`door ${id} ${state}`), true),
    setLight: (room, pattern, tint) => (log.push(`light ${room} ${pattern}${tint ? ` ${tint}` : ''}`), true),
    glass: (id, state) => void log.push(`glass ${id} ${state}`),
    ventState: (id, state, instant) => void log.push(`vent ${id} ${state}${instant ? ' instant' : ''}`),
    hush: (speakers, _s, keep) => void log.push(speakers ? `hush ${speakers.join(',')}${keep?.length ? ` keep ${keep.join(',')}` : ''}` : 'hush off'),
    intercom: (id, live) => (log.push(`intercom ${id} ${live ? 'on' : 'off'}`), true),
    cameraFeed: (id, opts) => (feeds.push(opts), void log.push(`feed ${id} ${opts.state}`)),
    // Squad placement steps (unify-checkpoint-restore): everyone counts as in the room.
    squadRegroup: () => [],
    inRoom: () => true,
    squadPlaceIn: () => [],
    squadCatchUpIn: () => [],
    npc: (action, step) => {
      npcSteps.push({ action, step });
      const extra =
        step['anim']
          ? ` ${String(step['anim'])}`
          : step['task']
            ? ` ${String(step['task'])}`
            : action === 'npcLookAt' && step['target']
              ? ` ${String(step['target'])}`
              : '';
      log.push(`npc ${action} ${String(step['npc'])}${extra}${step['instant'] ? ' instant' : ''}${step['stay'] ? ' stay' : ''}`);
      if (action === 'npcMoveTo') log.push(`to ${String(step['npc'])} ${String(step['to'])}`);
    },
  };
  const m = new SequenceManager(host, only ? defs.filter((d) => only.includes(d.id)) : defs);
  return { m, host, log, control, feeds, npcSteps, checkpoints };
}
type Game = ReturnType<typeof makeGame>;

/** Step the manager `seconds` of simulated time, letting resolved lines settle. */
async function advance(g: Game, seconds: number): Promise<void> {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    g.m.update(1 / 60);
    if (i % 3 === 0) await Promise.resolve();
  }
}
/** What a level trigger does (Level.fire): `trigger:fired`, then the emit name itself. */
function fire(g: Game, emit: string): void {
  g.host.events.emit('trigger:fired', { id: `t_${emit}`, event: emit });
  g.host.events.emit(emit, { id: `t_${emit}` });
}
/** Step until `cond` holds (one frame at a time), up to `max` simulated seconds. */
async function until(g: Game, cond: () => boolean, max = 200): Promise<void> {
  for (let i = 0; i < max * 60 && !cond(); i++) {
    g.m.update(1 / 60);
    if (i % 3 === 0) await Promise.resolve();
  }
  assert.ok(cond(), 'condition not reached');
}
const said = (g: Game, line: string): number => g.log.filter((e) => e === `say ${line}` || e === `say ${line} overlap`).length;
const count = (g: Game, entry: string): number => g.log.filter((e) => e === entry).length;
const noWarnings = (g: Game): void => assert.ok(!g.log.some((e) => e.startsWith('warn')), g.log.filter((e) => e.startsWith('warn')).join('\n'));
const endIntro = (g: Game, skipped = false): void => {
  g.host.flags['introSeen'] = true;
  g.host.events.emit('sequence:ended', { id: 'intro_shift_change', cancelled: false, skipped });
};

// ------------------------------------------------------------------------------- commons

test('a cancelled intro (back to the title) does not start free time', () => {
  const g = makeGame();
  g.host.events.emit('sequence:ended', { id: 'intro_shift_change', cancelled: true, skipped: false });
  assert.equal(g.m.isRunning('commons_free'), false);
});

// ------------------------------------------------------------------------------- rounds

const complete = {
  hydro: (g: Game) => fire(g, 'round:hydro_log'),
  dive: (g: Game) => {
    g.host.events.emit('item:given', { id: 'sample_case' });
    fire(g, 'round:dive_case');
  },
  admin: (g: Game) => g.host.events.emit('item:given', { id: 'card_l2' }),
};
const perms = <T,>(xs: T[]): T[][] => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));

test('the three rounds in any of the six orders: one checkpoint each, objectives done, the way back after the third', async () => {
  for (const order of perms(['hydro', 'dive', 'admin'] as const)) {
    const g = makeGame();
    g.host.flags['briefingSeen'] = true;
    for (let i = 0; i < order.length; i++) {
      complete[order[i]!](g);
      await advance(g, 4);
      const saved = g.checkpoints.get(`cp_round_${order[i]}`)!;
      assert.equal(commonsStage(saved), i + 1, 'checkpoint captures occupancy before a return visit');
      assert.equal(saved['obj:round_return'], i === 2 ? 'active' : undefined);
      complete[order[i]!](g);
      g.host.events.emit('round:complete', { which: order[i] });
      g.host.events.emit('rounds:progress', { which: order[i] });
      assert.equal(commonsStage(g.host.flags), i + 1, 'repeating an errand cannot advance the stage');
      assert.equal(g.host.flags[`round_${order[i]}_done`], true, order.join());
      assert.equal(g.host.flags['rounds_done'], i === 2 ? true : undefined, `${order.join()} after ${i + 1}`);
    }
    await advance(g, 20);
    for (const r of order) assert.equal(count(g, `checkpoint cp_round_${r}`), 1, `${order.join()} ${r}`);
    assert.equal(said(g, 'pa_gallery_call_01'), 1);
    assert.equal(said(g, 'rounds_giles_radio_01'), 1);
    assert.equal(said(g, 'pa_quarantine_01'), 1, 'the PA repeats once, after the first round only');
    assert.equal(count(g, 'event rounds:all_done'), 1);
    assert.equal(g.host.flags['rounds_done'], true);
    assert.ok(!g.log.some((e) => e.startsWith('npc npcFollow') && e.endsWith('stay')), 'the squad is not sent ahead; the drop places it (gallery-drop spec)');
    noWarnings(g);
  }
});

test('the officers cross only on the live return, and entering the gallery retires even a blocked crossing', async () => {
  const g = makeGame(['commons_officers', 'commons_officers_retire']);
  const record = g.host.npc!;
  g.host.npc = (action, step) => {
    record(action, step);
    if (action === 'npcMoveTo') return new Promise<void>(() => {});
  };
  g.host.flags.rounds_done = true;
  g.host.events.emit('rounds:all_done');
  const countSteps = (action: string): number => g.npcSteps.filter((s) => s.action === action).length;
  assert.equal(countSteps('npcMoveTo'), 0);
  g.host.events.emit('room:entered', { id: 'R02' });
  await advance(g, 1);
  assert.equal(countSteps('npcMoveTo'), 2);
  assert.ok(g.m.isRunning('commons_officers'));
  g.host.npcWaiting = () => true; // A departure never waits for a streamed body to appear.
  g.host.events.emit('room:entered', { id: 'R03' });
  assert.ok(!g.m.isRunning('commons_officers'));
  assert.equal(countSteps('despawn'), 2);
  assert.ok(!g.log.includes('stopSpeech'));
  g.host.events.emit('room:entered', { id: 'R02' });
  await advance(g, 1);
  assert.equal(countSteps('spawn'), 2);
  assert.equal(countSteps('npcMoveTo'), 2);
  noWarnings(g);
});

test('the changing shift only releases real Commons actors, once each', () => {
  const departures = json('../data/episodes/ep01/commonsDepartures.json') as string[][];
  const slice = readLevel('slice01') as { rooms: { id: string; npcs?: { id: string }[] }[] };
  const crew = new Set(slice.rooms.find((room) => room.id === 'R02')!.npcs!.map((npc) => npc.id));
  for (const id of departures.flat()) assert.ok(crew.delete(id), `unknown or duplicate departure ${id}`);
  assert.equal(crew.size, 0, 'no assigned crew should remain after the last return');
});

test('legacy round checkpoints recover the stage and gallery approach without replaying live events', () => {
  assert.equal(commonsStage({}), 0);
  assert.equal(commonsStage({ commons_changed_1: true }), 1);
  assert.equal(commonsStage({ commons_changed_2: true }), 2);
  assert.equal(commonsStage({ rounds_done: true }), 3);
  assert.equal(commonsStage({ drop_started: true }), 3);
  const g = makeGame();
  // The old auto-save preceded both the last rounds:progress and rounds:all_done.
  Object.assign(g.host.flags, { round_hydro_done: true, round_admin_done: true, round_dive_done: true });
  restoreCommons(g.host.flags);
  const recovered = { ...g.host.flags };
  restoreCommons(g.host.flags);
  assert.deepEqual(g.host.flags, recovered);
  g.host.events.emit('game:restarted', { checkpoint: 'cp_round_dive' });
  assert.equal(g.host.flags['obj:round_return'], 'active');
  assert.equal(g.host.flags.rounds_done, true);
  assert.ok(g.log.includes('event blinds:set') && g.log.includes('event drop:approach'));
  assert.equal(count(g, 'event rounds:all_done'), 0);
  assert.equal(said(g, 'pa_gallery_call_01'), 0);
  assert.ok(!g.npcSteps.some((s) => s.action === 'spawn'));
  const late: Flags = { drop_done: true, 'obj:round_return': 'done' };
  restoreCommons(late);
  assert.equal(late['obj:round_return'], 'done');
});

test('one room scene owns the badge refusal, with no repeat after leaving or loading an old save', async () => {
  const g = makeGame();
  g.host.flags.briefingSeen = true;
  const badge = ['01', '02', '03', '04'].map((n) => 'overheard_reception_1_' + n);
  const ambient = json('../data/episodes/ep01/overheard.json').exchanges as { lines: string[] }[];
  assert.ok(ambient.every((e) => !e.lines.some((id) => badge.includes(id))));
  fire(g, 'trigger:admin_enter');
  await advance(g, 2);
  fire(g, 'trigger:admin_enter');
  await advance(g, 2);
  assert.deepEqual(g.log.filter((e) => e.startsWith('say ')), [...badge, 'admin_assistant_01'].map((id) => 'say ' + id));
  assert.equal(g.host.flags.heard_overheard_reception_1, true);
  assert.ok(g.log.includes('to exec_1 anchor:admin_hall_post'));
  noWarnings(g);

  for (const flag of ['seq:admin_moment', 'heard_overheard_reception_1']) {
    const old = makeGame();
    Object.assign(old.host.flags, { briefingSeen: true, [flag]: true });
    fire(old, 'trigger:admin_enter');
    await advance(old, 2);
    assert.equal(said(old, badge[0]!), 0);
    assert.equal(deskProgress(old.host.flags, null, null).reception, Infinity);
  }
});

test('leaving during the refusal drops its replies and releases the analyst to the hall', async () => {
  const g = makeGame();
  g.host.flags.briefingSeen = true;
  let inside = true;
  g.host.inRoom = () => inside;
  const record = g.host.say!;
  g.host.say = (line, opts) => {
    const speech = record(line, opts);
    return line === 'overheard_reception_1_02' ? { done: new Promise<void>(() => {}) } : speech;
  };
  fire(g, 'trigger:admin_enter');
  await until(g, () => said(g, 'overheard_reception_1_02') > 0);
  inside = false;
  await advance(g, 1);
  assert.equal(g.m.isRunning('admin_moment'), false);
  assert.ok(g.log.includes('to exec_1 anchor:admin_hall_post'));
  inside = true;
  fire(g, 'trigger:admin_enter');
  await advance(g, 1);
  assert.equal(said(g, 'overheard_reception_1_01'), 1);
  assert.equal(said(g, 'overheard_reception_1_03'), 0);
  assert.equal(said(g, 'admin_assistant_01'), 0);
});

test('the card can be collected during the call and leaving settles the desk independently of ownership', async () => {
  for (const early of [false, true]) {
    const g = makeGame();
    g.host.flags.briefingSeen = true;
    let inside = true;
    g.host.inRoom = () => inside;
    fire(g, 'trigger:hale_office');
    if (early) complete.admin(g);
    assert.ok(g.m.isRunning('admin_hale'));
    assert.equal(deskProgress(g.host.flags, null, 0).office, 0);
    inside = false;
    await advance(g, 1);
    assert.ok(!g.m.isRunning('admin_hale'));
    assert.equal(deskProgress(g.host.flags, null, null).office, Infinity);
    assert.equal(!!g.host.flags.round_admin_done, early);
    inside = true;
    fire(g, 'trigger:hale_office');
    complete.admin(g);
    await advance(g, 1);
    assert.equal(said(g, 'admin_hale_01'), 1);
    assert.equal(said(g, 'admin_jay_01'), 0);
    assert.equal(count(g, 'event round:complete admin'), 1);
    assert.equal(deskProgress(g.checkpoints.get('cp_round_admin')!, null, null).office, Infinity);
  }
});

// ------------------------------------------------------------------------------- the drop

test('holster-until-the-drop: Jay is unarmed on every load until the drop raises the pistol, and armed after', async () => {
  const armed = (g: Game): boolean => sidearmAllowed(g.host.flags, true);
  // Only the drop arms Jay: no other sequence sets the flags the rule reads.
  for (const def of defs.filter((d) => d.id !== 'drop' && !d.id.startsWith('test_'))) {
    walk(def.steps, (s) => {
      if (s['do'] === 'setFlag') assert.ok(s['flag'] !== 'gunDrawn' && s['flag'] !== 'drop_done', `${def.id} sets ${String(s['flag'])}`);
    });
  }
  // The Fire / Reload prompt waits for `combat:first`; no sequence may raise it, so it cannot show to an unarmed Jay.
  for (const def of defs) {
    walk(def.steps, (s) => {
      if (s['do'] === 'emit') assert.notEqual(s['event'], 'combat:first', `${def.id} emits combat:first`);
    });
  }
  const g = makeGame();
  assert.equal(armed(g), false, 'new game');
  endIntro(g);
  assert.equal(armed(g), false, 'after the intro (a cp_intro load)');
  g.host.flags['briefingSeen'] = true;
  for (const r of ['hydro', 'dive', 'admin'] as const) complete[r](g);
  await advance(g, 30);
  assert.equal(g.host.flags['rounds_done'], true);
  assert.equal(armed(g), false, 'after the rounds (a cp_round_* load)');
  fire(g, 'trigger:gallery_enter');
  await until(g, () => g.log.includes('npc despawn researcher_b_creature'), 120);
  assert.equal(armed(g), false, 'at the reveal, a mid-drop restart returns to a pre-drop checkpoint');
  await until(g, () => g.log.includes('sfx ductBang'), 20);
  assert.equal(armed(g), true, 'from the first duct bang');
  await until(g, () => !g.m.isRunning('drop'), 120);
  assert.equal(armed(g), true, 'a cp_drop load');
  const old = { ...g.host.flags };
  delete old['gunDrawn'];
  assert.equal(sidearmAllowed(old, true), true, 'a save from after the drop that never had gunDrawn');
  noWarnings(g);
});

test('the escape releases both temporary looks and poses before the handoff', async () => {
  const g = makeGame(['drop']);
  g.host.flags['rounds_done'] = true;
  fire(g, 'trigger:gallery_enter');
  await until(g, () => g.log.includes('to heins anchor:heins_glass'), 120);
  assert.equal(count(g, 'event labb:settled'), 1);
  for (const npc of ['giles', 'okafor']) {
    const actions = g.npcSteps.filter(({ step }) => step['npc'] === npc);
    const looks = actions.filter((s) => s.action === 'npcLookAt');
    assert.ok(looks.some(({ step }) => step['target'] !== 'none'));
    assert.equal(looks.at(-1)?.step['target'], 'none');
    assert.equal(actions.filter((s) => s.action === 'npcAnim').at(-1)?.step['anim'], 'idle');
  }
  noWarnings(g);
});

test('the drop aftermath only depends on drop_done, even on repeated restart or a legacy load', async () => {
  const g = makeGame(['quiet_restore', 'drop']);
  g.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.equal(count(g, 'event labb:settled'), 0);
  g.host.flags['rounds_done'] = true;
  const before = { ...g.host.flags };
  fire(g, 'trigger:gallery_enter');
  await until(g, () => g.log.includes('event labb:settled'), 120);
  assert.ok(g.m.isRunning('drop') && !g.host.flags['drop_done']);
  g.host.events.emit('player:died', {});
  g.host.flags = before;
  g.log.length = 0;
  g.host.events.emit('game:restarted', { checkpoint: 'cp_round_admin' });
  await advance(g, 8);
  assert.ok(!g.m.isRunning('drop') && !g.host.flags['drop_done']);
  assert.ok(!g.log.some((e) => /^(npc npcLookAt |sfx duct|event drop:done)/.test(e)));
  assert.equal(count(g, 'event labb:settled'), 0);
  assert.ok(g.log.includes('event labb:clear') && g.log.includes('vent labb_vent closed instant'));
  g.log.length = 0;
  g.host.flags['drop_done'] = true;
  for (const checkpoint of ['cp_drop', 'cp_drop', 'cp_first_contact']) {
    g.host.events.emit('game:restarted', { checkpoint });
    assert.equal(count(g, 'npc kill researcher_b instant'), 1);
    assert.equal(count(g, 'vent labb_vent open instant'), 1);
    assert.equal(count(g, 'event labb:settled'), 1);
    assert.ok(!g.log.some((e) => /^(sfx |npc npcLookAt |event labb:(blackout|clear)|event drop:done)/.test(e)));
    noWarnings(g);
    g.log.length = 0;
  }
});

test('the cameraFeed action: validates, fills the host call, warns without a host,', async () => {
  const ok = validateSequences({
    'x.json': { id: 'cam_ok', steps: [{ do: 'cameraFeed', id: 'a', from: 'anchor:cam04_pos', lookAt: 'anchor:cam04_look', state: 'live', fullscreen: true }] },
  });
  assert.equal(ok.length, 1);
  assert.throws(() => validateSequences({ 'x.json': { id: 'cam_bad', steps: [{ do: 'cameraFeed', id: 'a', state: 'sideways' }] } }));
  const g = makeGame();
  const d = validateSequences({ 'x.json': { id: 'cam_ok', steps: [{ do: 'cameraFeed', id: 'a', from: [1, 2, 3], lookAt: [0, 0, 0], state: 'live' }] } });
  const gm = new SequenceManager(g.host, d);
  assert.equal(gm.start('cam_ok'), true);
  assert.equal(g.feeds.length, 1);
  assert.equal(g.feeds[0]!.state, 'live');
  const bare = makeGame();
  delete (bare.host as { cameraFeed?: unknown }).cameraFeed;
  new SequenceManager(bare.host, d).start('cam_ok');
  assert.ok(bare.log.some((e) => e.startsWith('warn')), 'no host: a warning, not a crash');
});

// ------------------------------------------------------------------------------- restore, walk-by, ruined room

test('resuming after the briefing keeps the chief at her final mark without restarting the exchange', async () => {
  const played = makeGame(['briefing_gallery']);
  played.host.flags.introSeen = true;
  fire(played, 'trigger:gallery_brief_spot');
  await until(played, () => !!played.host.flags.briefingSeen);
  const lastMove = (g: Game) => g.npcSteps.filter(({ action, step }) =>
    action === 'npcMoveTo' && step['npc'] === 'heins').at(-1)?.step;
  const destination = lastMove(played)?.['to'];
  assert.ok(destination);
  for (const rounds_done of [false, true]) {
    const loaded = makeGame(['quiet_restore']);
    Object.assign(loaded.host.flags, played.host.flags, { rounds_done });
    loaded.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
    assert.equal(lastMove(loaded)?.['to'], destination);
    assert.equal(lastMove(loaded)?.['instant'], true, 'no walk on load');
    assert.ok(!loaded.npcSteps.some(({ action, step }) =>
      action === 'npcLookAt' && step['target'] !== 'none' && ['heins', 'giles', 'okafor'].includes(String(step['npc']))));
    noWarnings(loaded);
  }
});

test('quiet_restore on a load: radio, commons changes and the drop aftermath come back from the flags; a fresh game does nothing', async () => {
  const fresh = makeGame(['quiet_restore']);
  fresh.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.equal(count(fresh, 'event intro:sub_docked'), 0, 'a new game plays the approach');
  assert.equal(fresh.log.filter((e) => e.startsWith('radio') || e.startsWith('npc') || e.startsWith('light') || e.startsWith('glass')).length, 0);
  const g = makeGame(['quiet_restore']);
  Object.assign(g.host.flags, { introSeen: true, briefingSeen: true, radio_place: 'commons', commons_changed_1: true, commons_changed_2: true, rounds_done: true, drop_started: true, drop_done: true });
  g.host.events.emit('game:mode', { mode: 'title' });
  assert.equal(g.log.filter((e) => e.startsWith('radio')).length, 0, 'only on playing');
  g.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.equal(count(g, 'event intro:sub_docked'), 1, 'loading after shift change reconnects the berth');
  assert.equal(count(g, 'radio tag_fm_01'), 1);
  assert.ok(g.log.includes('npc npcTask dock_guard return_to_desk instant'), 'post-intro restore seats the dock guard at his desk');
  assert.equal(count(g, 'event screen:set'), 1);
  assert.ok(!g.log.some((e) => e.includes(' cook ')), 'the finished shift does not try to move the departed cook');
  assert.ok(!g.log.some((e) => e.includes('priya_exit')), 'no one is sent to the old doorway spot');
  assert.ok(!g.log.some((e) => e.startsWith('to priya')), 'no priya_met flag: Priya is left alone');
  const met = makeGame(['quiet_restore']);
  Object.assign(met.host.flags, { introSeen: true, priya_met: true });
  met.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.ok(met.log.includes('to priya anchor:priya_offstage'), 'Load after the intro: Priya waits off-stage, out of every view');
  assert.equal(met.host.flags['obj:obj_briefing'], 'active', 'cp_intro precedes commons_free, so the load must restore the briefing');
  assert.ok(met.log.includes('to giles anchor:brief_giles') && met.log.includes('to okafor anchor:brief_okafor'));
  assert.equal(g.host.flags['obj:obj_briefing'], undefined, 'a later checkpoint never reopens the briefing');
  const afterR08 = makeGame(['quiet_restore']);
  Object.assign(afterR08.host.flags, { introSeen: true, priya_met: true, sec_done: true });
  afterR08.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.ok(!afterR08.log.some((e) => e.startsWith('to priya')), 'after R08 the action restore owns her body');
  assert.ok(g.log.includes('event blinds:set'), 'blinds up from rounds_done');
  assert.ok(g.log.includes('npc kill researcher_b instant'), 'Voss lies dead and torn, the creature stands (infection-kills spec)');
  assert.equal(g.log.includes('npc npcAnim researcher_b shamble instant'), false);
  assert.ok(g.log.includes('light R04 alarm emergency') && g.log.includes('light R03 steady emergency'));
  assert.equal(g.log.includes('glass labb cracked'), false);
  noWarnings(g);
  // Muted stays muted; only the mid-quiet pieces apply before the drop.
  const muted = makeGame(['quiet_restore']);
  Object.assign(muted.host.flags, { radio_place: 'none', radio_muted: true, commons_changed_1: true });
  muted.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.ok(muted.log.includes('to cook anchor:cook_stand') && muted.log.includes('npc npcAnim cook idle instant'), 'Bram returns before the shift ends');
  assert.equal(count(muted, 'radio tag_fm_01'), 0);
  assert.equal(count(muted, 'event screen:set'), 1);
  assert.ok(!muted.log.some((e) => e.startsWith('light') || e.startsWith('glass')));
  // Only the kitchen radio comes back; a save from when the radio could move to other rooms loads with it off.
  for (const place of ['commons', 'hydro', 'dive', 'ruined']) {
    const r = makeGame(['quiet_restore']);
    r.host.flags['radio_place'] = place;
    r.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
    assert.equal(count(r, 'radio tag_fm_01'), place === 'commons' ? 1 : 0, place);
    if (place !== 'commons') assert.equal(r.host.flags['radio_place'], 'none', place);
    assert.ok(!r.log.some((e) => e.includes('hydro_radio') || e.includes('dive_radio') || e.includes('r05_radio')), place);
  }
});
