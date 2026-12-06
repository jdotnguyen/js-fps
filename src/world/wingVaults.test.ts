import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { SAMPLE_URLS } from '../audio/sounds/index.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { isParallel } from '../script/actions.ts';
import type { SequenceHost } from '../script/host.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import type { Flags, Step } from '../script/types.ts';

// research-wing spec, "The vault guard post", "The guards stop Josh at the vault desk", "Waiting at the vault desk",
// "The way north is shut in Josh's act", "The papers on the vault desk", "Dim vaults with their creatures pacing"
// (openspec ep02-vault-checkpoint D1-D8).

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('research_wing') as LevelData;
const defs = validateSequences({ 'episodes/ep02/sequences/wing_vaults.json': json('../data/episodes/ep02/sequences/wing_vaults.json') });
const lines = new Map<string, any>((json('../data/episodes/ep02/dialogue/wing_vaults.json').lines as any[]).map((l) => [l.id, l]));
const objectives = json('../data/episodes/ep02/objectives.json');

const room = (id: string) => level.rooms.find((r) => r.id === id)!;
const w2 = room('W2');
const anchorList = level.rooms.flatMap((r) => (r.anchors ?? []).map((a) => ({ ...a, room: r.id })));
const anchors = new Set(anchorList.map((a) => a.id));
const npcs = new Set(level.rooms.flatMap((r) => (r.npcs ?? []).map((n) => n.id)));

function walk(steps: Step[], visit: (s: Record<string, unknown>) => void): void {
  for (const step of steps) {
    if (isParallel(step)) walk(step.parallel, visit);
    else {
      const s = step as unknown as Record<string, unknown>;
      visit(s);
      for (const branch of ['then', 'else'] as const) if (Array.isArray(s[branch])) walk(s[branch] as Step[], visit);
    }
  }
}

/** Is (x, z) inside one of the room's 4 m cells (centred on cell * 4)? */
const inRoom = (id: string, x: number, z: number): boolean =>
  (room(id).layout?.cells ?? []).some(([cx, cz]) => Math.abs(x - cx! * 4) <= 2 && Math.abs(z - cz! * 4) <= 2);

test('the way north is locked in Josh\'s act', () => {
  const door = level.doors.find((d) => d.id === 'D_W1_W2')!;
  assert.equal(door.state, 'locked');
  assert.equal(door.unlockBy, 'script');
});

/** The top of the juggernaut's head when it sits (m), from its `sit` pose (src/data/creatures/juggernaut/juggernaut.test.ts). */

test('the vault creatures pace a loop inside their rooms and clear of the walls, with real sounds', () => {
  const w5a = room('W5a');
  const w5b = room('W5b');
  for (const r of [w5a, w5b]) {
    for (const p of r.pacers ?? []) {
      assert.ok(p.route.length >= (p.creature === 'stalker' ? 2 : 1));
      for (const pt of p.route) {
        const a = typeof pt === 'string' ? anchorList.find((x) => x.id === pt) : null;
        assert.ok(typeof pt !== 'string' || a, `${p.id}: anchor ${String(pt)}`);
        const [x, , z] = a ? a.pos : (pt as [number, number, number]);
        // Inside its room and clear of the walls: the stalker by its half-length; the juggernaut, whose arms and head
        // reach up to 3.7 m from where it stands (measured in the game), by that and a margin, so no part of it shows
        // through a wall into the offices, the spine or the observation room.
        const clear = p.creature === 'juggernaut' ? 4.0 : 1.5;
        assert.ok(inRoom(r.id, x - clear, z - clear) && inRoom(r.id, x + clear, z + clear), `${p.id}: ${x}, ${z} inside ${r.id}`);
      }
      for (const s of p.roar?.sounds ?? []) assert.ok(s in SAMPLE_URLS, `${p.id}: sound ${s}`);
    }
  }
});

test('the stop names only lines, anchors, NPCs and objectives that exist, and has the cast\'s line counts', () => {
  for (const def of defs) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      if (s['do'] === 'say') {
        const line = lines.get(String(s['line']));
        assert.ok(line, `${where} line ${String(s['line'])}`);
      }
      if (s['do'] === 'setObjective' || s['do'] === 'completeObjective') assert.ok(String(s['id']) in objectives, `${where} objective ${String(s['id'])}`);
      if (typeof s['npc'] === 'string') assert.ok(npcs.has(s['npc']), `${where} npc ${s['npc']}`);
      for (const field of ['to', 'at', 'target', 'face']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchors.has(v.slice(7)), `${where}.${field} ${v}`);
        if (typeof v === 'string' && v.startsWith('npc:')) assert.ok(npcs.has(v.slice(4)), `${where}.${field} ${v}`);
      }
    });
  }
  const said = new Set<string>();
  for (const def of defs) walk(def.steps, (s) => s['do'] === 'say' && said.add(String(s['line'])));
  assert.deepEqual([...lines.keys()].filter((id) => !said.has(id)), []);
});

/** A headless host: flags and the order things happen in. */
function makeHost() {
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const log: string[] = [];
  const control = new ControlStack();
  const speech: Array<() => void> = [];
  const host: SequenceHost = {
    events: {
      on(name, fn) {
        const set = handlers.get(name) ?? new Set();
        handlers.set(name, set);
        set.add(fn);
        return () => set.delete(fn);
      },
      emit(name, payload) {
        log.push(`emit ${name}`);
        for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
      },
    },
    flags: {} as Flags,
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => log.push(`warn ${m}`),
    pushControl: (over, owner) => control.push(over, owner),
    setDoor: (id, state) => (log.push(`door ${id} ${state}`), true),
    setLight: () => true,
    sfx: (id) => void log.push(`sfx ${id}`),
    say: (line) => {
      log.push(`say ${line}`);
      let finish = (): void => {};
      const done = new Promise<void>((r) => (finish = r));
      speech.push(finish);
      return { done };
    },
    checkpoint: (id) => void log.push(`checkpoint ${id}`),
    npc: (action, step) => {
      log.push(`npc ${action} ${String(step['npc'] ?? '')}`);
      return step['wait'] ? Promise.resolve() : undefined;
    },
    walkTo: () => Promise.resolve(),
    lookAt: () => undefined,
    fade: () => undefined,
    placePlayer: () => undefined,
  };
  return { host, log, speech, control };
}

const settle = async (m: SequenceManager, t: ReturnType<typeof makeHost>, seconds: number): Promise<void> => {
  for (let s = 0; s < seconds; s += 0.1) {
    while (t.speech.length) t.speech.shift()!();
    await new Promise((r) => setTimeout(r, 0));
    m.update(0.1);
  }
};

test('headless: the guards ignore Josh before Batch 47, stop him with it, and leave him waiting', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.events.emit('wing:vault_desk', {});
  assert.ok(!m.isRunning('wing_vaults_stop'), 'no stop before Batch 47');
  Object.assign(t.host.flags, { wing_lab_met: true, wing_batch47_done: true });
  t.host.flags['obj:obj_wing_to_lab_b'] = 'active';
  t.host.events.emit('wing:vault_desk', {});
  assert.ok(m.isRunning('wing_vaults_stop'));
  m.update(0.1);
  await new Promise((r) => setTimeout(r, 0));
  m.update(0.1);
  assert.equal(t.control.state.move, 'locked', 'held once Kerrigan reaches him');
  await settle(m, t, 25);
  assert.ok(!m.isRunning('wing_vaults_stop'));
  assert.deepEqual(
    t.log.filter((l) => l.startsWith('say ')),
    [
      'say wing_kerrigan_hold', 'say wing_josh_lab_b', 'say wing_kerrigan_orders', 'say wing_pruitt_orders', 'say wing_josh_one_sample',
      'say wing_kerrigan_wait', 'say wing_kerrigan_radio', 'say wing_pruitt_case', 'say wing_kerrigan_theo', 'say wing_pruitt_quiet',
    ],
  );
  assert.equal(t.control.state.move, 'free', 'control is back');
  assert.equal(t.host.flags['wing_vaults_stopped'], true);
  assert.equal(t.host.flags['obj:obj_wing_to_lab_b'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_vault_wait'], 'active');
  assert.ok(t.log.indexOf('checkpoint cp_wing_vaults') < t.log.indexOf('say wing_pruitt_case'), 'the checkpoint comes once control is back');
  assert.equal(t.log.filter((l) => l.startsWith('emit wing:') && l !== 'emit wing:vault_desk').at(-1), 'emit wing:vaults_waiting');
  assert.ok(t.log.indexOf('emit wing:vaults_waiting') > t.log.indexOf('say wing_pruitt_quiet'), 'the event ends the conversation');
  // Once only.
  t.host.events.emit('wing:vault_desk', {});
  assert.ok(!m.isRunning('wing_vaults_stop'));
  // A load from the title past the stop announces the wait again.
  const before = t.log.filter((l) => l === 'emit wing:vaults_waiting').length;
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 0.3);
  assert.equal(t.log.filter((l) => l === 'emit wing:vaults_waiting').length, before + 1);
});

test('headless: Josh walks through the vault desk before Batch 47; the stop waits for him to come back, not the lab (ep02-wing-pacing D1)', async () => {
  const t = makeHost();
  const labDefs = validateSequences({ 'episodes/ep02/sequences/wing_lab.json': json('../data/episodes/ep02/sequences/wing_lab.json') });
  const m = new SequenceManager(t.host, [...defs, ...labDefs]);
  // The level's side: the one-shot trigger in W2, where Josh stands, and its re-arming.
  const trig = (w2.triggers ?? []).find((x) => x.id === 'wing_vault_desk')!;
  assert.notEqual(trig.once, false, 'a one-shot trigger');
  let at = 'W2';
  let fired = false;
  t.host.triggerRoom = (id) => (id === trig.id ? 'W2' : null);
  t.host.inRoom = (who, r) => who === 'player' && r === at;
  t.host.rearmTrigger = (id) => {
    if (id === trig.id) fired = false;
    return id === trig.id;
  };
  const enter = (): void => {
    at = 'W2';
    if (fired) return;
    fired = true;
    t.host.events.emit('trigger:fired', { id: trig.id, event: trig.emit, once: true });
    t.host.events.emit(trig.emit, { id: trig.id });
  };
  Object.assign(t.host.flags, { wing_decon_done: true, wing_lab_met: true });
  enter();
  assert.ok(!m.isRunning('wing_vaults_stop'), 'nothing before Batch 47');
  // On to the lab: the BS-03 sets its flag and Batch 47's lines play there.
  at = 'W3';
  await settle(m, t, 0.5);
  t.host.flags['wing_batch47_done'] = true;
  t.host.events.emit('chem:solved', { id: 'bs03' });
  await settle(m, t, 0.2);
  assert.ok(m.isRunning('wing_batch47'));
  assert.ok(!m.isRunning('wing_vaults_stop'), 'the stop does not start in the lab');
  await settle(m, t, 15);
  assert.ok(!m.isRunning('wing_batch47'));
  assert.ok(!m.isRunning('wing_vaults_stop') && !t.log.includes('say wing_kerrigan_hold'), 'nor once Batch 47 is over');
  assert.equal(t.control.state.move, 'free', 'Josh is never locked in the lab');
  assert.equal(fired, false, 'the vault desk is armed again');
  // He walks back to the guards: the trigger fires again and the stop starts there.
  enter();
  assert.ok(m.isRunning('wing_vaults_stop'));
  m.update(0.1);
  await new Promise((r) => setTimeout(r, 0));
  m.update(0.1);
  assert.equal(t.control.state.move, 'locked');
  await settle(m, t, 30);
  assert.equal(t.host.flags['wing_vaults_stopped'], true);
  assert.equal(t.log.filter((l) => l === 'say wing_kerrigan_hold').length, 1, 'once');
});

test('headless: talking to a guard at his door turns Josh away, alternating his two lines, until the breach', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  for (const npc of ['kerrigan', 'pruitt']) {
    for (let i = 0; i < 3; i++) {
      t.host.events.emit(`wing:talk_${npc}`, { npc });
      await settle(m, t, 0.5);
    }
  }
  assert.deepEqual(
    t.log.filter((l) => l.startsWith('say ')),
    ['say wing_kerrigan_door_1', 'say wing_kerrigan_door_2', 'say wing_kerrigan_door_1', 'say wing_pruitt_door_1', 'say wing_pruitt_door_2', 'say wing_pruitt_door_1'],
  );
  assert.ok(t.log.includes('npc npcLookAt kerrigan'), 'he looks at Josh');
  t.host.flags['wing_breach'] = true;
  const before = t.log.length;
  t.host.events.emit('wing:talk_kerrigan', { npc: 'kerrigan' });
  await settle(m, t, 0.3);
  assert.ok(!t.log.slice(before).some((l) => l.startsWith('say ')), 'nothing once the breach has begun');
});

test('the stop locks Josh only for the conversation: control returns before Kerrigan walks back and calls it in (ep02-wing-pacing D4)', () => {
  const stop = defs.find((d) => d.id === 'wing_vaults_stop')!;
  const flat: Array<Record<string, unknown>> = [];
  walk(stop.steps, (s) => flat.push(s));
  const idx = (pred: (s: Record<string, unknown>) => boolean): number => flat.findIndex(pred);
  const lock = idx((s) => s['do'] === 'playerControl' && s['move'] === 'locked');
  const reset = idx((s) => s['do'] === 'playerControl' && s['reset'] === true);
  const wait = idx((s) => s['do'] === 'say' && s['line'] === 'wing_kerrigan_wait');
  const call = idx((s) => s['tag'] === 'call');
  // 2026-12-06 audit (ep02-audit-fixes D5): Kerrigan chases Josh where he is, and only then is Josh held.
  const chase = idx((s) => s['do'] === 'npcMoveTo' && s['npc'] === 'kerrigan' && s['to'] === 'player');
  assert.ok(chase >= 0 && typeof flat[chase]!['chase'] === 'number' && flat[chase]!['wait'] === true, 'Kerrigan chases the player');
  assert.ok(lock === chase + 1, 'the lock starts once he has reached Josh');
  assert.ok(reset === wait + 1, 'the lock ends right after "wait here"');
  assert.ok(reset < call, 'the lock ends before the call tag');
  assert.equal(flat[call]!['do'], 'npcMoveTo');
  assert.equal(flat[call]!['speed'], 1.6, 'Kerrigan walks back at 1.6 m/s');
  assert.ok(idx((s) => s['line'] === 'wing_kerrigan_radio') > call, 'the radio call comes with control returned');
  for (const id of ['completeObjective', 'setObjective', 'setFlag', 'checkpoint']) assert.ok(idx((s) => s['do'] === id) > reset, `${id} follows the release`);
  assert.equal(flat.at(-1)!['event'], 'wing:vaults_waiting');
  assert.ok(idx((s) => s['tag'] === 'grumble') > call && idx((s) => s['tag'] === 'grumble') < flat.length - 1, 'the grumble comes before the wait event');
});
