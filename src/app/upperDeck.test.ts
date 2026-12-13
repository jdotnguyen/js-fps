import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ControlStack } from '../actors/control.ts';
import { Interactions } from '../actors/interaction.ts';
import { EventBus } from '../core/events.ts';
import { type Flags, type Visit } from '../game/upperDeck.ts';
import { wireUpperDeck } from './upperDeck.ts';

function session(visit: Visit) {
  const events = new EventBus();
  const game = { flags: {} as Flags };
  const actors = new Set<string>();
  const control = new ControlStack();
  const lines: string[] = [];
  const voices = new Map<string, () => THREE.Vector3 | null>();
  const unfinished = new Map<string, (reason: string) => void>();
  const stopped: string[] = [];
  const stop = (id: string) => {
    stopped.push(id);
    unfinished.get(id)?.('stopped');
    unfinished.delete(id);
  };
  let talking = false;
  const body = new THREE.Vector3();
  let katieAt: THREE.Vector3 | null = null;
  const moves: THREE.Vector3[] = [];
  const actions: string[] = [];
  const landing = new THREE.Vector3(32.5, 2, 9.25);
  let room = 'U10';
  const scene = wireUpperDeck({
    visit,
    events,
    game,
    interactions: new Interactions(),
    player: {
      body,
      alive: true,
      control,
      frameView() {},
      cancelWalk() {},
      placeAtEye(v: THREE.Vector3) {
        body.copy(v).y -= 1.7;
      },
    },
    npcs: {
      actor: (id: string) =>
        actors.has(id)
          ? {
              position: katieAt ?? body,
              body: { handTargets: { R: null } },
              moveTo(to: THREE.Vector3) {
                moves.push(to.clone());
              },
            }
          : null,
      command(kind: string, { npc }: { npc: string }) {
        if (kind === 'spawn') {
          assert.ok(!actors.has(npc));
          actors.add(npc);
        } else actors.delete(npc);
      },
    },
    level: {
      checkpointSpot: () => ({ position: new THREE.Vector3(36, 5.7, 0), yaw: 0 }),
      anchor: () => ({ pos: landing, yaw: 0 }),
      roomGroup: () => new THREE.Group(),
      currentRoomId: () => room,
      setLight() {},
      pryDoor() {},
      setDoor() {},
    },
    enemies: {
      spawn(kind: string) {
        if (kind !== 'shambler') assert.ok(!actors.has('priya'));
        actions.push('spawn');
        return {
          alive: true,
          hunt() {
            actions.push('hunt');
          },
          errand(to: THREE.Vector3 | null) {
            actions.push(to ? 'exit' : 'cancel');
          },
          feet: () => ({ x: 40, y: 4, z: -7 }),
          remove() {
            actions.push('remove');
          },
        };
      },
    },
    speech: {
      stop,
      stopChannel() {
        for (const id of [...unfinished.keys()]) stop(id);
      },
      speaking() {
        return talking ? {} : null;
      },
      say(id: string, { at }: { at: () => THREE.Vector3 | null }) {
        lines.push(id);
        voices.set(id, at);
        return { id, done: new Promise<string>((resolve) => unfinished.set(id, resolve)) };
      },
    },
    operator() {},
    equipRifles() {},
    fade() {},
    sound() {},
  } as unknown as Parameters<typeof wireUpperDeck>[0]);
  const tick = (dt: number) => {
    scene.placeOnEntry();
    scene.update(dt);
  };
  return {
    scene,
    tick,
    game,
    events,
    lines,
    control,
    actors,
    actions,
    body,
    voices,
    stopped,
    moves,
    talking(active: boolean) { talking = active; },
    placeKatie(at: THREE.Vector3 | null) { katieAt = at; },
    enter(id: string) {
      room = id;
    },
    async finishSpeech() {
      for (const resolve of unfinished.values()) resolve('finished');
      unfinished.clear();
      await settle();
    },
  };
}

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

/** Through the window from the landing and back into the hall, with nothing said yet. */
function backFromWindow() {
  const s = session('ud_quarters_return');
  s.tick(0.1);
  s.tick(4);
  s.enter('U06');
  s.body.set(30, 4, 0);
  assert.deepEqual(s.lines, []);
  return s;
}

test('the window clears camera ownership on interruption and leaves one silent empty seat until restart', () => {
  const s = session('ud_window');
  s.tick(0.1);
  assert.ok(s.actors.has('priya'));
  assert.equal(s.control.state.move, 'locked');
  s.events.emit('game:restarted', { checkpoint: null });
  assert.equal(s.control.state.move, 'free');
  assert.equal(s.actors.size, 0);
  s.tick(0.1);
  s.tick(4);
  assert.equal(s.control.state.move, 'free');
  assert.equal(s.actors.size, 0);
  s.tick(15);
  assert.equal(s.control.state.move, 'free');
  assert.deepEqual(s.lines, []);
  s.events.emit('game:restarted', { checkpoint: null });
  s.tick(0.1);
  s.scene.dispose();
  assert.equal(s.actors.size, 0);
  assert.equal(s.control.state.move, 'free');
});

test('an active examination defers the return encounter, which cannot rearm or emit an early voice', async () => {
  const s = session('ud_quarters_return');
  s.tick(0.1);
  s.tick(4);
  assert.deepEqual([...s.actors], ['heins']);
  s.enter('U06');
  s.events.emit('examine:opened', { object: 'ud_book', id: 'ud_paperback' });
  s.tick(1);
  assert.deepEqual(s.actions, []);
  assert.deepEqual(s.lines, []);
  s.events.emit('examine:closed', { object: 'ud_book', id: 'ud_paperback', solved: false });
  s.tick(0.1);
  await s.finishSpeech();
  const said = s.lines.length;
  s.tick(0.1);
  s.events.emit('enemy:attack', { id: 'ud_arm', target: 'player', kind: 'swipe', amount: 35 });
  s.tick(0.1);
  assert.equal(s.scene.stage(), 'release');
  assert.deepEqual(s.actions, ['spawn', 'hunt', 'exit', 'remove']);
  assert.equal(s.lines.length, said);
  s.scene.dispose();
  assert.equal(s.actors.size, 0);
});

test('a single hall pursuer breaks off at the lounge and resumes only after Jay leaves', () => {
  const s = session('ud_quarters');
  s.enter('U06');
  s.tick(0.1);
  s.body.set(36, 4, 2); // Former doorway, now the open court.
  s.tick(0.1);
  s.body.set(36, 7.2, 13);
  s.tick(0.1);
  assert.deepEqual(s.actions, ['spawn', 'hunt']);
  s.body.set(36, 4, 13);
  s.tick(0.1);
  assert.deepEqual(s.actions, ['spawn', 'hunt', 'exit']);
  s.enter('U19');
  s.tick(0.1);
  s.tick(1);
  assert.deepEqual(s.actions, ['spawn', 'hunt', 'exit']);
  s.enter('U06');
  s.body.set(36, 4, 10);
  s.tick(0.1);
  assert.deepEqual(s.actions, ['spawn', 'hunt', 'exit', 'cancel', 'hunt']);
  s.scene.dispose();
});

test('the gallery above the lounge cannot end the ambush, the lower threshold can', async () => {
  const s = backFromWindow();
  s.placeKatie(s.body.clone());
  s.tick(0.1);
  await s.finishSpeech();
  s.body.set(36, 7.2, 13);
  s.tick(0.1);
  assert.equal(s.scene.stage(), 'attack');
  s.body.set(36, 4, 13);
  s.tick(0.1);
  assert.equal(s.scene.stage(), 'release');
  s.scene.dispose();
});

test('comments cannot queue behind speech, leak into the hall or repeat on reinspection', () => {
  const s = session('ud_quarters_return');
  s.enter('U07');
  s.tick(.1);
  const read = () => {
    s.events.emit('examine:opened', { object: 'ud_book', id: 'ud_paperback' });
    s.events.emit('examine:closed', { object: 'ud_book', id: 'ud_paperback', solved: false });
  };
  s.talking(true);
  read();
  s.talking(false);
  s.enter('U06');
  read();
  assert.deepEqual(s.lines, []);
  s.enter('U07');
  read();
  const said = s.lines.length;
  assert.ok(said > 0);
  read();
  assert.equal(s.lines.length, said);
  s.scene.dispose();
});

test('the window cuts off a keepsake exchange that Jay sprints away from', () => {
  for (const [object, room] of [['ud_book', 'U07'], ['ud_ship', 'U20']] as const) {
    const s = session('ud_quarters');
    s.enter(room);
    s.tick(0.1);
    const before = s.lines.length;
    s.events.emit('examine:opened', { object, id: object });
    s.events.emit('examine:closed', { object, id: object, solved: false });
    const remarks = s.lines.slice(before);
    assert.ok(remarks.length > 1);
    s.enter('U10');
    s.body.set(32.5, 2, 9.25);
    s.tick(0.1);
    assert.equal(s.control.state.move, 'locked');
    for (const id of remarks) assert.ok(s.stopped.includes(id), id);
    s.scene.dispose();
  }
});

test('the ambush waits for one exchange started in earshot, while Jay stays free to move', async () => {
  const s = backFromWindow();
  s.placeKatie(new THREE.Vector3(21.28, 4, -0.98));
  s.tick(0.1);
  assert.deepEqual(s.lines, []);
  assert.ok(s.moves.at(-1)!.distanceTo(s.body) < 5, 'Katie comes to him');
  const katie = s.body.clone().setX(s.body.x - 2);
  s.placeKatie(katie);
  s.tick(0.1);
  const said = [...s.lines];
  assert.ok(said.length > 0);
  s.tick(20);
  assert.deepEqual(s.lines, said);
  assert.deepEqual(s.actions, []);
  assert.equal(s.control.state.move, 'free');
  assert.ok(said.some((id) => s.voices.get(id)!() === s.body), 'Jay speaks from where he is');
  assert.ok(said.some((id) => s.voices.get(id)!() === katie), 'Katie speaks from where she is');
  await s.finishSpeech();
  s.tick(0.1);
  assert.deepEqual(s.actions, ['spawn', 'hunt']);
  assert.deepEqual(s.lines, said);
  s.scene.dispose();
});

test('a restart or disposal mid-exchange drops it, and only a finished one is never repeated', async () => {
  const s = backFromWindow();
  s.tick(0.1);
  const said = s.lines.length;
  s.events.emit('game:restarted', { checkpoint: null });
  await settle();
  assert.equal(s.actors.size, 0);
  assert.deepEqual(s.actions, []);
  // The restored checkpoint is after the window but before the telling, so he tells it again.
  s.tick(0.1);
  s.tick(0.1);
  assert.equal(s.lines.length, said * 2);
  assert.deepEqual(s.actions, []);
  await s.finishSpeech();
  s.events.emit('game:restarted', { checkpoint: null });
  s.tick(0.1);
  s.tick(0.1);
  assert.equal(s.lines.length, said * 2);
  assert.deepEqual(s.actions, ['spawn', 'hunt']);
  s.scene.dispose();

  const gone = backFromWindow();
  gone.tick(0.1);
  gone.scene.dispose();
  await settle();
  assert.equal(gone.game.flags.ud_saw_told, undefined);
  assert.equal(gone.actors.size, 0);
  assert.deepEqual(gone.actions, []);
});
