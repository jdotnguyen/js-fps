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

test('the offices are dressed like freight storage: dock palette, concrete floor, hardware racks, no white', () => {
  assert.equal(office.palette, 'dock');
  assert.equal(office.layout?.floorMaterial, 'concretePainted');
  assert.ok(!(office.props ?? []).some((p) => p.params?.['top'] === 'white'), 'no white desks');
  const racks = (office.props ?? []).filter((p) => p.kit === 'hardware_rack');
  assert.ok(racks.length >= 4, `${racks.length} hardware racks`);
  for (const r of racks) assert.ok(inOffice(r.pos[0], r.pos[2]), `rack at ${r.pos}`);
  // Two seats facing over one desk pod, one per analyst.
  const seats = (office.props ?? []).filter((p) => p.kit === 'chair' && p.params?.['seat'] === true);
  assert.equal(seats.length, 2);
  for (const n of office.npcs ?? []) {
    assert.equal(n.spot, 'sit_chair', n.id);
    const at = n.at as number[];
    assert.ok(seats.some((s) => Math.hypot(s.pos[0] - at[0]!, s.pos[2] - at[2]!) < 0.2), `${n.id} sits in a seat`);
    // No wordless crowd chatter: every word they say is a subtitled line.
    assert.equal(n.chat, undefined, `${n.id} has no chat murmur`);
  }
});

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

test('after the breach the office is gore: an open vent, bloodied bodies and hundreds of blood marks, swapped in unseen', () => {
  const props = office.props ?? [];
  assert.ok(props.some((p) => p.kit === 'ceiling_vent' && p.params?.['id'] === 'w4_vent'));
  assert.ok(!props.some((p) => p.kit === 'glass_blood'), 'no painted blood on the window: the dark decals carry the gore');
  const blood = props.filter((p) => p.kit === 'blood_decal');
  for (const p of blood) {
    assert.equal(p.shownWhen, 'wing_office_dead');
    assert.equal(p.swapUnseen, true);
    assert.ok(inOffice(p.pos[0], p.pos[2]), `blood at ${p.pos}`);
  }
  const marks = (wall: boolean): number =>
    blood.filter((p) => (p.params?.['surface'] === 'wall') === wall).reduce((n, p) => n + Number(p.params?.['count'] ?? 1), 0);
  assert.ok(marks(true) >= 250, `${marks(true)} marks on the walls`);
  assert.ok(marks(false) >= 50, `${marks(false)} on the floor and desks`);
  for (const id of ['petrakis_body', 'hartley_body', 'w4_vent', 'w4_desks']) assert.ok(anchors.has(id), id);
});

// research-wing spec, "Blood on the offices' door after the breach", "The archive bookshelf falls in the breach", "Three
// spilled TAG archive files", "The Tokyo uplink on the offices' telemetry console" (openspec ep02-w4-story-archives).
const documents = json('../data/episodes/ep02/documents.json');
const allProps = level.rooms.flatMap((r) => (r.props ?? []).map((p) => ({ ...p, room: r.id })));

test("the offices' glass door is clean glass, with the breach's spatter at its frame and on the floor", () => {
  const door = level.doors.find((d) => d.id === 'D_W2_W4')!;
  assert.equal(door.kit, 'glass_slide');
  assert.equal(door.params?.['blood'], undefined, 'no painted blood on the leaves');
  const near = (p: { pos: [number, number, number] }): boolean => Math.abs(p.pos[0] - 90) < 1.5 && Math.abs(p.pos[2] - 68) < 2;
  for (const room of ['W2', 'W4']) {
    const spatter = allProps.filter((p) => p.room === room && p.kit === 'blood_decal' && near(p) && p.shownWhen === 'wing_office_dead');
    assert.ok(spatter.length >= 2, `${room}: spatter at the threshold`);
    assert.ok(spatter.some((p) => p.params?.['surface'] === 'wall'), `${room}: on the frame`);
    assert.ok(spatter.some((p) => p.params?.['surface'] !== 'wall'), `${room}: on the floor`);
    for (const p of spatter) assert.equal(p.swapUnseen, true, `${room}: laid down unseen`);
  }
});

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

test('the spill: folders only in Jay\'s act, loose papers with the breach, none readable but the three', () => {
  const docs = office.props!.filter((p) => p.kit === 'document');
  const folders = docs.filter((p) => p.params?.['look'] === 'folder');
  assert.deepEqual(folders.map((p) => p.params?.['doc']).sort(), ['wing_b47_acquisition', 'wing_core_segregation', 'wing_vault_transfers']);
  for (const f of folders) {
    assert.equal(f.shownWhen, 'act_jay');
    assert.ok(inOffice(f.pos[0], f.pos[2]), `folder at ${f.pos}`);
    assert.ok(documents[String(f.params?.['doc'])], `${String(f.params?.['doc'])} resolves to a page`);
  }
  for (let i = 0; i < folders.length; i++)
    for (let j = i + 1; j < folders.length; j++) assert.ok(Math.hypot(folders[i]!.pos[0] - folders[j]!.pos[0], folders[i]!.pos[2] - folders[j]!.pos[2]) > 0.8, 'prompts apart (a turned box reaches at most 0.37 m from its folder)');
  const loose = docs.filter((p) => p.params?.['doc'] === undefined);
  assert.ok(loose.length >= 4, 'papers and sheets round the shelf');
  for (const p of loose) {
    assert.equal(p.shownWhen, 'wing_office_dead');
    assert.equal(p.swapUnseen, true);
  }
});

test("the archive pages are TAG's, in the passive voice, and say nothing of what the bloom is", () => {
  const text = (id: string): string => documents[id].lines.join('\n');
  const ledger = text('wing_vault_transfers');
  for (const s of ['KESSLER DEEP', '0 live', 'Tissue archive', 'ANVIL', 'blind', 'Vault A', 'MERIDIAN', '5.1 m', '"B-47"', 'Vault B']) assert.ok(ledger.includes(s), s);
  const memo = text('wing_core_segregation');
  for (const s of ['C-04', '14.8 °C above ambient', 'The dive team was not recovered.', 'Dr L. Voss', 'segregated from Vaults A and B', '10 MAR · O. PETRAKIS', 'north bulkheads, facing Lab B']) assert.ok(memo.includes(s), s);
  const b47 = text('wing_b47_acquisition');
  for (const s of ['Dr J. Burrill', 'Halvard Foundation', 'Northern Research Council', 'declined', '"Batch 47"', 'B-47 and C-04']) assert.ok(b47.includes(s), s);
  for (const id of ['wing_vault_transfers', 'wing_core_segregation', 'wing_b47_acquisition', 'wing_tokyo_uplink']) {
    assert.ok(!/\b(we|you|our|I|us)\b/.test(text(id)), `${id}: no we, you or I`);
    assert.ok(!/bloom|spore|organism|pathogen|infect|Hale|case/i.test(text(id)), `${id}: names nothing of the contents or Hale's case`);
    for (const l of documents[id].lines) assert.ok(l.length <= 62, `${id} fits the page: ${l}`);
  }
});

test("the telemetry console under the east-wall sign shows the station link, readable in both acts", () => {
  const bank = office.props!.find((p) => p.kit === 'console_bank')!;
  assert.ok(bank.pos[0] > 99 && bank.pos[2] > 73, 'by the east wall, against the south wall');
  assert.ok(!office.props!.some((p) => p.kit === 'office_desk' && p.pos[0] > 99), 'it replaced the south-east desk');
  const notice = office.props!.find((p) => p.kit === 'notice_board')!;
  assert.ok(Math.abs(notice.pos[2] - bank.pos[2]) < 1.5, 'under the sign');
  const screen = office.props!.find((p) => p.kit === 'document' && p.params?.['doc'] === 'wing_tokyo_uplink')!;
  assert.equal(screen.params?.['look'], 'screen');
  assert.equal(screen.shownWhen, undefined);
  assert.equal(screen.hiddenWhen, undefined);
  assert.ok(Math.hypot(screen.pos[0] - bank.pos[0], screen.pos[2] - bank.pos[2]) < 0.5, 'over its screen');
  const page = documents['wing_tokyo_uplink'].lines.join('\n');
  assert.ok(/SURFACE DISTRESS RELAY \.+ ADMINISTRATIVELY HELD/.test(page));
  assert.ok(/TELEMETRY & CCTV UPLINK \(TOKYO\) \.+ ACTIVE/.test(page));
});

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
  return { host, log, speech };
}

const settle = async (m: SequenceManager, t: ReturnType<typeof makeHost>, seconds: number): Promise<void> => {
  for (let s = 0; s < seconds; s += 0.1) {
    while (t.speech.length) t.speech.shift()!();
    await new Promise((r) => setTimeout(r, 0));
    m.update(0.1);
  }
};

test('headless: the analysts talk, notice Josh, ask him out, and the door locks once he is back in the spine', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.events.emit('room:entered', { id: 'W2' });
  assert.ok(!t.log.some((l) => l.startsWith('door')), 'nothing locks before they ask');
  t.host.events.emit('room:entered', { id: 'W4' });
  await settle(m, t, 10);
  const says = t.log.filter((l) => l.startsWith('say ')).map((l) => l.slice(4));
  assert.equal(says[0], 'wing_office_petrakis_shifts');
  assert.ok(says.indexOf('wing_office_hartley_clearance') < says.indexOf('wing_office_hartley_notice'), 'they notice him after their talk');
  assert.ok(says.includes('wing_office_josh_intro') && says.includes('wing_office_hartley_door'));
  assert.equal(t.host.flags['wing_office_asked'], true);
  assert.ok(!t.log.includes('door D_W2_W4 locked'), 'not while he is inside');
  await settle(m, t, 16);
  assert.ok(t.log.includes('say wing_office_hartley_nag'), 'he lingered');
  t.host.events.emit('room:entered', { id: 'W2' });
  await settle(m, t, 1);
  assert.ok(t.log.includes('door D_W2_W4 locked'));
  assert.equal(t.host.flags['wing_office_locked'], true);
  // Played once.
  t.log.length = 0;
  t.host.events.emit('room:entered', { id: 'W4' });
  await settle(m, t, 2);
  assert.ok(!t.log.some((l) => l.startsWith('say ')));
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.join('\n'));
});

test('headless: walking in after their talk goes straight to the greeting; a load keeps the door locked until the breach', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.flags['wing_office_banter'] = true;
  t.host.events.emit('room:entered', { id: 'W4' });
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

test('headless: leaving mid-talk does not end it; Hartley only notices Josh inside, and a walk-out mid-ask still locks', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.events.emit('room:entered', { id: 'W4' });
  await settle(m, t, 0.3);
  t.host.events.emit('room:entered', { id: 'W2' });
  await settle(m, t, 10);
  const says = t.log.filter((l) => l.startsWith('say ')).map((l) => l.slice(4));
  assert.ok(says.includes('wing_office_hartley_clearance'), 'they talked on after he left');
  assert.ok(!says.includes('wing_office_hartley_notice'), 'nobody notices an empty doorway');
  assert.equal(t.host.flags['wing_office_banter'], true);
  // Back in: straight to the greeting; out again while she asks: the door locks once she is done.
  t.host.events.emit('room:entered', { id: 'W4' });
  await settle(m, t, 2);
  assert.ok(t.log.includes('say wing_office_hartley_notice'));
  t.host.events.emit('room:entered', { id: 'W2' });
  assert.ok(!t.log.includes('door D_W2_W4 locked'), 'not before she has asked');
  await settle(m, t, 20);
  assert.ok(t.log.includes('door D_W2_W4 locked'), t.log.join('\n'));
});

// Once the analysts are dead (Jay's act, or Josh after the breach), walking into the offices says nothing, whether or
// not Josh heard their talk first (2026-12-04 playtest: Jay reaching the archive objective set their talk off).
test('headless: after the breach, walking into the offices starts no talk and no notice', async () => {
  for (const before of [{}, { wing_office_banter: true }]) {
    const t = makeHost();
    const m = new SequenceManager(t.host, defs);
    Object.assign(t.host.flags, { wing_breach: true, wing_office_dead: true, act_jay: true }, before);
    t.host.events.emit('room:entered', { id: 'W4' });
    await settle(m, t, 12);
    t.host.events.emit('room:entered', { id: 'W2' });
    t.host.events.emit('room:entered', { id: 'W4' });
    await settle(m, t, 12);
    assert.deepEqual(t.log.filter((l) => l.startsWith('say ') || l.startsWith('door ')), [], JSON.stringify(before));
  }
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
