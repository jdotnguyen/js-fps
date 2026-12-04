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
