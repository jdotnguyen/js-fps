import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { CAST } from '../actors/castLooks.ts';
import { npcIdForSpeaker } from '../ai/speakerBodies.ts';
import { SAMPLE_URLS } from '../audio/sounds/index.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { SequenceHost } from '../script/host.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import type { Flags, Step } from '../script/types.ts';
import { CAST as VO_CAST } from '../../scripts/lib/voCast.ts';
import { highlightHits } from '../data/highlights.ts';

// research-wing spec, "Two analysts in the research offices", "The analysts ask Josh to leave", "The analysts die in the
// breach": the offices restyled like freight storage, Hartley and Petrakis at their desks, the door that locks behind
// Josh, and the office as the stalker leaves it.

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('research_wing') as LevelData;
const defs = validateSequences({ 'episodes/ep02/sequences/wing_office.json': json('../data/episodes/ep02/sequences/wing_office.json') });
const lines = new Map<string, any>((json('../data/episodes/ep02/dialogue/wing_office.json').lines as any[]).map((l) => [l.id, l]));
const speakers = json('../data/dialogue/speakers.json');
const office = level.rooms.find((r) => r.id === 'W4')!;
const anchors = new Set(level.rooms.flatMap((r) => (r.anchors ?? []).map((a) => a.id)));
const npcs = new Set(level.rooms.flatMap((r) => (r.npcs ?? []).map((n) => n.id)));

function walk(steps: Step[], visit: (s: Record<string, unknown>) => void): void {
  for (const step of steps) {
    const s = step as unknown as Record<string, unknown>;
    visit(s);
    for (const branch of ['then', 'else'] as const) if (Array.isArray(s[branch])) walk(s[branch] as Step[], visit);
  }
}

const inOffice = (x: number, z: number): boolean => x > 90 && x < 102 && z > 66 && z < 74;

test('the analysts are named, voiced and cast on bodies no main character wears', () => {
  for (const [speaker, npc, name, model, tts] of [['crew_hartley', 'hartley', 'Hartley', 'office2', 'gemini-3.1-flash-tts-preview'], ['crew_petrakis', 'petrakis', 'Petrakis', 'botanist2', 'gemini-3.8-flash-tts']] as const) {
    assert.equal(npcIdForSpeaker(speaker), npc);
    assert.ok(npcs.has(npc));
    assert.equal(speakers[speaker].name, name);
    assert.equal(CAST[npc]!.model, model);
    assert.equal(VO_CAST[speaker]!.model, tts);
  }
  for (const l of lines.values()) assert.ok(['crew_hartley', 'crew_petrakis', 'josh'].includes(l.speaker), l.id);
  assert.ok(lines.size >= 12, `${lines.size} lines`);
});

test('the office scenes name only lines, sounds, anchors, doors and NPCs that exist, and say every line', () => {
  const said = new Set<string>();
  const doors = new Set(level.doors.map((d) => d.id));
  for (const def of defs) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      if (s['do'] === 'say') {
        assert.ok(lines.has(String(s['line'])), `${where} ${String(s['line'])}`);
        said.add(String(s['line']));
      }
      if (s['do'] === 'sfx') assert.ok(String(s['id']) in SAMPLE_URLS, `${where} sound ${String(s['id'])}`);
      if (s['do'] === 'doorState') assert.ok(doors.has(String(s['id'])), `${where} door`);
      if (typeof s['npc'] === 'string') assert.ok(npcs.has(s['npc']), `${where} npc ${s['npc']}`);
      for (const field of ['target', 'at']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchors.has(v.slice(7)), `${where} ${v}`);
        if (typeof v === 'string' && v.startsWith('npc:')) assert.ok(npcs.has(v.slice(4)), `${where} ${v}`);
      }
    });
  }
  assert.deepEqual([...lines.keys()].filter((id) => !said.has(id)), []);
});

// research-wing spec, "Blood on the offices' door after the breach", "The archive bookshelf falls in the breach", "Three
// spilled TAG archive files", "The Tokyo uplink on the offices' telemetry console" (openspec ep02-w4-story-archives).
const documents = json('../data/episodes/ep02/documents.json');

test('the archive shelf stands before the breach and lies fallen after it: one shelf, one seed, opposite gates', () => {
  const shelves = office.props!.filter((p) => p.kit === 'bookshelf');
  assert.equal(shelves.length, 2);
  const [standing, fallen] = [shelves.find((p) => !p.params?.['fallen'])!, shelves.find((p) => p.params?.['fallen'] === true)!];
  assert.equal(standing.hiddenWhen, 'wing_office_dead');
  assert.equal(standing.shownWhen, undefined);
  assert.equal(fallen.shownWhen, 'wing_office_dead');
  assert.equal(fallen.hiddenWhen, undefined);
  assert.equal(fallen.swapUnseen, true);
  assert.deepEqual(standing.pos, fallen.pos);
  assert.equal(standing.params?.['seed'], fallen.params?.['seed']);
  assert.equal(standing.params?.['width'], fallen.params?.['width']);
  assert.ok(standing.pos[2] > 73 && inOffice(standing.pos[0], standing.pos[2]), 'against the south wall');
  // Lying, it reaches 2 m out from the wall: clear of the door (x 90, z 67..69), the pod desks and both bodies.
  const reach = standing.pos[2] + 0.175 - Number(standing.params?.['height']);
  const x0 = standing.pos[0] - Number(standing.params?.['width']) / 2;
  const x1 = standing.pos[0] + Number(standing.params?.['width']) / 2;
  assert.ok(reach > 70.9, `reaches z ${reach}`);
  for (const a of ['petrakis_body', 'hartley_body']) {
    const at = office.anchors!.find((n) => n.id === a)!.pos;
    assert.ok(at[0] < x0 - 0.5 || at[0] > x1 + 0.5 || at[2] < reach - 0.5, `${a} clear of the fallen shelf`);
  }
  assert.ok(x0 > 91 && x1 < 95.6, 'between the storage shelf and the pod');
});

test('the archive folders resolve to pages and lie in the offices', () => {
  const docs = office.props!.filter((p) => p.kit === 'document');
  const folders = docs.filter((p) => p.params?.['look'] === 'folder');
  for (const f of folders) {
    assert.equal(f.shownWhen, 'act_jay');
    assert.ok(inOffice(f.pos[0], f.pos[2]), `folder at ${f.pos}`);
    assert.ok(documents[String(f.params?.['doc'])], `${String(f.params?.['doc'])} resolves to a page`);
  }
});

function makeHost() {
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const log: string[] = [];
  const control = new ControlStack();
  const speech: Array<() => void> = [];
  // Where the player's body is (scene-presence asks for the feet). `room:entered` follows the camera, which looks down
  // through the doorway ahead of the body (the eye nod), so it does not move the body here: `walk` below does.
  const body = { room: '' };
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
    inRoom: (who, r) => who === 'player' && r === body.room,
    stopLine: (line) => void log.push(`stop ${line}`),
  };
  return { host, log, speech, body };
}

// Level.fire announces a trigger twice. Listen to just the first event, even for scenes that finish in one tick.
function crossOfficeTrigger(t: ReturnType<typeof makeHost>, name: 'visit' | 'overhear'): void {
  const id = 'wing_office_' + name;
  const event = 'wing:office_' + name;
  t.host.events.emit('trigger:fired', { id, event, once: false });
  t.host.events.emit(event, { id });
}

/**
 * The body walks into a room, camera and all: `room:entered`, and for the offices the visit trigger a little inside the
 * door (W4's `wing_office_visit`), which only a body past the doorway can reach.
 */
function goTo(t: ReturnType<typeof makeHost>, room: 'W2' | 'W4'): void {
  t.body.room = room;
  t.host.events.emit('room:entered', { id: room });
  if (room === 'W4') crossOfficeTrigger(t, 'visit');
}

const spoken = (t: ReturnType<typeof makeHost>): string[] => t.log.filter((l) => l.startsWith('say ')).map((l) => l.slice(4));
const BANTER = [
  'wing_office_petrakis_shifts', 'wing_office_hartley_tuesday', 'wing_office_petrakis_coffee', 'wing_office_hartley_ticket',
  'wing_office_petrakis_case', 'wing_office_hartley_berth', 'wing_office_petrakis_trace', 'wing_office_hartley_clearance',
];
const ADDRESSED = [...lines.values()].filter((l) => l.to === 'player' || l.speaker === 'josh').map((l) => l.id as string);

const settle = async (m: SequenceManager, t: ReturnType<typeof makeHost>, seconds: number): Promise<void> => {
  for (let s = 0; s < seconds; s += 0.1) {
    while (t.speech.length) t.speech.shift()!();
    await new Promise((r) => setTimeout(r, 0));
    m.update(0.1);
  }
};

test('headless: the analysts talk, notice Josh, ask him out, and the door locks once it shuts behind him', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  goTo(t, 'W2');
  assert.ok(!t.log.some((l) => l.startsWith('door')), 'nothing locks before they ask');
  goTo(t, 'W4');
  await settle(m, t, 10);
  const says = t.log.filter((l) => l.startsWith('say ')).map((l) => l.slice(4));
  assert.equal(says[0], 'wing_office_petrakis_shifts');
  assert.ok(says.indexOf('wing_office_hartley_clearance') < says.indexOf('wing_office_hartley_notice'), 'they notice him after their talk');
  assert.ok(says.includes('wing_office_josh_intro') && says.includes('wing_office_hartley_door'));
  assert.equal(t.host.flags['wing_office_asked'], true);
  assert.ok(!t.log.includes('door D_W2_W4 locked'), 'not while he is inside');
  await settle(m, t, 16);
  assert.ok(t.log.includes('say wing_office_hartley_nag'), 'he lingered');
  goTo(t, 'W2');
  await settle(m, t, 1);
  assert.ok(!t.log.includes('door D_W2_W4 locked'), 'not while the door stands open');
  t.host.events.emit('door:closed', { id: 'D_W2_W4' });
  await settle(m, t, 0.3);
  assert.ok(t.log.includes('door D_W2_W4 locked'));
  assert.equal(t.host.flags['wing_office_locked'], true);
  // Played once.
  t.log.length = 0;
  goTo(t, 'W4');
  await settle(m, t, 2);
  assert.ok(!t.log.some((l) => l.startsWith('say ')));
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test('headless: walking in after their talk goes straight to the greeting; a load keeps the door locked until the breach', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.flags['wing_office_banter'] = true;
  goTo(t, 'W4');
  await settle(m, t, 2);
  assert.equal(t.log.find((l) => l.startsWith('say ')), 'say wing_office_hartley_notice');

  for (const [flags, locked] of [[{ wing_office_locked: true }, true], [{ wing_office_locked: true, wing_breach: true }, false]] as const) {
    const r = makeHost();
    const rm = new SequenceManager(r.host, defs);
    Object.assign(r.host.flags, flags);
    r.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
    await settle(rm, r, 0.3);
    // After the breach the breach's own restore shuts the offices.
    assert.equal(r.log.includes('door D_W2_W4 locked'), locked, JSON.stringify(flags));
  }
});

// 2026-12-06 audit: walking out cuts their talk short, and the door locks behind Josh once it shuts, asked or not.
test('headless: leaving mid-talk ends it, and the door locks once it shuts unless he comes back in', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  goTo(t, 'W4');
  await settle(m, t, 0.8);
  goTo(t, 'W2');
  await settle(m, t, 3);
  const says = t.log.filter((l) => l.startsWith('say ')).map((l) => l.slice(4));
  assert.ok(!says.includes('wing_office_hartley_clearance'), 'their talk ended when he left: ' + says.join(', '));
  assert.ok(!says.includes('wing_office_hartley_notice'), 'nobody notices an empty doorway');
  assert.equal(t.host.flags['wing_office_banter'], true, 'the ended talk counts as heard');
  // Back in before the door shuts: nothing locks.
  goTo(t, 'W4');
  t.host.events.emit('door:closed', { id: 'D_W2_W4' });
  await settle(m, t, 9);
  assert.ok(!t.log.includes('door D_W2_W4 locked'), 'not while he is inside');
  // Out again: it locks once it shuts.
  goTo(t, 'W2');
  await settle(m, t, 0.3);
  t.host.events.emit('door:closed', { id: 'D_W2_W4' });
  await settle(m, t, 0.3);
  assert.ok(t.log.includes('door D_W2_W4 locked'), t.log.join(' | '));
});

test("headless: in Jay's act leaving the offices locks nothing", async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, { wing_breach: true, wing_office_dead: true, act_jay: true });
  goTo(t, 'W4');
  goTo(t, 'W2');
  t.host.events.emit('door:closed', { id: 'D_W2_W4' });
  await settle(m, t, 9);
  assert.ok(!t.log.includes('door D_W2_W4 locked'));
});

// Once the analysts are dead (Jay's act, or Josh after the breach), walking into the offices says nothing, whether or
// not Josh heard their talk first (2026-12-04 playtest: Jay reaching the archive objective set their talk off).
test('headless: after the breach, walking into the offices starts no talk and no notice', async () => {
  for (const before of [{}, { wing_office_banter: true }]) {
    const t = makeHost();
    const m = new SequenceManager(t.host, defs);
    Object.assign(t.host.flags, { wing_breach: true, wing_office_dead: true, act_jay: true }, before);
    goTo(t, 'W4');
    await settle(m, t, 12);
    goTo(t, 'W2');
    goTo(t, 'W4');
    await settle(m, t, 12);
    assert.deepEqual(t.log.filter((l) => l.startsWith('say ') || l.startsWith('door ')), [], JSON.stringify(before));
  }
});

// research-wing spec, "The analysts ask Josh to leave" (openspec ep02-research-wing-polish D1): overhearing at the glass
// is apart from a physical visit, which a camera crossing the doorway cannot stand in for.

test('the visit trigger lies inside the offices past the eye nod, and the overhear zone in the spine at their glass', () => {
  const visit = office.triggers!.find((tr) => tr.id === 'wing_office_visit')!;
  assert.equal(visit.emit, 'wing:office_visit');
  assert.equal(visit.once, false, 'every visit counts');
  // Looking down, the camera leads the body by up to the eye nod (0.16 m): a body past the door wall (x 90) is needed.
  assert.ok(visit.box[0][0] >= 90 + 0.16 + 0.1, `starts ${visit.box[0][0]} inside`);
  assert.ok(inOffice(visit.box[0][0] + 0.01, visit.box[0][2] + 0.01) && inOffice(visit.box[1][0] - 0.01, visit.box[1][2] - 0.01));
  const spine = level.rooms.find((r) => r.id === 'W2')!;
  const overhear = spine.triggers!.find((tr) => tr.id === 'wing_office_overhear')!;
  assert.equal(overhear.emit, 'wing:office_overhear');
  assert.equal(overhear.once, false);
  assert.ok(overhear.box[1][0] < 90 && overhear.box[0][0] > 88, 'by the glass, east of the spine walking line');
  // Clear of the vault desk stop, so the overheard talk never starts with Kerrigan's.
  const desk = spine.triggers!.find((tr) => tr.id === 'wing_vault_desk')!;
  assert.ok(overhear.box[0][2] > desk.box[1][2], 'north edge past the vault desk zone');
});

// 2026-12-13: walking into the offices looking down, the camera (x 90.011) crossed before the body (x 89.927); entry
// fired, the room-bound talk saw his feet in the spine and was dropped, and the visit was lost.
test('headless: a camera crossing the doorway is not a visit; the body crossing after it starts the talk and the greeting', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  goTo(t, 'W2');
  t.host.events.emit('room:entered', { id: 'W4' });
  await settle(m, t, 2);
  assert.deepEqual(spoken(t), []);
  assert.notEqual(t.host.flags['wing_office_josh_in'], true, 'not inside yet');
  t.host.events.emit('room:entered', { id: 'W2' });
  t.host.events.emit('door:closed', { id: 'D_W2_W4' });
  await settle(m, t, 9);
  assert.ok(!t.log.some((l) => l.startsWith('door ')), 'the lock waits for a real visit');
  goTo(t, 'W4');
  await settle(m, t, 12);
  const said = spoken(t);
  assert.deepEqual(said.slice(0, BANTER.length), BANTER);
  assert.deepEqual(said.slice(BANTER.length, BANTER.length + 2), ['wing_office_hartley_notice', 'wing_office_josh_intro']);
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test('headless: at the glass they talk to each other only, and the visit and the lock stay for later', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  goTo(t, 'W2');
  let starts = 0;
  t.host.events.on('sequence:started', (p) => { if ((p as { id: string }).id === 'wing_office_overhear') starts++; });
  crossOfficeTrigger(t, 'overhear');
  await settle(m, t, 40);
  assert.equal(starts, 1);
  assert.deepEqual(spoken(t), BANTER);
  assert.equal(t.host.flags['wing_office_banter'], true);
  assert.notEqual(t.host.flags['wing_office_asked'], true, 'nobody addressed him');
  assert.ok(!t.log.some((l) => l.startsWith('door ')));
  // Walking in later goes straight to the greeting, then the door locks behind him.
  goTo(t, 'W4');
  await settle(m, t, 10);
  assert.equal(spoken(t)[BANTER.length], 'wing_office_hartley_notice');
  goTo(t, 'W2');
  t.host.events.emit('door:closed', { id: 'D_W2_W4' });
  await settle(m, t, 0.3);
  assert.ok(t.log.includes('door D_W2_W4 locked'));
});

test('headless: overheard talk carries on across the doorway once, then they greet him', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  goTo(t, 'W2');
  crossOfficeTrigger(t, 'overhear');
  await settle(m, t, 1);
  assert.ok(spoken(t).length > 0 && spoken(t).length < BANTER.length, `under way: ${spoken(t).join(', ')}`);
  assert.ok(!spoken(t).some((l) => ADDRESSED.includes(l)));
  goTo(t, 'W4');
  crossOfficeTrigger(t, 'overhear');
  await settle(m, t, 12);
  const said = spoken(t);
  assert.deepEqual(said.slice(0, BANTER.length), BANTER, 'each line once, in order');
  assert.equal(said[BANTER.length], 'wing_office_hartley_notice');
});

test('headless: a story scene starting ends the overheard talk, which is then over; before it started it is kept', async () => {
  for (const scene of ['wing_lab_meet', 'wing_batch47', 'wing_vaults_stop', 'wing_breach_alarm']) {
    const t = makeHost();
    const m = new SequenceManager(t.host, defs);
    goTo(t, 'W2');
    crossOfficeTrigger(t, 'overhear');
    await settle(m, t, 1);
    const before = spoken(t).length;
    t.host.events.emit('sequence:started', { id: scene });
    await settle(m, t, 20);
    assert.equal(spoken(t).length, before, `${scene}: no more talk`);
    assert.ok(t.log.some((l) => l.startsWith('stop wing_office_')), `${scene}: the line in the air is cut`);
    assert.equal(t.host.flags['wing_office_banter'], true, scene);
    crossOfficeTrigger(t, 'overhear');
    await settle(m, t, 5);
    assert.equal(spoken(t).length, before, `${scene}: not started again`);
  }
  // A story scene before Josh ever reached the glass leaves the talk to be overheard.
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.events.emit('sequence:started', { id: 'wing_vaults_stop' });
  await settle(m, t, 0.3);
  assert.notEqual(t.host.flags['wing_office_banter'], true);
  goTo(t, 'W2');
  crossOfficeTrigger(t, 'overhear');
  await settle(m, t, 40);
  assert.deepEqual(spoken(t), BANTER);
});

test('headless: no talk starts at the glass or inside once the breach has begun', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.flags['wing_breach'] = true;
  goTo(t, 'W2');
  crossOfficeTrigger(t, 'overhear');
  await settle(m, t, 5);
  goTo(t, 'W4');
  await settle(m, t, 5);
  assert.deepEqual(spoken(t), []);
});

// 2026-12-04 playtest: the files were lost among the spilled books, and the console stood across a wall pilaster.
test('the three files lie together in the walk-in line, clear of the spill, with the archive marker on them', () => {
  const files = office.props!.filter((p) => p.kit === 'document' && p.params?.['look'] === 'folder');
  const anchor = office.anchors!.find((a) => a.id === 'w4_archive_files')!;
  assert.ok(anchor, 'the marker anchor');
  for (const f of files) {
    assert.ok(Math.hypot(f.pos[0] - anchor.pos[0], f.pos[2] - anchor.pos[2]) < 1, `${f.params?.['doc']} by the marker`);
    assert.ok(f.pos[2] < 70.5, `${f.params?.['doc']} north of the book spill`);
  }
  for (const [i, a] of files.entries()) for (const b of files.slice(i + 1)) assert.ok(Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]) > 0.8, 'apart enough to read each');
});

test('the uplink console stands in one bay of the south panel wall, clear of its pilasters', () => {
  const bank = office.props!.find((p) => p.kit === 'console_bank')!;
  const half = Number(bank.params?.['width']) / 2;
  for (const pilaster of [96, 100]) assert.ok(bank.pos[0] - half > pilaster + 0.15 || bank.pos[0] + half < pilaster - 0.15, `clear of x ${pilaster}`);
  assert.ok(bank.pos[0] + half < 101.85, 'inside the east wall');
  const screen = office.props!.find((p) => p.params?.['doc'] === 'wing_tokyo_uplink')!;
  assert.equal(screen.pos[0], bank.pos[0]);
});

test('the archive search glows each of the three files, in the optional colour, and each one alone', () => {
  const o = json('../data/episodes/ep02/objectives.json')['opt_wing_archives'];
  assert.equal(o.required, false, 'optional: the orange glow');
  assert.equal(o.highlight, undefined);
  const files = office.props!.filter((p) => p.kit === 'document' && p.params?.['look'] === 'folder');
  assert.deepEqual([...o.highlights].sort(), files.map((f) => `prop:${f.id}`).sort());
  for (const ref of o.highlights) {
    const hits = highlightHits(level, ref);
    assert.equal(hits.length, 1, `${ref} names one piece`);
    assert.equal(hits[0]!.room, 'W4');
  }
});
