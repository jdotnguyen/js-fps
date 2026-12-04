import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { npcIdForSpeaker } from '../ai/speakerBodies.ts';
import { SAMPLE_URLS } from '../audio/sounds/index.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { validateDocuments } from '../data/types/documents.ts';
import type { LevelData } from '../data/types/level.ts';
import { isParallel } from '../script/actions.ts';
import type { SequenceHost } from '../script/host.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import type { Flags, Step } from '../script/types.ts';
import { CAST as VO_CAST } from '../../scripts/lib/voCast.ts';

// research-wing spec, "The vault guard post", "The guards stop Josh at the vault desk", "Waiting at the vault desk",
// "The way north is shut in Josh's act", "The papers on the vault desk", "Dim vaults with their creatures pacing"
// (openspec ep02-vault-checkpoint D1-D8).

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('research_wing') as LevelData;
const defs = validateSequences({ 'episodes/ep02/sequences/wing_vaults.json': json('../data/episodes/ep02/sequences/wing_vaults.json') });
const lines = new Map<string, any>((json('../data/episodes/ep02/dialogue/wing_vaults.json').lines as any[]).map((l) => [l.id, l]));
const objectives = json('../data/episodes/ep02/objectives.json');
const speakers = json('../data/dialogue/speakers.json');
const docs = validateDocuments(json('../data/episodes/ep02/documents.json'), 'episodes/ep02/documents.json');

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

test('the guard post: a white desk beside the vault doors, two chairs, the papers, Kerrigan and Pruitt in Jay\'s body', () => {
  const props = w2.props ?? [];
  const desk = props.find((p) => p.kit === 'office_desk');
  assert.ok(desk, 'a desk in the spine');
  assert.equal(desk.params?.['top'], 'white');
  // On the plain east wall between the juggernaut's door (z 58-62) and W4's (z 66-70), the guards' chairs between it and
  // the wall, leaving more than 4 m of the tunnel's floor (x 82.35-89.65) walkable on the west.
  assert.ok(desk.pos[0] > 87 && desk.pos[2] - 0.9 > 62 && desk.pos[2] + 0.9 < 66, `desk at ${desk.pos}`);
  assert.ok(desk.pos[0] - 0.4 - (82 + 0.35) > 4, 'over 4 m of floor beside it');
  // Josh's act's chairs (Jay's pass knocks them over in his act: tipped ones, ep02-jay-pass D4).
  for (const c of props.filter((p) => p.kit === 'chair' && p.params?.['tipped'] !== true)) assert.ok(c.pos[0] > desk.pos[0] + 0.4 && c.pos[0] + 0.35 < 90 - 0.35, `chair at ${c.pos} fits behind the desk`);
  assert.equal(props.filter((p) => p.kit === 'chair' && p.params?.['tipped'] !== true).length, 2);
  assert.ok(props.some((p) => p.kit === 'chair' && p.params?.['seat'] === true), 'a chair a guard can sit in');
  const papers = props.filter((p) => p.kit === 'document').map((p) => p.params?.['doc']);
  assert.deepEqual(papers.sort(), ['wing_vault_b_record', 'wing_vault_signin']);
  const guards = (w2.npcs ?? []).filter((n) => n.id === 'kerrigan' || n.id === 'pruitt');
  assert.deepEqual(guards.map((n) => n.look), ['jay', 'jay']);
  assert.equal(guards.find((n) => n.id === 'pruitt')?.spot, 'sit_chair');
  // Their speakers follow the crew_<npc> rule, named in the subtitles and cast in the VO.
  for (const [speaker, npc, name] of [['crew_kerrigan', 'kerrigan', 'Kerrigan'], ['crew_pruitt', 'pruitt', 'Pruitt']] as const) {
    assert.equal(npcIdForSpeaker(speaker), npc);
    assert.equal(speakers[speaker].name, name);
    assert.ok(VO_CAST[speaker], `${speaker} has a voice`);
  }
  // Male voices no main character uses (docs/voice-casting-standard.md).
  const main = ['engineer', 'medic', 'player', 'nurse', 'chief', 'director', 'josh', 'crew_freight_sci', 'crew_lab', 'topside'];
  for (const speaker of ['crew_kerrigan', 'crew_pruitt']) {
    for (const m of main) assert.notEqual(VO_CAST[speaker]!.voice, VO_CAST[m]?.voice, `${speaker} shares ${m}'s voice`);
  }
});

test('the way north is locked in Josh\'s act', () => {
  const door = level.doors.find((d) => d.id === 'D_W1_W2')!;
  assert.equal(door.state, 'locked');
  assert.equal(door.unlockBy, 'script');
});

test('the papers: Hale\'s inspection on the sign-in sheet, the creature named as a label on the record', () => {
  const sheet = docs['wing_vault_signin']!.lines.map((l) => l.replace(/\s+/g, ' ')).join('\n');
  assert.match(sheet, /HALE, D\. · DIRECTOR'S INSPECTION · VAULTS A\/B · DK/);
  assert.match(sheet, /KERRIGAN, D\..*DK/);
  assert.match(sheet, /PRUITT, T\..*TP/);
  const hale = docs['wing_vault_signin']!.lines.findIndex((l) => l.includes('HALE'));
  assert.ok(!/out/i.test(docs['wing_vault_signin']!.lines[hale + 1] ?? ''), 'Hale never signed out');
  const record = docs['wing_vault_b_record']!.lines.join('\n');
  assert.match(record, /Hadalophagus sp\. nov\. "B-47"/);
  // TAG's voice is passive: its notes say what "is to be" done, never "we" or "you".
  assert.ok(/is to be|are to be|are not to/.test(record));
  assert.ok(!/\b(we|you|our)\b/i.test(record), 'no active voice in the record');
  // Writing rule 5: nothing about the bloom.
  assert.ok(!/bloom|infect|spore|parasite/i.test(record));
});

test('the vaults: dim, each with its creature pacing a loop inside it', () => {
  const w5a = room('W5a');
  const w5b = room('W5b');
  for (const r of [w5a, w5b]) for (const l of r.lights ?? []) assert.ok((l.intensity ?? 99) <= 2.5, `${r.id} light is dim`);
  assert.deepEqual((w5a.pacers ?? []).map((p) => p.creature), ['stalker']);
  assert.deepEqual((w5b.pacers ?? []).map((p) => p.creature), ['juggernaut']);
  for (const r of [w5a, w5b]) {
    for (const p of r.pacers ?? []) {
      assert.ok(p.route.length >= 2);
      for (const pt of p.route) {
        const a = typeof pt === 'string' ? anchorList.find((x) => x.id === pt) : null;
        assert.ok(typeof pt !== 'string' || a, `${p.id}: anchor ${String(pt)}`);
        const [x, , z] = a ? a.pos : (pt as [number, number, number]);
        // Inside its room, a body's half-length (1.5 m) clear of the walls.
        assert.ok(inRoom(r.id, x - 1.5, z - 1.5) && inRoom(r.id, x + 1.5, z + 1.5), `${p.id}: ${x}, ${z} inside ${r.id}`);
      }
      for (const s of p.roar?.sounds ?? []) assert.ok(s in SAMPLE_URLS, `${p.id}: sound ${s}`);
    }
  }
  const roar = w5b.pacers![0]!.roar!;
  assert.ok(roar.cutoff! < 800, 'muffled');
  assert.ok(roar.rate!.every((r) => r < 1), 'deeper');
});

test('the stop names only lines, anchors, NPCs and objectives that exist, and has the cast\'s line counts', () => {
  assert.deepEqual(defs.map((d) => d.id), ['wing_vaults_stop', 'wing_vaults_restore']);
  for (const def of defs) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      if (s['do'] === 'say') {
        const line = lines.get(String(s['line']));
        assert.ok(line, `${where} line ${String(s['line'])}`);
        assert.equal(line.priority, 'story');
        assert.equal(line.channel, 'local');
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
  const count = (sp: string): number => [...lines.values()].filter((l) => l.speaker === sp).length;
  assert.ok(count('crew_kerrigan') >= 4 && count('crew_kerrigan') <= 6, 'four to six for Kerrigan');
  assert.ok(count('crew_pruitt') >= 2 && count('crew_pruitt') <= 4, 'two to four for Pruitt');
  assert.ok(count('josh') >= 2 && count('josh') <= 3, 'two or three for Josh');
  assert.equal(String(objectives['obj_wing_vault_wait'].target), 'anchor:vault_desk');
  // The desk's trigger spans the whole tunnel, south of the desk; the jump lands south of it.
  const trig = (w2.triggers ?? []).find((t) => t.id === 'wing_vault_desk')!;
  assert.equal(trig.emit, 'wing:vault_desk');
  assert.ok(trig.box[0][0] <= 82.35 && trig.box[1][0] >= 89.65, "wall to wall");
  const jump = anchorList.find((a) => a.id === 'josh_vaults_jump')!;
  assert.equal(jump.room, 'W2');
  assert.ok(jump.pos[2] > trig.box[1][2], 'lands south of the desk');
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
  assert.equal(t.control.state.move, 'locked', 'stopped in his tracks');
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
