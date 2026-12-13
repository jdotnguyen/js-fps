import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SAMPLE_URLS, SOUND_SPECS } from '../audio/sounds.ts';
import { CAST } from '../actors/castLooks.ts';
import { ControlStack } from '../actors/control.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { isParallel } from '../script/actions.ts';
import type { SequenceHost } from '../script/host.ts';
import { SequenceManager } from '../script/runtime.ts';
import { validateSequences } from '../script/schema.ts';
import type { Flags, Step } from '../script/types.ts';
import type { LevelData } from '../data/types/level.ts';

// research-wing spec, "Josh arrives and hands Hale the case", "The dock decontamination room cycles", "Voss's first
// call" (openspec ep02-josh-arrival D5-D9): the arrival's sequences name only things the research wing has, and play in
// order headless.

const json = (rel: string): any => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const level = readLevel('research_wing') as LevelData;
const defs = validateSequences({ 'episodes/ep02/sequences/wing_arrival.json': json('../data/episodes/ep02/sequences/wing_arrival.json') });
const lines = new Map<string, any>((json('../data/episodes/ep02/dialogue/wing_arrival.json').lines as any[]).map((l) => [l.id, l]));
const objectives = json('../data/episodes/ep02/objectives.json');
const items = json('../data/items.json');
const speakers = json('../data/dialogue/speakers.json');

const anchors = new Set(level.rooms.flatMap((r) => (r.anchors ?? []).map((a) => a.id)));
const walks = new Set(level.rooms.flatMap((r) => (r.walks ?? []).map((w) => w.id)));
const doors = new Set(level.doors.map((d) => d.id));
const rooms = new Set(level.rooms.map((r) => r.id));
const emits = new Set(level.rooms.flatMap((r) => (r.triggers ?? []).map((t) => t.emit)));

function walk(steps: Step[], visit: (s: Record<string, unknown>) => void): void {
  for (const step of steps) {
    if (isParallel(step)) walk(step.parallel, visit);
    else visit(step as unknown as Record<string, unknown>);
  }
}

test('the arrival names only lines, sounds, anchors, walks, doors, rooms, objectives and items that exist', () => {
  assert.deepEqual(defs.map((d) => d.id), ['wing_arrival', 'wing_decon_arm', 'wing_dock_decon', 'wing_voss_call']);
  for (const def of defs) {
    walk(def.steps, (s) => {
      const where = `${def.id}: ${String(s['do'])}`;
      if (s['do'] === 'say') {
        const line = lines.get(String(s['line']));
        assert.ok(line, `${where} line ${String(s['line'])}`);
        assert.equal(line.priority, 'story', `${where} story priority`);
        // A `crew_*` speaker with no entry is subtitled "Crew" (Voss, `crew_lab`, in Episode 1 too).
        assert.ok(line.speaker in speakers || line.speaker.startsWith('crew_'), `${where} speaker ${line.speaker}`);
      }
      if (s['do'] === 'sfx') assert.ok(String(s['id']) in SOUND_SPECS || String(s['id']) in SAMPLE_URLS, `${where} sound ${String(s['id'])}`);
      if (s['do'] === 'doorState') assert.ok(doors.has(String(s['id'])), `${where} door ${String(s['id'])}`);
      if (s['do'] === 'lightState') assert.ok(rooms.has(String(s['room'])), `${where} room ${String(s['room'])}`);
      if (s['do'] === 'setObjective') assert.ok(String(s['id']) in objectives, `${where} objective`);
      if (s['do'] === 'giveItem' || s['do'] === 'npcOffer') assert.ok(String(s['item']) in items, `${where} item ${String(s['item'])}`);
      if (typeof s['via'] === 'string') assert.ok(walks.has(s['via']), `${where} walk ${s['via']}`);
      if (s['do'] === 'spawn') assert.ok(String(s['kind']) in CAST, `${where} look ${String(s['kind'])}`);
      for (const field of ['to', 'at', 'target']) {
        const v = s[field];
        if (typeof v === 'string' && v.startsWith('anchor:')) assert.ok(anchors.has(v.slice(7)), `${where}.${field} ${v}`);
      }
    });
  }
  // Every line of the chapter is said, Hale's in person and Voss's on the radio.
  const said = new Set<string>();
  for (const def of defs) walk(def.steps, (s) => s['do'] === 'say' && said.add(String(s['line'])));
  assert.deepEqual([...lines.keys()].filter((id) => !said.has(id)), []);
  for (const l of lines.values()) {
    if (l.speaker === 'crew_lab') assert.equal(l.channel, 'radio', l.id);
    if (l.speaker === 'director' || l.speaker === 'josh') assert.equal(l.channel, 'local', l.id);
  }
  // The decontamination trigger is the level's; Hale is spawned with his own look.
  assert.ok(emits.has('wing:dock_decon'));
  assert.equal(CAST['hale']?.model, 'hale');
});

test("Hale's walks go through the middle of each decontamination door, and he cycles inside the room", () => {
  const room = (id: string) => level.rooms.find((r) => r.id === id)!;
  const anchor = (id: string): [number, number] => {
    const a = level.rooms.flatMap((r) => r.anchors ?? []).find((x) => x.id === id)!;
    return [a.pos[0], a.pos[2]];
  };
  const points = (id: string): Array<[number, number]> =>
    level.rooms.flatMap((r) => r.walks ?? []).find((w) => w.id === id)!.points.map((p) => (typeof p === 'string' ? anchor(p) : [p[0], p[2]]));
  // Where a straight leg of the walk crosses z (a door's line), or null if it never does.
  const crossing = (path: Array<[number, number]>, z: number): number | null => {
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1]!;
      const [bx, bz] = path[i]!;
      if ((az - z) * (bz - z) <= 0 && az !== bz) return ax + ((z - az) / (bz - az)) * (bx - ax);
    }
    return null;
  };
  // A door's line and centre: cell (x, z) spans 4x +- 2; rot 180 is its south side.
  const doorLine = (id: string): { x: number; z: number } => {
    const d = level.doors.find((x) => x.id === id)!;
    assert.equal(d.kit, 'pressure_slide', id);
    assert.equal(d.params?.['split'], true, id);
    assert.equal(d.rot, 180, id);
    return { x: d.cell[0] * 4, z: d.cell[2] * 4 + 2 };
  };
  const dock = doorLine('D_W9_W8');
  const spine = doorLine('D_W2_W9');
  const inX = crossing(points('hale_exit'), dock.z);
  const outX = crossing(points('hale_spine'), spine.z);
  assert.ok(inX !== null && Math.abs(inX - dock.x) < 0.4, `into decon at x=${String(inX)}, door at ${dock.x}`);
  assert.ok(outX !== null && Math.abs(outX - spine.x) < 0.4, `out to the spine at x=${String(outX)}, door at ${spine.x}`);
  // He stands inside the decontamination room, too far from either door to hold it open.
  const [hx, hz] = anchor('wing_hale_decon');
  assert.ok(hz > spine.z && hz < dock.z, 'inside W9');
  for (const d of [dock, spine]) assert.ok(Math.hypot(hx - d.x, hz - d.z) > 1.8, 'clear of the doors');
  // The north pressure door now occupies the former mirror bay. The solid
  // panel beside it keeps Hale out of sight once the door closes behind him.
  const chamber = room('W9').layout!;
  assert.equal(chamber.wallOverride?.['21,22,n'], 'wall_plain');
  assert.equal(chamber.wallOverride?.['22,22,n'], undefined);
  assert.equal(room('W2').layout!.wallOverride?.['22,21,s'], undefined);
  // The two sealed panes still give the rinse chamber a view onto the dock.
  for (const [id, edge] of [['W9', '22,22,s'], ['W8', '22,23,n']] as const) {
    const layout = room(id).layout!;
    assert.equal(layout.wallOverride?.[edge], 'wall_glass_partition');
    assert.equal(layout.wallParams?.[edge]?.acoustic, 'sealed');
    assert.ok(!layout.wallParams?.[edge]?.['oneWay']);
  }
});

/** A headless host: flags, items, doors and the order things happen in. */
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
    setLight: (room, pattern, tint) => (log.push(`light ${room} ${pattern} ${tint ?? ''}`), true),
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
    fade: () => undefined,
    episodeCard: () => log.push(`episodeCard ${control.state.move}`),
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

test('headless: Josh hands over the case, takes the radio, Hale cycles out, then Josh decontaminates and Voss calls', async () => {
  const t = makeHost();
  t.host.events.on('player:hold', (p) => void t.log.push(`hold ${String((p as { item?: string }).item)}`));
  // Movement as each line starts: locked while Hale talks, back once he is through the dock door, under Voss's call.
  const moveAt = new Map<string, string>();
  const say = t.host.say!.bind(t.host);
  t.host.say = (line, ...rest) => (moveAt.set(String(line), String(t.control.state.move)), say(line, ...rest));
  const m = new SequenceManager(t.host, defs);
  t.host.events.emit('room:entered', { id: 'W8' });
  assert.ok(m.isRunning('wing_arrival'));
  await settle(m, t, 4);
  assert.ok(t.held.has('tag_case'), 'he climbs out holding the case');
  t.host.events.emit('wing:case_handed', {});
  await settle(m, t, 2);
  assert.ok(!t.held.has('tag_case'), 'the case has left his items');
  assert.equal(t.host.flags['wing_case_given'], true);
  t.host.events.emit('wing:radio_taken', {});
  await settle(m, t, 12);
  assert.ok(t.held.has('station_radio'));
  assert.equal(t.host.flags['wing_hale_gone'], true);
  assert.ok(!m.isRunning('wing_arrival'));
  // The dock door locks behind Hale while the room cycles for him, and opens to Josh after.
  const halesCycle = t.log.indexOf('door D_W9_W8 locked');
  assert.ok(halesCycle > t.log.indexOf('npc npcMoveTo hale'));
  assert.ok(t.log.indexOf('npc despawn hale') > halesCycle);
  // Both doors are shut while he cycles; he walks out into the spine and the door shuts behind him before he goes.
  const lastMove = t.log.lastIndexOf('npc npcMoveTo hale');
  assert.ok(t.log.indexOf('door D_W2_W9 locked') > t.log.indexOf('npc npcMoveTo hale'));
  assert.ok(t.log.indexOf('door D_W2_W9 open') < lastMove);
  assert.ok(lastMove < t.log.indexOf('door D_W2_W9 closed') && t.log.indexOf('door D_W2_W9 closed') < t.log.indexOf('npc despawn hale'));
  // The radio chirps as Josh takes it.
  assert.ok(t.log.indexOf('sfx wingRadioBlip') > -1 && t.log.indexOf('sfx wingRadioBlip') < t.log.indexOf('give station_radio'));
  // Voss calls while Josh waits on the dock and Hale walks off: after Hale's last line, and
  // before the room's PA announces the end of Hale's cycle.
  assert.deepEqual(
    t.log.filter((l) => l.startsWith('say wing_voss') || l.startsWith('say wing_josh_voss_reply')),
    ['say wing_voss_welcome', 'say wing_josh_voss_reply', 'say wing_voss_batch', 'say wing_voss_bring'],
  );
  assert.equal(t.host.flags['wing_voss_called'], true);
  const vossEnd = t.log.indexOf('say wing_voss_bring');
  assert.ok(t.log.indexOf('say wing_voss_welcome') > t.log.indexOf('say wing_hale_lab'));
  assert.ok(vossEnd < t.log.indexOf('say wing_pa_decon_complete'), 'the PA waits for the call');
  assert.equal(moveAt.get('wing_hale_lab'), 'locked');
  assert.equal(moveAt.get('wing_voss_bring'), 'free', 'free to move once Hale is through the door, the call still going');
  assert.deepEqual(t.log.filter((l) => l.startsWith('episodeCard ')), ['episodeCard free']);
  // Josh holds the radio up from taking it until the call's last line.
  assert.ok(t.log.indexOf('hold station_radio') > t.log.indexOf('give station_radio'));
  assert.ok(t.log.indexOf('hold ') > vossEnd);

  t.host.events.emit('room:entered', { id: 'W2' });
  t.host.events.emit('wing:dock_decon', {});
  assert.ok(m.isRunning('wing_dock_decon'));
  await settle(m, t, 9);
  assert.equal(t.host.flags['wing_decon_done'], true);
  assert.equal(t.host.flags['obj:obj_wing_synth_lab'], 'active');
  assert.ok(t.log.includes('door D_W2_W9 open'));
  assert.ok(t.log.includes('checkpoint cp_wing_spine'));

  // Once only: stepping into the spine calls no one, and the arrival never replays once the case is given.
  t.host.events.emit('room:entered', { id: 'W2' });
  t.host.events.emit('wing:voss_call', {});
  t.host.events.emit('room:entered', { id: 'W8' });
  assert.ok(!m.isRunning('wing_voss_call') && !m.isRunning('wing_arrival'));
  assert.deepEqual(t.log.filter((l) => l.startsWith('warn')), []);
});

test('headless: the dock decontamination room cycles every time Josh comes in from the dock, and only from the dock', async () => {
  const t = makeHost();
  t.host.events.on('decon:spray', (p) => void t.log.push(`spray ${String((p as { state?: string }).state)}`));
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, { wing_case_given: true, wing_hale_gone: true });
  const cycle = async (): Promise<string[]> => {
    const from = t.log.length;
    t.host.events.emit('wing:dock_decon', {});
    await settle(m, t, 9);
    return t.log.slice(from);
  };

  // From the spine: no cycle.
  t.host.events.emit('room:entered', { id: 'W2' });
  assert.deepEqual(await cycle(), []);

  // From the dock: lockdown, spray, the PA, then the spine door opens.
  t.host.events.emit('room:entered', { id: 'W8' });
  const first = await cycle();
  const at = (l: string): number => first.indexOf(l);
  for (const l of ['door D_W9_W8 locked', 'door D_W2_W9 locked', 'sfx wingDeconLock', 'spray on', 'sfx wingDeconSpray', 'spray off', 'say wing_pa_decon_complete', 'door D_W2_W9 open']) {
    assert.ok(at(l) >= 0, l);
  }
  assert.ok(at('door D_W2_W9 locked') < at('spray on') && at('spray on') < at('spray off'));
  assert.ok(at('spray off') < at('say wing_pa_decon_complete') && at('say wing_pa_decon_complete') < at('door D_W2_W9 open'));
  assert.ok(first.includes('checkpoint cp_wing_spine'), 'the first cycle takes the checkpoint');

  // Walking on into the room again without leaving for the dock does nothing.
  assert.deepEqual(await cycle(), []);

  // Back out to the dock and in again: the whole cycle again, without a second checkpoint.
  t.host.events.emit('room:entered', { id: 'W8' });
  const second = await cycle();
  assert.ok(second.includes('spray on') && second.includes('say wing_pa_decon_complete') && second.includes('door D_W2_W9 open'));
  assert.ok(!second.some((l) => l.startsWith('checkpoint')));
  assert.deepEqual(t.log.filter((l) => l.startsWith('warn')), []);
});

test('headless: from the breach on the dock decontamination room does not cycle (spec: Decontamination stands open during the emergency)', async () => {
  const t = makeHost();
  t.host.events.on('decon:spray', (p) => void t.log.push(`spray ${String((p as { state?: string }).state)}`));
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, { wing_case_given: true, wing_hale_gone: true, wing_breach: true });
  // Coming in from the dock arms nothing, and the trigger runs nothing, whether or not it was armed before the breach.
  t.host.events.emit('room:entered', { id: 'W8' });
  assert.equal(t.host.flags['wing_decon_armed'], undefined, 'entering the dock arms no cycle');
  t.host.flags['wing_decon_armed'] = true;
  t.host.events.emit('wing:dock_decon', {});
  assert.ok(!m.isRunning('wing_dock_decon'));
  const from = t.log.length;
  await settle(m, t, 9);
  const after = t.log.slice(from);
  assert.deepEqual(after.filter((l) => l.startsWith('door ') || l.startsWith('spray') || l.startsWith('say ') || l === 'sfx wingDeconLock' || l === 'sfx wingDeconSpray'), [], 'no bolts, no spray, no PA');
  assert.deepEqual(t.log.filter((l) => l.startsWith('warn')), []);
});
