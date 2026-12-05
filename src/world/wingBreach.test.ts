import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { SAMPLE_URLS } from '../audio/sounds/index.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { isParallel } from '../script/actions.ts';
import type { SequenceHost } from '../script/host.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import type { Flags, Step } from '../script/types.ts';

// research-wing spec, "The breach at the vault desk", "Josh hides in the synthesis lab", "The trails", "The lobby fire",
// "The wing after the breach" (openspec ep02-wing-breach D1-D10).

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('research_wing') as LevelData;
const defs = validateSequences({ 'episodes/ep02/sequences/wing_breach.json': json('../data/episodes/ep02/sequences/wing_breach.json') });
const lines = new Map<string, any>((json('../data/episodes/ep02/dialogue/wing_breach.json').lines as any[]).map((l) => [l.id, l]));
const objectives = json('../data/episodes/ep02/objectives.json');

const room = (id: string) => level.rooms.find((r) => r.id === id)!;
const anchorList = level.rooms.flatMap((r) => (r.anchors ?? []).map((a) => ({ ...a, room: r.id })));
const anchors = new Set(anchorList.map((a) => a.id));
const npcs = new Set(level.rooms.flatMap((r) => (r.npcs ?? []).map((n) => n.id)));
const doors = new Set(level.doors.map((d) => d.id));
const walks = new Set(level.rooms.flatMap((r) => (r.walks ?? []).map((w) => w.id)));

function walk(steps: Step[], visit: (s: Record<string, unknown>) => void): void {
  for (const step of steps) {
    if (isParallel(step)) walk(step.parallel, visit);
    else {
      const s = step as unknown as Record<string, unknown>;
      visit(s);
      for (const branch of ['then', 'else', 'steps'] as const) if (Array.isArray(s[branch])) walk(s[branch] as Step[], visit);
    }
  }
}

const inRoom = (id: string, x: number, z: number): boolean =>
  (room(id).layout?.cells ?? []).some(([cx, cz]) => Math.abs(x - cx! * 4) <= 2 && Math.abs(z - cz! * 4) <= 2);

test('the breach names only lines, sounds, anchors, doors, walks, NPCs and objectives that exist, and says every line', () => {
  assert.deepEqual(defs.map((d) => d.id), ['wing_breach_alarm', 'wing_breach_hide', 'wing_lobby_fire', 'wing_breach_restore']);
  const said = new Set<string>();
  for (const def of defs) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      if (s['do'] === 'say') {
        const line = lines.get(String(s['line']));
        assert.ok(line, `${where} line ${String(s['line'])}`);
        said.add(String(s['line']));
        assert.equal(line.channel === 'pa', s['fixture'] === 'pa_wing_spine', `${where}: the PA speaks from the spine's speaker`);
      }
      if (s['do'] === 'sfx') assert.ok(String(s['id']) in SAMPLE_URLS, `${where} sound ${String(s['id'])}`);
      if (s['do'] === 'setObjective' || s['do'] === 'completeObjective') assert.ok(String(s['id']) in objectives, `${where} objective ${String(s['id'])}`);
      if (s['do'] === 'doorState' || s['do'] === 'doorPry') assert.ok(doors.has(String(s['id'])), `${where} door ${String(s['id'])}`);
      // A body a scene lays down (spawn) is its own NPC; the analysts' bodies wear their living looks.
      if (s['do'] === 'spawn') assert.ok(npcs.has(String(s['kind'])), `${where} body of ${String(s['kind'])}`);
      else if (typeof s['npc'] === 'string') assert.ok(npcs.has(s['npc']), `${where} npc ${s['npc']}`);
      if (typeof s['via'] === 'string') assert.ok(walks.has(s['via']), `${where} walk ${s['via']}`);
      for (const field of ['to', 'at', 'target', 'face']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchors.has(v.slice(7)), `${where}.${field} ${v}`);
        if (typeof v === 'string' && v.startsWith('npc:')) assert.ok(npcs.has(v.slice(4)), `${where}.${field} ${v}`);
        if (typeof v === 'string' && v.startsWith('door:')) assert.ok(doors.has(v.slice(5)), `${where}.${field} ${v}`);
      }
    });
  }
  assert.deepEqual([...lines.keys()].filter((id) => !said.has(id)), []);
  const count = (sp: string): number => [...lines.values()].filter((l) => l.speaker === sp).length;
  assert.deepEqual(
    ['crew_kerrigan', 'crew_pruitt', 'crew_freight_sci', 'josh', 'pa', 'crew_hartley', 'crew_petrakis'].map(count),
    [5, 4, 2, 3, 2, 1, 3],
  );
  for (const l of lines.values()) assert.equal(l.priority, 'story');
  // TAG's PA is passive, and nobody names or explains what got out.
  for (const id of ['wing_pa_breach', 'wing_pa_fire']) assert.ok(!/\b(we|you|our|I)\b/.test(lines.get(id).text), `${id} is passive`);
  for (const l of lines.values()) assert.ok(!/bloom|infect|spore|parasite|creature|monster|specimen|hadal/i.test(l.text), `${l.id} explains nothing`);
  for (const id of ['wing_pruitt_scream', 'wing_petrakis_cut']) {
    assert.equal(lines.get(id).emote, 'scream');
    assert.ok(lines.get(id).text.endsWith('—'), `${id} is cut off`);
  }
});

test('the trails, the fire and the scorch are props shown by the story\'s flags, the trails only out of view', () => {
  const props = level.rooms.flatMap((r) => (r.props ?? []).map((p) => ({ ...p, room: r.id })));
  const trails = props.filter((p) => p.kit === 'blood_decal' && p.shownWhen === 'wing_trails');
  assert.ok(trails.length >= 10);
  for (const p of trails) {
    assert.equal(p.swapUnseen, true, `${p.room} trail at ${p.pos} appears out of view`);
    assert.ok(inRoom(p.room, p.pos[0], p.pos[2]), `${p.room} trail at ${p.pos} is in its room`);
  }
  // No trail goes past the freight entry hall: freight storage keeps its own blood. The wide one goes on through the
  // decontamination room into R16c (ep02-josh-death D2).
  assert.deepEqual([...new Set(trails.map((p) => p.room))].sort(), ['R16c', 'W0', 'W1', 'W2', 'freight_entry_hall']);
  // Burning fires only: Jay's pass adds smouldering ones (`flames: false`, ep02-jay-pass D3), shown in his act.
  const fires = props.filter((p) => p.kit === 'fire' && p.params?.['flames'] !== false);
  // The desk and the waiting area's bin, sofa and bench (ep02-lobby-fire-redo D8, D10).
  assert.equal(fires.length, 4);
  for (const f of fires) {
    assert.equal(f.room, 'W1');
    assert.equal(f.shownWhen, 'wing_fire');
    assert.equal(f.hiddenWhen, 'act_jay', 'burnt out in Jay\'s act');
  }
  assert.equal(fires.filter((f) => f.params?.['roar'] !== false).length, 1, 'one roar');
  // The fire door's window looks west across the lobby at them: all in front of it, inside the room.
  const door = level.doors.find((d) => d.id === 'D_W1_W2')!;
  for (const f of fires) assert.ok(inRoom('W1', f.pos[0], f.pos[2]) && f.pos[0] < 82, `fire at ${f.pos.join()} in view of the door`);
  for (const s of props.filter((p) => p.kit === 'scorch_mark')) assert.equal(s.shownWhen, 'wing_fire');
  // The fire door: a bulkhead with a wire-glass window, shut to Josh; freight locked until the fire.
  assert.equal(door.kit, 'bulkhead');
  assert.equal(door.params?.['window'], 'wire');
  assert.equal(door.state, 'locked');
  const freight = level.doors.find((d) => d.id === 'D_W2_freight')!;
  assert.equal(freight.state, 'locked');
  assert.equal(freight.unlockBy, 'script');
  // The vaults empty as the story says.
  assert.equal(room('W5b').pacers![0]!.hiddenWhen, 'wing_vaults_done');
  assert.equal(room('W5a').pacers![0]!.hiddenWhen, 'wing_hid');
});

test('the lobby trigger spans the spine north of the vault doors\' middle, 4.5 m or more from the lobby door', () => {
  const trig = (room('W2').triggers ?? []).find((t) => t.id === 'wing_lobby_approach')!;
  assert.equal(trig.emit, 'wing:lobby_approach');
  assert.ok(trig.box[0][0] <= 82.35 && trig.box[1][0] >= 89.65, 'wall to wall');
  assert.ok(trig.box[0][2] - 52 >= 3.5, 'well south of the door');
  for (const [id, r] of [['josh_breach_jump', 'W3'], ['josh_trails_jump', 'W2'], ['guard_lobby', 'W1'], ['wing_fire_core', 'W1']] as const) {
    const a = anchorList.find((x) => x.id === id)!;
    assert.equal(a.room, r, id);
  }
  const jump = anchorList.find((x) => x.id === 'josh_trails_jump')!;
  assert.ok(jump.pos[2] > trig.box[1][2], 'the trails jump lands south of the trigger');
  assert.ok(String(objectives['obj_wing_freight'].target) === 'door:D_W2_freight');
  assert.equal(objectives['obj_wing_freight'].completeOn.match.id, 'freight_entry_hall');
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
    pryDoor: (id, open) => (log.push(`pry ${id} ${open}`), true),
    throwProp: (id, o) => (log.push(o.instant ? `place ${id}` : `throw ${id}`), o.instant ? 'placed' : 'thrown'),
    ventState: (id, state) => void log.push(`vent ${id} ${state}`),
    setLight: (room, pattern, tint) => (log.push(`light ${room} ${pattern} ${tint ?? ''}`), true),
    fogVolume: (room, density, seconds) => (log.push(`fog ${room} ${density} ${seconds}`), true),
    sfx: (id) => void log.push(`sfx ${id}`),
    cameraShake: () => undefined,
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

const says = (t: ReturnType<typeof makeHost>): string[] => t.log.filter((l) => l.startsWith('say ')).map((l) => l.slice(4));

test('headless: the alarm, the hiding and the fire, in order, each ending at its checkpoint', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, { wing_batch47_done: true, wing_vaults_stopped: true });
  t.host.flags['obj:obj_wing_vault_wait'] = 'active';
  t.host.events.emit('wing:vaults_waiting', {});
  assert.ok(m.isRunning('wing_breach_alarm'));
  // Reading a paper brings the alarm forward.
  await settle(m, t, 3);
  assert.equal(t.host.flags['wing_vaults_done'], undefined, 'not yet');
  t.host.events.emit('document:read', { id: 'wing_vault_signin' });
  await settle(m, t, 2.5);
  assert.equal(t.host.flags['wing_vaults_done'], true, 'two seconds after the paper');
  await settle(m, t, 40);
  assert.ok(!m.isRunning('wing_breach_alarm'));
  assert.deepEqual(says(t), [
    'wing_pruitt_readings', 'wing_kerrigan_check', 'wing_pruitt_hatch', 'wing_kerrigan_cut', 'wing_pruitt_empty', 'wing_pruitt_scream',
    'wing_kerrigan_theo_call', 'wing_pa_breach', 'wing_josh_what', 'wing_kerrigan_lab',
  ]);
  // Each guard goes east through the vault observation room to the keeper's hatch, which locks behind him, and is gone
  // (ep02-wing-pacing D5); the lobby door is never opened by them.
  const order = (a: string, b: string) => assert.ok(t.log.indexOf(a) >= 0 && t.log.indexOf(a) < t.log.indexOf(b), `${a} before ${b}`);
  order('npc despawn pruitt', 'say wing_pruitt_hatch');
  order('say wing_kerrigan_lab', 'npc despawn kerrigan');
  // Neil leaves the lab at the alarm, and the offices' scene can no longer start.
  assert.ok(t.log.includes('npc despawn freight_sci_a'));
  assert.equal(t.host.flags['wing_office_asked'], true);
  assert.ok(!t.log.some((l) => l.startsWith('door D_W1_W2')), 'no guard goes through the lobby door');
  assert.equal(t.log.filter((l) => l === 'door D_W2_W5c open').length, 2);
  assert.equal(t.log.filter((l) => l === 'door D_W5c_keeper locked').length, 2);
  assert.equal(t.log.filter((l) => l === 'door D_W2_W5c closed').length, 2);
  assert.equal(t.log.filter((l) => l === 'door D_W5c_keeper locked').at(-1), 'door D_W5c_keeper locked');
  assert.ok(t.log.lastIndexOf('door D_W5c_keeper locked') > t.log.lastIndexOf('door D_W5c_keeper open'), 'the keeper door ends locked');
  assert.equal(t.host.flags['wing_guards_east'], true, 'the invisible wall is up again after both have passed');
  assert.equal(t.log.filter((l) => l === 'emit screen:state').length, 1, 'the beeps put the telemetry screen in a fault');
  assert.ok(t.log.includes('emit wing:sirens'));
  assert.ok(t.log.includes('light W2 alarm #ff3a2a'));
  assert.equal(t.host.flags['wing_breach'], true);
  assert.equal(t.host.flags['obj:obj_wing_vault_wait'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_hide'], 'active');
  // The checkpoint comes as control returns, with Kerrigan still on his way out (a load puts both guards away).
  order('say wing_kerrigan_lab', 'checkpoint cp_wing_breach');
  order('checkpoint cp_wing_breach', 'npc despawn kerrigan');
  assert.equal(t.log.filter((l) => !l.startsWith('emit ')).at(-1), 'npc despawn kerrigan');
  assert.equal(t.control.state.move, 'free');

  // Into the synthesis lab.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'W4' });
  assert.ok(!m.isRunning('wing_breach_hide'), 'only the lab');
  t.host.events.emit('room:entered', { id: 'W3' });
  assert.ok(m.isRunning('wing_breach_hide'));
  m.update(0.1);
  assert.equal(t.host.flags['wing_hid'], true);
  assert.ok(t.log.includes('door D_W2_W3 locked'));
  assert.ok(t.log.includes('door D_W2_W4 locked'), 'the offices shut with the analysts inside');
  assert.ok(t.log.includes('npc despawn freight_sci_a'));
  assert.equal(t.control.state.move, 'free', 'he hides of his own accord');
  await settle(m, t, 2);
  assert.equal(t.host.flags['wing_trails'], undefined, 'no trails while it is still out there');
  await settle(m, t, 60);
  assert.ok(!m.isRunning('wing_breach_hide'));
  assert.deepEqual(says(t), [
    'wing_petrakis_vent', 'wing_hartley_scream', 'wing_petrakis_scream', 'wing_petrakis_cut',
    'wing_neil_radio_hurt', 'wing_josh_radio_neil', 'wing_neil_radio_freight', 'wing_kerrigan_radio_gone',
  ]);
  order('pry D_W2_W5a 0.32', 'say wing_petrakis_vent');
  order('door D_W2_W3 locked', 'sfx freightCageSmash');
  order('sfx freightCageSmash', 'sfx ductBang');
  // The Stalker's shadow at the lab door (ep02-breach-hide-polish D3): in, the glass rattles, a snuffle, on, then the duct.
  order('pry D_W2_W5a 0.32', 'emit pacer:walk');
  order('emit pacer:walk', 'emit door:rattle');
  order('emit door:rattle', 'sfx stalkerSniff');
  const walkOn = t.log.lastIndexOf('emit pacer:walk');
  assert.ok(t.log.indexOf('sfx stalkerSniff') < walkOn && walkOn < t.log.indexOf('sfx ductBang'), 'it walks on before the duct');
  assert.equal(t.log.filter((l) => l === 'emit pacer:walk').length, 2);
  // The carts go as the juggernaut comes out, up the spine and in view of the lab door (ep02-breach-hide-polish D4).
  order('pry D_W2_W5b 0.55', 'throw spine_cart_a');
  order('throw spine_cart_a', 'sfx propCartCrash');
  order('sfx propCartCrash', 'sfx propThud');
  order('throw spine_transfer_cart', 'sfx propThud');
  order('throw spine_cart_b', 'door D_W1_W2 open');
  for (const id of ['spine_cart_a', 'spine_cart_b', 'spine_transfer_cart', 'spine_case_a', 'spine_case_b']) {
    assert.equal(t.log.filter((l) => l === `throw ${id}`).length, 1, id);
  }
  // The stalker goes through the ducts over the lab and drops into the offices: the analysts die unseen, next door.
  order('sfx ductBang', 'say wing_petrakis_vent');
  order('say wing_petrakis_cut', 'npc despawn hartley');
  order('npc despawn petrakis', 'npc spawn petrakis_body');
  assert.ok(t.log.includes('npc spawn hartley_body'));
  assert.equal(t.host.flags['wing_office_dead'], true);
  order('npc spawn hartley_body', 'say wing_neil_radio_hurt');
  order('say wing_kerrigan_radio_gone', 'pry D_W2_W5b 0.55');
  order('pry D_W2_W5b 0.55', 'door D_W1_W2 open');
  assert.equal(t.host.flags['wing_trails'], true);
  order('door D_W2_W3 closed', 'checkpoint cp_wing_trails');
  assert.ok(!t.log.includes('door D_W2_W4 closed'), 'the offices stay shut');
  assert.equal(t.host.flags['obj:obj_wing_trail'], 'active');
  assert.equal(t.log.filter((l) => !l.startsWith('emit ')).at(-1), 'checkpoint cp_wing_trails');

  // North: the fire.
  t.log.length = 0;
  const ignited: Array<{ id: string; delay: number; grow: number }> = [];
  t.host.events.on('fire:ignite', (p) => void ignited.push(p as { id: string; delay: number; grow: number }));
  t.host.events.emit('wing:lobby_approach', {});
  m.update(0.1);
  assert.equal(t.control.state.move, 'free', 'no lock while the lobby burns (ep02-wing-pacing D9)');
  await settle(m, t, 15);
  assert.ok(!m.isRunning('wing_lobby_fire'));
  assert.equal(t.host.flags['wing_fire'], true);
  assert.deepEqual(says(t), ['wing_pa_fire', 'wing_josh_fire']);
  order('sfx wingFireIgnite', 'door D_W1_W2 sealed');
  order('door D_W1_W2 sealed', 'say wing_pa_fire');
  assert.ok(t.log.includes('light W1 fire #ff7a2a'));
  // It starts at the desk and spreads to the waiting area: the bin, the sofa, the bench (ep02-lobby-fire-redo D8).
  assert.deepEqual(ignited.map((f) => f.id), ['lobby_fire_desk', 'lobby_fire_bin', 'lobby_fire_sofa', 'lobby_fire_bench']);
  assert.equal(ignited[0]!.delay, 0);
  for (let i = 1; i < ignited.length; i++) assert.ok(ignited[i]!.delay > ignited[i - 1]!.delay, `${ignited[i]!.id} after ${ignited[i - 1]!.id}`);
  const fireIds = new Set(level.rooms.flatMap((r) => r.props ?? []).map((p) => p.params?.['id']));
  for (const f of ignited) assert.ok(fireIds.has(f.id), `${f.id} is a fire in the level`);
  // The smoke fills the lobby over about twenty seconds from the ignition.
  order('sfx wingFireIgnite', 'fog W1 1 20');
  order('emit fire:ignite', 'fog W1 1 20');
  assert.equal(t.host.flags['obj:obj_wing_freight'], 'active');
  assert.equal(t.log.filter((l) => !l.startsWith('emit ')).at(-1), 'checkpoint cp_wing_fire');
  assert.equal(t.control.state.move, 'free');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.filter((l) => l.startsWith('warn')).join('\n'));
});

test('headless: the alarm comes 20 s after the wait with nothing read', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, { wing_vaults_stopped: true });
  t.host.events.emit('wing:vaults_waiting', {});
  await settle(m, t, 19.5);
  assert.equal(t.host.flags['wing_vaults_done'], undefined);
  await settle(m, t, 1);
  assert.equal(t.host.flags['wing_vaults_done'], true);
});

async function restore(flags: Record<string, boolean>): Promise<string[]> {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, flags);
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 0.5);
  // Twice, as after a death restart: the same end state.
  const first = [...t.log];
  t.log.length = 0;
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 0.5);
  assert.deepEqual(t.log.filter((l) => !l.startsWith('emit game:')), first.filter((l) => !l.startsWith('emit game:')), 'idempotent');
  return first;
}

test('headless: a load at each checkpoint puts the wing back as it was', async () => {
  const breach = { wing_vaults_stopped: true, wing_vaults_done: true, wing_breach: true };
  const before = await restore({ wing_vaults_stopped: true });
  assert.ok(!before.some((l) => l.startsWith('door') || l.startsWith('light')), 'nothing before the breach');
  const a = await restore(breach);
  assert.ok(a.includes('emit wing:sirens') && a.includes('npc despawn kerrigan') && a.includes('npc despawn pruitt'));
  assert.ok(a.includes('light W4 alarm #ff3a2a'));
  assert.ok(!a.some((l) => l.startsWith('pry') || (l.startsWith('door') && l !== 'door D_W2_W4 locked')), 'doors as authored, the offices shut');
  assert.ok(a.includes('npc despawn freight_sci_a'), 'Neil fled at the alarm');
  assert.ok(!a.includes('npc spawn petrakis_body'), 'the analysts alive until the hiding');
  const b = await restore({ ...breach, wing_hid: true, wing_trails: true });
  assert.ok(b.includes('pry D_W2_W5a 0.32') && b.includes('pry D_W2_W5b 0.55') && b.includes('npc despawn freight_sci_a'));
  const office = await restore({ ...breach, wing_hid: true, wing_office_dead: true, wing_trails: true });
  assert.ok(office.includes('npc despawn hartley') && office.includes('npc spawn hartley_body') && office.includes('npc spawn petrakis_body'));
  assert.ok(office.includes('light W4 flicker none'));
  assert.ok(b.includes('door D_W1_W2 open'), 'the lobby door stands open before the fire');
  const c = await restore({ ...breach, wing_hid: true, wing_trails: true, wing_fire: true });
  assert.ok(c.includes('door D_W1_W2 sealed') && c.includes('light W1 fire #ff7a2a') && c.includes('door D_W2_freight closed'));
  assert.ok(!c.includes('door D_W1_W2 open'));
  // After the fire the lobby is full of smoke at once; before it, clear (the volume starts empty).
  assert.ok(c.includes('fog W1 1 0'), 'smoke at full density at once');
  assert.ok(!b.some((l) => l.startsWith('fog W1')), 'no smoke before the fire');
  assert.ok(!c.includes('emit fire:ignite'), 'a load shows the fires at full, with no ignition');
  const jay = await restore({ ...breach, wing_hid: true, wing_trails: true, wing_fire: true, wing_josh_dead: true, act_jay: true });
  assert.ok(jay.includes('light W1 failing #6a4a36'), 'burnt out for Jay');
  // The thrown carts and cases lie at rest, silently, from the trails on, into Jay's act (ep02-breach-hide-polish D4).
  const spine = ['spine_cart_a', 'spine_cart_b', 'spine_transfer_cart', 'spine_case_a', 'spine_case_b'];
  for (const loaded of [b, c, jay]) for (const id of spine) assert.ok(loaded.includes(`place ${id}`), `${id} laid out`);
  for (const loaded of [b, c, jay]) assert.ok(!loaded.some((l) => l.startsWith('throw ') || l.startsWith('sfx ')), 'nothing thrown or heard on a load');
  assert.ok(!a.some((l) => l.startsWith('place ')), 'upright before the hiding');
  assert.ok(!jay.some((l) => l.startsWith('door D_W1_W2')), 'the fire door left as the jump put it');
});

test('the analysts take cover behind their desks at the breach PA, and a load before their deaths puts them back in cover (ep02-wing-pacing D7)', async () => {
  // The cover anchors: in the offices, east of the desk block (x 95.7-97.3, z 69.6-71.2), away from the spine's glass, and
  // facing away from it (east, yaw 270 +/- 45).
  for (const [id, deskZ] of [['hartley_cover', 70.9], ['petrakis_cover', 69.95]] as const) {
    const a = anchorList.find((x) => x.id === id);
    assert.ok(a, id);
    assert.equal(a.room, 'W4');
    assert.ok(a.pos[0] >= 97.6 && a.pos[0] <= 98.2, `${id} just east of the desks`);
    assert.ok(Math.abs(a.pos[2] - deskZ) < 0.3 && a.pos[2] > 69.6 && a.pos[2] < 71.2, `${id} beside the desk block`);
    assert.ok(Math.abs((a.yaw ?? 0) - 270) <= 45, `${id} faces away from the glass`);
  }
  // At the PA: in one parallel with the announcement, each analyst braces, then hurries to cover and cowers there.
  const alarm = defs.find((d) => d.id === 'wing_breach_alarm')!;
  const pa = alarm.steps.find((s) => isParallel(s) && s.parallel.some((c) => !isParallel(c) && c.do === 'say' && c['line'] === 'wing_pa_breach'));
  assert.ok(pa && isParallel(pa), 'the PA plays in a parallel');
  const legs: Record<string, Array<Record<string, unknown>>> = {};
  for (const branch of pa.parallel) {
    const steps: Array<Record<string, unknown>> = [];
    walk([branch], (s) => steps.push(s));
    const npc = steps.find((s) => typeof s['npc'] === 'string')?.['npc'];
    if (typeof npc === 'string') legs[npc] = steps.filter((s) => s['npc'] === npc);
  }
  for (const [npc, pose] of [['hartley', 'cowerDesk_0'], ['petrakis', 'cowerDesk_1']] as const) {
    const leg = legs[npc] ?? [];
    assert.deepEqual(leg.map((s) => s['do']), ['npcAnim', 'npcMoveTo'], `${npc} braces, then moves`);
    assert.equal(leg[0]!['anim'], 'panic_brace');
    assert.equal(leg[1]!['to'], `anchor:${npc}_cover`);
    assert.ok((leg[1]!['speed'] as number) >= 2.5, `${npc} hurries`);
    assert.equal(leg[1]!['settle'], pose);
    assert.ok(!leg[1]!['wait'], 'the scene does not wait on the walk');
  }
  // A load during the breach puts them straight into cover; after their deaths, only their bodies.
  const loads = async (flags: Record<string, boolean>): Promise<string[]> => {
    const t = makeHost();
    const seen: string[] = [];
    t.host.npc = (action, step) => void seen.push(`${action} ${String(step['npc'])} ${String(step['to'] ?? step['at'] ?? '')} ${String(step['settle'] ?? step['pose'] ?? '')} ${step['instant'] === true ? 'instant' : ''}`.trim());
    const m = new SequenceManager(t.host, defs);
    Object.assign(t.host.flags, flags);
    t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
    await settle(m, t, 0.3);
    return seen;
  };
  const breach = { wing_vaults_stopped: true, wing_vaults_done: true, wing_breach: true };
  const during = await loads(breach);
  assert.ok(during.includes('npcMoveTo petrakis anchor:petrakis_cover cowerDesk_1 instant'));
  assert.ok(during.includes('npcMoveTo hartley anchor:hartley_cover cowerDesk_0 instant'));
  const after = await loads({ ...breach, wing_hid: true, wing_office_dead: true });
  assert.ok(!after.some((l) => l.includes('_cover')), 'the dead are not put in cover');
});

test('the guards jog east to the keeper\'s hatch, unlocked, and the lock spans only the scream to Kerrigan\'s order (ep02-wing-pacing D5)', () => {
  const alarm = defs.find((d) => d.id === 'wing_breach_alarm')!;
  const flat: Array<Record<string, unknown>> = [];
  walk(alarm.steps, (s) => flat.push(s));
  const at = (pred: (s: Record<string, unknown>) => boolean): number => flat.findIndex(pred);
  const say = (line: string): number => at((s) => s['do'] === 'say' && s['line'] === line);
  // The beeps put the W2 telemetry screen in a fault, and the screen exists with that id.
  const fault = flat.find((s) => s['do'] === 'emit' && s['event'] === 'screen:state');
  assert.deepEqual(fault?.['payload'], { id: 'w2_jugg_tele', state: 'fault' });
  assert.ok(at((s) => s === fault) > at((s) => s['tag'] === 'beeps') - 1 && at((s) => s === fault) < say('wing_pruitt_readings'));
  const screen = room('W2').props!.find((p) => p.kit === 'specimen_screen' && p.params?.['id'] === 'w2_jugg_tele');
  assert.equal(screen?.params?.['specimen'], 'juggernaut');
  assert.equal(screen?.params?.['page'], 'telemetry');
  // Pruitt: no lock, a jog (a walk clip is under 2.75 m/s), never through the lobby door, to the hatch.
  const pStart = at((s) => s['tag'] === 'pruitt_goes');
  const pEnd = say('wing_pruitt_hatch');
  const pruitt = flat.slice(pStart, pEnd);
  assert.ok(!pruitt.some((s) => s['do'] === 'playerControl'), 'the player is not locked while Pruitt leaves');
  const legs = pruitt.filter((s) => s['do'] === 'npcMoveTo');
  assert.ok(legs.length >= 2);
  for (const l of legs) assert.ok((l['speed'] as number) >= 2.75, 'a jog');
  assert.equal(legs[0]!['via'], 'guard_east');
  assert.equal(legs.at(-1)!['to'], 'anchor:guard_keeper');
  assert.ok(!flat.some((s) => s['id'] === 'D_W1_W2'), 'nobody goes through the lobby door');
  const doorSeq = flat.filter((s) => s['do'] === 'doorState').map((s) => `${String(s['id'])} ${String(s['state'])}`);
  assert.equal(doorSeq.filter((d) => d === 'D_W5c_keeper locked').length, 2);
  assert.equal(doorSeq.at(-1), 'D_W2_W5c closed');
  // The walk, the anchors and the wall: the hatch is east of the spine, the wall stands across it and is dropped for the run.
  const walkPts = room('W2').walks!.find((w) => w.id === 'guard_east')!.points;
  assert.ok(walkPts.every((p) => Number(p[0]) >= 85 && Number(p[0]) <= 92), 'east of the spine\'s west wall, through the W2-W5c door');
  const w5c = anchorList.find((a) => a.id === 'guard_w5c')!;
  const keeper = anchorList.find((a) => a.id === 'guard_keeper')!;
  assert.equal(w5c.room, 'W5c');
  assert.equal(keeper.room, 'W10');
  const wall = room('W5c').props!.find((p) => p.kit === 'invisible_wall')!;
  // It stops Josh alone and stands whenever the keeper door is open, so the guards run through it (ep02-breach-hide-polish D1).
  assert.equal(wall.shownWhen, 'wing_keeper_open');
  assert.equal(wall.params?.['playerOnly'], true);
  assert.equal(wall.hiddenWhen, 'wing_hid');
  assert.ok(Math.abs(wall.pos[0] - 92) < 1 && Math.abs(wall.pos[2] - 50) < 1.2, 'across the keeper door D_W5c_keeper (cell 23,13)');
  assert.ok(level.doors.find((d) => d.id === 'D_W5c_keeper')!.state === 'locked');
  // Kerrigan: the same way, faster, from where control returns; the lock is the scream through his order and no more.
  const lock = at((s) => s['do'] === 'playerControl' && s['move'] === 'locked');
  const unlock = at((s) => s['do'] === 'playerControl' && s['reset'] === true);
  assert.equal(flat.filter((s) => s['do'] === 'playerControl').length, 2, 'one lock, one release');
  assert.ok(lock < say('wing_pruitt_scream'), 'locked as the scream starts');
  assert.equal(say('wing_pruitt_hatch') < lock, true);
  assert.ok(unlock > say('wing_kerrigan_lab'), 'released after his order');
  const kStart = at((s) => s['tag'] === 'kerrigan_goes');
  assert.ok(unlock < kStart, 'control is back before he runs');
  assert.ok(!flat.slice(unlock).some((s) => s['do'] === 'say'), 'no line after the release');
  const kLegs = flat.slice(kStart).filter((s) => s['do'] === 'npcMoveTo');
  assert.equal(kLegs[0]!['via'], 'guard_east');
  for (const l of kLegs) {
    assert.equal(l['speed'], 3.4);
    assert.equal(l['accel'], 8);
  }
  // The PA plays in a parallel with the analysts' cover, inside the lock.
  assert.ok(flat.findIndex((s) => s['line'] === 'wing_pa_breach') > lock && flat.findIndex((s) => s['line'] === 'wing_pa_breach') < unlock);
});

// research-wing spec, "The keeper door is blocked to Josh while it stands open" (openspec ep02-breach-hide-polish D1).
test('headless: the player-only keeper wall stands whenever D_W5c_keeper is open in Josh\'s act, through both guard runs', async () => {
  const t = makeHost();
  // The guards take a second over each leg, so the door stands open across several frames.
  const legs: Array<{ left: number; done: () => void }> = [];
  const npc = t.host.npc!;
  t.host.npc = (action, step) => {
    const r = npc(action, step);
    if (action !== 'npcMoveTo' || !step['wait']) return r;
    return new Promise<void>((done) => legs.push({ left: 10, done }));
  };
  let keeper = 'locked';
  const opens: boolean[] = [];
  const setDoor = t.host.setDoor!;
  t.host.setDoor = (id, state) => {
    if (id === 'D_W5c_keeper') {
      keeper = state;
      if (state === 'open') opens.push(t.host.flags['wing_keeper_open'] === true);
    }
    return setDoor(id, state);
  };
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, { wing_batch47_done: true, wing_vaults_stopped: true });
  t.host.events.emit('wing:vaults_waiting', {});
  t.host.events.emit('document:read', { id: 'wing_vault_signin' });
  let openFrames = 0;
  for (let i = 0; i < 900 && m.isRunning('wing_breach_alarm'); i++) {
    while (t.speech.length) t.speech.shift()!();
    for (const l of legs.splice(0)) {
      if (--l.left > 0) legs.push(l);
      else l.done();
    }
    await new Promise((r) => setTimeout(r, 0));
    m.update(0.1);
    if (keeper === 'open') {
      openFrames++;
      assert.equal(t.host.flags['wing_keeper_open'], true, `frame ${i}: the keeper door is open with no wall`);
    }
  }
  assert.ok(!m.isRunning('wing_breach_alarm'));
  assert.deepEqual(opens, [true, true], 'the wall is up as the door opens, for Pruitt and for Kerrigan');
  assert.ok(openFrames >= 20, `the door stood open ${openFrames} frames`);
  assert.equal(keeper, 'locked');
  assert.equal(t.host.flags['wing_keeper_open'], false, 'down again once the door is locked');
});

test('the wing\'s guards leave the way the restore expects: the fault comes back on a load', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, { wing_vaults_stopped: true, wing_vaults_done: true, wing_breach: true });
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 0.3);
  assert.ok(t.log.includes('emit screen:state'), 'the telemetry screen is back in its fault');
});

test('Kerrigan\'s last radio call breaks off and ends in a roar and static (ep02-wing-pacing D6)', () => {
  const l = lines.get('wing_kerrigan_radio_gone');
  assert.equal(l.channel, 'radio');
  assert.ok(String(l.text).endsWith('—'), 'cut off mid-sentence');
  assert.ok(/blood/.test(l.text) && /hatch/.test(l.text));
  const hide = defs.find((d) => d.id === 'wing_breach_hide')!;
  const flat: Array<Record<string, unknown>> = [];
  walk(hide.steps, (s) => flat.push(s));
  const i = flat.findIndex((s) => s['line'] === 'wing_kerrigan_radio_gone');
  assert.equal(flat[i + 1]!['id'], 'r16MonsterRoar');
  assert.equal(flat[i + 1]!['at'], undefined, 'heard over his radio, not placed');
  assert.equal(flat[i + 2]!['id'], 'intercomStatic');
});

test('Pruitt\'s blood is at the keeper\'s hatch in the Keeper\'s Service Hall, shown in Jay\'s act only (ep02-wing-pacing D6)', () => {
  const hatch = level.doors.find((d) => d.id === 'D_W5b_keeper')!;
  assert.deepEqual(hatch.between, ['W10', 'W5b']);
  const blood = (room('W10').props ?? []).filter((p) => p.kit === 'blood_decal');
  assert.deepEqual(new Set(blood.map((p) => p.params?.['variant'])), new Set(['pool', 'spatter', 'drag']), 'a pool, a spray and a drag smear');
  const hx = hatch.cell[0] * 4;
  const hz = hatch.cell[2] * 4 + 2;
  for (const p of blood) {
    assert.equal(p.shownWhen, 'act_jay', 'not in Josh\'s act');
    assert.ok(inRoom('W10', p.pos[0], p.pos[2]), `blood at ${p.pos} is in the room`);
    assert.ok(Math.abs(p.pos[0] - hx) <= 2 && Math.abs(p.pos[2] - hz) <= 3.2, `blood at ${p.pos} is by the hatch (${hx}, ${hz})`);
  }
  assert.ok(!blood.some((p) => p.pos[0] < 96), 'none near the other end of the hall');
});

test('the analysts\' deaths are one scene heard through the wall: every step of the kill is "through a wall", over the office thrash (ep02-wing-pacing D8, D9)', () => {
  const hide = defs.find((d) => d.id === 'wing_breach_hide')!;
  const flat: Array<Record<string, unknown>> = [];
  walk(hide.steps, (s) => flat.push(s));
  const first = flat.findIndex((s) => s['line'] === 'wing_petrakis_vent');
  const last = flat.findIndex((s) => s['do'] === 'setFlag' && s['flag'] === 'wing_office_dead');
  const kill = flat.slice(first, last).filter((s) => s['do'] === 'say' || s['do'] === 'sfx');
  assert.ok(kill.length >= 8);
  for (const s of kill) assert.equal(s['through'], 'wall', `${String(s['id'] ?? s['line'])} is heard through the wall`);
  // The effects and the voices share one parallel with the thrash; every one is placed in the offices.
  const par = hide.steps.find((s) => isParallel(s) && JSON.stringify(s).includes('wingOfficeThrash'));
  assert.ok(par && isParallel(par), 'one parallel');
  const inPar: Array<Record<string, unknown>> = [];
  walk([par], (s) => inPar.push(s));
  for (const s of inPar.filter((x) => x['do'] === 'sfx')) assert.match(String(s['at']), /^anchor:w4_/, `${String(s['id'])} is in the offices`);
  assert.deepEqual(inPar.filter((s) => s['do'] === 'say').map((s) => s['line']), ['wing_hartley_scream', 'wing_petrakis_scream', 'wing_petrakis_cut']);
  assert.equal(inPar.find((s) => s['line'] === 'wing_hartley_scream')!['overlap'], true, 'a scream plays beside everything else');
  // When each sound starts after the roar: each branch's waits summed (ep02-breach-hide-polish D5).
  const at: Array<{ t: number; s: Record<string, unknown> }> = [];
  for (const branch of par.parallel as Array<Record<string, unknown>>) {
    let t = 0;
    for (const s of (branch['steps'] as Array<Record<string, unknown>> | undefined) ?? [branch]) {
      if (s['do'] === 'wait') t += s['s'] as number;
      else at.push({ t, s });
    }
  }
  const layers = at.filter((x) => String(x.s['id']).startsWith('wingKill')).sort((p, q) => p.t - q.t);
  const when = (pred: (s: Record<string, unknown>) => boolean) => at.find((x) => pred(x.s))!.t;
  assert.ok(layers.length >= 5, 'several destruction sounds');
  assert.ok(new Set(layers.map((x) => x.s['at'])).size >= 4, 'from different places in the offices');
  assert.ok(layers[0]!.t <= 1, 'it starts as the roar dies');
  // Louder as it goes: each layer's gain is set for its level at the lab's far end, rising from the first to the last
  // (the files differ in density, so the gains do not rise in step; design.md D5 records the measured levels).
  assert.ok((layers.at(-1)!.s['gain'] as number) > (layers[0]!.s['gain'] as number) * 2, 'the last layer far over the first');
  for (let i = 1; i < layers.length; i++) {
    assert.ok(layers[i]!.t - layers[i - 1]!.t < 1.2, 'overlapping, never a gap');
  }
  const scream = Math.min(when((s) => s['line'] === 'wing_hartley_scream'), when((s) => s['line'] === 'wing_petrakis_scream'));
  const cut = when((s) => s['line'] === 'wing_petrakis_cut');
  const crunch = when((s) => s['id'] === 'stalkerBodyCrunch');
  assert.ok(cut >= 6 && cut <= 8.5, `6-8 s of it, Petrakis cut off at ${cut.toFixed(1)} s`);
  assert.ok(layers.every((x) => x.t < scream), 'the destruction starts before either scream');
  assert.ok(scream > layers.at(-1)!.t && crunch > scream && cut > crunch, 'the screams at the end, then the crunch, then Petrakis cut off');
  assert.ok(Math.abs(when((s) => s['line'] === 'wing_hartley_scream') - when((s) => s['line'] === 'wing_petrakis_scream')) < 0.6, 'the two screams together');
  // The analysts' lines are louder than the effects.
  for (const id of ['wing_petrakis_vent', 'wing_hartley_scream', 'wing_petrakis_scream', 'wing_petrakis_cut']) assert.equal(lines.get(id).gain, 1.6, id);
  // The thrash, the destruction layers and the desk smash exist as recorded sounds.
  for (const id of ['wingOfficeThrash', 'wingLobbyDeskSmash', ...layers.map((x) => String(x.s['id']))]) assert.ok(id in SAMPLE_URLS, id);
  // The desk is smashed as the lobby door is forced, before the roar, and the lobby light flickers.
  const smash = flat.findIndex((s) => s['id'] === 'wingLobbyDeskSmash');
  const door = flat.findIndex((s) => s['id'] === 'freightCageSmash' && s['at'] === 'anchor:wing_lobby_door');
  const roar = flat.findIndex((s) => s['id'] === 'r16MonsterRoar' && s['at'] === 'anchor:guard_lobby');
  assert.ok(door >= 0 && smash > door && roar > smash, 'door forced, desk smashed, roar');
  assert.equal(flat[smash]!['at'], 'anchor:wing_fire_core');
  assert.ok(flat.slice(smash, roar).some((s) => s['do'] === 'lightState' && s['room'] === 'W1' && s['pattern'] === 'flicker'));
});

test('a load between the desk smash and the fire puts the lobby light back to flickering', async () => {
  const breach = { wing_vaults_stopped: true, wing_vaults_done: true, wing_breach: true, wing_hid: true, wing_trails: true };
  const trails = await restore(breach);
  assert.ok(trails.includes('light W1 flicker none'));
  const fire = await restore({ ...breach, wing_fire: true });
  assert.ok(!fire.includes('light W1 flicker none'), 'the fire takes over');
});

test('the lobby fire never locks or turns Josh; the door seals 0.6 s after ignition, then the PA, then freight (ep02-wing-pacing D9)', () => {
  const fire = defs.find((d) => d.id === 'wing_lobby_fire')!;
  const flat: Array<Record<string, unknown>> = [];
  walk(fire.steps, (s) => flat.push(s));
  assert.ok(!flat.some((s) => s['do'] === 'playerControl' || s['do'] === 'playerLookAt'), 'no lock, no look step');
  const ignite = flat.findIndex((s) => s['tag'] === 'ignite');
  const seal = flat.findIndex((s) => s['do'] === 'doorState' && s['state'] === 'sealed');
  const pa = flat.findIndex((s) => s['line'] === 'wing_pa_fire');
  const josh = flat.findIndex((s) => s['line'] === 'wing_josh_fire');
  const freight = flat.findIndex((s) => s['do'] === 'setObjective' && s['id'] === 'obj_wing_freight');
  assert.ok(ignite === 0, 'it ignites at once');
  assert.ok(seal > ignite && pa > seal && josh > pa && freight > josh, 'ignite, seal, PA, Josh, freight');
  const waited = flat.slice(ignite, seal).filter((s) => s['do'] === 'wait').reduce((n, s) => n + Number(s['s']), 0);
  assert.equal(waited, 0.6, 'sealed 0.6 s after ignition');
  assert.equal(objectives['obj_wing_trail'].title, 'Security Lobby: get out north through the lobby');
  assert.ok(flat.some((s) => s['do'] === 'completeObjective' && s['id'] === 'obj_wing_trail'));
});

test('the analysts\' screams are recordings: Petrakis\'s one credited clip, Hartley\'s two of Priya\'s screams (ep02-wing-pacing D8)', () => {
  assert.deepEqual(lines.get('wing_hartley_scream').audio, ['assets/vo/react_priya_scream_02.mp3', 'assets/vo/react_priya_scream_03.mp3']);
  assert.equal(lines.get('wing_petrakis_scream').audio, 'assets/vo/react_petrakis_scream_01.mp3');
  assert.equal(lines.get('wing_petrakis_scream').speaker, 'crew_petrakis');
  assert.equal(lines.get('wing_petrakis_scream').emote, 'scream');
  assert.equal(lines.get('wing_petrakis_scream').channel, 'local');
  assert.ok(existsSync('public/assets/vo/react_petrakis_scream_01.mp3'));
  const credits = readFileSync('CREDITS.md', 'utf8');
  assert.ok(/react_petrakis_scream_01/.test(credits), 'credited');
});
