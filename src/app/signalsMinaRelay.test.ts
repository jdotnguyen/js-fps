import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../core/events.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { wireSignalsWing } from './episodes/ep03/signalsWiring.ts';

// openspec ep03-left-outside D10: from the gallery on, Mina is the relay's. A restore past Hale's door puts her by it on the
// bridge, unless the relay has put her in the gallery: then the wing leaves her there.

function rig() {
  const events = new EventBus();
  const moves: Array<{ npc: string; to: string }> = [];
  const sequences: string[] = [];
  const wiring = wireSignalsWing({
    events,
    audio: { hasSound: () => false, play: () => {}, loop: () => ({ stop() {} }) },
    isPlaying: () => true,
    flags: () => ({}),
    say: () => ({ done: new Promise(() => {}) }),
    stopLine: () => {},
    setDoor: () => {},
    anchor: () => null,
    npc: {
      command: (action, step) => {
        if (action === 'npcMoveTo') moves.push({ npc: String(step['npc']), to: String(step['to']) });
        return Promise.resolve();
      },
      has: () => true,
      head: () => null,
      body: () => null,
    },
    enemies: { spawnGroup: () => true, despawnGroup: () => true, hold: () => {}, list: () => [], finish: () => {} },
    giles: { post: () => {}, position: () => ({ x: 0, y: 32, z: -72 }), fireAt: () => {}, light: () => {}, beam: () => null },
    player: { feet: () => ({ x: 4, y: 32, z: -100 }), health: () => 1, place: () => {}, lookAt: () => {}, beam: () => null },
    rounds: () => 0,
    onScreen: () => false,
    blocked: () => false,
    room: () => null,
    startSequence: id => { sequences.push(id); },
    toast: () => {},
  });
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 1 / 30) wiring.update(1 / 30);
  };
  const toBridge = (): number => moves.filter((m) => m.npc === 'mina' && m.to === 'anchor:bridge_mina').length;
  return { events, wiring, run, toBridge, moves, sequences };
}

/** A restore as `stairwellCheckpoints` sends it: the relay's first, then the wing's. */
function restore(r: ReturnType<typeof rig>, relay: 'skybridge' | 'hale_confrontation' | 'relay_ready'): void {
  r.events.emit('relay:state', { state: relay, silent: true });
  r.events.emit('signals:step', { step: 'powered', silent: true });
  r.events.emit('signals:hale', { state: 'open', silent: true });
}

test('an interrupted walk out of Signals cannot pull Mina off the bridge', async () => {
  const r = rig();
  r.events.emit('signals:step', { step: 'powered', silent: false });
  assert.ok(r.moves.some(m => m.npc === 'mina'), 'Mina started walking');
  r.moves.length = 0;
  r.events.emit('signals:hale', { state: 'talk', silent: false });
  await Promise.resolve();
  assert.deepEqual(r.moves, []);
  r.wiring.dispose();
});

test('the listening walk stops short of the confrontation and the approach on foot crosses it', () => {
  const level = readLevel('stairwell') as LevelData;
  const room = level.rooms.find(r => r.id === 'H01_relay_gallery')!;
  const pos = (id: string) => room.anchors!.find(a => a.id === id)!.pos;
  const [min, max] = room.triggers!.find(t => t.emit === 'relay:gallery_entered')!.box;
  for (const id of ['relay_threshold', 'relay_listen']) {
    assert.ok(pos(id)[2] > max[2], id);
  }
  assert.ok(pos('relay_entry').every((v, i) => v >= min[i]! && v <= max[i]!));
});

test('restoring the unlocked door cancels the pending bridge conversation', () => {
  const r = rig();
  r.events.emit('signals:step', { step: 'powered', silent: true });
  r.events.emit('signals:hale', { state: 'talk', silent: true });
  r.run(0.3);
  assert.equal(r.toBridge(), 0, 'no jump to the far door while starting the crossing');
  restore(r, 'skybridge');
  r.run(3);
  assert.equal(r.toBridge(), 1);
  assert.deepEqual(r.sequences, ['relay_overhear'], 'only the call on the far side plays');
  r.wiring.dispose();
});

test("a restore at Hale's door puts Mina by it on the bridge", () => {
  const r = rig();
  restore(r, 'skybridge');
  r.run(0.3);
  assert.equal(r.toBridge(), 1);
  r.wiring.dispose();
});

test('a restore in the gallery or after the flood leaves Mina where the relay put her', () => {
  for (const state of ['hale_confrontation', 'relay_ready'] as const) {
    const r = rig();
    restore(r, state);
    r.run(0.3);
    assert.equal(r.toBridge(), 0, state);
    assert.deepEqual(r.sequences, [], 'the phone call is already over');
    r.wiring.dispose();
  }
});

test("a jump to the gallery whose scene starts before the wing's move is made leaves her to the relay", () => {
  const r = rig();
  restore(r, 'skybridge');
  // The gallery's trigger fires on the next frame, before the wing's deferred move.
  r.events.emit('relay:state', { state: 'hale_confrontation', silent: false });
  r.run(0.3);
  assert.equal(r.toBridge(), 0);
  r.wiring.dispose();
});

test('after a level reset, a restore at the door puts her on the bridge again', () => {
  const r = rig();
  r.events.emit('relay:state', { state: 'relay_ready', silent: true });
  r.events.emit('level:reset', {});
  r.events.emit('signals:step', { step: 'powered', silent: true });
  r.events.emit('signals:hale', { state: 'open', silent: true });
  r.run(0.3);
  assert.equal(r.toBridge(), 1);
  r.wiring.dispose();
});
