import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAST } from '../actors/castLooks.ts';
import { ControlStack } from '../actors/control.ts';
import { npcIdForSpeaker } from '../ai/speakerBodies.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { isParallel } from '../script/actions.ts';
import type { SequenceHost } from '../script/host.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import type { Flags, Step } from '../script/types.ts';
import type { LevelData } from '../data/types/level.ts';

// research-wing spec, "Neil Ashby works in the synthesis lab", "Neil meets Josh and shows him the bio-synthesizer",
// "Josh makes Batch 47" (openspec ep02-synth-lab D1, D5-D7): the lab's sequences name only things the wing has, and
// play in order headless.

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('research_wing') as LevelData;
const defs = validateSequences({ 'episodes/ep02/sequences/wing_lab.json': json('../data/episodes/ep02/sequences/wing_lab.json') });
const arrival = validateSequences({ 'episodes/ep02/sequences/wing_arrival.json': json('../data/episodes/ep02/sequences/wing_arrival.json') });
const lines = new Map<string, any>((json('../data/episodes/ep02/dialogue/wing_lab.json').lines as any[]).map((l) => [l.id, l]));
const objectives = json('../data/episodes/ep02/objectives.json');
const items = json('../data/items.json');
const speakers = json('../data/dialogue/speakers.json');

const w3 = level.rooms.find((r) => r.id === 'W3')!;
const anchors = new Set(level.rooms.flatMap((r) => (r.anchors ?? []).map((a) => a.id)));
const npcs = new Set(level.rooms.flatMap((r) => (r.npcs ?? []).map((n) => n.id)));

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

test('Neil is the freight scientist, at his bench in the lab, subtitled "Neil"', () => {
  const neil = (w3.npcs ?? []).find((n) => n.id === 'freight_sci_a');
  assert.ok(neil, 'Neil stands in W3');
  assert.equal(neil.look, 'freight_sci_a');
  assert.equal(CAST['freight_sci_a']?.model, 'freight_sci_a');
  assert.ok(!(w3.npcs ?? []).some((n) => n.id === 'synth_tech'), 'the generic tech is gone');
  // One speaker, one NPC: his lab lines and freight's come from the same body.
  assert.equal(npcIdForSpeaker('crew_freight_sci'), 'freight_sci_a');
  assert.equal(speakers['crew_freight_sci'].name, 'Neil');
});

test('the BS-03 is the lab machine, ready on the meeting and done on Batch 47', () => {
  const synth = (w3.props ?? []).find((p) => p.kit === 'chem_synthesizer');
  assert.ok(synth);
  assert.equal(synth.params?.['id'], 'bs03');
  assert.equal(synth.params?.['readyFlag'], 'wing_lab_met');
  assert.equal(synth.params?.['doneFlag'], 'wing_batch47_done');
});

test('the lab names only lines, anchors, NPCs, objectives and items that exist', () => {
  assert.deepEqual(defs.map((d) => d.id), ['wing_lab_meet', 'wing_observation_lock', 'wing_observation_restore', 'wing_batch47', 'wing_batch47_restore']);
  for (const def of defs) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      if (s['do'] === 'say') {
        const line = lines.get(String(s['line']));
        assert.ok(line, `${where} line ${String(s['line'])}`);
        assert.equal(line.priority, 'story', `${where} story priority`);
        assert.ok(line.speaker in speakers || line.speaker.startsWith('crew_'), `${where} speaker ${line.speaker}`);
      }
      if (s['do'] === 'setObjective' || s['do'] === 'completeObjective') assert.ok(String(s['id']) in objectives, `${where} objective ${String(s['id'])}`);
      if (s['do'] === 'giveItem') assert.ok(String(s['item']) in items, `${where} item ${String(s['item'])}`);
      if (typeof s['npc'] === 'string') assert.ok(npcs.has(s['npc']), `${where} npc ${s['npc']}`);
      for (const field of ['to', 'at', 'target']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchors.has(v.slice(7)), `${where}.${field} ${v}`);
      }
    });
  }
  // Every line is said; Neil and Josh in person, Voss on the radio.
  const said = new Set<string>();
  for (const def of defs) walk(def.steps, (s) => s['do'] === 'say' && said.add(String(s['line'])));
  assert.deepEqual([...lines.keys()].filter((id) => !said.has(id)), []);
  for (const l of lines.values()) {
    assert.equal(l.channel, l.speaker === 'crew_lab' ? 'radio' : 'local', l.id);
    assert.ok(['crew_freight_sci', 'josh', 'crew_lab'].includes(l.speaker), l.id);
  }
  // The objective north points between the vault doors; the next objective's targets exist.
  for (const id of ['obj_wing_batch47', 'obj_wing_to_lab_b']) {
    const target = String(objectives[id].target);
    assert.ok(target.startsWith('anchor:') && anchors.has(target.slice(7)), `${id} target ${target}`);
  }
  // Each new jump's landing is an anchor in the lab.
  for (const id of ['josh_lab_jump', 'josh_batch47_jump']) assert.ok((w3.anchors ?? []).some((a) => a.id === id), id);
});

/** A headless host: flags, items and the order things happen in. */
function makeHost() {
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const log: string[] = [];
  const held = new Set<string>();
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
    giveItem: (id) => (held.add(id), log.push(`give ${id}`), true),
    takeItem: (id) => (log.push(`take ${id}`), held.delete(id)),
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
  return { host, log, held, speech, control };
}

const settle = async (m: SequenceManager, t: ReturnType<typeof makeHost>, seconds: number): Promise<void> => {
  for (let s = 0; s < seconds; s += 0.1) {
    while (t.speech.length) t.speech.shift()!();
    await new Promise((r) => setTimeout(r, 0));
    m.update(0.1);
  }
};

test('headless: Neil waits out Voss, meets Josh and shows him the BS-03; solving it makes Batch 47 and Voss answers', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, [...arrival, ...defs]);
  // Before decontamination the lab is only a room.
  t.host.events.emit('room:entered', { id: 'W3' });
  assert.ok(!m.isRunning('wing_lab_meet'));
  Object.assign(t.host.flags, { wing_docked: true, wing_case_given: true, wing_hale_gone: true, wing_decon_done: true });
  t.host.flags['obj:obj_wing_synth_lab'] = 'active';
  // Were Voss's call still running as Josh walks in, Neil would only look up until it ends.
  t.host.events.emit('wing:voss_call', {});
  assert.ok(m.isRunning('wing_voss_call'));
  t.host.events.emit('room:entered', { id: 'W3' });
  assert.ok(m.isRunning('wing_lab_meet'));
  assert.equal(t.host.flags['obj:obj_wing_synth_lab'], 'done');
  m.update(0.1);
  assert.ok(!t.log.includes('say wing_neil_hello'), 'no greeting over the call');
  await settle(m, t, 20);
  const vossEnd = t.log.indexOf('say wing_voss_bring');
  const hello = t.log.indexOf('say wing_neil_hello');
  assert.ok(vossEnd >= 0 && hello > vossEnd, 'the greeting follows the call');
  assert.ok(!m.isRunning('wing_lab_meet'));
  assert.equal(t.host.flags['wing_lab_met'], true);
  assert.equal(t.host.flags['obj:obj_wing_batch47'], 'active');
  const machine = t.log.indexOf('say wing_neil_machine');
  assert.ok(hello < machine && machine < t.log.indexOf('say wing_neil_bench'), 'Neil introduces the machine before leaving');
  assert.equal(t.control.state.move, 'free', 'control is back');

  // The session sets the done flag and emits the event when the machine synthesizes (chem-synthesizer spec).
  t.host.flags['wing_batch47_done'] = true;
  t.host.events.emit('chem:solved', { id: 'bs03', variant: 1, moves: 5 });
  assert.ok(m.isRunning('wing_batch47'));
  await settle(m, t, 10);
  assert.ok(t.held.has('batch47'));
  assert.ok(t.log.indexOf('checkpoint cp_wing_batch47') > t.log.indexOf('give batch47'), 'the checkpoint keeps the batch');
  const checkpoint = t.log.indexOf('checkpoint cp_wing_batch47');
  const reaction = t.log.indexOf('say wing_neil_done');
  const report = t.log.indexOf('say wing_josh_radio_done');
  const answer = t.log.indexOf('say wing_voss_lab_b');
  assert.ok(checkpoint < reaction && reaction < report && report < answer && answer < t.log.indexOf('say wing_josh_signoff'));
  const labLines = t.log.filter(l => l.startsWith('say ') && lines.has(l.slice(4))).map(l => l.slice(4));
  assert.deepEqual(labLines.sort(), [...lines.keys()].sort(), 'every lab line played once, including the walk');
  assert.equal(t.host.flags['obj:obj_wing_batch47'], 'done');
  assert.equal(t.host.flags['obj:obj_wing_to_lab_b'], 'active');
  // Once only.
  t.host.events.emit('room:entered', { id: 'W3' });
  assert.ok(!m.isRunning('wing_lab_meet'));
  assert.deepEqual(t.log.filter((l) => l.startsWith('warn')), []);
});

test('BS-03 locks observation even while the batch dialogue is queued behind Neil', () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.flags['wing_decon_done'] = true;
  t.host.events.emit('room:entered', { id: 'W3' });
  assert.ok(m.isRunning('wing_lab_meet'));
  t.host.flags['wing_batch47_done'] = true;
  t.host.events.emit('chem:solved', { id: 'bs03' });
  assert.ok(t.log.includes('door D_W2_W5c locked'));
  assert.ok(!m.isRunning('wing_batch47'));
});

test('restoring the Batch 47 checkpoint supplies the northbound objective without replaying the radio call', () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.flags['cp:cp_wing_batch47'] = true;
  t.host.flags['wing_batch47_done'] = true;
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.deepEqual(t.log.splice(0), ['door D_W2_W5c locked']);
  t.host.events.emit('game:restarted', { checkpoint: 'cp_wing_batch47' });
  m.update(0.1);
  assert.equal(t.host.flags['obj:obj_wing_to_lab_b'], 'active');
  assert.deepEqual(t.log, ['door D_W2_W5c locked']);

  t.host.flags['obj:obj_wing_to_lab_b'] = 'done';
  t.host.events.emit('game:restarted', { checkpoint: 'cp_wing_vaults' });
  m.update(0.1);
  assert.equal(t.host.flags['obj:obj_wing_to_lab_b'], 'done');
  t.log.length = 0;
  t.host.flags['act_jay'] = true;
  t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
  assert.deepEqual(t.log, [], 'Jay keeps access to observation');
});

// research-wing spec, "Neil meets Josh ..." (openspec ep02-wing-pacing D3): Neil gives research context, not a hint.
test('no line in the lab names a number of moves or tries', () => {
  for (const l of lines.values()) {
    assert.ok(!/\b(moves?|tries|attempts?|one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(moves?|tries|attempts)\b/i.test(String(l.text)), `${l.id}: ${l.text}`);
    assert.ok(!/\bI usually take\b/i.test(String(l.text)), l.id);
  }
});

// 2026-12-06 audit (ep02-audit-fixes D3): Neil's meeting never holds, walks or turns Josh, and the BS-03 is ready and
// marked from its first step, so he can go straight to it while Neil talks.
test('the lab meeting never takes Josh\'s control, and readies the BS-03 before any line', () => {
  const meet = defs.find((d) => d.id === 'wing_lab_meet')!;
  const flat = JSON.stringify(meet.steps);
  for (const verb of ['playerControl', 'playerWalkTo', 'playerLookAt']) assert.ok(!flat.includes(`"${verb}"`), verb);
  const steps = meet.steps as Array<Record<string, unknown>>;
  const ready = steps.findIndex((s) => s['do'] === 'setFlag' && s['flag'] === 'wing_lab_met');
  const marked = steps.findIndex((s) => s['do'] === 'setObjective' && s['id'] === 'obj_wing_batch47');
  const firstLine = steps.findIndex((s) => s['do'] === 'say');
  assert.ok(ready >= 0 && ready < firstLine && marked >= 0 && marked < firstLine);
});
