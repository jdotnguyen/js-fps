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

// research-wing spec, "Jay's goal", "Searching Josh's body", "The burnt lobby in Jay's act", "The wrecked guard desk",
// "The guards' fates", "The vault observation room", "The case and Hale's directive", "The open Specimen Vault", "The
// empty dock", "Jay's pass survives a load", "Story jumps through Jay's pass" (openspec ep02-jay-pass D1-D12).

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('research_wing') as LevelData;
const passDefs = validateSequences({ 'episodes/ep02/sequences/wing_jay_pass.json': json('../data/episodes/ep02/sequences/wing_jay_pass.json') });
const deathDefs = validateSequences({ 'episodes/ep02/sequences/wing_death.json': json('../data/episodes/ep02/sequences/wing_death.json') });
const breachDefs = validateSequences({ 'episodes/ep02/sequences/wing_breach.json': json('../data/episodes/ep02/sequences/wing_breach.json') });
const defs = [...breachDefs, ...deathDefs, ...passDefs];
const lines = new Map<string, any>((json('../data/episodes/ep02/dialogue/wing_jay_pass.json').lines as any[]).map((l) => [l.id, l]));
const objectives = json('../data/episodes/ep02/objectives.json');
const documents = json('../data/episodes/ep02/documents.json');
const corpsePoses = json('../data/poses/corpse.json').poses;

const room = (id: string) => level.rooms.find((r) => r.id === id)!;
const anchorList = level.rooms.flatMap((r) => (r.anchors ?? []).map((a) => ({ ...a, room: r.id })));
const anchor = (id: string) => anchorList.find((a) => a.id === id)!;
const doors = new Set(level.doors.map((d) => d.id));
const lightIds = new Set(level.rooms.flatMap((r) => (r.lights ?? []).map((l) => (l as { id?: string }).id).filter(Boolean)));
const props = level.rooms.flatMap((r) => (r.props ?? []).map((p) => ({ ...p, room: r.id })));
const glassIds = new Set(props.filter((p) => p.kit === 'glass_cracks').map((p) => p.params?.['id']));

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

test("Jay's pass names only lines, sounds, anchors, doors, lights, glass and objectives that exist, and says every line", () => {
  assert.deepEqual(passDefs.map((d) => d.id), ['wing_jay_goal', 'wing_jay_pass_state', 'wing_jay_badge', 'wing_case_found', 'wing_jay_dock', 'wing_jay_spine', 'wing_jay_archive_vault_transfers', 'wing_jay_archive_core_segregation', 'wing_jay_archive_b47_acquisition', 'wing_jay_console_read', 'wing_jay_pass_taken', 'wing_kerrigan_state', 'wing_kerrigan_restart', 'wing_kerrigan_ambush', 'wing_kerrigan_cleared', 'wing_kerrigan_retire', 'wing_jay_tunnel', 'wing_jay_switched', 'wing_jay_w13_workers', 'wing_jay_w13_restart', 'wing_jay_w13_restored', 'wing_jay_w13_reveal', 'wing_jay_w13_cleared', 'wing_jay_w13_retire', 'wing_jay_heins', 'wing_ep02_ending', 'wing_ep02_ending_restore']);
  const said = new Set<string>();
  for (const def of passDefs) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      // The episode ends in one place, after the reunion (ep02-ending-and-credits D7).
      if (s['do'] === 'endEpisode') assert.equal(def.id, 'wing_ep02_ending', `${where}: Episode 2 ends only in its ending`);
      if (s['do'] === 'say') {
        assert.ok(lines.has(String(s['line'])), `${where} line ${String(s['line'])}`);
        said.add(String(s['line']));
      }
      if (s['do'] === 'sfx') assert.ok(String(s['id']) in SAMPLE_URLS, `${where} sound ${String(s['id'])}`);
      if (s['do'] === 'setObjective' || s['do'] === 'completeObjective') assert.ok(String(s['id']) in objectives, `${where} objective ${String(s['id'])}`);
      if (s['do'] === 'doorState' || s['do'] === 'doorPry') assert.ok(doors.has(String(s['id'])), `${where} door ${String(s['id'])}`);
      if (s['do'] === 'light') assert.ok(lightIds.has(String(s['id'])), `${where} light ${String(s['id'])}`);
      if (s['do'] === 'glass') assert.ok(glassIds.has(String(s['id'])), `${where} glass ${String(s['id'])}`);
      if (s['do'] === 'spawn' && s['dead']) assert.ok(String(s['pose']) in corpsePoses, `${where} pose ${String(s['pose'])}`);
      for (const field of ['to', 'at', 'target']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchor(v.slice(7)), `${where}.${field} ${v}`);
      }
    });
  }
  assert.deepEqual([...lines.keys()].filter((id) => !said.has(id)), []);
  // Few lines, Jay's and Heins's on the platform (ep02-keeper-and-track-escape D3), steady and short.
  // Plus the squad's radio call on the platform: seven lines (ep02-jay-cut-off D2), and Heins's call from the cab (ep02-security-room-hails D1).
  assert.equal(lines.size, 18);
  const speakers: Record<string, string> = { okafor: 'medic', giles: 'engineer', heins: 'chief', jay: 'player' };
  for (const l of lines.values()) {
    const call = /^wing_train_(okafor|giles|heins|jay)_/.exec(l.id);
    assert.equal(l.speaker, call ? speakers[call[1]!] : l.id.startsWith('wing_heins_') ? 'chief' : 'player', l.id);
    assert.equal(l.priority, 'story', l.id);
    // Giles and Okafor are on the radio; Jay and Heins speak in the room.
    assert.equal(l.channel, call && (call[1] === 'okafor' || call[1] === 'giles') ? 'radio' : 'local', l.id);
    assert.ok(l.text.split(/\s+/).length <= (l.id === 'wing_heins_train_03' ? 32 : 16), `${l.id} is short`);
    assert.ok(!/bloom|infect|spore|parasite|creature|monster|specimen|hadal|juggernaut|catalyst/i.test(l.text), `${l.id} explains nothing`);
  }
  assert.equal(objectives['obj_wing_jay_dock'].target, 'room:W8');
});

test("the directive is TAG's, in the passive, names no sender and nothing of what was in the case", () => {
  const d = documents['wing_hale_directive'];
  const text = d.lines.join('\n');
  assert.ok(d.lines.includes('TO:    Director D. Hale'));
  assert.ok(d.lines.includes('FROM:'), 'no sender');
  assert.ok(d.lines.includes('RE:    Delivery, Research Wing'));
  assert.ok(/The contents are to be introduced to both\s+specimens on receipt\./.test(text));
  assert.ok(d.lines.includes('Staff are not to be informed.'));
  assert.equal(d.lines.at(-1), 'TAG appreciates you.', "the company's sign-off");
  // Writing rule 4: no active voice, no we or I; writing rule 5: nothing names the contents.
  for (const l of d.lines.slice(0, -1)) assert.ok(!/\b(we|you|our|I|us)\b/.test(l), `passive: ${l}`);
  assert.ok(!/bloom|spore|sample|organism|catalyst|culture|agent|pathogen|core/i.test(text), 'nothing names the contents');
  const badge = documents['wing_josh_badge'].lines.join('\n');
  for (const s of ['THALASSA DEEP', 'BURRILL, J.', 'LAB B', 'PHOTO PENDING']) assert.ok(badge.includes(s), s);
  assert.ok(documents['wing_batch47_label'].lines.includes('BATCH 47'));
  for (const l of documents['wing_hale_directive'].lines.concat(documents['wing_josh_badge'].lines)) assert.ok(l.length <= 54, `fits the page: ${l}`);
});

test("the body's badge and vial lie at its hands, shown only once Josh is dead, each its own prompt", () => {
  const death = anchor('josh_death');
  const onBody = props.filter((p) => p.kit === 'document' && p.room === 'R16c');
  assert.deepEqual(onBody.map((p) => [p.params?.['doc'], p.params?.['look']]), [['wing_josh_badge', 'badge'], ['wing_batch47_label', 'vial']]);
  for (const p of onBody) {
    assert.equal(p.shownWhen, 'wing_josh_dead');
    assert.ok(Math.hypot(p.pos[0] - death.pos[0], p.pos[2] - death.pos[2]) < 0.8, `${String(p.params?.['doc'])} at his hands`);
  }
  assert.ok(Math.hypot(onBody[0]!.pos[0] - onBody[1]!.pos[0], onBody[0]!.pos[2] - onBody[1]!.pos[2]) > 0.6, 'two prompts apart');
  assert.equal(onBody[0]!.params?.['prompt'], 'Search the body');
});

test("Jay's act dresses the lobby, the vault and the dock by flag", () => {
  const smoulders = props.filter((p) => p.kit === 'fire' && p.params?.['flames'] === false);
  assert.ok(smoulders.length >= 2);
  for (const p of smoulders) {
    assert.equal(p.room, 'W1');
    assert.equal(p.shownWhen, 'act_jay');
    assert.equal(p.params?.['roar'], false);
  }
  assert.ok(props.filter((p) => p.kit === 'scorch_mark' && p.params?.['surface'] === 'wall' && p.room === 'W1').length >= 2, 'soot up the walls');
  // The guards stood at the vault doors, with no desk (2026-12-04 refinement); their papers stay in the observation room.
  assert.ok(!props.some((p) => p.room === 'W2' && (p.kit === 'chair' || p.kit === 'office_desk')), 'no guard desk in the spine');
  assert.ok(props.some((p) => p.room === 'W5c' && p.kit === 'document' && p.params?.['doc'] === 'wing_vault_signin' && !p.shownWhen && !p.hiddenWhen), 'the sign-in sheet stays');
  const sub = props.find((p) => p.room === 'W8' && p.kit === 'dock_sub')!;
  assert.equal(sub.hiddenWhen, 'act_jay', 'the sub is gone');
  // The observation room: the case open and empty with its seal cut, a console, the screen to read.
  const obs = props.filter((p) => p.room === 'W5c');
  const kase = obs.find((p) => p.kit === 'tag_case')!;
  assert.deepEqual(kase.params, { open: true, empty: true, seal: 'cut' });
  const consoleBank = obs.find((p) => p.kit === 'console_bank')!;
  assert.ok(String(consoleBank.params?.['notice']).includes('TO: DIRECTOR D. HALE'));
  const screen = obs.find((p) => p.kit === 'document')!;
  assert.deepEqual([screen.params?.['doc'], screen.params?.['look']], ['wing_hale_directive', 'screen']);
  assert.ok(Math.hypot(screen.pos[0] - consoleBank.pos[0], screen.pos[2] - consoleBank.pos[2]) < 0.5, 'over the screen');
  for (const p of obs) assert.ok(inRoom('W5c', p.pos[0], p.pos[2]), `${p.kit} in W5c`);
  // A desk, the console and a second desk line the glass (z 54), each with its terminal facing the vault (rot 0 puts
  // the screen south and the seat north), and the papers lie on a desk.
  const desks = obs.filter((p) => p.kit === 'office_desk');
  assert.equal(desks.length, 2);
  for (const d of [...desks, consoleBank]) {
    assert.equal(d.rot ?? 0, 0, `${d.kit} faces the vault`);
    assert.ok(54 - d.pos[2] < 0.9, `${d.kit} against the glass`);
    assert.notEqual(d.params?.['monitor'], false, `${d.kit} has its terminal`);
  }
  for (const doc of ['wing_vault_signin', 'wing_vault_b_record']) {
    const paper = obs.find((p) => p.params?.['doc'] === doc)!;
    assert.ok(desks.some((d) => Math.abs(paper.pos[0] - d.pos[0]) < 0.7 && Math.abs(paper.pos[2] - d.pos[2]) < 0.4), `${doc} on a desk`);
  }
  assert.ok(glassIds.has('w5b_glass'));
  for (const [id, r] of [['kerrigan_body', 'W5b'], ['jay_lobby_jump', 'W1'], ['jay_vaults_jump', 'W2'], ['jay_dock_jump', 'W9']] as const) {
    assert.equal(anchor(id)?.room, r, id);
    assert.ok(inRoom(r, anchor(id).pos[0], anchor(id).pos[2]), id);
  }
  // Kerrigan lies inside the vault, beside its door (x 90, z 58-62), off the threshold.
  const k = anchor('kerrigan_body');
  assert.ok(k.pos[0] < 92 && Math.hypot(k.pos[0] - 90, k.pos[2] - 60) > 2.5);
});

/** A headless host: flags and the order things happen in. */
function makeHost() {
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const log: string[] = [];
  const control = new ControlStack();
  const speech: Array<() => void> = [];
  const spawnedGroups = new Set<string>();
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
    setPower: (state) => void log.push(`power ${state}`),
    fogVolume: (room, density, seconds) => (log.push(`fog ${room} ${density} ${seconds}`), true),
    light: (id, pattern) => (log.push(`light ${id} ${pattern}`), true),
    glass: (id, state) => void log.push(`glass ${id} ${state}`),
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
    checkpoint: (id) => {
      log.push(`checkpoint ${id}`);
      host.flags[`cp:${id}`] = true; // as the game takes it, at once
    },
    endEpisode: (opts) => {
      log.push(`control ${control.state.move} ${control.state.look}`);
      log.push(`end episode${opts?.instant ? ' instant' : ''}`);
    },
    leadOut: (seconds) => void log.push(`lead out ${seconds}`),
    prepareCredits: () => void log.push('prepare credits'),
    npc: (action, step) => {
      log.push(`npc ${action} ${String(step['npc'] ?? '')}${step['dead'] ? ' dead' : ''}`);
      return step['wait'] ? Promise.resolve() : undefined;
    },
    walkTo: () => (log.push('walk'), Promise.resolve()),
    lookAt: () => undefined,
    fade: (to) => void log.push(`fade ${to}`),
    placePlayer: () => void log.push('place'),
    setFlashlight: (on) => void log.push(`flashlight ${on}`),
    // Enemy groups and the score (ep02-jay-encounters): one trigger per group, as the director keeps it.
    spawnGroup: (g) => {
      log.push(`spawnGroup ${g}`);
      if (spawnedGroups.has(g)) return false;
      spawnedGroups.add(g);
      return true;
    },
    hasSpawnGroup: () => true,
    despawnGroup: (g) => (log.push(`despawnGroup ${g}`), true),
    alertGroup: (g) => (log.push(`alertGroup ${g}`), true),
    // Props the breach restore throws are not under test here.
    throwProp: () => 'placed',
    ventState: (id, state) => void log.push(`vent ${id} ${state}`),
    groupCleared: () => false,
    score: (id, o) => void log.push(`score ${id}${o.cue ? ` ${o.cue}` : ''}${o.stinger ? ` +${o.stinger}` : ''}${o.load ? ' load' : ''}`),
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

const SERVICE = {
  wing_docked: true, wing_case_given: true, wing_hale_gone: true, wing_decon_done: true, wing_voss_called: true, wing_lab_met: true,
  wing_batch47_done: true, wing_vaults_stopped: true, wing_vaults_done: true, wing_breach: true, wing_hid: true, wing_trails: true, wing_fire: true,
  wing_service: true, freight_blackout: true, freight_hoist_parked: true, freight_grille_open: true, freight_escaped: true,
};
const JAY = { ...SERVICE, wing_josh_dead: true, act_jay: true };
const PASS_STATE = [
  'door D_W1_W2 jammed', 'pry D_W1_W2 0.75', 'light W1 failing #6a4a36', 'fog W1 0.07 0', 'door D_W2_W5b jammed', 'pry D_W2_W5b 0.8', 'door D_W2_W5c open',
  'light w5b_light dying', 'glass w5b_glass cracked', 'npc spawn kerrigan_body dead',
];

test('headless: from the cut, the goal, the body, the reveal and the dock, in order', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SERVICE, { wing_comms_done: true });
  t.host.events.emit('wing:josh_at_door', {});
  await settle(m, t, 30);
  assert.equal(t.host.flags['act_jay'], true);
  for (const l of PASS_STATE) assert.ok(t.log.includes(l), l);
  assert.ok(!t.log.includes('door D_W1_W2 open'), 'the fire door is jammed, not open');
  assert.deepEqual(says(t).slice(-2), ['wing_jay_josh', 'wing_jay_dock']);
  order(t, 'checkpoint cp_wing_jay', 'say wing_jay_dock');
  assert.equal(t.host.flags['obj:obj_wing_jay_dock'], 'active');
  assert.equal(t.host.flags['wing_jay_goal'], true);
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.filter((l) => l.startsWith('warn')).join('\n'));

  // The badge: one line, once. The vial: no line.
  t.log.length = 0;
  t.host.events.emit('document:read', { id: 'wing_batch47_label' });
  await settle(m, t, 2);
  t.host.events.emit('document:read', { id: 'wing_josh_badge' });
  await settle(m, t, 2);
  t.host.events.emit('document:read', { id: 'wing_josh_badge' });
  await settle(m, t, 2);
  assert.deepEqual(says(t), ['wing_jay_badge']);

  // The reveal.
  t.log.length = 0;
  t.host.events.emit('document:read', { id: 'wing_vault_signin' });
  await settle(m, t, 1);
  assert.deepEqual(says(t), [], 'the sign-in sheet has no line');
  t.host.events.emit('document:read', { id: 'wing_hale_directive' });
  await settle(m, t, 3);
  assert.equal(t.host.flags['wing_case_found'], true);
  assert.deepEqual(says(t), ['wing_jay_hale']);
  order(t, 'say wing_jay_hale', 'checkpoint cp_wing_jay_case');
  assert.equal(t.host.flags['obj:obj_wing_jay_dock'], 'active', 'still the dock');

  // The dock: once.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'W8' });
  await settle(m, t, 3);
  t.host.events.emit('room:entered', { id: 'W8' });
  await settle(m, t, 3);
  assert.deepEqual(says(t), ['wing_jay_sub']);
  assert.equal(t.host.flags['obj:obj_wing_jay_dock'], 'done');
  order(t, 'say wing_jay_sub', 'checkpoint cp_wing_jay_dock');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test("headless: none of it plays in Josh's act", async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SERVICE);
  for (const id of ['wing_josh_badge', 'wing_hale_directive', 'wing_batch47_label']) t.host.events.emit('document:read', { id });
  t.host.events.emit('room:entered', { id: 'W8' });
  t.host.events.emit('wing:jay_goal', {});
  t.host.events.emit('wing:jay_state', {});
  await settle(m, t, 5);
  assert.deepEqual(says(t), []);
  assert.ok(!t.log.some((l) => /^(door|pry|npc|glass|checkpoint)/.test(l)), t.log.join('\n'));
});

async function restore(flags: Record<string, unknown>): Promise<{ first: string[]; flags: Flags }> {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, flags);
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 5);
  const first = [...t.log];
  t.log.length = 0;
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await settle(m, t, 5);
  const state = (log: string[]) => log.filter((l) => /^(door|pry|light|npc|glass)/.test(l));
  assert.deepEqual(state(t.log), state(first), 'idempotent');
  assert.deepEqual(says(t), [], 'nothing said twice');
  assert.ok(!first.some((l) => l.startsWith('warn')), first.join('\n'));
  return { first, flags: t.host.flags };
}

test('the berth screen, pass and ammo share the south counter with separate objective targets', () => {
  const dock = room('W8');
  const screen = dock.props!.find((p) => p.params?.['doc'] === 'wing_dock_routes')!;
  const counter = dock.props!.find((p) => p.id === 'w8_berth_console')!;
  const pass = level.pickups!.find((p) => p.id === 'P_track_maint_pass')!;
  const ammo = level.pickups!.find((p) => p.id === 'P_wing_jay_ammo')!;
  assert.equal(counter.kit, 'console_bank');
  for (const p of [screen, pass, ammo]) {
    assert.equal(p.shownWhen, 'act_jay');
    assert.ok(Math.abs(p.pos[0] - counter.pos[0]) < 1.6 && Math.abs(p.pos[2] - counter.pos[2]) < 0.5);
  }
  assert.equal(objectives.obj_wing_jay_console.target, 'anchor:w8_berth_screen');
  assert.equal(objectives.obj_wing_jay_console.highlight, 'prop:w8_berth_console');
  assert.equal(anchor('w8_berth_screen').pos[0], screen.pos[0]);
  assert.equal(objectives.obj_wing_jay_pass.target, 'anchor:w8_berth_pass');
  assert.equal(objectives.obj_wing_jay_pass.highlight, 'pickup:P_track_maint_pass');
  assert.deepEqual(anchor('w8_berth_pass').pos, pass.pos);
  assert.equal(documents.wing_dock_routes.kind, 'map');
});

test('taking the pass first leaves the route to the tunnel active after inspecting the map', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, JAY, { wing_jay_goal: true });
  t.host.events.emit('room:entered', { id: 'W8' });
  t.host.events.emit('item:given', { id: 'track_maint_pass', name: 'Track Maintenance Pass', source: 'pickup' });
  await settle(m, t, 6);
  t.host.events.emit('document:read', { id: 'wing_dock_routes' });
  await settle(m, t, 1);
  assert.equal(t.host.flags['obj:obj_wing_jay_console'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_jay_pass'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_jay_tunnel'], 'active');
});

test('current and legacy dock saves keep their correct next objective across restore', async () => {
  for (const id of ['obj_wing_jay_console', 'obj_wing_jay_pass', 'obj_wing_jay_tunnel']) {
    const held = id === 'obj_wing_jay_tunnel';
    const loaded = await restore({ ...JAY, wing_jay_goal: true, wing_jay_dock: true, wing_jay_pass_taken: held,
      'cp:cp_wing_jay_dock': true, 'obj:obj_wing_jay_dock': 'done', [`obj:${id}`]: 'active' });
    assert.equal(loaded.flags[`obj:${id}`], 'active');
    assert.equal(loaded.flags['obj:obj_wing_jay_console'], id === 'obj_wing_jay_console' ? 'active' : undefined);
  }
});

test("headless: a load anywhere in Jay's pass puts his wing back; the goal plays once, from the cut's save only", async () => {
  // cp_wing_jay is taken before the goal: the goal plays.
  const cut = await restore(JAY);
  for (const l of PASS_STATE) assert.ok(cut.first.includes(l), l);
  assert.deepEqual(cut.first.filter((l) => l.startsWith('say ')), ['say wing_jay_dock']);
  assert.equal(cut.flags['obj:obj_wing_jay_dock'], 'active');
  // After the goal, after the reveal: the state, nothing said.
  for (const more of [{ wing_jay_goal: true, 'obj:obj_wing_jay_dock': 'active' }, { wing_jay_goal: true, wing_jay_badge: true, wing_case_found: true, 'obj:obj_wing_jay_dock': 'active' }]) {
    const later = await restore({ ...JAY, ...more });
    for (const l of PASS_STATE) assert.ok(later.first.includes(l), l);
    assert.deepEqual(later.first.filter((l) => l.startsWith('say ')), []);
  }
  // Josh's act after the fire: none of Jay's state.
  const josh = await restore(SERVICE);
  const jays = ['pry D_W1_W2 0.75', 'pry D_W2_W5b 0.8', 'door D_W2_W5c open', 'glass w5b_glass cracked', 'npc spawn kerrigan_body dead'];
  assert.ok(!josh.first.some((l) => jays.includes(l)), josh.first.join('\n'));
});

// research-wing spec, "The optional archive search", "The archives survive a load and the jumps" (openspec
// ep02-w4-story-archives D6-D8). The session sets `read:<id>` when a page is put down, so the host does the same.
const FOLDERS = ['wing_vault_transfers', 'wing_core_segregation', 'wing_b47_acquisition'] as const;
const readFolder = async (m: SequenceManager, t: ReturnType<typeof makeHost>, id: string): Promise<void> => {
  t.host.flags[`read:${id}`] = true;
  t.host.events.emit('document:read', { id });
  await settle(m, t, 2);
};

test('the archive search is defined: optional, aimed at the offices, with one quiet line', () => {
  const o = objectives['opt_wing_archives'];
  assert.equal(o.required, false);
  assert.equal(o.target, 'anchor:w4_archive_files', 'the marker leads to the files themselves (2026-12-04 playtest: none were found)');
  assert.equal(o.title, 'Research Offices: search the spilled archive files');
  assert.equal(o.startOn, undefined, 'a sequence starts it, so Josh\'s act never does');
  const line = lines.get('wing_jay_archives');
  assert.equal(line.speaker, 'player');
  assert.equal(line.channel, 'local');
  assert.equal(line.priority, 'story');
  const names = new Set<string>();
  for (const def of passDefs) walk(def.steps, (s) => void (s['do'] === 'checkpoint' && names.add(String(s['id']))));
  assert.ok(names.has('cp_wing_jay_archives'));
});

test("headless: entering the spine in Jay's act starts the archive search once, and never in Josh's", async () => {
  const jay = makeHost();
  const m = new SequenceManager(jay.host, defs);
  Object.assign(jay.host.flags, JAY);
  jay.host.events.emit('room:entered', { id: 'W1' });
  await settle(m, jay, 1);
  assert.equal(jay.host.flags['obj:opt_wing_archives'], undefined, 'not from the lobby');
  jay.host.events.emit('room:entered', { id: 'W2' });
  await settle(m, jay, 1);
  assert.equal(jay.host.flags['obj:opt_wing_archives'], 'active');
  assert.equal(jay.host.flags['wing_jay_spine'], true);
  jay.host.flags['obj:opt_wing_archives'] = 'dismissed';
  jay.host.events.emit('room:entered', { id: 'W2' });
  await settle(m, jay, 1);
  assert.equal(jay.host.flags['obj:opt_wing_archives'], 'dismissed', 'once only');

  const josh = makeHost();
  const m2 = new SequenceManager(josh.host, defs);
  Object.assign(josh.host.flags, SERVICE);
  josh.host.events.emit('room:entered', { id: 'W2' });
  await settle(m2, josh, 1);
  assert.equal(josh.host.flags['obj:opt_wing_archives'], undefined);
  assert.equal(josh.host.flags['wing_jay_spine'], undefined);
});

test('headless: reading the three folders in any order completes the search, says the line once and takes the checkpoint', async () => {
  for (const order of [FOLDERS, [...FOLDERS].reverse(), [FOLDERS[1], FOLDERS[2], FOLDERS[0]]]) {
    const t = makeHost();
    const m = new SequenceManager(t.host, defs);
    Object.assign(t.host.flags, JAY, { wing_jay_spine: true, 'obj:opt_wing_archives': 'active' });
    await readFolder(m, t, order[0]!);
    await readFolder(m, t, order[1]!);
    assert.deepEqual(says(t), [], 'two folders say nothing');
    assert.equal(t.host.flags['obj:opt_wing_archives'], 'active');
    assert.ok(!t.log.includes('checkpoint cp_wing_jay_archives'));
    await readFolder(m, t, order[2]!);
    await settle(m, t, 2);
    assert.deepEqual(says(t), ['wing_jay_archives'], order.join());
    assert.equal(t.host.flags['obj:opt_wing_archives'], 'done');
    assert.equal(t.host.flags['wing_jay_archives'], true);
    order.length; // each folder again: nothing more
    for (const id of FOLDERS) await readFolder(m, t, id);
    assert.deepEqual(says(t), ['wing_jay_archives'], 'once');
    assert.equal(t.log.filter((l) => l === 'checkpoint cp_wing_jay_archives').length, 1);
    const sayAt = t.log.indexOf('say wing_jay_archives');
    assert.ok(sayAt >= 0 && sayAt < t.log.indexOf('checkpoint cp_wing_jay_archives'), 'line, then checkpoint');
    assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
  }
});

test("headless: the same folders read in Josh's act do nothing", async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SERVICE);
  for (const id of FOLDERS) await readFolder(m, t, id);
  assert.deepEqual(says(t), []);
  assert.equal(t.host.flags['wing_jay_archives'], undefined);
});

test('the story jumps start the archive search where the spine would have, and forget it', () => {
  const src = readFileSync(new URL('../app/session.ts', import.meta.url), 'utf8');
  const block = (name: string): string => src.slice(src.indexOf(`const ${name}`), src.indexOf('] as const', src.indexOf(`const ${name}`)));
  const flags = block('WING_STORY_FLAGS');
  const order = ['wing_jay_goal', 'wing_jay_badge', 'wing_jay_spine', 'wing_case_found', 'wing_jay_dock', 'wing_jay_archives'].map((f) => flags.indexOf(`'${f}'`));
  assert.ok(order.every((i) => i > 0) && [...order].sort((a, b) => a - b).join() === order.join(), 'the jay flags in story order, archives last');
  assert.ok(block('WING_OBJECTIVES').includes("'opt_wing_archives'"), 'a jump clears it');
  for (const id of [...FOLDERS, 'wing_tokyo_uplink']) assert.ok(block('WING_DOCUMENTS').includes(`'${id}'`), `a jump forgets ${id} was read`);
  const jump = (name: string): string => src.split('\n').find((l) => l.trim().startsWith(`${name}: {`))!;
  assert.ok(jump('jay_vaults').includes("upTo('wing_jay_spine')") && jump('jay_vaults').includes("'opt_wing_archives'"), 'jay_vaults: spine entered, search open');
  assert.ok(jump('jay_dock').includes("'opt_wing_archives'"));
  assert.ok(!jump('jay_lobby').includes('opt_wing_archives'), 'the lobby is before the spine');
  for (const name of ['jay_lobby', 'jay_vaults', 'jay_dock']) assert.ok(!jump(name).includes('wing_jay_archives'), `${name} reads no folder`);
});

/** The squad's radio call on the R16a platform, in the order it is said (ep02-jay-cut-off D2). */
const RADIO_CALL = [
  'wing_train_okafor_01', 'wing_train_jay_01', 'wing_train_giles_01', 'wing_train_heins_01', 'wing_train_giles_02', 'wing_train_jay_02', 'wing_train_okafor_02',
];

// research-wing spec, "Track Maintenance Pass at the empty dock", "Tunnel CRT switchboard", "Track Maintenance Room and R16a
// reunion with Heins" (openspec ep02-keeper-and-track-escape D3).
test('headless: the pass, the tunnel, the switchboard and the platform reunion run in order, once each', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, JAY, { wing_jay_goal: true, wing_jay_dock: true, 'obj:obj_wing_jay_dock': 'done' });
  t.host.events.emit('room:entered', { id: 'R16a' });
  await settle(m, t, 3);
  assert.deepEqual(says(t), [], 'the platform is not reachable before the switchboard');
  // Jay checks the berth screen before taking the pass beside it.
  t.host.flags['wing_jay_dock'] = false;
  t.host.events.emit('room:entered', { id: 'W8' });
  await settle(m, t, 3);
  assert.equal(t.host.flags['obj:obj_wing_jay_console'], 'active');
  t.host.events.emit('document:read', { id: 'wing_dock_routes' });
  await settle(m, t, 1);
  assert.equal(t.host.flags['obj:obj_wing_jay_console'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_jay_pass'], 'active');
  // Taking the pass.
  t.log.length = 0;
  t.host.events.emit('item:given', { id: 'track_maint_pass', name: 'Track Maintenance Pass', source: 'pickup' });
  t.host.events.emit('item:given', { id: 'track_maint_pass', name: 'Track Maintenance Pass', source: 'pickup' });
  await settle(m, t, 3);
  assert.deepEqual(says(t), ['wing_jay_pass']);
  assert.equal(t.host.flags['obj:obj_wing_jay_pass'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_jay_tunnel'], 'active');
  // Down in the tunnel.
  t.host.events.emit('room:entered', { id: 'W12' });
  await settle(m, t, 2);
  assert.equal(t.host.flags['obj:obj_wing_jay_tunnel'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_jay_switch'], 'active');
  // The wrong switchboard does nothing; the right one lights the train and unlocks the door.
  t.log.length = 0;
  t.host.events.emit('switchboard:completed', { id: 'x', switchboardId: 'other' });
  await settle(m, t, 1);
  assert.equal(t.host.flags['wing_jay_switched'], undefined);
  t.host.events.emit('switchboard:completed', { id: 'w12_track_terminal', switchboardId: 'r16_track_override' });
  t.host.events.emit('switchboard:completed', { id: 'w12_track_terminal', switchboardId: 'r16_track_override' });
  await settle(m, t, 3);
  assert.equal(t.host.flags['wing_jay_switched'], true);
  // The switchboard lights Car B; the platform door stays locked until the workers are down (design D6f).
  assert.ok(!t.log.includes('door D_maint_R16a closed'), 'the platform door is not unlocked by the switchboard');
  assert.ok(!t.log.includes('sfx doorUnlocked'));
  assert.equal(t.log.filter((l) => l === 'door D_keeper_tunnel open').length, 1, 'the keeper door is held open for the workers');
  for (const l of ['light r16a_train_cabin_a steady', 'light r16a_train_cabin_b steady', 'emit transit:train_aux_lights', 'emit transit:train_door', 'checkpoint cp_wing_jay_switch']) {
    assert.equal(t.log.filter((x) => x === l).length, 1, l);
  }
  assert.equal(t.host.flags['obj:obj_wing_jay_train'], 'active');
  // Opening onto the platform: Heins, once; no end to the episode.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'R16a' });
  t.host.events.emit('room:entered', { id: 'R16a' });
  await settle(m, t, 5);
  assert.deepEqual(says(t), ['wing_heins_train_01', 'wing_heins_train_02', 'wing_jay_heins', ...RADIO_CALL, 'wing_heins_train_03']);
  // The radio squelches back into range after Jay's answer, and the call closes on Heins's line (spec: The squad's radio call at the train).
  order(t, 'say wing_jay_heins', 'sfx intercomStatic');
  order(t, 'sfx intercomStatic', 'say wing_train_okafor_01');
  order(t, 'say wing_train_okafor_02', 'say wing_heins_train_03');
  assert.ok(t.log.includes('npc spawn heins') && t.log.includes('npc npcMoveTo heins'));
  assert.equal(t.host.flags['obj:obj_wing_jay_train'], 'done');
  order(t, 'say wing_heins_train_03', 'checkpoint cp_wing_jay_train');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test("headless: a load after the switchboard lights the train and unlocks the door; after the reunion Heins is by the train; before it, neither", async () => {
  const before = await restore({ ...JAY, wing_jay_goal: true });
  assert.ok(before.first.includes('door D_W5c_keeper closed') && before.first.includes('door D_W5b_keeper jammed') && before.first.includes('pry D_W5b_keeper 0.78'));
  assert.ok(!before.first.some((l) => /D_maint_R16a|r16a_train_cabin|npc spawn heins/.test(l)), before.first.join('\n'));
  const switched = await restore({ ...JAY, wing_jay_goal: true, wing_jay_switched: true });
  for (const l of ['light r16a_train_cabin_a steady', 'light r16a_train_cabin_b steady']) assert.ok(switched.first.includes(l), l);
  assert.ok(!switched.first.includes('door D_maint_R16a closed'), 'workers pending: the platform door stays locked');
  assert.ok(!switched.first.includes('npc spawn heins'));
  const cleared = await restore({ ...JAY, wing_jay_goal: true, wing_jay_switched: true, wing_jay_w13_done: true });
  assert.ok(cleared.first.includes('door D_maint_R16a closed'), 'workers cleared: the platform door is unlocked');
  const met = await restore({ ...JAY, wing_jay_goal: true, wing_jay_switched: true, wing_jay_heins: true });
  assert.ok(met.first.includes('npc spawn heins'));
  // Loading cp_wing_jay_train does not play the call again: the room is entered with the reunion already done.
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, JAY, { wing_jay_goal: true, wing_jay_switched: true, wing_jay_heins: true });
  t.host.events.emit('room:entered', { id: 'R16a' });
  await settle(m, t, 5);
  assert.deepEqual(says(t), []);
  assert.ok(!t.log.some((l) => l === 'sfx intercomStatic'));
});

// security-room-scene spec, "Heins turns for the train after her last line", "The radio comes in before the cut", "The
// episode ends at the cut" (openspec ep02-ending-and-credits D5-D7).
test("Episode 2 ends in one sequence after the reunion's last line, with a lead-in of about half a second", () => {
  const ending = passDefs.find((d) => d.id === 'wing_ep02_ending')!;
  assert.deepEqual(ending.trigger, { event: 'wing:ending', requires: 'cp:cp_wing_jay_train' });
  const ends = ending.steps.filter((s) => (s as { do?: string }).do === 'endEpisode') as unknown as Array<{ leadIn?: number }>;
  assert.equal(ends.length, 1);
  assert.ok(ends[0]!.leadIn !== undefined && ends[0]!.leadIn >= 0.4 && ends[0]!.leadIn <= 0.6, `leadIn ${ends[0]!.leadIn}`);
  const reunion = passDefs.find((d) => d.id === 'wing_jay_heins')!.steps as unknown as Array<Record<string, unknown>>;
  assert.equal(reunion[0]!['do'], 'prepareCredits', 'the credits scene loads while the reunion plays');
  const line = reunion.findIndex((s) => s['line'] === 'wing_heins_train_03');
  const cue = reunion.findIndex((s) => s['do'] === 'emit' && s['event'] === 'wing:ending');
  const cp = reunion.findIndex((s) => s['do'] === 'checkpoint');
  assert.ok(line >= 0 && line < cp && cp < cue, 'the last line, the checkpoint, then the ending');
  // Heins's board mark is at Car B's doors: a few metres from where she speaks, past what she walks before the cut.
  const from = anchor('heins_r16a_train');
  const to = anchor('heins_r16a_board');
  assert.equal(to.room, 'R16a');
  const d = Math.hypot(to.pos[0] - from.pos[0], to.pos[2] - from.pos[2]);
  assert.ok(d > 2 && d < 5, `${d.toFixed(2)} m to the doors`);
  const restore = passDefs.find((x) => x.id === 'wing_ep02_ending_restore')!;
  assert.deepEqual(restore.trigger, { event: 'game:mode', match: { mode: 'playing', from: 'title' }, requires: 'cp:cp_wing_jay_train' });
  const restoreSteps = restore.steps as unknown as Array<Record<string, unknown>>;
  assert.equal(restoreSteps[0]!['do'], 'prepareCredits');
  assert.ok(!restoreSteps.some((s) => s['do'] === 'say'), 'a load plays no line again');
  const jumps = readFileSync(new URL('../app/session.ts', import.meta.url), 'utf8');
  const jump = jumps.split('\n').find((l) => l.trim().startsWith('jay_ending: {'))!;
  assert.ok(jump.includes("upTo('wing_jay_heins')") && jump.includes("'cp:cp_wing_jay_train': true") && jump.includes("'wing_ep02_ending_restore'"), jump);
  assert.ok(anchor('jay_ending_jump'), 'the jump lands on the platform');
  assert.equal(anchor('jay_ending_jump').room, 'R16a');
});

/** Run the manager in 50 ms frames, finishing each line `lineLength` s after it starts; returns the sim second each log entry was last made. */
async function runTimed(m: SequenceManager, t: ReturnType<typeof makeHost>, seconds: number, lineLength = 0.6): Promise<Map<string, number>> {
  const at = new Map<string, number>();
  let time = 0;
  let seen = 0;
  const open: Array<{ finish: () => void; ends: number }> = [];
  for (; time < seconds; time += 0.05) {
    while (t.speech.length) open.push({ finish: t.speech.shift()!, ends: time + lineLength });
    for (let i = open.length - 1; i >= 0; i--) {
      if (open[i]!.ends <= time + 1e-9) {
        open[i]!.finish();
        open.splice(i, 1);
        at.set('line ended', time);
      }
    }
    await new Promise((r) => setTimeout(r, 0));
    m.update(0.05);
    for (; seen < t.log.length; seen++) at.set(t.log[seen]!, time);
  }
  return at;
}

test('headless: the reunion runs into the ending; Car B departs, Heins calls, and the cut comes 0.4-0.7 s after her call ends, with no wait', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, JAY, { wing_jay_goal: true, wing_jay_dock: true, wing_jay_switched: true, 'obj:obj_wing_jay_train': 'active' });
  t.host.events.emit('room:entered', { id: 'R16a' });
  const at = await runTimed(m, t, 40);
  assert.deepEqual(says(t), ['wing_heins_train_01', 'wing_heins_train_02', 'wing_jay_heins', ...RADIO_CALL, 'wing_heins_train_03', 'wing_heins_cab_01']);
  order(t, 'prepare credits', 'say wing_heins_train_01');
  order(t, 'say wing_heins_train_03', 'checkpoint cp_wing_jay_train');
  assert.ok(t.log.lastIndexOf('npc npcMoveTo heins') > t.log.indexOf('checkpoint cp_wing_jay_train'), 'she sets off for the train after the checkpoint');
  order(t, 'lead out 0.5', 'end episode instant');
  assert.equal(t.log.filter((l) => l.startsWith('end episode')).length, 1);
  const lineEnd = at.get('line ended')!;
  const cut = at.get('end episode instant')! - lineEnd;
  assert.ok(cut >= 0.4 && cut <= 0.7, `the cut ${cut.toFixed(2)} s after the call`);
  order(t, 'say wing_heins_train_03', 'say wing_heins_cab_01');
  order(t, 'say wing_heins_cab_01', 'lead out 0.5');
  const radio = at.get('end episode instant')! - at.get('lead out 0.5')!;
  assert.ok(Math.abs(radio - 0.5) <= 0.06, `the radio fades in ${radio.toFixed(2)} s before the cut`);
  assert.ok(at.get('npc npcMoveTo heins')! < at.get('lead out 0.5')!, 'she is walking when the radio comes in');
  assert.ok(t.log.includes('control locked free'), 'Jay cannot move at the cut, and keeps the camera');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test('headless: a load at the train checkpoint plays the reunion no more, but the departure and the cab call, and reaches the end', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, JAY, { wing_jay_goal: true, wing_jay_dock: true, wing_jay_switched: true, wing_jay_heins: true, 'cp:cp_wing_jay_train': true, 'obj:obj_wing_jay_train': 'done' });
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  t.host.events.emit('room:entered', { id: 'R16a' });
  const at = await runTimed(m, t, 20);
  assert.deepEqual(says(t), ['wing_heins_cab_01']);
  order(t, 'npc spawn heins', 'npc npcLookAt heins');
  order(t, 'prepare credits', 'end episode instant');
  assert.equal(t.log.filter((l) => l.startsWith('end episode')).length, 1);
  assert.ok(at.get('end episode instant')! >= 5 && at.get('end episode instant')! <= 14, `the end ${at.get('end episode instant')} s after the load`);
  order(t, 'emit wing:ending', 'say wing_heins_cab_01');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test('headless: a load at the switchboard does not end the episode before the reunion', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, JAY, { wing_jay_goal: true, wing_jay_dock: true, wing_jay_switched: true, 'cp:cp_wing_jay_switch': true, 'obj:obj_wing_jay_train': 'active' });
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  await runTimed(m, t, 8);
  assert.ok(!t.log.some((l) => l.startsWith('end episode') || l === 'prepare credits'), t.log.join('\n'));
});

test('Heins turns to Jay and starts her first line as he arrives, and jogs down to the train while she speaks (spec: Heins greets Jay as he arrives on the platform)', () => {
  const steps = passDefs.find((d) => d.id === 'wing_jay_heins')!.steps as unknown as Array<Record<string, unknown>>;
  const spawn = steps.findIndex((s) => s['do'] === 'spawn' && s['npc'] === 'heins');
  const look = steps.findIndex((s) => s['do'] === 'npcLookAt' && s['npc'] === 'heins' && s['target'] === 'player');
  const par = steps.findIndex((s) => Array.isArray(s['parallel']));
  assert.ok(spawn >= 0 && spawn < look && look < par, 'spawn, then turn to him, then speak and move together');
  const inside = steps[par]!['parallel'] as Array<Record<string, unknown>>;
  assert.deepEqual(inside.map((s) => s['do']), ['say', 'npcMoveTo']);
  assert.equal(inside[0]!['line'], 'wing_heins_train_01');
  const move = inside[1]!;
  assert.equal(move['to'], 'anchor:heins_r16a_train');
  assert.equal(move['via'], 'heins_down');
  assert.ok((move['speed'] as number) >= 2.75, `a jog, ${String(move['speed'])} m/s`);
  assert.equal(move['wait'], true);
  // Nothing between her appearing and her first line: no walk first, no wait.
  assert.deepEqual(steps.slice(spawn + 1, par).map((s) => s['do']), ['npcLookAt']);
  // The rest of the reunion follows once she is at the train.
  assert.equal(steps.findIndex((s) => s['line'] === 'wing_heins_train_02') > par, true);
});

// research-wing "Track Maintenance Room and R16a reunion with Heins", enemy-encounters "Spawn points can dress enemies as
// blood-spattered regular crew with white eyes" (openspec ep02-jay-encounters D2, D4, D5).
test('W13 holds two or three risen maintenance workers, inactive until the switchboard, inside the room', () => {
  const w13 = room('W13');
  const workers = (w13.spawns ?? []).filter((s) => s.group === 'wing_jay_w13');
  assert.ok(workers.length >= 2 && workers.length <= 3, `${workers.length} workers`);
  const cells = w13.layout!.cells.map(([x, z]) => [x, z] as const);
  for (const s of workers) {
    assert.equal(s.active, false, `${s.id} waits for the switchboard`);
    assert.equal(s.variant ?? 'shambler', 'shambler', `${s.id} is a regular risen crewman`);
    assert.match(s.model ?? '', /^botanist[123]$/, `${s.id} wears a maintenance body with its own eyeballs`);
    assert.equal(s.blood, 'heavy', `${s.id} is covered in blood`);
    assert.equal(s.whiteEyes, true);
    assert.ok(!s.missingLimbs && !s.charge, `${s.id} is whole and walks`);
    // Inside one of W13's own cells (a cell spans 2 m either side of its centre), clear of its walls.
    const [x, , z] = s.pos;
    assert.ok(cells.some(([cx, cz]) => Math.abs(x - cx * 4) <= 1.6 && Math.abs(z - cz * 4) <= 1.6), `${s.id} at ${x}, ${z}`);
  }
  assert.equal(new Set(workers.map((s) => s.model)).size, workers.length, 'each a different face');
  // Nothing else ever triggers the group: only Jay's sequences name it.
  const named = defs.filter((d) => JSON.stringify(d.steps).includes('"wing_jay_w13"')).map((d) => d.id);
  assert.deepEqual(named.sort(), ['wing_jay_w13_retire', 'wing_jay_w13_reveal', 'wing_jay_w13_workers']);
});

const SWITCH = { ...JAY, wing_jay_goal: true, wing_jay_dock: true, wing_jay_pass_taken: true, wing_jay_tunnel: true };

test('headless: the switchboard wakes the W13 workers behind the closed door; the platform door waits for the fight', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SWITCH, { 'obj:obj_wing_jay_switch': 'active' });
  // Before the switchboard the workers' door means nothing.
  t.host.events.emit('door:opened', { id: 'D_tunnel_maint' });
  await settle(m, t, 1);
  assert.ok(!t.log.some((l) => /^alertGroup|^score labB ambush/.test(l)), 'no reveal before the switchboard');
  t.host.events.emit('switchboard:completed', { id: 'w12_track_terminal', switchboardId: 'r16_track_override' });
  await settle(m, t, 1);
  assert.equal(t.log.filter((l) => l === 'spawnGroup wing_jay_w13').length, 1);
  order(t, 'score labB load', 'checkpoint cp_wing_jay_switch');
  // The keeper's service door is held open before they come out, so they can chase into the hall (design D6d).
  assert.equal(t.log.filter((l) => l === 'door D_keeper_tunnel open').length, 1);
  order(t, 'door D_keeper_tunnel open', 'spawnGroup wing_jay_w13');
  assert.ok(!t.log.includes('door D_maint_R16a closed'), 'the platform door stays locked');
  assert.ok(!t.log.some((l) => l.startsWith('score labB ambush')), 'no music until the door opens');
  // Entering the room is no longer the cue: the door opening is, with a hit, and the workers turn on Jay (design D6e).
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'W13' });
  await settle(m, t, 1);
  assert.ok(!t.log.some((l) => l.startsWith('score')), 'entering W13 plays nothing');
  t.host.events.emit('door:opened', { id: 'D_tunnel_maint' });
  t.host.events.emit('door:opened', { id: 'D_tunnel_maint' });
  await settle(m, t, 1);
  assert.equal(t.log.filter((l) => l === 'score labB ambush +stab').length, 1, 'one hit, once');
  assert.equal(t.log.filter((l) => l === 'alertGroup wing_jay_w13').length, 1, 'the group turns once');
  order(t, 'score labB ambush +stab', 'alertGroup wing_jay_w13');
  // The last worker down: the door unlocks with its clunk, the music ends and settles for good.
  t.log.length = 0;
  t.host.events.emit('group:cleared', { group: 'wing_jay_w13' });
  await settle(m, t, 1);
  assert.equal(t.host.flags['wing_jay_w13_done'], true);
  assert.ok(t.log.includes('door D_maint_R16a closed') && t.log.includes('sfx doorUnlocked'));
  assert.ok(t.log.includes('score labB end'));
  // A door opening now does nothing more.
  t.log.length = 0;
  t.host.flags['wing_jay_w13_revealed'] = false;
  t.host.events.emit('door:opened', { id: 'D_tunnel_maint' });
  await settle(m, t, 1);
  assert.ok(!t.log.some((l) => /^alertGroup|^score/.test(l)), 'cleared workers are not alerted');
  // The platform: the reunion as before, nothing to retire.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'R16a' });
  await settle(m, t, 5);
  assert.ok(!t.log.includes('despawnGroup wing_jay_w13'));
  assert.equal(says(t)[0], 'wing_heins_train_01');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test('headless: a worker opening the door from its side gives the same hit as Jay opening it', async () => {
  // door:opened carries only the door's id, so who opens it makes no difference to the trigger.
  const trigger = passDefs.find((d) => d.id === 'wing_jay_w13_reveal')!.trigger as { event: string; match?: Record<string, unknown>; requires?: string; unless?: string };
  assert.equal(trigger.event, 'door:opened');
  assert.deepEqual(trigger.match, { id: 'D_tunnel_maint' });
  assert.equal(trigger.requires, 'wing_jay_switched');
  assert.equal(trigger.unless, 'wing_jay_w13_revealed', 'once only');
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SWITCH, { wing_jay_switched: true });
  t.host.events.emit('door:opened', { id: 'D_tunnel_maint' });
  await settle(m, t, 1);
  assert.ok(t.log.includes('score labB ambush +stab') && t.log.includes('alertGroup wing_jay_w13'));
  // Another door does nothing.
  const u = makeHost();
  const n = new SequenceManager(u.host, defs);
  Object.assign(u.host.flags, SWITCH, { wing_jay_switched: true });
  u.host.events.emit('door:opened', { id: 'D_maint_R16a' });
  await settle(n, u, 1);
  assert.ok(!u.log.some((l) => /^alertGroup|^score/.test(l)));
});

test('headless: the platform door unlocks only when the group is cleared, and a restore puts it back as it was', async () => {
  const pending = await restore({ ...SWITCH, wing_jay_switched: true, 'cp:cp_wing_jay_switch': true });
  assert.ok(!pending.first.includes('door D_maint_R16a closed'), 'workers pending: locked');
  assert.ok(pending.first.includes('door D_keeper_tunnel open'), 'workers pending: the keeper door is held open');
  const done = await restore({ ...SWITCH, wing_jay_switched: true, wing_jay_w13_done: true });
  assert.ok(done.first.includes('door D_maint_R16a closed'), 'workers cleared: unlocked');
  assert.ok(!done.first.includes('door D_keeper_tunnel open'), 'workers cleared: nothing to hold the door for');
  // An unreachable worker removed by the director still counts as down: the sequence reacts to group:cleared, not to kills.
  const clear = passDefs.find((d) => d.id === 'wing_jay_w13_cleared')!;
  assert.deepEqual(clear.trigger, { event: 'group:cleared', match: { group: 'wing_jay_w13' }, requires: 'act_jay', unless: 'wing_jay_w13_done' });
});

test('headless: running past the workers to the platform retires them and the music, and the reunion still plays', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SWITCH, { 'obj:obj_wing_jay_switch': 'active' });
  t.host.events.emit('switchboard:completed', { id: 'w12_track_terminal', switchboardId: 'r16_track_override' });
  await settle(m, t, 1);
  t.host.events.emit('room:entered', { id: 'W13' });
  await settle(m, t, 1);
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'R16a' });
  await settle(m, t, 5);
  assert.equal(t.host.flags['wing_jay_w13_done'], true);
  assert.ok(t.log.includes('despawnGroup wing_jay_w13') && t.log.includes('score labB stop'));
  assert.deepEqual(says(t).slice(0, 2), ['wing_heins_train_01', 'wing_heins_train_02']);
  assert.ok(t.log.includes('checkpoint cp_wing_jay_train'));
  assert.equal(t.host.flags['enemy:kills'], undefined, 'running away counts no kill');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test('headless: loads and restarts bring back pending workers only', async () => {
  const pending = await restore({ ...SWITCH, wing_jay_switched: true, 'cp:cp_wing_jay_switch': true });
  assert.equal(pending.first.filter((l) => l === 'spawnGroup wing_jay_w13').length, 1, 'a load at the switch brings the workers back');
  // The restored group starts the ambush cue alone, with no stinger; opening the door still turns them on Jay, with no second hit.
  assert.ok(pending.first.includes('score labB ambush'), 'the cue returns');
  assert.ok(!pending.first.some((l) => l.includes('+stab')), 'with no stinger');
  for (const done of [{ wing_jay_w13_done: true }, { wing_jay_w13_done: true, wing_jay_heins: true }, { wing_jay_heins: true }]) {
    const r = await restore({ ...SWITCH, wing_jay_switched: true, ...done });
    assert.ok(!r.first.includes('spawnGroup wing_jay_w13'), `no workers with ${JSON.stringify(done)}`);
  }
  const before = await restore({ ...SWITCH });
  assert.ok(!before.first.includes('spawnGroup wing_jay_w13'), 'none before the switchboard');
  // A death in the fight: the checkpoint restart puts them back once the director has reset.
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SWITCH, { wing_jay_switched: true });
  t.host.events.emit('game:restarted', { checkpoint: 'cp_wing_jay_switch' });
  assert.ok(!t.log.includes('spawnGroup wing_jay_w13'), 'not in the same instant as the reset');
  await settle(m, t, 1);
  assert.ok(t.log.includes('spawnGroup wing_jay_w13'));
  assert.ok(t.log.includes('door D_keeper_tunnel open'), 'the keeper door is held open again');
  assert.ok(t.log.includes('score labB ambush') && !t.log.some((l) => l.includes('+stab')), 'the cue, no stinger');
  t.log.length = 0;
  t.host.events.emit('door:opened', { id: 'D_tunnel_maint' });
  await settle(m, t, 1);
  assert.ok(t.log.includes('alertGroup wing_jay_w13'), 'the door still turns them on Jay');
  assert.ok(!t.log.some((l) => l.startsWith('score')), 'but the restart replays no stinger');
});

test('story jumps land with the platform door as the encounter left it: locked until the workers are cleared', async () => {
  const src = readFileSync(new URL('../app/session.ts', import.meta.url), 'utf8');
  const list = src.slice(src.indexOf('const WING_STORY_FLAGS'), src.indexOf('] as const', src.indexOf('const WING_STORY_FLAGS')));
  const flagList = [...list.matchAll(/'(\w+)'/g)].map((m) => m[1]!).filter((f) => f.startsWith('wing_') || f === 'act_jay');
  for (const f of ['wing_jay_w13_cued', 'wing_jay_w13_revealed']) {
    assert.ok(flagList.includes(f), `a story jump forgets ${f}`);
    assert.ok(flagList.indexOf(f) < flagList.indexOf('wing_jay_w13_done'), `${f} comes before the workers are done`);
  }
  const upTo = (flag: string): Record<string, boolean> => Object.fromEntries(flagList.slice(0, flagList.indexOf(flag) + 1).map((f) => [f, true]));
  const jumpFlag = (name: string): string => src.split('\n').find((l) => l.trim().startsWith(`${name}: {`))!.match(/upTo\('(\w+)'\)/)![1]!;
  // jay_tunnel lands before the switchboard; the platform door stays as it is built, locked, and no worker waits yet.
  const tunnel = await restore({ ...upTo(jumpFlag('jay_tunnel')) });
  assert.ok(!tunnel.first.includes('door D_maint_R16a closed') && !tunnel.first.includes('spawnGroup wing_jay_w13'));
  // jay_r16a and jay_ending land with the workers resolved and the door unlocked.
  for (const name of ['jay_r16a', 'jay_ending']) {
    const r = await restore({ ...upTo(jumpFlag(name)) });
    assert.ok(r.first.includes('door D_maint_R16a closed'), `${name} lands with the platform door unlocked`);
    assert.ok(!r.first.includes('spawnGroup wing_jay_w13'), `${name} spawns no workers`);
  }
});

// research-wing "Kerrigan rises from Vault B on the return up the spine" (openspec ep02-jay-encounters D3, D5).
test('the return crossing is a repeatable volume across the spine south of the vault; Kerrigan waits in W5b with his corpse\'s missing arm', () => {
  const w2 = room('W2');
  const t = (w2.triggers ?? []).find((x) => x.id === 'wing_kerrigan_return')!;
  assert.equal(t.once, false, 'every crossing is heard: the pass, not the first crossing, arms it');
  assert.equal(t.emit, 'wing:kerrigan_return');
  const [[x0, , z0], [x1, , z1]] = t.box;
  assert.ok(x0 <= 82.5 && x1 >= 89.5, 'spans the spine wall to wall');
  assert.ok(z0 > 64 && z1 < 72, 'south of the vault door, short of the freight door');
  const k = (room('W5b').spawns ?? []).find((sp) => sp.group === 'wing_kerrigan')!;
  assert.equal(k.active, false);
  assert.equal(k.variant, 'rusher');
  assert.equal(k.look, 'jay', 'his armored guard uniform');
  assert.equal(k.hp, 105);
  assert.equal(k.blood, 'light');
  assert.equal(k.alert, true);
  assert.ok((k.charge ?? 0) >= 3.4, 'runs, well past a rusher lurch');
  const cells = room('W5b').layout!.cells;
  assert.ok(cells.some(([cx, cz]) => Math.abs(k.pos[0] - cx * 4) <= 1.6 && Math.abs(k.pos[2] - cz * 4) <= 1.6), 'inside the vault');
  const corpse = JSON.stringify(defs.find((d) => d.id === 'wing_kerrigan_state')!.steps);
  assert.ok(corpse.includes('"npc":"kerrigan_body"'));
  assert.deepEqual(k.missingLimbs, JSON.parse(corpse.match(/"missingLimbs":(\[[^\]]*\])/)![1]!), 'the same arm gone on the body and on the man');
  const named = defs.filter((d) => JSON.stringify(d.steps).includes('"wing_kerrigan"')).map((d) => d.id);
  assert.deepEqual(named.sort(), ['wing_kerrigan_ambush', 'wing_kerrigan_retire', 'wing_kerrigan_state']);
});

const DOCK = { ...JAY, wing_jay_goal: true, wing_jay_spine: true, wing_jay_dock: true };

test('headless: walking south does nothing; the pass arms the next crossing north, which raises Kerrigan once with the slam', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, DOCK, { 'obj:obj_wing_jay_pass': 'active' });
  t.host.events.emit('wing:kerrigan_return', { id: 'wing_kerrigan_return' });
  await settle(m, t, 1);
  assert.ok(!t.log.includes('spawnGroup wing_kerrigan'), 'outbound, no pass: the corpse stays');
  t.host.events.emit('item:given', { id: 'track_maint_pass' });
  await settle(m, t, 3);
  assert.ok(t.log.includes('score labB load'), 'the score is ready before the crossing');
  assert.ok(!t.log.includes('spawnGroup wing_kerrigan'), 'the dock stays quiet while Jay waits there');
  t.log.length = 0;
  t.host.events.emit('wing:kerrigan_return', { id: 'wing_kerrigan_return' });
  await settle(m, t, 1);
  assert.equal(t.host.flags['wing_kerrigan_ambush'], true);
  order(t, 'npc despawn kerrigan_body', 'spawnGroup wing_kerrigan');
  assert.ok(t.log.includes('score labB ambush +slam'));
  assert.ok(!m.isRunning('wing_kerrigan_ambush'), 'the start ends at once, waiting on no kill');
  t.log.length = 0;
  t.host.events.emit('wing:kerrigan_return', { id: 'wing_kerrigan_return' });
  await settle(m, t, 1);
  assert.deepEqual(t.log.filter((l) => /kerrigan|labB/.test(l) && !l.startsWith('emit ')), [], 'a second crossing does nothing');
  // His death ends the cue and takes the checkpoint on the return leg.
  t.host.events.emit('group:cleared', { group: 'wing_kerrigan' });
  await settle(m, t, 1);
  assert.equal(t.host.flags['wing_kerrigan_done'], true);
  order(t, 'score labB end', 'checkpoint cp_wing_jay_kerrigan');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test('headless: a Kerrigan killed after the switchboard ends the cue but leaves the later checkpoint standing', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SWITCH, { wing_kerrigan_ambush: true, wing_jay_switched: true });
  t.host.events.emit('group:cleared', { group: 'wing_kerrigan' });
  await settle(m, t, 1);
  assert.ok(t.log.includes('score labB end'));
  assert.ok(!t.log.includes('checkpoint cp_wing_jay_kerrigan'));
});

test('headless: outrunning Kerrigan to the platform retires him and his music; no kill, no checkpoint, the reunion plays', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, SWITCH, { wing_kerrigan_ambush: true, wing_jay_switched: true, wing_jay_w13_done: true });
  t.host.events.emit('room:entered', { id: 'R16a' });
  await settle(m, t, 5);
  assert.equal(t.host.flags['wing_kerrigan_done'], true);
  assert.ok(t.log.includes('despawnGroup wing_kerrigan') && t.log.includes('score labB stop'));
  assert.ok(!t.log.includes('checkpoint cp_wing_jay_kerrigan'));
  assert.equal(says(t)[0], 'wing_heins_train_01');
});

test('headless: loads and restarts give one corpse before the ambush, one live Kerrigan while it is open, and neither after', async () => {
  const before = await restore({ ...DOCK, wing_jay_pass_taken: true });
  assert.equal(before.first.filter((l) => l === 'npc spawn kerrigan_body dead').length, 1);
  assert.ok(!before.first.includes('spawnGroup wing_kerrigan'));
  const open = await restore({ ...DOCK, wing_jay_pass_taken: true, wing_kerrigan_ambush: true, 'cp:cp_wing_jay_archives': true });
  assert.ok(!open.first.includes('npc spawn kerrigan_body dead'), 'no static duplicate');
  assert.equal(open.first.filter((l) => l === 'spawnGroup wing_kerrigan').length, 1);
  assert.ok(open.first.includes('score labB ambush') && !open.first.some((l) => l.includes('+slam')), 'the cue again, not the stinger');
  for (const done of [{ wing_kerrigan_done: true }, { wing_kerrigan_done: true, wing_jay_switched: true, wing_jay_w13_done: true, wing_jay_heins: true }]) {
    const r = await restore({ ...DOCK, wing_jay_pass_taken: true, wing_kerrigan_ambush: true, ...done });
    assert.ok(!r.first.includes('npc spawn kerrigan_body dead') && !r.first.includes('spawnGroup wing_kerrigan'), JSON.stringify(done));
    assert.ok(!r.first.includes('score labB ambush'));
  }
  // A death restart: the reset clears scene NPCs and the director, so the corpse or the live Kerrigan comes back after it.
  for (const [flags, want] of [[{}, 'npc spawn kerrigan_body dead'], [{ wing_kerrigan_ambush: true }, 'spawnGroup wing_kerrigan']] as const) {
    const t = makeHost();
    const m = new SequenceManager(t.host, defs);
    Object.assign(t.host.flags, DOCK, { wing_jay_pass_taken: true }, flags);
    t.host.events.emit('game:restarted', { checkpoint: 'cp_wing_jay_dock' });
    assert.ok(!t.log.includes(want), 'not in the same instant as the reset');
    await settle(m, t, 1);
    assert.equal(t.log.filter((l) => l === want).length, 1, want);
    assert.ok(!t.log.includes('checkpoint cp_wing_jay_kerrigan'), 'a restore awards no defeat checkpoint');
  }
});

// security-room-scene spec, "Heins calls the guard from Car B", "Heins turns for the train after her last line"
// (openspec ep02-security-room-hails D1, D12).
test("Car B's departure runs in order: the last line, boarding, the doors, the lights, the call, then the end", () => {
  const ending = passDefs.find((d) => d.id === 'wing_ep02_ending')!;
  const steps: Array<Record<string, unknown>> = [];
  walk(ending.steps, (s) => steps.push(s));
  const at = (pred: (s: Record<string, unknown>) => boolean, what: string): number => {
    const i = steps.findIndex(pred);
    assert.ok(i >= 0, what);
    return i;
  };
  const reunion = passDefs.find((d) => d.id === 'wing_jay_heins')!.steps as unknown as Array<Record<string, unknown>>;
  assert.ok(reunion.findIndex((s) => s['line'] === 'wing_heins_train_03') < reunion.findIndex((s) => s['do'] === 'emit' && s['event'] === 'wing:ending'), 'the last line comes first');
  const lock = at((s) => s['do'] === 'playerControl', 'the player is locked');
  const heins = at((s) => s['do'] === 'npcMoveTo' && s['to'] === 'anchor:heins_carb_cab', 'Heins walks into the cab');
  assert.equal(steps[heins]!['via'], 'heins_board');
  const jay = at((s) => s['do'] === 'playerWalkTo' && s['to'] === 'anchor:jay_carb_cab', 'Jay follows her in');
  const doors = at((s) => s['do'] === 'emit' && s['event'] === 'transit:train_door' && (s['payload'] as { open?: boolean }).open === false, 'the doors close');
  const cabin = at((s) => s['do'] === 'light' && s['id'] === 'r16a_train_cabin_a', 'the cabin lights');
  const dark = at((s) => s['do'] === 'lightState' && s['room'] === 'R16a' && s['pattern'] === 'off', 'the platform lights go out');
  const pull = at((s) => s['do'] === 'sfx' && s['id'] === 'trainPullout', 'the pull-out');
  const shake = at((s) => s['do'] === 'cameraShake', 'the car lurches');
  const call = at((s) => s['do'] === 'say' && s['line'] === 'wing_heins_cab_01', 'the cab call');
  const end = at((s) => s['do'] === 'endEpisode', 'the end');
  assert.ok(lock < heins && heins < jay && jay < doors && doors < cabin && cabin < dark && dark < pull && pull <= shake && shake < call && call < end, 'in order');
  // The cut follows the call at once, after only the half-second lead-in: no wait between them.
  assert.equal(end, call + 1);
  assert.ok((steps[heins]!['speed'] as number) >= 5, 'Heins runs for the cab');
  assert.equal(steps[end]!['leadIn'], 0.5);
  // The platform fade is gone: nothing in the ending fades the screen.
  assert.ok(!steps.some((s) => s['do'] === 'fade'), 'no fade');
  // The restore plays the same departure from Heins's turn.
  const restore = passDefs.find((d) => d.id === 'wing_ep02_ending_restore')!.steps as unknown as Array<Record<string, unknown>>;
  assert.ok(restore.some((s) => s['do'] === 'emit' && s['event'] === 'wing:ending'));
});

test("the cab call is Heins's own voice on the car, not the radio, and is said once", () => {
  const l = lines.get('wing_heins_cab_01');
  assert.equal(l.text, "Novak, it's Heins. Pick up.");
  assert.equal(l.speaker, 'chief');
  assert.equal(l.channel, 'local');
  assert.equal(l.priority, 'story');
  assert.equal(l.audio, 'assets/vo/secroom_heins_01.mp3');
  let said = 0;
  for (const def of passDefs) walk(def.steps, (s) => (said += s['do'] === 'say' && s['line'] === 'wing_heins_cab_01' ? 1 : 0));
  assert.equal(said, 1);
});

test("Heins and Jay stand on Car B's floor in the cab, clear of its walls and benches", () => {
  const car = props.find((p) => p.room === 'R16a' && p.kit === 'transit_train_shell' && p.params?.['id'] === 'r16a_train')!;
  const w = car.params?.['width'] as number;
  const len = car.params?.['length'] as number;
  const floorY = car.pos[1] + 0.4 + 0.08; // the car rides 0.4 m above the track, and its floor slab is 0.08 m thick
  // Walls 0.14 m, benches 0.4 m deep along both sides; a body needs 0.3 m more.
  const aisle = w / 2 - 0.14 - 0.4 - 0.3;
  const ends = len / 2 - 0.14 - 0.5;
  for (const id of ['heins_carb_cab', 'jay_carb_cab']) {
    const a = anchor(id);
    assert.equal(a.room, 'R16a', id);
    assert.ok(Math.abs(a.pos[0] - car.pos[0]) <= aisle, `${id} in the aisle: ${a.pos[0]}`);
    assert.ok(Math.abs(a.pos[2] - car.pos[2]) <= ends, `${id} clear of the car's ends: ${a.pos[2]}`);
    assert.ok(Math.abs(a.pos[1] - floorY) <= 0.05, `${id} on the floor: ${a.pos[1]} vs ${floorY}`);
  }
  const heins = anchor('heins_carb_cab');
  const jay = anchor('jay_carb_cab');
  const gap = Math.hypot(heins.pos[0] - jay.pos[0], heins.pos[2] - jay.pos[2]);
  assert.ok(gap >= 1.5 && gap <= 2.5, `Jay stands about two metres behind her: ${gap.toFixed(2)} m`);
  // The walk in is clear of the benches by the door: through the doorway (z within the door's half-width), then the aisle.
  const walkPts = room('R16a').walks!.find((x) => x.id === 'heins_board')!.points;
  for (const pt of walkPts.slice(0, 2)) {
    const [x, , z] = pt as unknown as number[];
    if (x! > car.pos[0] - w / 2 + 0.14) assert.ok(Math.abs(z! - car.pos[2]) <= 1.05 - 0.2, `inside the door's span at x ${x}`);
  }
  assert.deepEqual(walkPts.at(-1), heins.pos, 'the walk ends where she stands');
});
