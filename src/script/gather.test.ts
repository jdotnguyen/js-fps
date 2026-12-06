import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags } from './types.ts';

// scene-gathering and squad-tasks specs: the `gatherIn` and `squadRegroup` steps.

type Who = 'player' | 'giles' | 'okafor';

function setup(steps: unknown[], skippable = false) {
  const inside: Record<Who, boolean> = { player: true, giles: false, okafor: false };
  const log: string[] = [];
  const handlers = new Map<string, Set<(p: unknown) => void>>();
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
    setDoor: (id, state) => {
      log.push(`door ${id} ${state}`);
      return true;
    },
    inRoom: (who, room) => {
      assert.equal(room, 'R03');
      return inside[who];
    },
    squadPlaceIn: (room) => {
      log.push(`placeIn ${room}`);
      const moved = (['giles', 'okafor'] as const).filter((w) => !inside[w]);
      for (const w of moved) inside[w] = true;
      return [...moved];
    },
    squadRegroup: (distance) => {
      log.push(`regroup ${distance ?? 'default'}`);
      return [];
    },
    squadCatchUpIn: (room, entry) => {
      log.push(`catchUpIn ${room}${entry ? ' at' : ''}`);
      const moved = (['giles', 'okafor'] as const).filter((w) => !inside[w]);
      for (const w of moved) inside[w] = true;
      return [...moved];
    },
  };
  const defs = validateSequences({ 'test.json': [{ id: 'scene', ...(skippable ? { skippable: true } : {}), steps }] });
  const m = new SequenceManager(host, defs);
  const tick = (s: number): void => {
    for (let t = 0; t < s; t += 0.1) m.update(0.1);
  };
  return { m, inside, log, tick };
}

const SEAL = [
  { do: 'gatherIn', room: 'R03' },
  { do: 'doorState', id: 'D_R02_R03', state: 'sealed' },
];

test('gatherIn holds the seal until both squadmates walk in', () => {
  const { m, inside, log, tick } = setup(SEAL);
  m.start('scene');
  tick(3);
  assert.ok(!log.includes('door D_R02_R03 sealed'), 'squad still outside');
  inside.giles = true;
  tick(1);
  assert.ok(!log.includes('door D_R02_R03 sealed'), 'Okafor still outside');
  inside.okafor = true;
  tick(0.3);
  assert.ok(log.includes('door D_R02_R03 sealed'));
  assert.ok(!log.includes('placeIn R03'), 'nobody needed placing');
});

test('after the timeout stragglers are placed inside and the door seals', () => {
  const { m, log, tick } = setup([{ do: 'gatherIn', room: 'R03', timeout: 2 }, SEAL[1]]);
  m.start('scene');
  tick(1.5);
  assert.ok(!log.includes('placeIn R03'));
  tick(1);
  assert.ok(log.includes('placeIn R03'));
  tick(0.3);
  assert.ok(log.includes('door D_R02_R03 sealed'));
});

test('the door does not seal while Jay is outside, timeout or not', () => {
  const { m, inside, log, tick } = setup(SEAL);
  inside.player = false;
  inside.giles = true;
  inside.okafor = true;
  m.start('scene');
  tick(20);
  assert.ok(!log.includes('door D_R02_R03 sealed'), 'waits for Jay with no timeout');
  inside.player = true;
  tick(0.3);
  assert.ok(log.includes('door D_R02_R03 sealed'));
});

test('skipping a gather places the squad inside', () => {
  const { m, log, tick } = setup(SEAL, true);
  m.start('scene');
  tick(0.5);
  m.skip();
  tick(0.3);
  assert.ok(log.includes('placeIn R03'));
  assert.ok(log.includes('door D_R02_R03 sealed'));
  assert.ok(!m.isRunning('scene'));
});

test('squadRegroup asks the host to regroup and goes straight on', () => {
  const { m, log, tick } = setup([{ do: 'squadRegroup' }, { do: 'squadRegroup', distance: 20 }, SEAL[1]]);
  m.start('scene');
  tick(0.2);
  assert.deepEqual(log, ['regroup default', 'regroup 20', 'door D_R02_R03 sealed']);
});

test('squadCatchUpIn brings outside squadmates in without blocking, and doorState ifAllIn skips locking when someone is outside', () => {
  // Player stepped out: door does not lock.
  const out = setup([{ do: 'doorState', id: 'D_R02_R03', state: 'locked', ifAllIn: 'R03' }]);
  out.inside.player = false;
  out.inside.giles = true;
  out.inside.okafor = true;
  out.m.start('scene');
  out.tick(0.2);
  assert.ok(!out.log.includes('door D_R02_R03 locked'), 'does not lock Jay out');

  // Squadmate still outside (e.g. visible walking in): door does not lock.
  const squadOut = setup([{ do: 'doorState', id: 'D_R02_R03', state: 'locked', ifAllIn: 'R03' }]);
  squadOut.inside.player = true;
  squadOut.inside.giles = false;
  squadOut.inside.okafor = true;
  squadOut.m.start('scene');
  squadOut.tick(0.2);
  assert.ok(!squadOut.log.includes('door D_R02_R03 locked'), 'does not lock squadmate out');

  // Catch up, then guarded lock succeeds immediately.
  const ok = setup([
    { do: 'squadCatchUpIn', room: 'R03', at: 'anchor:gallery_enter' },
    { do: 'doorState', id: 'D_R02_R03', state: 'locked', ifAllIn: 'R03' },
  ]);
  ok.m.start('scene');
  ok.tick(0.2);
  assert.deepEqual(ok.log, ['catchUpIn R03 at', 'door D_R02_R03 locked']);
});
