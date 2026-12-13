/**
 * The R10 door-pry ambush and the elite's escape into the ducts (openspec ep01-playthrough-audit D10, D12; blade-creature
 * "It shrieks while it lives", flooded-tunnel "The maimed elite escapes into the vents"): the blade voice is on for the pry
 * and nowhere else, the elite is despawned out of Jay's sight at the end, and a trail of duct sounds follows it away.
 * Played headless on a minimal host, like intro.test.ts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { isParallel } from './actions.ts';
import type { SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags, SequenceDef, Step } from './types.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { contentFiles } from '../data/contentFolders.ts';

const files: Record<string, unknown> = {};
for (const f of contentFiles('sequences')) files[f.name] = JSON.parse(readFileSync(f.url, 'utf8'));
const all = validateSequences(files);
const tunnel = all.filter((d) => d.id === 'r10_ambush' || d.id === 'r10_vent_escape');
const ELITE = 'r09_flood_shambler';

const level = readLevel('slice01') as { rooms: Array<{ id: string; anchors?: Array<{ id: string; pos: [number, number, number] }> }> };
const anchors = new Map<string, { x: number; y: number; z: number }>();
for (const room of level.rooms) for (const a of room.anchors ?? []) anchors.set(`anchor:${a.id}`, { x: a.pos[0], y: a.pos[1], z: a.pos[2] });

function walkSteps(steps: Step[], visit: (s: Record<string, unknown>) => void): void {
  for (const step of steps) {
    if (isParallel(step)) walkSteps(step.parallel, visit);
    else {
      visit(step);
      for (const key of ['steps', 'then', 'else']) {
        const inner = (step as Record<string, unknown>)[key];
        if (Array.isArray(inner)) walkSteps(inner as Step[], visit);
      }
    }
  }
}

function makeHost() {
  const log: string[] = [];
  const sfx: Array<{ id: string; at: string; gain: number; t: number }> = [];
  const voice: Array<{ on: boolean; t: number }> = [];
  const control = new ControlStack();
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const flags = new Proxy({} as Flags, {
    set(target, key, value) {
      if (key === 'blade_voice') voice.push({ on: value === true, t: clock.t });
      (target as Record<string | symbol, unknown>)[key] = value;
      return true;
    },
  });
  const clock = { t: 0 };
  const refs = new Map<object, string>();
  const host: SequenceHost = {
    events: {
      on(name, fn) {
        const set = handlers.get(name) ?? new Set();
        handlers.set(name, set);
        set.add(fn);
        return () => set.delete(fn);
      },
      emit(name, payload) {
        log.push(`event ${name}`);
        for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
      },
    },
    flags,
    resolve: (ref) => {
      const at = typeof ref === 'string' ? (anchors.get(ref) ?? { x: 0, y: 0, z: 0 }) : { x: 0, y: 0, z: 0 };
      refs.set(at, String(ref));
      return at;
    },
    warn: (m) => void log.push(`warn ${m}`),
    pushControl: (over, owner) => {
      const release = control.push(over, owner);
      return () => {
        release();
        log.push('control released');
      };
    },
    lookAt: () => undefined,
    clampLook: () => undefined,
    frame: () => undefined,
    walkTo: () => Promise.resolve(),
    placePlayer: () => undefined,
    fade: () => undefined,
    cameraShake: () => undefined,
    score: () => undefined,
    sfx: (id, at, opts) => void sfx.push({ id, at: at ? (refs.get(at) ?? '') : '', gain: opts?.gain ?? 1, t: clock.t }),
    say: (line) => (log.push(`say ${line}`), { done: Promise.resolve() }),
    markLinePlayed: (line) => void log.push(`played ${line}`),
    stopSpeech: () => undefined,
    checkpoint: (id) => void log.push(`checkpoint ${id}`),
    setDoor: () => true,
    pryDoor: () => true,
    npc: (action, step) => {
      const who = String(step['npc']);
      if (action === 'npcAnim') log.push(`pose ${who} ${String(step['anim'])}`);
      log.push(`npc ${action} ${who}${action === 'npcMoveTo' ? ` ${String(step['to'])}${step['whenUnseen'] ? ' whenUnseen' : ''}` : ''}${action === 'spawn' ? ` ${String(step['at'])}` : ''}`);
      return Promise.resolve();
    },
  };
  return { host, log, sfx, voice, clock, flags };
}

async function run(m: SequenceManager, clock: { t: number }, ids: string[], seconds: number, until?: () => boolean): Promise<void> {
  for (let i = 0; i < seconds * 60; i++) {
    if (until?.()) return;
    clock.t += 1 / 60;
    m.update(1 / 60);
    await Promise.resolve();
    if (!ids.some((id) => m.isRunning(id))) return;
  }
}

test('the ambush despawns the elite out of sight, turns the voice off first, and sends the vent trail', async () => {
  const { host, log, voice, clock, flags } = makeHost();
  const m = new SequenceManager(host, tunnel);
  m.start('r10_ambush');
  await run(m, clock, ['r10_ambush'], 60);
  assert.equal(m.isRunning('r10_ambush'), false, 'the ambush ends');
  const spawn = log.findIndex((e) => e.startsWith(`npc spawn ${ELITE}`));
  const away = log.findIndex((e) => e === `npc npcMoveTo ${ELITE} anchor:r09_vent_exit whenUnseen`);
  const despawn = log.lastIndexOf(`npc despawn ${ELITE}`);
  const vented = log.indexOf('event r10:elite_vented');
  assert.ok(spawn >= 0 && away > spawn && despawn > away && vented > despawn, `spawn, move off-stage unseen, despawn, vented: ${[spawn, away, despawn, vented]}`);
  assert.ok(log.some((e) => e === `npc npcMoveTo ${ELITE} anchor:r09_escape`), 'it walks off to the escape spot first');
  // It never reappears after the despawn.
  assert.ok(!log.slice(despawn + 1).some((e) => e.startsWith(`npc spawn ${ELITE}`)));
  assert.deepEqual(voice.map((v) => v.on), [true, false], 'the voice goes on once and off once');
  assert.equal(flags['blade_voice'], false);
  assert.ok(voice[1]!.t >= voice[0]!.t + 3, `it shrieks through the pry (${(voice[1]!.t - voice[0]!.t).toFixed(1)} s)`);
  // The trail starts at once as its own sequence, and the ambush itself did not wait for it.
  assert.equal(m.isRunning('r10_vent_escape'), true);
  assert.ok(log.indexOf('event r10:elite_vented') > despawn);
});

test('Okafor drops his ambush stance before Jay can open the power bay', async () => {
  const { host, log, clock } = makeHost();
  const m = new SequenceManager(host, tunnel);
  m.start('r10_ambush');
  await run(m, clock, ['r10_ambush'], 60);
  // Clearing the target alone leaves the watch pose in place. Overlapping scenes skip the director's automatic release.
  const clear = log.lastIndexOf('event squad:aim');
  const rest = log.lastIndexOf('pose okafor idle');
  const release = log.indexOf('control released', clear);
  assert.ok(clear >= 0 && rest > clear && rest < release, 'reset after tracking ends and before control returns');
});

test('the voice is on during the pry and off again when the ambush ends, also when it is skipped or stopped', async () => {
  // On during the pry.
  {
    const { host, voice, clock, flags } = makeHost();
    const m = new SequenceManager(host, tunnel);
    m.start('r10_ambush');
    await run(m, clock, ['r10_ambush'], 60, () => voice.length > 0);
    assert.equal(flags['blade_voice'], true, 'on once the elite is spawned');
    await run(m, clock, ['r10_ambush'], 3);
    assert.equal(flags['blade_voice'], true, 'still on in the middle of the pry');
  }
  // Skipped mid-pry (the ambush is not player-skippable, so make a skippable copy as a scene jump or skip would run it).
  {
    const { host, voice, clock, flags } = makeHost();
    const copy: SequenceDef[] = tunnel.map((d) => (d.id === 'r10_ambush' ? { ...d, skippable: true } : d));
    const m = new SequenceManager(host, copy);
    m.start('r10_ambush');
    await run(m, clock, ['r10_ambush'], 60, () => voice.length > 0);
    await run(m, clock, ['r10_ambush'], 3);
    assert.equal(flags['blade_voice'], true);
    assert.equal(m.skip(), true);
    assert.equal(m.isRunning('r10_ambush'), false);
    assert.equal(flags['blade_voice'], false, 'a skip lands on voice off');
  }
  // Stopped mid-pry (death, quit to title, a load): the voice flag lives in the game flags, which the checkpoint or save
  // being restored replaces, and no step of the ambush takes a checkpoint, so nothing can save it as true.
  {
    const { host, voice, clock, flags } = makeHost();
    const m = new SequenceManager(host, tunnel);
    m.start('r10_ambush');
    await run(m, clock, ['r10_ambush'], 60, () => voice.length > 0);
    m.cancel('r10_ambush');
    assert.equal(m.isRunning('r10_ambush'), false);
    flags['blade_voice'] = false; // what restoring the checkpoint's flags does
    const ambush = tunnel.find((d) => d.id === 'r10_ambush')!;
    let from = -1;
    const saves: number[] = [];
    let i = 0;
    walkSteps(ambush.steps, (s) => {
      if (s['do'] === 'setFlag' && s['flag'] === 'blade_voice' && s['value'] === true) from = i;
      if (s['do'] === 'setFlag' && s['flag'] === 'blade_voice' && s['value'] === false) from = -1;
      if (s['do'] === 'checkpoint' && from >= 0) saves.push(i);
      i++;
    });
    assert.deepEqual(saves, [], 'no checkpoint is taken while the voice is on');
    assert.equal(from, -1, 'the voice is off again by the last step');
  }
});

test('only r10_ambush turns the blade voice on, and it turns it off later in the same sequence', async () => {
  const setters: string[] = [];
  for (const def of all) {
    let on = false;
    let off = false;
    walkSteps(def.steps, (s) => {
      if (s['do'] !== 'setFlag' || s['flag'] !== 'blade_voice') return;
      if (s['value'] === true) {
        setters.push(def.id);
        on = true;
        off = false;
      } else if (on) off = true;
    });
    if (on) assert.ok(off, `${def.id} turns the voice off again after turning it on`);
  }
  assert.deepEqual(setters, ['r10_ambush']);
});

test('no sequence triggered by a mode change spawns the elite, so a load never brings it back', async () => {
  for (const def of all) {
    if (def.trigger?.event !== 'game:mode') continue;
    walkSteps(def.steps, (s) => {
      assert.ok(!(s['do'] === 'spawn' && s['npc'] === ELITE), `${def.id} spawns ${ELITE}`);
    });
  }
  // Only the valve scene and the ambush ever spawn it, and the ambush ends with its despawn.
  const spawners = all.filter((d) => {
    let spawns = false;
    walkSteps(d.steps, (s) => (spawns ||= s['do'] === 'spawn' && s['npc'] === ELITE));
    return spawns;
  });
  assert.deepEqual(spawners.map((d) => d.id).sort(), ['r10_ambush', 'valve_turn']);
});

test('the vent trail alternates duct bangs and scrabbling along the ducts, away from the door, and fades', async () => {
  const { host, sfx, clock } = makeHost();
  const m = new SequenceManager(host, tunnel);
  host.events.emit('r10:elite_vented', {});
  assert.equal(m.isRunning('r10_vent_escape'), true, 'the event starts it');
  await run(m, clock, ['r10_vent_escape'], 20);
  assert.equal(m.isRunning('r10_vent_escape'), false);
  assert.ok(sfx.some((s) => s.id === 'ductBang'), 'duct bangs');
  assert.ok(sfx.some((s) => s.id === 'ventCrawl'), 'scrabbling');
  assert.ok(sfx.at(-1)!.t <= 6 + 1e-6, `it lasts ${sfx.at(-1)!.t.toFixed(1)} s`);
  // East to west: each sound is at or past the one before, and the gain only falls.
  const xs = sfx.map((s) => anchors.get(s.at)!.x);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i]! <= xs[i - 1]!, `moving west at ${i}`);
  const door = anchors.get('anchor:r09_flood_door')!;
  assert.ok(door.x - xs[0]! < 4, 'it starts near the R09-R10 door');
  assert.ok(xs[0]! - xs.at(-1)! > 10, 'and ends far down the tunnel');
  for (let i = 1; i < sfx.length; i++) assert.ok(sfx[i]!.gain <= sfx[i - 1]!.gain, `the gain falls at ${i}`);
  // The ducts run at ceiling height, well above the sump floor.
  for (const s of sfx) assert.ok(anchors.get(s.at)!.y >= 2, `${s.at} is at ceiling height`);
});

test('the vent trail plays once, however often the event comes', async () => {
  const { host, sfx, clock } = makeHost();
  const m = new SequenceManager(host, tunnel);
  host.events.emit('r10:elite_vented', {});
  await run(m, clock, ['r10_vent_escape'], 20);
  const n = sfx.length;
  host.events.emit('r10:elite_vented', {});
  await run(m, clock, ['r10_vent_escape'], 20);
  assert.equal(sfx.length, n);
});
