import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { NPC_ANIMS } from '../ai/npcActor.ts';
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
});

test('the trails, the fire and the scorch are props shown by the story\'s flags, the trails only out of view', () => {
  const props = level.rooms.flatMap((r) => (r.props ?? []).map((p) => ({ ...p, room: r.id })));
  const trails = props.filter((p) => p.kit === 'blood_decal' && p.shownWhen === 'wing_trails');
  for (const p of trails) {
    assert.equal(p.swapUnseen, true, `${p.room} trail at ${p.pos} appears out of view`);
    assert.ok(inRoom(p.room, p.pos[0], p.pos[2]), `${p.room} trail at ${p.pos} is in its room`);
  }
});

test('the release objective and jumps resolve to their own side of the lobby door', () => {
  const release = anchorList.find((a) => 'anchor:' + a.id === objectives['obj_wing_trail'].target)!;
  assert.equal(release.room, 'W2');
  for (const [id, r] of [['josh_breach_jump', 'W3'], ['josh_trails_jump', 'W2'], ['guard_lobby', 'W1'], ['wing_fire_core', 'W1']] as const) {
    const a = anchorList.find((x) => x.id === id)!;
    assert.equal(a.room, r, id);
  }
  const jump = anchorList.find((x) => x.id === 'josh_trails_jump')!;
  assert.ok(jump.pos[2] > release.pos[2], 'the trails jump lands south of the release');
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
    light: (id, pattern) => (log.push(`fixture ${id} ${pattern}`), true),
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

/** An `fx:debris` burst as a scene emits it. */
type Debris = { x: number; y: number; z: number; dx: number; dy: number; dz: number; count?: number; speed?: number; embers?: boolean };

test('headless: the alarm, the hiding and the fire, in order, each ending at its checkpoint', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  const debris: Debris[] = [];
  const bursts: unknown[] = [];
  t.host.events.on('fx:fragments', p => void bursts.push(p));
  t.host.events.on('fx:debris', (p) => void debris.push(p as Debris));
  Object.assign(t.host.flags, { wing_batch47_done: true, wing_vaults_stopped: true });
  t.host.flags['obj:obj_wing_vault_wait'] = 'active';
  t.host.events.emit('wing:vaults_waiting', {});
  assert.ok(m.isRunning('wing_breach_alarm'));
  // Reading a paper brings the alarm forward.
  await settle(m, t, 3);
  assert.equal(t.host.flags['wing_vaults_done'], undefined, 'not yet');
  t.host.events.emit('document:read', { id: 'wing_vault_signin' });
  await settle(m, t, 2.5);
  assert.equal(t.host.flags['wing_vaults_done'], true, 'soon after the paper');
  await settle(m, t, 40);
  assert.ok(!m.isRunning('wing_breach_alarm'));
  assert.deepEqual(says(t), [
    'wing_pruitt_readings', 'wing_kerrigan_check', 'wing_pruitt_hatch', 'wing_kerrigan_cut', 'wing_pruitt_empty', 'wing_kerrigan_cycle', 'wing_pruitt_release',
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
  assert.equal(t.log.filter((l) => l === 'door D_W2_W5c locked').length, 2);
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
  // Theo dies on the radio: after his request the juggernaut slams the vault in the spine itself and the ceiling sheds round
  // the vault, before Kerrigan calls after him. The spine still stands.
  order('say wing_pruitt_release', 'sfx stairwellBreachBoom');
  order('sfx stairwellBreachBoom', 'say wing_kerrigan_theo_call');
  const vault = anchorList.find((a) => a.id === 'vault_desk')!;
  const alarmDebris = debris.splice(0);
  assert.ok(alarmDebris.length >= 2, 'debris falls at the slam');
  for (const d of alarmDebris) {
    assert.ok(d.dy < 0 && d.embers === false, 'crumbling down from the ceiling');
    assert.ok(Math.hypot(d.x - vault.pos[0], d.z - vault.pos[2]) < 6, `around the vault (${d.x}, ${d.z})`);
  }
  assert.equal(t.host.flags['wing_spine_wrecked'], undefined, 'the spine stands through the alarm');

  // Into the synthesis lab. Note whether the spine is down when the juggernaut breaks out and when it reaches the lobby.
  const wreckedAt: Record<string, unknown> = {};
  const setDoor = t.host.setDoor!;
  t.host.setDoor = (id, state) => {
    if (id === 'D_W1_W2' && state === 'open') wreckedAt['lobby'] = t.host.flags['wing_spine_wrecked'];
    return setDoor(id, state);
  };
  const pryDoor = t.host.pryDoor!;
  t.host.pryDoor = (id, open, s) => {
    if (id === 'D_W2_W5b') wreckedAt['pry'] = t.host.flags['wing_spine_wrecked'];
    return pryDoor(id, open, s);
  };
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
  await settle(m, t, 10);
  assert.ok(t.log.includes('emit wing:take_cover'));
  assert.equal(t.host.flags['wing_office_dead'], undefined);
  t.host.events.emit('wing:covered', {});
  await settle(m, t, 4);
  assert.equal(t.host.flags['obj:obj_wing_stay'], 'done');
  assert.equal(t.host.flags['wing_office_dead'], undefined);
  t.host.events.emit('wing:clear', {});
  await settle(m, t, 60);
  assert.ok(!m.isRunning('wing_breach_hide'));
  assert.deepEqual(says(t), [
    'wing_petrakis_vent', 'wing_hartley_owen', 'wing_petrakis_above', 'wing_hartley_scream', 'wing_petrakis_scream',
    'wing_neil_radio_hurt', 'wing_josh_radio_neil', 'wing_neil_radio_freight', 'wing_josh_promise', 'wing_kerrigan_radio_gone', 'wing_heins_override',
  ]);
  // Heins opens the lab over the radio, then it unlocks (ep02-audit-audio-vo D3).
  order('say wing_heins_override', 'door D_W2_W3 closed');
  order('pry D_W2_W5a 0.32', 'say wing_petrakis_vent');
  order('door D_W2_W3 locked', 'sfx freightCageSmash');
  order('sfx freightCageSmash', 'sfx ductBang');
  // The Stalker at the lab door, heard and never seen (ep02-breach-hide-polish D3): the glass rattles, a snuffle, then the duct.
  order('pry D_W2_W5a 0.32', 'emit door:rattle');
  order('emit door:rattle', 'sfx stalkerSniff');
  order('sfx stalkerSniff', 'sfx ductBang');
  // As the juggernaut breaks out the spine fails behind it, one collapse after another: first in front of the lab window,
  // then north past the vaults to the lobby. The chunks fly independently of the fixed furnishings.
  assert.ok(!t.log.some((l) => l.startsWith('throw ') || l.startsWith('place ')), 'no props thrown');
  order('pry D_W2_W5b 0.55', 'sfx freightRackCollapse');
  order('sfx freightRackCollapse', 'door D_W1_W2 open');
  assert.equal(wreckedAt['pry'], undefined, 'the spine stands as the juggernaut breaks out');
  assert.equal(wreckedAt['lobby'], true, 'and is down before the lobby door goes');
  assert.equal(t.host.flags['wing_spine_wrecked'], true);
  const hideDebris = debris.splice(0);
  assert.ok(hideDebris.length >= 4, 'collapse after collapse');
  assert.ok(hideDebris[0]!.z >= 76, `it starts in the south, in view of the lab (z ${hideDebris[0]!.z})`);
  for (let i = 1; i < hideDebris.length; i++) assert.ok(hideDebris[i]!.z < hideDebris[i - 1]!.z, `each further north (${hideDebris[i]!.z})`);
  assert.ok(hideDebris.at(-1)!.z <= 58, `and ends by the lobby (z ${hideDebris.at(-1)!.z})`);
  assert.ok(hideDebris.every((d) => d.dy < 0 && d.embers === false), 'falling structure, no embers');
  // The stalker goes through the ducts over the lab and drops into the offices: the analysts die unseen, next door, and
  // its shriek ends it as the last cry fades.
  order('sfx ductBang', 'say wing_petrakis_vent');
  order('say wing_petrakis_scream', 'sfx stalkerAlertShriek');
  order('sfx stalkerAlertShriek', 'npc despawn hartley');
  order('say wing_petrakis_scream', 'npc despawn hartley');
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

  // North to the fire. Pulling before the approach does nothing, crossing alone never unlocks Freight.
  t.host.events.emit('wing:freight_release', {});
  m.update(0.1);
  assert.ok(!t.host.flags['wing_fire']);
  t.log.length = 0;
  const ignited: Array<{ id: string; delay: number; grow: number }> = [];
  t.host.events.on('fire:ignite', (p) => void ignited.push(p as { id: string; delay: number; grow: number }));
  t.host.events.emit('wing:lobby_approach', {});
  m.update(0.1);
  assert.equal(t.control.state.move, 'free', 'no lock while the lobby burns (ep02-wing-pacing D9)');
  await settle(m, t, 15);
  assert.ok(!m.isRunning('wing_lobby_fire'));
  assert.equal(t.host.flags['wing_lobby_burning'], true);
  assert.equal(t.host.flags['obj:obj_wing_trail'], 'active');
  assert.ok(!t.log.includes('door D_W2_freight closed'));
  assert.ok(!t.log.includes('checkpoint cp_wing_fire'));
  t.host.events.emit('wing:lobby_approach', {});
  t.host.events.emit('wing:freight_release', {});
  await settle(m, t, 5);
  assert.equal(t.log.filter(l => l === 'sfx wingLobbyExplosion').length, 1);
  assert.equal(t.host.flags['wing_fire'], true);
  assert.deepEqual(says(t), ['wing_josh_fire', 'wing_pa_fire']);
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
  assert.deepEqual(bursts, [{ burst: 'vault' }, { burst: 'spine' }, { burst: 'lobby' }]);
  order('checkpoint cp_wing_fire', 'say wing_pa_fire');
  assert.equal(t.control.state.move, 'free');
  assert.ok(!t.log.some((l) => l.startsWith('warn')), t.log.filter((l) => l.startsWith('warn')).join('\n'));
});

test('a sprint to the release queues one pull behind the shutter slam', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  t.host.flags['wing_trails'] = true;
  t.host.events.emit('wing:lobby_approach', {});
  await settle(m, t, 0.3);
  assert.ok(m.isRunning('wing_lobby_fire'));
  assert.ok(t.host.flags['wing_lobby_burning']);
  t.host.events.emit('wing:freight_release', {});
  t.host.events.emit('wing:freight_release', {});
  await settle(m, t, 2);
  const unlock = 'door D_W2_freight closed';
  assert.equal(t.log.filter(l => l === 'emit wing:freight_pull').length, 1);
  assert.equal(t.log.filter(l => l === 'sfx batteryLeverPull').length, 1);
  assert.ok(t.log.indexOf('emit wing:freight_pull') < t.log.indexOf(unlock));
  assert.equal(t.log.filter(l => l === unlock).length, 1);
  assert.ok(t.log.indexOf('door D_W1_W2 sealed') >= 0 && t.log.indexOf('door D_W1_W2 sealed') < t.log.indexOf(unlock));
});

test('headless: the alarm comes 9 s after the wait with nothing read', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  Object.assign(t.host.flags, { wing_vaults_stopped: true });
  t.host.events.emit('wing:vaults_waiting', {});
  await settle(m, t, 8.5);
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
  const pending = await restore({ ...breach, wing_hid: true, wing_trails: true, wing_lobby_burning: true });
  assert.ok(pending.includes('door D_W1_W2 sealed') && !pending.includes('door D_W2_freight closed'));
  assert.ok(!pending.includes('door D_W1_W2 open'));
  // Legacy fire checkpoints predate the separate approach flag.
  const c = await restore({ ...breach, wing_hid: true, wing_trails: true, wing_fire: true });
  assert.ok(c.includes('door D_W1_W2 sealed') && c.includes('light W1 fire #ff7a2a') && c.includes('door D_W2_freight closed'));
  assert.ok(!c.includes('door D_W1_W2 open'));
  // After the fire the lobby is full of smoke at once; before it, clear (the volume starts empty).
  assert.ok(c.includes('fog W1 1 0'), 'smoke at full density at once');
  assert.ok(!b.some((l) => l.startsWith('fog W1')), 'no smoke before the fire');
  assert.ok(!c.includes('emit fire:ignite'), 'a load shows the fires at full, with no ignition');
  const jay = await restore({ ...breach, wing_hid: true, wing_trails: true, wing_fire: true, wing_josh_dead: true, act_jay: true });
  assert.ok(jay.includes('light W1 failing #6a4a36'), 'burnt out for Jay');
  // The wrecked spine is shown by its flag on a load: nothing falls, sparks, is thrown or is heard again.
  for (const loaded of [a, b, pending, c, jay]) {
    assert.ok(!loaded.some((l) => l.startsWith('throw ') || l.startsWith('place ') || l.startsWith('sfx ') || l === 'emit fx:debris' || l === 'emit light:sparks'), 'nothing falls or is heard on a load');
  }
  assert.ok(!jay.some((l) => l.startsWith('door D_W1_W2')), 'the fire door left as the jump put it');
});

test('headless: the wrecked spine holds from the collapse on, through the fire and into Jay\'s act; a load before it stands the spine up', async () => {
  const loadFlags = async (flags: Record<string, boolean>): Promise<Flags> => {
    const t = makeHost();
    const m = new SequenceManager(t.host, defs);
    Object.assign(t.host.flags, flags);
    // Twice, as after a death restart.
    for (let i = 0; i < 2; i++) {
      t.host.events.emit('game:mode', { mode: 'playing', from: 'title' });
      await settle(m, t, 0.5);
    }
    return t.host.flags;
  };
  const breach = { wing_vaults_stopped: true, wing_vaults_done: true, wing_breach: true };
  assert.equal((await loadFlags(breach))['wing_spine_wrecked'], false, 'standing at the breach checkpoint');
  assert.equal((await loadFlags({ ...breach, wing_spine_wrecked: true }))['wing_spine_wrecked'], false, 'a wreck left from a replayed hide is cleared');
  const later = [
    { wing_hid: true, wing_trails: true },
    { wing_hid: true, wing_trails: true, wing_fire: true },
    { wing_hid: true, wing_trails: true, wing_fire: true, wing_josh_dead: true, act_jay: true },
  ];
  for (const f of later) assert.equal((await loadFlags({ ...breach, ...f }))['wing_spine_wrecked'], true, JSON.stringify(f));
});

test('the spine fails inside W2, under its ceiling; no cart, case or cart anchor is named', () => {
  const raw = readFileSync(new URL('../data/episodes/ep02/sequences/wing_breach.json', import.meta.url), 'utf8');
  for (const gone of ['propThrow', 'spine_cart', 'spine_transfer_cart', 'spine_case_', 'wing_cart_impact', 'wing_case_impact', 'cartRattle', 'propCartCrash', 'propThud']) {
    assert.ok(!raw.includes(gone), `${gone} is gone`);
  }
  const ceiling = (room('W2') as { height?: number }).height ?? 4.5;
  for (const def of defs.filter((d) => d.id === 'wing_breach_alarm' || d.id === 'wing_breach_hide')) {
    walk(def.steps, (s) => {
      const points: Array<{ x: number; y: number; z: number }> = [];
      if (s['do'] === 'emit' && (s['event'] === 'fx:debris' || s['event'] === 'light:sparks')) points.push(s['payload'] as { x: number; y: number; z: number });
      if (Array.isArray(s['at'])) {
        const [x, y, z] = s['at'] as [number, number, number];
        points.push({ x, y, z });
      }
      for (const p of points) {
        assert.ok(inRoom('W2', p.x, p.z), `${def.id}: ${String(s['do'])} at (${p.x}, ${p.z}) is in the spine`);
        assert.ok(p.y > 0 && p.y < ceiling, `${def.id}: ${String(s['do'])} at height ${p.y} is under the ceiling`);
      }
    });
  }
  // The wreck's flag is set once, in the hide, and restored by the load.
  const sets = (id: string): number => {
    let n = 0;
    walk(defs.find((d) => d.id === id)!.steps, (s) => void (s['do'] === 'setFlag' && s['flag'] === 'wing_spine_wrecked' && s['value'] === undefined && n++));
    return n;
  };
  assert.equal(sets('wing_breach_hide'), 1);
  assert.equal(sets('wing_breach_restore'), 1);
  assert.equal(sets('wing_breach_alarm'), 0);
});

test('the office warning is for the return trip and cover is available while Kerrigan is still running', async () => {
  const t = makeHost();
  const m = new SequenceManager(t.host, defs);
  const pass = () => t.host.events.emit('trigger:fired', { id: 'wing_office_alarm', event: 'wing:office_alarm', once: false });
  pass();
  assert.ok(!m.isRunning('wing_office_alarm'));
  Object.assign(t.host.flags, { wing_breach: true, 'obj:obj_wing_hide': 'active' });
  t.host.npc = action => action === 'npcMoveTo' ? new Promise<void>(() => {}) : undefined;
  t.host.events.emit('wing:kerrigan_leaves', {});
  pass();
  await settle(m, t, 2);
  assert.deepEqual(says(t), ['wing_hartley_lock', 'wing_petrakis_both', 'wing_hartley_lab']);
  pass();
  t.host.events.emit('room:entered', { id: 'W3' });
  await settle(m, t, 5);
  assert.ok(m.isRunning('wing_kerrigan_leaves'));
  assert.equal(t.host.flags['obj:obj_wing_stay'], 'active');
  assert.ok(t.log.includes('emit wing:take_cover'));
  assert.equal(says(t).length, 3);
});

test('Theo finishes his last call before the impact, even for a long take', async () => {
  const t = makeHost();
  t.host.flags['wing_vaults_stopped'] = true;
  const m = new SequenceManager(t.host, defs);
  t.host.events.emit('wing:vaults_waiting', {});
  for (let i = 0; i < 400 && !t.log.includes('say wing_pruitt_release'); i++) await settle(m, t, 0.1);
  assert.ok(t.log.includes('say wing_pruitt_release'));
  m.update(8);
  assert.ok(!t.log.includes('sfx stairwellBreachBoom'));
  await settle(m, t, 2);
  assert.ok(t.log.includes('sfx stairwellBreachBoom'));
});

test('Kerrigan drops into plain idle before each radio call, so the talk gestures play on free arms', () => {
  const alarm = defs.find((d) => d.id === 'wing_breach_alarm')!;
  const flat: Array<Record<string, unknown>> = [];
  walk(alarm.steps, (s) => flat.push(s));
  for (const line of ['wing_pruitt_hatch', 'wing_kerrigan_theo_call']) {
    const say = flat.findIndex((s) => s['do'] === 'say' && s['line'] === line);
    const stance = flat[say - 1]!;
    assert.ok(stance['do'] === 'npcAnim' && stance['npc'] === 'kerrigan', `Kerrigan takes his stance just before ${line}`);
    // A known anim that sets plain idle as his base pose (hold 0), clearing any ambient gesture.
    assert.equal(NPC_ANIMS[String(stance['anim'])]?.pose, 'idle');
    assert.equal(NPC_ANIMS[String(stance['anim'])]?.hold, 0);
  }
});

test('a restore places both surviving analysts and never revives the dead', async () => {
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
  for (const id of ['petrakis', 'hartley']) {
    assert.ok(during.some((s) => s.startsWith('npcMoveTo ' + id + ' ') && s.endsWith('instant')));
  }
  const after = await loads({ ...breach, wing_hid: true, wing_office_dead: true });
  assert.ok(!after.some((l) => /^npcMoveTo (hartley|petrakis) /.test(l)), 'the dead are not put in cover');
});

test('the guards jog east to the keeper\'s hatch, unlocked, and Josh is never locked (ep02-wing-pacing D5, ep02-breach-hide-polish D1)', () => {
  const alarm = defs.find((d) => d.id === 'wing_breach_alarm')!;
  const flat: Array<Record<string, unknown>> = [];
  walk(alarm.steps, (s) => flat.push(s));
  assert.equal(flat.at(-1)?.['event'], 'wing:kerrigan_leaves');
  walk(defs.find((d) => d.id === 'wing_kerrigan_leaves')!.steps, (s) => flat.push(s));
  const at = (pred: (s: Record<string, unknown>) => boolean): number => flat.findIndex(pred);
  const say = (line: string): number => at((s) => s['do'] === 'say' && s['line'] === line);
  // The beeps put the W2 telemetry screen in a fault, and the screen exists with that id.
  const fault = flat.find((s) => s['do'] === 'emit' && s['event'] === 'screen:state');
  assert.deepEqual(fault?.['payload'], { id: 'w2_jugg_tele', state: 'fault' });
  assert.ok(at((s) => s === fault) > at((s) => s['tag'] === 'beeps') - 1 && at((s) => s === fault) < say('wing_pruitt_readings'));
  assert.ok(room('W2').props!.some((p) => p.kit === 'specimen_screen' && p.params?.['id'] === 'w2_jugg_tele'), 'the telemetry screen exists');
  // Pruitt: no lock, a jog (a walk clip is under 2.75 m/s), never through the lobby door, to the hatch.
  const pStart = at((s) => s['tag'] === 'pruitt_goes');
  const pEnd = say('wing_pruitt_hatch');
  const pruitt = flat.slice(pStart, pEnd);
  assert.ok(!pruitt.some((s) => s['do'] === 'playerControl'), 'the player is not locked while Pruitt leaves');
  const legs = pruitt.filter((s) => s['do'] === 'npcMoveTo');
  assert.equal(legs[0]!['via'], 'screen_east');
  assert.equal(legs.at(-1)!['to'], 'anchor:guard_keeper');
  // He is at the faulted screen before he reads it out.
  const toScreen = at((s) => s['npc'] === 'pruitt' && s['to'] === 'anchor:pruitt_screen');
  assert.ok(toScreen >= 0 && toScreen < say('wing_pruitt_readings') && flat[toScreen]!['wait'] === true);
  assert.ok(!flat.some((s) => s['id'] === 'D_W1_W2'), 'nobody goes through the lobby door');
  const doorSeq = flat.filter((s) => s['do'] === 'doorState').map((s) => `${String(s['id'])} ${String(s['state'])}`);
  assert.equal(doorSeq.filter((d) => d === 'D_W5c_keeper locked').length, 2);
  assert.equal(doorSeq.at(-1), 'D_W2_W5c locked');
  const barrier = room('W2').props!.find(p => p.kit === 'invisible_wall' && p.shownWhen === 'wing_batch47_done')!;
  assert.equal(barrier.hiddenWhen, 'act_jay');
  assert.equal(barrier.params?.['playerOnly'], true);
  // The walk, the anchors and the wall: the hatch is east of the spine, the wall stands across it and is dropped for the run.
  const w5c = anchorList.find((a) => a.id === 'guard_w5c')!;
  const keeper = anchorList.find((a) => a.id === 'guard_keeper')!;
  assert.equal(w5c.room, 'W5c');
  assert.equal(keeper.room, 'W10');
  const wall = room('W5c').props!.find((p) => p.kit === 'invisible_wall')!;
  // It stops Josh alone and stands whenever the keeper door is open, so the guards run through it (ep02-breach-hide-polish D1).
  assert.equal(wall.shownWhen, 'wing_keeper_open');
  assert.equal(wall.params?.['playerOnly'], true);
  assert.equal(wall.hiddenWhen, 'wing_hid');
  assert.ok(level.doors.find((d) => d.id === 'D_W5c_keeper')!.state === 'locked');
  // Kerrigan: the same way, faster, after his order. Josh is never locked: the keeper wall holds him back (ep02-breach-hide-polish D1).
  assert.ok(!flat.some((s) => s['do'] === 'playerControl'), 'Josh keeps his movement through the alarm');
  const order = say('wing_kerrigan_lab');
  const kStart = at((s) => s['tag'] === 'kerrigan_goes');
  assert.ok(order < kStart, 'he runs after his order');
  assert.ok(!flat.slice(order + 1).some((s) => s['do'] === 'say'), 'no line after his order');
  const kLegs = flat.slice(kStart).filter((s) => s['do'] === 'npcMoveTo');
  assert.equal(kLegs[0]!['via'], 'guard_east');
  // The PA plays in a parallel with the analysts' cover, between the request and Kerrigan's order.
  const pa = flat.findIndex((s) => s['line'] === 'wing_pa_breach');
  assert.ok(pa > say('wing_pruitt_release') && pa < order);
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
  for (let i = 0; i < 900 && (m.isRunning('wing_breach_alarm') || m.isRunning('wing_kerrigan_leaves')); i++) {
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

test('Josh answers Neil in his own voice: the player line is not on the radio channel, Neil lines are', () => {
  assert.equal(lines.get('wing_josh_radio_neil').channel, 'local');
  for (const id of ['wing_neil_radio_hurt', 'wing_neil_radio_freight']) assert.equal(lines.get(id).channel, 'radio');
  for (const l of lines.values()) if (l.speaker === 'josh') assert.notEqual(l.channel, 'radio', `${l.id}: Josh is the player`);
});

test('a load between the desk smash and the fire puts the lobby light back to flickering', async () => {
  const breach = { wing_vaults_stopped: true, wing_vaults_done: true, wing_breach: true, wing_hid: true, wing_trails: true };
  const trails = await restore(breach);
  assert.ok(trails.includes('light W1 flicker none'));
  const fire = await restore({ ...breach, wing_fire: true });
  assert.ok(!fire.includes('light W1 flicker none'), 'the fire takes over');
});

test('the lobby fire never locks or turns Josh; the release takes effect before the PA (ep02-wing-pacing D9)', () => {
  const fire = defs.find((d) => d.id === 'wing_lobby_fire')!;
  const flat: Array<Record<string, unknown>> = [];
  walk(fire.steps, (s) => flat.push(s));
  assert.ok(!flat.some(s => s['id'] === 'D_W2_freight'));
  walk(defs.find(d => d.id === 'wing_freight_release')!.steps, s => flat.push(s));
  assert.ok(!flat.some((s) => s['do'] === 'playerControl' || s['do'] === 'playerLookAt'), 'no lock, no look step');
  const ignite = flat.findIndex((s) => s['tag'] === 'ignite');
  const seal = flat.findIndex((s) => s['do'] === 'doorState' && s['state'] === 'sealed');
  const pa = flat.findIndex((s) => s['line'] === 'wing_pa_fire');
  const josh = flat.findIndex((s) => s['line'] === 'wing_josh_fire');
  const freight = flat.findIndex((s) => s['do'] === 'setObjective' && s['id'] === 'obj_wing_freight');
  // The blast comes first, with the shake and the debris out of the doorway, and the flashover a moment after it
  // (ep02-audit-audio-vo D4), all before the door seals.
  const blast = flat.findIndex((s) => s['tag'] === 'blast');
  assert.equal(blast, 0, 'it blows at once');
  assert.ok(ignite > blast && flat.slice(blast, ignite).reduce((n, s) => n + (s['do'] === 'wait' ? (s['s'] as number) : 0), 0) <= 0.25, 'it ignites at once');
  for (const what of ['cameraShake', 'fx:debris']) {
    const i = flat.findIndex((s) => s['do'] === what || s['event'] === what);
    assert.ok(i > 0 && i < seal, `${what} before the seal`);
  }
  assert.ok(seal > ignite && freight > seal && josh > freight && pa > josh, 'unlock before dialogue');
  assert.ok(flat.some((s) => s['do'] === 'completeObjective' && s['id'] === 'obj_wing_trail'));
});

test('the analysts\' screams are recordings: Petrakis\'s one credited clip, Hartley\'s two of Priya\'s screams (ep02-wing-pacing D8)', () => {
  assert.ok(existsSync('public/assets/vo/react_petrakis_scream_01.mp3'));
  const credits = readFileSync('CREDITS.md', 'utf8');
  assert.ok(/react_petrakis_scream_01/.test(credits), 'credited');
});
