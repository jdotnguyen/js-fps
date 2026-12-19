/**
 * ADR-0023 / morning-briefing spec (data/episodes/ep01/sequences/briefing_gallery.json):
 * valid, every line exists and is story priority, runs free-roam without locking control,
 * never locks D_R02_R03 and leaves it closed at the end, activates the
 * three rounds live on brief_heins_05, and skipping lands in the same end state.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import type { SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags, SequenceDef } from './types.ts';

const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const [briefing] = validateSequences({ 'briefing_gallery.json': json('../data/episodes/ep01/sequences/briefing_gallery.json') }) as [SequenceDef];

function makeHost(opts: { playerInR03?: boolean } = {}) {
  const log: string[] = [];
  const looking = new Map<string, unknown>();
  const control = new ControlStack();
  const inside = { player: opts.playerInR03 ?? true, giles: false, okafor: false };
  const doors: Record<string, string> = { D_R02_R03: 'closed' };
  const host: SequenceHost = {
    events: { on: () => () => undefined, emit: (name) => void log.push(`event ${name}`) },
    flags: { 'obj:obj_briefing': 'active' } as Flags,
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => log.push(`warn ${m}`),
    pushControl: (over, owner) => control.push(over, owner),
    frame: (at) => log.push(at ? 'frame' : 'unframe'),
    walkTo: () => Promise.resolve(),
    placePlayer: () => log.push('place'),
    setDoor: (id, state) => {
      doors[id] = state;
      log.push(`door ${id} ${state}`);
      return true;
    },
    inRoom: (who) => inside[who],
    squadCatchUpIn: (room) => {
      log.push(`catchUpIn ${room}`);
      inside.giles = true;
      inside.okafor = true;
      return ['engineer', 'medic'];
    },
    squadPlaceIn: (room) => {
      log.push(`placeIn ${room}`);
      inside.giles = true;
      inside.okafor = true;
      return ['engineer', 'medic'];
    },
    sfx: () => undefined,
    say: (line) => {
      log.push(`say ${line}`);
      return { done: Promise.resolve() };
    },
    markLinePlayed: (line) => log.push(`played ${line}`),
    stopSpeech: () => log.push('stopSpeech'),
    checkpoint: (id) => log.push(`checkpoint ${id}`),
    npc: (action, step) => {
      const id = String(step['npc'] ?? '');
      log.push(`npc ${action} ${id}`);
      if (action === 'npcLookAt') {
        if (step['target'] === 'none') looking.delete(id);
        else looking.set(id, step['target']);
      }
    },
  };
  return { host, log, control, doors, looking };
}

function assertEnd(host: SequenceHost, log: string[], control: ControlStack, doors: Record<string, string>): void {
  assert.equal(host.flags['obj:obj_briefing'], 'done', 'obj_briefing completed');
  for (const id of ['round_hydro', 'round_dive', 'round_admin']) assert.equal(host.flags[`obj:${id}`], 'active', id);
  assert.equal(host.flags['briefingSeen'], true);
  assert.equal(control.state.move, 'free');
  assert.equal(doors['D_R02_R03'], 'closed', 'gallery door closed (never locked) at end');
  assert.ok(!log.includes('door D_R02_R03 locked'), 'the briefing never locks the gallery door');
  assert.equal(log.filter((e) => e === 'checkpoint cp_briefing').length, 1);
  assert.ok(!log.some((e) => e.startsWith('warn')), log.filter((e) => e.startsWith('warn')).join('\n'));
}

test('the briefing never locks the gallery door D_R02_R03, whether Jay is inside or has stepped out', async () => {
  const { host, log, control, doors, looking } = makeHost({ playerInR03: false });
  const m = new SequenceManager(host, [briefing]);
  m.start('briefing_gallery');
  for (let i = 0; i < 60 * 300 && m.running().length > 0; i++) {
    m.update(1 / 60);
    if (i % 4 === 0) await Promise.resolve();
  }
  assertEnd(host, log, control, doors);
  assert.equal(looking.size, 0, 'walking out leaves no scripted looks after dismissal');
  assert.ok(!log.includes('door D_R02_R03 locked'), 'never locks the gallery door');
});

test('skipping during a live exchange releases scripted looks before the checkpoint', async () => {
  const { host, log, control, doors, looking } = makeHost();
  const m = new SequenceManager(host, [briefing]);
  const checkpoint = host.checkpoint!;
  let pending: string[] | undefined;
  host.checkpoint = (id, label) => {
    pending = [...looking.keys()];
    checkpoint(id, label);
  };
  m.start('briefing_gallery');
  for (let frame = 0; !looking.size && frame < 600; frame++) {
    m.update(1 / 60);
    await Promise.resolve();
  }
  assert.ok(looking.size, 'skip while a gaze target is active');
  assert.equal(m.skip(), true);
  assert.deepEqual(pending, [], 'no temporary gaze survives into the rounds');
  assertEnd(host, log, control, doors);
});

test('skipping the briefing lands in the same end state with D_R02_R03 closed', () => {
  const { host, log, control, doors } = makeHost();
  const m = new SequenceManager(host, [briefing]);
  m.start('briefing_gallery');
  for (let i = 0; i < 90; i++) m.update(1 / 60);
  assert.equal(m.skip(), true);
  assertEnd(host, log, control, doors);
  assert.ok(log.includes('played brief_heins_08'), 'late lines are marked played');
});
