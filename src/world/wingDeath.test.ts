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

// research-wing spec, "Out of freight into the service corridor", "Josh meets Heins in the Sector Comms Post", "Heins's
// transit call from inside the room", "Heins leaves and Josh's flashlight is disabled", "The trail leads into a dark R16c",
// "The concourse door opens onto darkness before the growl", "The juggernaut kills Josh unseen", "The cut to Jay", "The
// death survives a load", "A scene can lay down a body", "Story jumps out of freight" (openspec ep02-josh-death D1-D10,
// ep02-heins-call-and-josh-end D1-D6).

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
const roomIds = new Set(level.rooms.map((r) => r.id));
const ep1Lines = new Map<string, any>((json('../data/episodes/ep01/dialogue/slice01_action.json').lines as any[]).map((l) => [l.id, l]));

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

test('the death names only lines, sounds, anchors, doors, lights and objectives that exist, and says every line', () => {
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
      if (s['do'] === 'lightState') assert.ok(roomIds.has(String(s['room'])), `${where} room ${String(s['room'])}`);
      if (s['do'] === 'spawn') assert.ok(String(s['pose']) in corpsePoses, `${where} pose ${String(s['pose'])}`);
      for (const field of ['to', 'at', 'target']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchor(v.slice(7)), `${where}.${field} ${v}`);
      }
    });
  }
  assert.deepEqual([...lines.keys()].filter((id) => !said.has(id)), []);
});

test("the call is Episode 1's own recordings with the channels turned round: Heins in the room, Jay and Okafor on the radio", () => {
  const call: Array<[id: string, ep1: string, channel: string]> = [
    ['wing_call_heins_01', 'r15a_heins_01', 'local'],
    ['wing_call_jay_01', 'r15a_jay_01', 'radio'],
    ['wing_call_heins_02', 'r15a_heins_02', 'local'],
    ['wing_call_okafor_02', 'r15a_okafor_02', 'radio'],
    ['wing_call_heins_03', 'r15a_heins_03', 'local'],
    ['wing_call_jay_02', 'r15a_jay_02', 'radio'],
    ['wing_call_heins_04', 'r15a_heins_04', 'local'],
  ];
  for (const [id, from, channel] of call) {
    const mine = lines.get(id);
    const theirs = ep1Lines.get(from);
    assert.ok(theirs, from);
    assert.deepEqual([mine.speaker, mine.text, mine.audio], [theirs.speaker, theirs.text, theirs.audio], id);
    assert.equal(mine.channel, channel, id);
    assert.notEqual(theirs.channel, channel, `${id} turns Episode 1's channel round`);
  }
  // Said in Episode 1's order, with its pauses (action_climax.json).
  const steps = deathDefs.find((d) => d.id === 'wing_comms_call')!.steps as any[];
  const from = steps.findIndex((s) => s.line === 'wing_call_heins_01');
  const run = steps.slice(from, from + 9).map((s) => (s.do === 'say' ? s.line : `wait ${s.s}`));
  assert.deepEqual(run, [
    'wing_call_heins_01', 'wing_call_jay_01', 'wait 0.5', 'wing_call_heins_02', 'wing_call_okafor_02', 'wing_call_heins_03', 'wait 0.4',
    'wing_call_jay_02', 'wing_call_heins_04',
  ]);
  assert.equal(steps[from + 9].id, 'intercomStatic', 'the line dies on "and—"');
});

test('one anchor for the cut and the body: off both thresholds, in front of Jay', () => {
  const death = anchor('josh_death');
  assert.equal(death.room, 'R16c');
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
  for (const [id, r] of [
    ['josh_r16c_jump', 'R16c'], ['wing_service_jump', 'W6'], ['r16c_jugg_near', 'R16c'], ['wing_service_alarm', 'W6'],
    ['heins_comms', 'W7'], ['wing_comms_jump', 'W7'], ['josh_comms_jump', 'W7'], ['w7_console', 'W7'], ['heins_exit', 'W7a'],
  ] as const) {
    assert.equal(anchor(id)?.room, r, id);
    assert.ok(inRoom(r, anchor(id).pos[0], anchor(id).pos[2]), `${id} lies in ${r}`);
  }
});

/** The lines of the cut-off in the dark, in the order they are said (design D2; Jay no longer shouts back, ep02-audit-audio-vo D8). */
const CUT_OFF = [
  'wing_cut_okafor_01', 'wing_cut_giles_01', 'wing_cut_okafor_02',
  'wing_cut_jay_02', 'wing_cut_giles_02', 'wing_cut_okafor_03', 'wing_cut_jay_03', 'wing_cut_okafor_04',
];

/** A headless host: flags and the order things happen in. */
function makeHost(watched = new Set<string>()) {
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
    seen: (id) => watched.has(id),
    markSeen: (id) => void watched.add(id),
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => log.push(`warn ${m}`),
    pushControl: (over, owner) => control.push(over, owner),
    setDoor: (id, state) => (log.push(`door ${id} ${state}`), true),
    ventState: (id, state) => void log.push(`vent ${id} ${state}`),
    pryDoor: (id, open) => (log.push(`pry ${id} ${open}`), true),
    setLight: (room, pattern, tint) => (log.push(`light ${room} ${pattern} ${tint ?? ''}`), true),
    setPower: (state) => void log.push(`power ${state}`),
    fogVolume: (room, density, seconds) => (log.push(`fog ${room} ${density} ${seconds}`), true),
    light: (id, pattern, tint) => (log.push(`light ${id} ${pattern}${tint && id.startsWith('w7_') ? ` ${tint}` : ''}`), true),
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
    setFlashlight: (on) => void log.push(`flashlight ${on}`),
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

test('entering W7 immediately keeps the Service checkpoint and lets Josh finish before Heins speaks', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, FIRE, ESCAPED);
  t.host.events.emit('wing:service_in', {});
  await settle(m, t, 0.2);
  assert.ok(t.log.includes('checkpoint cp_wing_service'));
  assert.ok(t.log.includes('door D_W6_freight locked'));
  t.host.events.emit('room:entered', { id: 'W7' });
  await settle(m, t, 0.2);
  assert.ok(!t.log.includes('say wing_heins_halt'));
  await settle(m, t, 3);
  order(t, 'say wing_josh_service', 'say wing_heins_halt');
  m.dispose();
});

test('headless: out of freight, the comms post, the door, the end and the cut to Jay, in order', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, FIRE, ESCAPED);
  t.host.events.emit('wing:service_in', {});
  await settle(m, t, 3);
  assert.equal(t.host.flags['wing_service'], true);
  for (const l of ['door D_W0_W1 sealed', 'door D_W2_W9 open', 'door D_W9_W8 open', 'door D_R16c_W0 jammed', 'pry D_R16c_W0 0.7', 'door D_W6_freight locked', 'light r16c_west off', 'light r16c_east dying', 'light W6 alarm #ff3a2a']) {
    assert.ok(t.log.includes(l), l);
  }
  // Decon stays shut until the comms post's scene is over; the comms post's door opens to him.
  assert.ok(t.log.includes('door D_W0_W6 locked') && t.log.includes('door D_W6_W7 closed'));
  assert.ok(t.log.includes('light R16b off black') && t.log.includes('light R16a off black'), 'the concourse is dark behind its door');
  assert.equal(t.host.flags['obj:obj_wing_comms'], 'active');
  assert.equal(t.host.flags['obj:obj_wing_dispatch'], undefined);
  order(t, 'checkpoint cp_wing_service', 'say wing_josh_service');
  assert.equal(t.host.flags['heard_room_comm_r16c_01'], true, "Episode 1's R16c remark stays out");
  // Freight's power-down left the station on backup: coming out of it, the corridor and the comms post are on mains (spec: The Sector Comms Post is lit until the call cuts).
  assert.ok(t.log.includes('power mains'), 'mains for the service corridor and the comms post');
  assert.equal(t.host.flags['station_power'], 'mains');
  assert.ok(!t.log.includes('power backup'), 'not back on backup yet');

  // Into the comms post: Heins, the call, the power drop, her orders, the light, her exit.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'W7' });
  assert.ok(m.isRunning('wing_comms_call'));
  await settle(m, t, 0.3);
  assert.equal(t.control.state.move, 'locked', 'held while she stops him');
  await settle(m, t, 1.2);
  assert.ok(m.isRunning('wing_comms_call'));
  assert.equal(t.control.state.move, 'free', 'free to move from the ring of the call on');
  assert.equal(t.control.state.interact, true);
  await settle(m, t, 25);
  assert.equal(t.host.flags['wing_comms_done'], true);
  assert.ok(!m.isRunning('wing_comms_call'));
  assert.deepEqual(says(t), [
    'wing_heins_halt', 'wing_josh_who', 'wing_heins_rail',
    'wing_call_heins_01', 'wing_call_jay_01', 'wing_call_heins_02', 'wing_call_okafor_02', 'wing_call_heins_03', 'wing_call_jay_02', 'wing_call_heins_04',
    'wing_heins_split_01', 'wing_heins_wait', 'wing_josh_wait', 'wing_heins_radio_close', 'wing_heins_radio_open',
  ]);
  order(t, 'say wing_josh_who', 'sfx trainCommsRing');
  order(t, 'sfx trainCommsRing', 'say wing_heins_rail');
  order(t, 'say wing_call_heins_04', 'sfx intercomStatic');
  order(t, 'sfx intercomStatic', 'sfx trainPowerDown');
  order(t, 'sfx trainPowerDown', 'power backup');
  order(t, 'power backup', 'light w7_l_east steady #ff2a1e');
  assert.equal(t.host.flags['station_power'], 'backup', "the cut leaves it on backup, saved for cp_wing_comms");
  for (const l of ['light R16c off black', 'light R16b off black', 'light R16a off black']) order(t, 'sfx trainPowerDown', l);
  order(t, 'say wing_heins_wait', 'flashlight false');
  order(t, 'flashlight false', 'say wing_josh_wait');
  // He waits for her call, shut in the comms post: her two radio calls come after she has gone, and only then does decon open (ep02-audit-audio-vo D6).
  order(t, 'npc despawn heins', 'say wing_heins_radio_close');
  order(t, 'say wing_heins_radio_close', 'say wing_heins_radio_open');
  order(t, 'say wing_heins_radio_open', 'door D_W0_W6 open');
  order(t, 'door D_W7_perim open', 'npc npcMoveTo heins');
  order(t, 'npc npcMoveTo heins', 'door D_W7_perim locked');
  order(t, 'door D_W7_perim locked', 'npc despawn heins');
  order(t, 'npc despawn heins', 'door D_W0_W6 open');
  order(t, 'door D_W0_W6 open', 'checkpoint cp_wing_comms');
  assert.equal(t.host.flags['obj:obj_wing_comms'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_dispatch'], 'active');
  // Free to walk, his light off and held off.
  assert.equal(t.control.state.move, 'free');
  assert.equal(t.control.state.flashlight, false);
  assert.ok(m.isRunning('wing_josh_light_lock'));
  // Back into the comms post: nothing again.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'W7' });
  await settle(m, t, 1);
  assert.deepEqual(says(t), []);

  // Into pitch-black R16c, and at the door.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'R16c' });
  assert.ok(m.isRunning('wing_r16c_enter'));
  await settle(m, t, 2);
  assert.ok(t.log.includes('light W0 off black') && t.log.includes('light R16c off black'), 'nothing lights R16c');
  assert.ok(!m.isRunning('wing_josh_death'), 'nothing yet');
  t.host.events.emit('door:denied', { id: 'D_R16b_R16c', reason: 'Locked.' });
  await settle(m, t, 0.3);
  assert.ok(m.isRunning('wing_josh_death'));
  assert.equal(t.control.state.move, 'locked');
  assert.equal(t.control.state.look, 'locked');
  assert.equal(t.control.state.interact, false);
  await settle(m, t, 1.5);
  assert.equal(t.host.flags['act_jay'], undefined, 'still Josh before the growl');
  await settle(m, t, 5);
  assert.equal(t.host.flags['wing_josh_dead'], true);
  assert.equal(t.host.flags['act_jay'], true);
  await settle(m, t, 30);
  assert.ok(!m.isRunning('wing_josh_death') && !m.isRunning('wing_jay_cut_off') && !m.isRunning('wing_jay_fade_in'));
  assert.deepEqual(says(t), ['wing_josh_relief', ...CUT_OFF, 'wing_jay_josh']);
  assert.ok(!t.log.includes('walk'), 'Josh is not walked anywhere');
  order(t, 'sfx doorUnlocked', 'door D_R16b_R16c open');
  order(t, 'door D_R16b_R16c open', 'say wing_josh_relief');
  // The growl cuts him off: it starts the moment his line ends.
  assert.equal(t.log[t.log.indexOf('say wing_josh_relief') + 1], 'sfx stalkerLowGrowl');
  assert.ok(!t.log.includes('sfx r16MonsterRoarBlackout'), 'a low growl, not the roar');
  order(t, 'sfx stalkerLowGrowl', 'fade 1');
  order(t, 'fade 1', 'hush');
  order(t, 'fade 1', 'door D_R16b_R16c locked');
  order(t, 'door D_R16b_R16c locked', 'place');
  order(t, 'place', 'npc spawn josh_body dead');
  // The cut-off is heard in the black, between the black and the card, and nothing is drawn (spec: Jay is cut off from the squad in the dark).
  order(t, 'npc spawn josh_body dead', 'sfx jayRunCutOff');
  order(t, 'fade 1', 'sfx jayRunCutOff');
  order(t, 'sfx jayRunCutOff', 'say wing_cut_okafor_01');
  order(t, 'say wing_cut_okafor_01', 'say wing_cut_giles_01');
  order(t, 'say wing_cut_giles_01', 'say wing_cut_okafor_02');
  for (const l of ['sfx concourseMetalTear', 'sfx r16MonsterRoar', 'sfx juggernautStep', 'sfx doorHeavyBlow']) order(t, 'fade 1', l);
  order(t, 'say wing_cut_okafor_02', 'say wing_cut_jay_02');
  for (const l of ['sfx concourseMetalTear', 'sfx doorHeavyBlow']) order(t, l, 'card ARRIVAL DISPATCH / ');
  order(t, 'say wing_cut_okafor_04', 'sfx intercomStatic');
  order(t, 'sfx intercomStatic', 'card ARRIVAL DISPATCH / ');
  assert.ok(!t.log.some((l) => l.startsWith('card ') && l !== 'card ARRIVAL DISPATCH / '), 'the card reads ARRIVAL DISPATCH and nothing under it');
  assert.equal(t.log.filter((l) => l.startsWith('sfx squadPistolShot')).length >= 3, true, "Giles's pistol");
  assert.ok(t.log.lastIndexOf('fade 1') < t.log.indexOf('card ARRIVAL DISPATCH / '), 'black until the card');
  order(t, 'card ARRIVAL DISPATCH / ', 'fade 0');
  order(t, 'fade 0', 'say wing_jay_josh');
  assert.ok(!t.log.some((l) => l.includes('strobe')), 'no strobe');
  assert.ok(t.log.includes('door D_W0_W1 open') && t.log.includes('door D_W6_W7 open'), 'the wing open to Jay as the jump opens it');
  // Freight is behind him: the service corridor's door stays locked, and freight is left as Josh escaped it, so its
  // grille never stages Neil's death again.
  assert.ok(t.log.includes('door D_W6_freight locked') && !t.log.includes('door D_W6_freight open'));
  order(t, 'door D_W6_freight locked', 'emit freight:restore');
  assert.ok(t.log.includes('light R16c steady none') && t.log.includes('light W0 steady none'), 'the blackout lifted for Jay');
  // The fire door is Jay's pass's: jammed part open, not opened here (ep02-jay-pass D3).
  assert.ok(!t.log.includes('door D_W1_W2 open'));
  // The cut hands on to Jay's goal (ep02-jay-pass D1).
  order(t, 'checkpoint cp_wing_jay', 'emit wing:jay_goal');
  assert.equal(t.log.filter((l) => !l.startsWith('emit ')).at(-1), 'checkpoint cp_wing_jay');
  // Jay's controls are his own again, the flashlight included.
  assert.ok(!m.isRunning('wing_josh_light_lock'));
  assert.deepEqual([t.control.state.move, t.control.state.look, t.control.state.flashlight], ['free', 'free', true]);
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.filter((l) => l.startsWith('warn')).join('\n'));

  // Jay at the door: nothing.
  t.log.length = 0;
  t.host.events.emit('door:denied', { id: 'D_R16b_R16c', reason: 'Locked.' });
  t.host.events.emit('room:entered', { id: 'R16c' });
  t.host.events.emit('room:entered', { id: 'W7' });
  t.host.events.emit('wing:no_light', {});
  await settle(m, t, 1);
  assert.deepEqual(says(t), []);
  assert.ok(!m.isRunning('wing_r16c_enter') && !m.isRunning('wing_josh_death') && !m.isRunning('wing_josh_light_lock'));
});

/** Josh's end up to the black, then into the cut-off in the dark: a headless run with the wing as the comms post leaves it. */
async function intoCutOff(watched: Set<string>) {
  const t = makeHost(watched);
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, FIRE, ESCAPED, { wing_service: true, wing_comms_done: true });
  t.host.events.emit('wing:josh_at_door', {});
  await settle(m, t, 10);
  assert.equal(t.host.flags['act_jay'], true);
  assert.ok(m.isRunning('wing_jay_cut_off'), 'the cut-off is playing in the black');
  return { t, m };
}

test('the cut-off in the dark cannot be skipped before it has been watched (spec: The cut-off can be skipped once watched)', async () => {
  const watched = new Set<string>();
  const { t, m } = await intoCutOff(watched);
  assert.equal(m.skippable, false, 'no skip prompt');
  assert.equal(m.skip(), false, 'holding skip does nothing');
  assert.ok(m.isRunning('wing_jay_cut_off'));
  assert.ok(!t.log.includes('card ARRIVAL DISPATCH / '), 'still black, no card');
  // Josh's end before the black never becomes skippable.
  const death = deathDefs.find((d) => d.id === 'wing_josh_death')!;
  assert.equal(death.skippable, undefined);
  assert.equal(death.skippableAfter, undefined);
  assert.equal(deathDefs.find((d) => d.id === 'wing_jay_fade_in')!.skippableAfter, undefined);
  // Watched to the end, it is skippable from then on in the slot.
  await settle(m, t, 30);
  assert.ok(!m.isRunning('wing_jay_cut_off') && !m.isRunning('wing_jay_fade_in'));
  assert.ok(watched.has('wing_jay_cut_off'));
});

test("skipping a replay of the cut-off still leaves Jay's act, the card, his line and cp_wing_jay, and plays no sound", async () => {
  const { t, m } = await intoCutOff(new Set(['wing_jay_cut_off']));
  assert.equal(m.skippable, true);
  await settle(m, t, 2);
  const before = t.log.length;
  const saidBefore = says(t).length;
  assert.equal(m.skip(), true);
  assert.ok(!m.isRunning('wing_jay_cut_off'));
  assert.equal(t.log.slice(before).filter((l) => l.startsWith('sfx ')).length, 0, 'a skip is silent');
  assert.ok(m.isRunning('wing_jay_fade_in'), 'the card follows at once');
  await settle(m, t, 15);
  assert.ok(!m.isRunning('wing_jay_fade_in'));
  assert.equal(t.host.flags['act_jay'], true);
  assert.equal(t.host.flags['wing_josh_dead'], true);
  assert.ok(t.log.includes('door D_R16b_R16c locked'));
  order(t, 'place', 'card ARRIVAL DISPATCH / ');
  order(t, 'card ARRIVAL DISPATCH / ', 'fade 0');
  order(t, 'fade 0', 'say wing_jay_josh');
  order(t, 'say wing_jay_josh', 'checkpoint cp_wing_jay');
  order(t, 'checkpoint cp_wing_jay', 'emit wing:jay_goal');
  assert.deepEqual(says(t).slice(saidBefore), ['wing_jay_josh'], 'the rest of the cut-off is dropped, not played');
  assert.deepEqual([t.control.state.move, t.control.state.look, t.control.state.flashlight], ['free', 'free', true]);
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.filter((l) => l.startsWith('warn')).join('\n'));
});

test('loading cp_wing_jay does not play the cut-off again: the state restores without the event that starts it', async () => {
  const t = makeHost(new Set(['wing_jay_cut_off']));
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, FIRE, ESCAPED, { wing_service: true, wing_comms_done: true, wing_josh_dead: true, act_jay: true });
  t.host.events.emit('wing:jay_state', {});
  t.host.events.emit('door:denied', { id: 'D_R16b_R16c', reason: 'Locked.' });
  t.host.events.emit('room:entered', { id: 'R16c' });
  await settle(m, t, 3);
  assert.ok(!m.isRunning('wing_jay_cut_off') && !m.isRunning('wing_jay_fade_in') && !m.isRunning('wing_josh_death'));
  assert.deepEqual(says(t), []);
  assert.ok(!t.log.some((l) => l.startsWith('sfx jayRunCutOff') || l.startsWith('card ')));
});

test("the hush that keeps the black quiet lets the cut-off's three voices through (a hush with no speakers silences every voice)", () => {
  const death = deathDefs.find((d) => d.id === 'wing_josh_death')!.steps as any[];
  const hushes = death.filter((x) => x.do === 'hush' && !x.off);
  assert.ok(hushes.length >= 1);
  for (const h of hushes.filter((x) => x.keep)) assert.deepEqual([...h.speakers].sort(), ['engineer', 'medic', 'player']);
  const speakers = new Set(CUT_OFF.map((id) => lines.get(id)?.speaker));
  assert.deepEqual([...speakers].sort(), ['engineer', 'medic', 'player']);
  assert.equal(death.findIndex((x) => x.do === 'hush' && x.keep) > death.findIndex((x) => x.do === 'hush' && !x.keep), true);
});

test('an invisible wall keeps Josh out of the perimeter door once Heins is through it, and never blocks her', () => {
  const w7 = room('W7') as any;
  const wall = w7.props.find((p: any) => p.kit === 'invisible_wall');
  assert.ok(wall, 'a wall at the perimeter door');
  assert.equal(wall.shownWhen, 'wing_heins_past');
  // On the comms post's side of the door (x = 62), across its whole opening (z = 52).
  assert.ok(wall.pos[0] > 62 && wall.pos[0] < 63.2 && wall.pos[2] === 52);
  assert.ok(wall.params.w >= 3.2, 'wider than the door');
  const past = anchor('heins_past');
  assert.equal(past.room, 'W7a');
  assert.ok(past.pos[0] < wall.pos[0] - wall.params.d / 2, 'she is past the wall before it is raised');
  const steps = deathDefs.find((d) => d.id === 'wing_comms_call')!.steps as any[];
  const move = steps.findIndex((x) => x.do === 'npcMoveTo' && x.to === 'anchor:heins_past');
  assert.ok(move > 0 && steps[move + 1].flag === 'wing_heins_past', 'the wall goes up the moment she is through');
  assert.equal(steps[move + 2].to, 'anchor:heins_exit');
});

test('headless: walking up to the door brings the end without using it; waiting in the dark does not', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, FIRE, ESCAPED, { wing_service: true, wing_comms_done: true });
  t.host.events.emit('room:entered', { id: 'R16c' });
  await settle(m, t, 30);
  assert.ok(!m.isRunning('wing_josh_death'), 'nothing while he waits away from the door');
  t.host.events.emit('trigger:fired', { id: 'r16c_door_near', event: 'wing:josh_at_door', once: false });
  await settle(m, t, 0.5);
  assert.ok(m.isRunning('wing_josh_death'));
});

test('the growl plays out in full: the hush waits for it, and the look left holds 1-2 s before the black', () => {
  const steps = deathDefs.find((d) => d.id === 'wing_josh_death')!.steps as any[];
  const g = steps.findIndex((x) => x.tag === 'growl');
  const hush = steps.findIndex((x, i) => i > g && x.do === 'hush');
  const secs = (a: number, b: number) => steps.slice(a, b).reduce((n, x) => n + (x.do === 'wait' ? x.s : x.do === 'playerLookAt' && x.wait ? x.duration : 0), 0);
  assert.equal(steps[g + 1].do, 'playerLookAt');
  assert.equal(steps[g + 1].target, 'anchor:r16c_jugg_near', 'he turns to it');
  // stalkerLowGrowl's takes are 2.48 and 2.56 s long.
  assert.ok(secs(g, hush) >= 2.6, 'nothing hushes the growl before it ends');
});

test('headless: following Heins through the perimeter door, he is let back before it shuts', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, FIRE, ESCAPED, { wing_service: true });
  t.host.events.emit('room:entered', { id: 'W7' });
  await settle(m, t, 1.5);
  t.host.events.emit('room:entered', { id: 'W7a' });
  assert.ok(m.isRunning('wing_perim_follow'));
  await settle(m, t, 15);
  assert.ok(m.isRunning('wing_comms_call'), 'her scene waits for him');
  assert.ok(!t.log.includes('door D_W7_perim locked'), 'not shut on him');
  assert.equal(t.host.flags['wing_comms_done'], undefined);
  t.host.events.emit('room:entered', { id: 'W7' });
  // Then her two radio calls (ep02-audit-audio-vo D6).
  await settle(m, t, 12);
  assert.ok(!m.isRunning('wing_comms_call') && !m.isRunning('wing_perim_follow'));
  assert.equal(t.host.flags['wing_comms_done'], true);
  order(t, 'door D_W7_perim locked', 'npc despawn heins');
  order(t, 'door D_W7_perim locked', 'checkpoint cp_wing_comms');
});

test('headless: before the comms post, R16c and its door do nothing', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, FIRE, ESCAPED, { wing_service: true });
  t.host.events.emit('room:entered', { id: 'R16c' });
  t.host.events.emit('door:denied', { id: 'D_R16b_R16c', reason: 'Locked.' });
  await settle(m, t, 20);
  assert.ok(!m.isRunning('wing_josh_death'));
  assert.equal(t.host.flags['wing_josh_dead'], undefined);
});

test('headless: the freight jumps, which play freight without the breach, end at the vestibule as before', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, ESCAPED);
  t.host.events.emit('wing:service_in', {});
  t.host.events.emit('room:entered', { id: 'W7' });
  t.host.events.emit('room:entered', { id: 'R16c' });
  t.host.events.emit('door:denied', { id: 'D_R16b_R16c', reason: 'Locked.' });
  await settle(m, t, 25);
  assert.equal(t.host.flags['wing_service'], undefined);
  assert.ok(!t.log.some((l) => l.startsWith('door') || l.startsWith('say') || l.startsWith('checkpoint')), t.log.join('\n'));
});

async function restore(flags: Record<string, boolean>): Promise<{ log: string[]; t: ReturnType<typeof makeHost>; m: SequenceManager }> {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, flags);
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 0.5);
  const first = [...t.log];
  t.log.length = 0;
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 0.5);
  // The flashlight lock is already holding the second time: it is not started again.
  // The headless host has no prop throw yet and logs that once when a scene asks for one; it says nothing about the wing.
  const same = (log: string[]) => log.filter((l) => !/^emit (game|sequence):/.test(l) && !l.startsWith('flashlight ') && !l.startsWith('warn propThrow'));
  assert.deepEqual(same(t.log), same(first), 'idempotent');
  assert.ok(!first.some((l) => l.startsWith('warn') && !l.startsWith('warn propThrow')), first.join('\n'));
  return { log: first, t, m };
}

test("headless: a load in the corridor, after the call, or in Jay's act puts the wing back as it was", async () => {
  const { log: freight } = await restore({ ...FIRE });
  assert.ok(freight.includes('door D_W0_W1 sealed') && freight.includes('pry D_R16c_W0 0.7'), 'the way out as the breach left it');
  assert.ok(!freight.includes('door D_W6_freight locked'), 'freight not yet left');
  const { log: corridor, t: ct } = await restore({ ...FIRE, ...ESCAPED, wing_service: true });
  assert.ok(corridor.includes('door D_W6_freight locked'));
  assert.ok(corridor.includes('door D_W0_W6 locked') && corridor.includes('door D_W6_W7 closed'), 'decon shut, the comms post open');
  assert.ok(corridor.includes('light r16c_west off') && corridor.includes('light r16c_east dying'));
  assert.ok(!corridor.some((l) => l.startsWith('npc spawn') || l === 'npc despawn heins'), 'Heins still waiting at her desk, and no body');
  assert.equal(ct.control.state.flashlight, true);
  const { log: comms, t: mt, m: mm } = await restore({ ...FIRE, ...ESCAPED, wing_service: true, wing_comms_done: true });
  for (const l of ['npc despawn heins', 'door D_W7_perim locked', 'door D_W0_W6 open', 'light w7_l_west steady #ff2a1e', 'light w7_l_east steady #ff2a1e', 'light R16c off black', 'light R16b off black', 'light W0 alarm #ff3a2a', 'flashlight false']) {
    assert.ok(comms.includes(l), l);
  }
  assert.equal(mt.control.state.flashlight, false, 'his light stays off after a load');
  assert.equal(mt.control.state.move, 'free');
  assert.ok(mm.isRunning('wing_josh_light_lock'));
  const { log: jay, t: jt } = await restore({ ...FIRE, ...ESCAPED, wing_service: true, wing_comms_done: true, wing_josh_dead: true, act_jay: true });
  assert.ok(jay.includes('npc spawn josh_body dead') && jay.includes('npc despawn heins'));
  assert.ok(jay.includes('light W1 failing #6a4a36'), 'the lobby burnt out');
  assert.ok(jay.includes('door D_W0_W1 open') && jay.includes('pry D_R16c_W0 0.7'));
  assert.ok(jay.includes('door D_R16b_R16c locked') && jay.includes('door D_W6_W7 open') && jay.includes('light w7_l_east steady #ff2a1e'));
  assert.ok(jay.includes('emit wing:jay_goal'), "a load in Jay's act hands on to his goal (ep02-jay-pass D1)");
  assert.ok(!jay.includes('door D_W0_W1 sealed') && !jay.includes('light r16c_west off') && !jay.includes('flashlight false'), "not Josh's way out");
  assert.equal(jt.control.state.flashlight, true);
  // jay_r16c sets every story flag through act_jay and no freight flag: the same state.
  const { log: jump } = await restore({ ...FIRE, wing_service: true, wing_comms_done: true, wing_josh_dead: true, act_jay: true });
  const state = (log: string[]) => log.filter((l) => /^(door|pry|light|npc)/.test(l));
  assert.deepEqual(state(jump), state(jay));
});

test('the spawn step can lay down a body: pose, dead and blood, checked like any step (D7)', () => {
  const seq = (step: Record<string, unknown>) => ({ 'x.json': [{ id: 'x_spawn', steps: [step] }] });
  assert.doesNotThrow(() => validateSequences(seq({ do: 'spawn', npc: 'b', kind: 'josh', at: 'anchor:josh_death', pose: 'corpseWallSlump', dead: true, blood: true })));
  assert.throws(() => validateSequences(seq({ do: 'spawn', npc: 'b', at: 'anchor:josh_death', dead: 'yes' })));
  assert.throws(() => validateSequences(seq({ do: 'spawn', npc: 'b', at: 'anchor:josh_death', pose: 3 })));
});
