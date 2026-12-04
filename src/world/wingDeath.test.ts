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

// research-wing spec, "Out of freight into the service corridor", "The trail leads into a dark R16c", "The concourse
// door stays shut to Josh", "The juggernaut kills Josh unseen", "The cut to Jay", "The death survives a load", "A scene
// can lay down a body", "Story jumps out of freight" (openspec ep02-josh-death D1-D10).

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('research_wing') as LevelData;
const deathDefs = validateSequences({ 'episodes/ep02/sequences/wing_death.json': json('../data/episodes/ep02/sequences/wing_death.json') });
const breachDefs = validateSequences({ 'episodes/ep02/sequences/wing_breach.json': json('../data/episodes/ep02/sequences/wing_breach.json') });
const defs = [...breachDefs, ...deathDefs];
const lines = new Map<string, any>((json('../data/episodes/ep02/dialogue/wing_death.json').lines as any[]).map((l) => [l.id, l]));
const objectives = json('../data/episodes/ep02/objectives.json');
const corpsePoses = json('../data/poses/corpse.json').poses;

const room = (id: string) => level.rooms.find((r) => r.id === id)!;
const anchorList = level.rooms.flatMap((r) => (r.anchors ?? []).map((a) => ({ ...a, room: r.id })));
const anchor = (id: string) => anchorList.find((a) => a.id === id)!;
const doors = new Set(level.doors.map((d) => d.id));
const lightIds = new Set(level.rooms.flatMap((r) => (r.lights ?? []).map((l) => (l as { id?: string }).id).filter(Boolean)));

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

const inRoom = (id: string, x: number, z: number): boolean =>
  (room(id).layout?.cells ?? []).some(([cx, cz]) => Math.abs(x - cx! * 4) <= 2 && Math.abs(z - cz! * 4) <= 2);

test('the death names only lines, sounds, anchors, doors, lights and objectives that exist, and says every line', () => {
  assert.deepEqual(deathDefs.map((d) => d.id), ['wing_service_enter', 'wing_route_state', 'wing_r16c_enter', 'wing_r16c_door', 'wing_josh_death', 'wing_jay_state']);
  const said = new Set<string>();
  for (const def of deathDefs) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      assert.notEqual(s['do'], 'playerDamage', `${where}: the death is the story's, not the player's`);
      if (s['do'] === 'say') {
        assert.ok(lines.has(String(s['line'])), `${where} line ${String(s['line'])}`);
        said.add(String(s['line']));
      }
      if (s['do'] === 'sfx') assert.ok(String(s['id']) in SAMPLE_URLS, `${where} sound ${String(s['id'])}`);
      if (s['do'] === 'setObjective' || s['do'] === 'completeObjective') assert.ok(String(s['id']) in objectives, `${where} objective ${String(s['id'])}`);
      if (s['do'] === 'doorState' || s['do'] === 'doorPry') assert.ok(doors.has(String(s['id'])), `${where} door ${String(s['id'])}`);
      if (s['do'] === 'light') assert.ok(lightIds.has(String(s['id'])), `${where} light ${String(s['id'])}`);
      if (s['do'] === 'spawn') assert.ok(String(s['pose']) in corpsePoses, `${where} pose ${String(s['pose'])}`);
      for (const field of ['to', 'at', 'target']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchor(v.slice(7)), `${where}.${field} ${v}`);
      }
    });
  }
  assert.deepEqual([...lines.keys()].filter((id) => !said.has(id)), []);
  const count = (sp: string): number => [...lines.values()].filter((l) => l.speaker === sp).length;
  assert.deepEqual(['josh', 'player'].map(count), [4, 1]);
  for (const l of lines.values()) assert.equal(l.priority, 'story');
  for (const l of lines.values()) assert.ok(!/bloom|infect|spore|parasite|creature|monster|specimen|hadal|juggernaut|case/i.test(l.text), `${l.id} explains nothing`);
  assert.equal(lines.get('wing_josh_cry').emote, 'scream');
  assert.ok(lines.get('wing_josh_cry').text.endsWith('—'), 'cut off');
  assert.equal(objectives['obj_wing_dispatch'].target, 'door:D_R16b_R16c');
});

test("the trail goes on into R16c's dark end, and the body's blood shows only once he is dead", () => {
  const props = level.rooms.flatMap((r) => (r.props ?? []).map((p) => ({ ...p, room: r.id })));
  const trail = props.filter((p) => p.kit === 'blood_decal' && p.shownWhen === 'wing_trails' && ['W0', 'R16c'].includes(p.room));
  assert.ok(trail.filter((p) => p.room === 'W0').length >= 2);
  assert.ok(trail.filter((p) => p.room === 'R16c').length >= 3);
  for (const p of trail) {
    assert.equal(p.swapUnseen, true);
    assert.ok(inRoom(p.room, p.pos[0], p.pos[2]), `${p.room} trail at ${p.pos}`);
  }
  assert.ok(Math.min(...trail.filter((p) => p.room === 'R16c').map((p) => p.pos[0])) < 64, 'it ends in the west end');
  const body = props.filter((p) => p.shownWhen === 'wing_josh_dead');
  assert.ok(body.length >= 1 && body.every((p) => p.room === 'R16c' && !p.swapUnseen));
  // Sirens down the way out, on the spine's event.
  for (const id of ['W0', 'W6']) {
    const sirens = (room(id).props ?? []).filter((p) => p.kit === 'transit_rotating_beacon');
    assert.ok(sirens.length >= 1 && sirens.every((p) => p.params?.['event'] === 'wing:sirens' && p.params?.['light'] === false), id);
  }
  assert.deepEqual((room('R16c').lights ?? []).map((l) => (l as { id?: string }).id), ['r16c_west', 'r16c_east']);
  const concourse = level.doors.find((d) => d.id === 'D_R16b_R16c')!;
  assert.equal(concourse.state, 'locked');
  assert.equal(concourse.unlockBy, 'script');
});

test('one anchor for the cut and the body: off both thresholds, in front of Jay', () => {
  const death = anchor('josh_death');
  assert.equal(death.room, 'R16c');
  // The doors' centres: the concourse door on the north wall, the forced door into W0 on the east wall.
  assert.ok(Math.hypot(death.pos[0] - 68, death.pos[2] - 46) > 2.5, 'off the concourse threshold');
  assert.ok(Math.hypot(death.pos[0] - 70, death.pos[2] - 48) > 1.6, 'off the forced door');
  assert.ok(death.pos[2] > 49 && death.pos[2] < 49.6, 'against the south wall');
  const jay = anchor('jay_act_start');
  assert.equal(jay.room, 'R16c');
  // Yaw 0 faces north (-z), 90 west, 180 south: forward is (-sin, -cos).
  const yaw = (jay.yaw! * Math.PI) / 180;
  const fwd = [-Math.sin(yaw), -Math.cos(yaw)];
  const to = [death.pos[0] - jay.pos[0], death.pos[2] - jay.pos[2]];
  const cos = (fwd[0]! * to[0]! + fwd[1]! * to[1]!) / Math.hypot(to[0]!, to[1]!);
  assert.ok(cos > Math.cos((35 * Math.PI) / 180), `the body is within 35° of Jay's view (${((Math.acos(cos) * 180) / Math.PI).toFixed(1)}°)`);
  // The cut places Jay at the anchor's own yaw.
  const place = deathDefs.find((d) => d.id === 'wing_josh_death')!.steps.find((s) => (s as any).do === 'playerPlace') as any;
  assert.equal(place.at, 'anchor:jay_act_start');
  assert.ok(Math.abs(place.yaw - yaw) < 0.01);
  for (const [id, r] of [['josh_r16c_jump', 'R16c'], ['wing_service_jump', 'W6'], ['r16c_jugg_far', 'R16c'], ['r16c_jugg_near', 'R16c'], ['wing_service_alarm', 'W6']] as const) {
    assert.equal(anchor(id)?.room, r, id);
  }
  const west = (room('R16c').triggers ?? []).find((t) => t.id === 'r16c_west_dark')!;
  assert.equal(west.emit, 'wing:josh_cornered');
  assert.ok(west.box[1][0] < 65.5, 'only the dark end');
  const service = (room('W6').triggers ?? []).find((t) => t.id === 'wing_service_in')!;
  assert.ok(anchor('wing_service_jump').pos[2] > service.box[1][2], 'the jump lands just short of it');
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
    setLight: (room, pattern, tint) => (log.push(`light ${room} ${pattern} ${tint ?? ''}`), true),
    light: (id, pattern) => (log.push(`light ${id} ${pattern}`), true),
    sfx: (id) => void log.push(`sfx ${id}`),
    cameraShake: () => undefined,
    say: (line) => {
      log.push(`say ${line}`);
      let finish = (): void => {};
      const done = new Promise<void>((r) => (finish = r));
      speech.push(finish);
      return { done };
    },
    stopSpeech: () => void log.push('stop speech'),
    hush: (speakers) => void log.push(speakers ? 'hush' : 'hush off'),
    titleCard: (title, sub) => void log.push(`card ${title} / ${sub}`),
    frame: () => undefined,
    checkpoint: (id) => void log.push(`checkpoint ${id}`),
    npc: (action, step) => {
      log.push(`npc ${action} ${String(step['npc'] ?? '')}${step['dead'] ? ' dead' : ''}`);
      return step['wait'] ? Promise.resolve() : undefined;
    },
    walkTo: () => (log.push('walk'), Promise.resolve()),
    lookAt: () => undefined,
    fade: (to) => void log.push(`fade ${to}`),
    placePlayer: () => void log.push('place'),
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
const order = (t: ReturnType<typeof makeHost>, a: string, b: string) =>
  assert.ok(t.log.indexOf(a) >= 0 && t.log.indexOf(a) < t.log.indexOf(b), `${a} before ${b}`);

const FIRE = {
  wing_docked: true, wing_case_given: true, wing_hale_gone: true, wing_decon_done: true, wing_voss_called: true, wing_lab_met: true,
  wing_batch47_done: true, wing_vaults_stopped: true, wing_vaults_done: true, wing_breach: true, wing_hid: true, wing_trails: true, wing_fire: true,
};
const ESCAPED = { freight_blackout: true, freight_hoist_parked: true, freight_grille_open: true, freight_escaped: true };

test('headless: out of freight, the door, the end and the cut to Jay, in order', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, FIRE, ESCAPED);
  t.host.events.emit('wing:service_in', {});
  await settle(m, t, 3);
  assert.equal(t.host.flags['wing_service'], true);
  for (const l of ['door D_W0_W1 sealed', 'door D_R16c_W0 jammed', 'pry D_R16c_W0 0.7', 'door D_W6_freight locked', 'light r16c_west off', 'light r16c_east dying', 'light W6 alarm #ff3a2a']) {
    assert.ok(t.log.includes(l), l);
  }
  assert.equal(t.host.flags['obj:obj_wing_dispatch'], 'active');
  order(t, 'checkpoint cp_wing_service', 'say wing_josh_service');
  assert.equal(t.host.flags['heard_room_comm_r16c_01'], true, "Episode 1's R16c remark stays out");

  // Into R16c and at the door.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'R16c' });
  assert.ok(m.isRunning('wing_r16c_enter'));
  await settle(m, t, 2);
  assert.ok(!m.isRunning('wing_josh_death'), 'nothing yet');
  t.host.events.emit('door:denied', { id: 'D_R16b_R16c', reason: 'Locked.' });
  await settle(m, t, 0.3);
  assert.ok(m.isRunning('wing_josh_death'));
  assert.equal(t.control.state.move, 'locked');
  assert.equal(t.control.state.interact, false);
  await settle(m, t, 3);
  assert.equal(t.host.flags['act_jay'], undefined, 'still Josh before the hit');
  await settle(m, t, 7);
  assert.equal(t.host.flags['wing_josh_dead'], true);
  assert.equal(t.host.flags['act_jay'], true);
  await settle(m, t, 15);
  assert.ok(!m.isRunning('wing_josh_death'));
  assert.deepEqual(says(t), ['wing_josh_door', 'wing_josh_breath', 'wing_josh_cry', 'wing_jay_josh']);
  order(t, 'light r16c_east off', 'sfx juggernautStep');
  order(t, 'walk', 'light r16c_east strobe');
  order(t, 'sfx r16MonsterRoar', 'say wing_josh_cry');
  order(t, 'say wing_josh_cry', 'fade 1');
  order(t, 'fade 1', 'stop speech');
  order(t, 'fade 1', 'place');
  order(t, 'place', 'npc spawn josh_body dead');
  order(t, 'npc spawn josh_body dead', 'card ARRIVAL DISPATCH / LATER');
  order(t, 'card ARRIVAL DISPATCH / LATER', 'fade 0');
  order(t, 'fade 0', 'say wing_jay_josh');
  assert.ok(t.log.includes('door D_W0_W1 open') && t.log.includes('door D_W6_freight open'), 'the wing open to Jay as the jump opens it');
  // The fire door is Jay's pass's: jammed part open, not opened here (ep02-jay-pass D3).
  assert.ok(!t.log.includes('door D_W1_W2 open'));
  // The cut hands on to Jay's goal (ep02-jay-pass D1).
  order(t, 'checkpoint cp_wing_jay', 'emit wing:jay_goal');
  assert.equal(t.log.filter((l) => !l.startsWith('emit ')).at(-1), 'checkpoint cp_wing_jay');
  assert.equal(t.control.state.move, 'free');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.filter((l) => l.startsWith('warn')).join('\n'));

  // Jay at the door: nothing.
  t.log.length = 0;
  t.host.events.emit('door:denied', { id: 'D_R16b_R16c', reason: 'Locked.' });
  t.host.events.emit('room:entered', { id: 'R16c' });
  await settle(m, t, 1);
  assert.deepEqual(says(t), []);
  assert.ok(!m.isRunning('wing_r16c_enter') && !m.isRunning('wing_josh_death'));
});

test('headless: the dark end, or 20 s in the room, bring the end without the door', async () => {
  for (const how of ['west', 'wait'] as const) {
    const t = makeHost();
    const m = new SequenceManager(t.host, defs);
    Object.assign(t.host.flags, FIRE, ESCAPED, { wing_service: true });
    t.host.events.emit('room:entered', { id: 'R16c' });
    if (how === 'west') t.host.events.emit('trigger:fired', { id: 'r16c_west_dark', event: 'wing:josh_cornered', once: false });
    else {
      await settle(m, t, 19);
      assert.ok(!m.isRunning('wing_josh_death'), 'not before 20 s');
    }
    await settle(m, t, 2);
    assert.ok(m.isRunning('wing_josh_death'), how);
    assert.ok(!says(t).includes('wing_josh_door'), how);
  }
});

test('headless: the freight jumps, which play freight without the breach, end at the vestibule as before', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, ESCAPED);
  t.host.events.emit('wing:service_in', {});
  t.host.events.emit('room:entered', { id: 'R16c' });
  t.host.events.emit('door:denied', { id: 'D_R16b_R16c', reason: 'Locked.' });
  await settle(m, t, 25);
  assert.equal(t.host.flags['wing_service'], undefined);
  assert.ok(!t.log.some((l) => l.startsWith('door') || l.startsWith('say') || l.startsWith('checkpoint')), t.log.join('\n'));
});

async function restore(flags: Record<string, boolean>): Promise<string[]> {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, flags);
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 0.5);
  const first = [...t.log];
  t.log.length = 0;
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 0.5);
  assert.deepEqual(t.log.filter((l) => !l.startsWith('emit game:')), first.filter((l) => !l.startsWith('emit game:')), 'idempotent');
  assert.ok(!first.some((l) => l.startsWith('warn')), first.join('\n'));
  return first;
}

test('headless: a load in the corridor puts the way out back; a load in Jay\'s act puts the body back', async () => {
  const freight = await restore({ ...FIRE });
  assert.ok(freight.includes('door D_W0_W1 sealed') && freight.includes('pry D_R16c_W0 0.7'), 'the way out as the breach left it');
  assert.ok(!freight.includes('door D_W6_freight locked'), 'freight not yet left');
  const corridor = await restore({ ...FIRE, ...ESCAPED, wing_service: true });
  assert.ok(corridor.includes('door D_W6_freight locked'));
  assert.ok(corridor.includes('light r16c_west off') && corridor.includes('light r16c_east dying'));
  assert.ok(!corridor.some((l) => l.startsWith('npc spawn')), 'no body before the end');
  const jay = await restore({ ...FIRE, ...ESCAPED, wing_service: true, wing_josh_dead: true, act_jay: true });
  assert.ok(jay.includes('npc spawn josh_body dead'));
  assert.ok(jay.includes('light W1 dying #6a4a36'), 'the lobby burnt out');
  assert.ok(jay.includes('door D_W0_W1 open') && jay.includes('pry D_R16c_W0 0.7'));
  assert.ok(jay.includes('emit wing:jay_goal'), "a load in Jay's act hands on to his goal (ep02-jay-pass D1)");
  assert.ok(!jay.includes('door D_W0_W1 sealed') && !jay.includes('light r16c_west off'), "not Josh's way out");
  // jay_r16c sets every story flag through act_jay and no freight flag: the same state.
  const jump = await restore({ ...FIRE, wing_service: true, wing_josh_dead: true, act_jay: true });
  const state = (log: string[]) => log.filter((l) => /^(door|pry|light|npc)/.test(l));
  assert.deepEqual(state(jump), state(jay));
});

test('the spawn step can lay down a body: pose, dead and blood, checked like any step (D7)', () => {
  const seq = (step: Record<string, unknown>) => ({ 'x.json': [{ id: 'x_spawn', steps: [step] }] });
  assert.doesNotThrow(() => validateSequences(seq({ do: 'spawn', npc: 'b', kind: 'josh', at: 'anchor:josh_death', pose: 'corpseWallSlump', dead: true, blood: true })));
  assert.throws(() => validateSequences(seq({ do: 'spawn', npc: 'b', at: 'anchor:josh_death', dead: 'yes' })));
  assert.throws(() => validateSequences(seq({ do: 'spawn', npc: 'b', at: 'anchor:josh_death', pose: 3 })));
});
