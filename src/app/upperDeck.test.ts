import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ControlStack } from '../actors/control.ts';
import { Interactions } from '../actors/interaction.ts';
import { EventBus } from '../core/events.ts';
import { type Flags, type Visit } from '../game/upperDeck.ts';
import { wireUpperDeck } from './episodes/ep04/upperDeck.ts';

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
  let speakingId = '';
  const channels = new Map<string, string>();
  const body = new THREE.Vector3();
  let katieAt: THREE.Vector3 | null = null;
  const moves: THREE.Vector3[] = [];
  const actions: string[] = [];
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.05, 120);
  const seat = new THREE.Vector3(21.1, 0, 24.31);
  camera.position.set(32.5, 3.65, 9.25);
  const look = () => camera.lookAt(seat);
  const away = () => camera.lookAt(32, 4, 2);
  look();
  const cues: string[] = [];
  const landing = new THREE.Vector3(32.5, 2, 9.25);
  let room = 'U10';
  let restoredRoom: string | null = null;
  const interactions = new Interactions();
  const playerView = { aimBlend: 0, focusZoom: 1 };
  const scene = wireUpperDeck({
    visit,
    camera,
    score(cue: string) { cues.push(cue); },
    events,
    game,
    interactions,
    player: {
      body,
      get aimBlend() { return playerView.aimBlend; },
      set focusZoom(value: number) { playerView.focusZoom = value; },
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
              turnTo() {},
              lookAt() {},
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
      source: { rooms: [] },
      navGraph: () => ({ direct: () => true }),
      checkpointSpot: () => ({ position: new THREE.Vector3(36, 5.7, 0), yaw: 0 }),
      anchor: (id: string) => ({ pos: id === 'ud_window_priya' ? seat : landing, yaw: 0 }),
      roomGroup: () => new THREE.Group(),
      currentRoomId: () => room,
      roomAt: () => ({ data: { id: restoredRoom ?? room } }),
      setLight() {},
      pryDoor() {},
      setDoor() {},
    },
    enemies: {
      spawn(kind: string, at: THREE.Vector3, _yaw: number, { id }: { id: string }) {
        if (kind === 'priyaArm') assert.ok(game.flags.ud_split);
        actions.push('spawn');
        return {
          id, alive: true,
          head: () => at,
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
      stopChannel(channel: string) {
        for (const id of [...unfinished.keys()]) if (channels.get(id) === channel) stop(id);
      },
      speaking() {
        return talking ? { id: speakingId } : null;
      },
      say(id: string, { at, channel }: { at: () => THREE.Vector3 | null; channel: string }) {
        channels.set(id, channel);
        lines.push(id);
        voices.set(id, at);
        return { id, done: new Promise<string>((resolve) => unfinished.set(id, resolve)) };
      },
    },
    giveAmmo() {},
    equipRifles() {},
    fade() {},
    sound() {},
  } as unknown as Parameters<typeof wireUpperDeck>[0]);
  const tick = (dt: number) => {
    scene.placeOnEntry();
    scene.update(dt);
  };
  return {
    scene, interactions, player: playerView,
    look, away, cues, camera,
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
    channels,
    talking(active: boolean, id = '') { talking = active; speakingId = id; },
    placeKatie(at: THREE.Vector3 | null) { katieAt = at; },
    restoreTo(id: string) { restoredRoom = id; },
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

test('a stale room on a checkpoint restart cannot trigger the encounter where Jay died', () => {
  const s = session('ud_quarters');
  s.enter('U04');
  s.tick(0.1);
  s.enter('U24');
  s.events.emit('game:restarted', { checkpoint: 'cp_ud_crew' });
  s.restoreTo('U04');
  s.tick(0.1);
  assert.ok(!s.game.flags.ud_services_seen);
  s.enter('U04');
  s.tick(0.1);
  s.enter('U24');
  s.tick(0.1);
  assert.ok(s.game.flags.ud_services_seen);
  s.scene.dispose();
});

/** Through the window from the landing and back into the hall, with nothing said yet. */
function backFromWindow() {
  const s = session('ud_quarters_return');
  s.tick(0.1);
  s.away();
  s.tick(4);
  s.enter('U06');
  s.body.set(30, 4, 0);
  assert.deepEqual(s.lines, []);
  return s;
}

test('a fast Laundry crossing lets the final reply finish on the farewell channel', async () => {
  const s = backFromWindow();
  s.tick(0.1);
  s.talking(true, 'ud_saw_is');
  s.game.flags.ud_open = s.game.flags.ud_key = true;
  s.placeKatie(new THREE.Vector3(20, 4, -11));
  s.enter('U12');
  s.body.set(20, 4, -15.8);
  s.tick(0.1);
  s.scene.placeOnEntry();
  assert.equal(s.scene.stage(), 'laundry');
  assert.ok(!s.stopped.includes('ud_saw_is'));
  assert.ok(s.channels.get('ud_saw_is'));
  assert.equal(s.channels.get('ud_saw_is'), s.channels.get('ud_jay'));
  assert.equal(s.control.state.move, 'free');
  assert.equal(s.game.flags.ud_farewell, false);
  await s.finishSpeech();
  assert.equal(s.game.flags.ud_farewell, true);
  s.scene.dispose();
});

test('discarding an unfinished separation cancels the old channel and does not commit the farewell', async () => {
  const s = backFromWindow();
  s.game.flags.ud_open = s.game.flags.ud_key = true;
  s.placeKatie(new THREE.Vector3(20, 4, -11));
  s.enter('U12');
  s.body.set(20, 4, -15.8);
  s.tick(0.1);
  s.scene.placeOnEntry();
  s.scene.dispose();
  await settle();
  assert.ok(s.stopped.includes('ud_jay'));
  assert.equal(s.game.flags.ud_farewell, false);
});

test('the window requires sight, keeps control free and commits the absence only after loss of sight', () => {
  const s = session('ud_window');
  s.away();
  s.tick(30);
  assert.deepEqual(s.cues, []);
  assert.ok(s.actors.has('priya'));
  s.look();
  s.tick(0.1);
  s.tick(120);
  assert.equal(s.control.state.move, 'free');
  assert.ok(s.actors.has('priya'));
  assert.deepEqual(s.cues, ['seat']);
  s.events.emit('game:restarted', { checkpoint: null });
  assert.equal(s.actors.size, 0);
  s.tick(0.1);
  s.away();
  s.tick(0.1);
  s.look();
  s.tick(15);
  assert.equal(s.actors.size, 0);
  assert.deepEqual(s.lines, []);
  assert.deepEqual(s.cues, ['seat', 'seat', 'empty']);
  s.scene.dispose();
});

test('aiming through the glass releases focus on leaving the landing and on restart', () => {
  const s = session('ud_window');
  s.player.aimBlend = 1;
  s.tick(0.1);
  assert.ok(s.player.focusZoom > 1);
  s.events.emit('game:restarted', { checkpoint: null });
  assert.equal(s.player.focusZoom, 1);
  s.tick(0.1);
  s.enter('U06');
  s.tick(0.1);
  assert.equal(s.player.focusZoom, 1);
  s.scene.dispose();
});

test('a view through solid wall cannot consume the sighting', () => {
  const s = session('ud_window');
  s.camera.position.x -= 1.6;
  s.look();
  s.tick(2);
  s.away();
  s.tick(2);
  assert.ok(s.actors.has('priya'));
  assert.deepEqual(s.cues, []);
  s.scene.dispose();
});

test('an active examination defers the exchange and the hall stays quiet afterwards', async () => {
  const s = session('ud_quarters_return');
  s.tick(0.1);
  s.away();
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
  s.tick(1.5);
  assert.equal(s.scene.stage(), 'key');
  assert.deepEqual(s.actions, []);
  assert.equal(s.lines.length, said);
  s.scene.dispose();
  assert.equal(s.actors.size, 0);
});

test('walking the residential hall and crossing the lounge threshold cannot start a hunt', () => {
  const s = session('ud_quarters');
  s.enter('U06');
  s.tick(0.1);
  for (const x of [52, 48, 39, 36, 40, 53]) {
    s.body.set(x, 4, 0);
    s.tick(0.1);
  }
  s.enter('U19');
  s.tick(1);
  s.enter('U06');
  s.tick(1);
  assert.ok(!s.actions.includes('hunt'));
  s.scene.dispose();
});

test('Katie rejoins a search after suggesting the stairs', () => {
  const s = session('ud_quarters');
  s.enter('U06');
  s.tick(0.1);
  s.body.set(47, 4, 0);
  s.placeKatie(new THREE.Vector3(48, 4, 0));
  s.tick(1);
  assert.equal(s.moves.length, 0);
  s.body.x = 32;
  s.tick(1);
  assert.equal(s.game.flags.ud_plan, undefined);
  assert.ok(s.moves.at(-1)!.distanceTo(s.body) < 5);
  s.placeKatie(s.body.clone());
  s.tick(1);
  assert.ok(s.game.flags.ud_plan);
  const post = s.moves.at(-1)!;
  s.enter('U07');
  s.tick(1);
  assert.ok(!s.moves.at(-1)!.equals(post));
  s.scene.dispose();
});

test('a single tap unlocks the passage only after the key and sighting, regardless of Katie’s position', () => {
  const s = backFromWindow();
  const press = () => s.interactions.update(0.1, { x: 20, y: 5.6, z: 0 }, { x: 0, y: 0, z: -1 }, true, false, true);
  s.placeKatie(new THREE.Vector3(50, 4, 0));
  assert.equal(press()?.id, 'ud_passage_key');
  assert.equal(s.game.flags.ud_open, undefined);
  s.game.flags.ud_key = true;
  assert.equal(press()?.id, 'ud_passage_key');
  assert.ok(s.game.flags.ud_open);
  assert.equal(press(), null);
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
    assert.equal(s.control.state.move, 'free');
    for (const id of remarks) assert.ok(s.stopped.includes(id), id);
    s.scene.dispose();
  }
});

test('one exchange starts in earshot, while Jay stays free to move', async () => {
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
  assert.deepEqual(s.actions, []);
  assert.deepEqual(s.lines, said);
  s.tick(1.5);
  assert.deepEqual(s.actions, []);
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
  s.tick(1.5);
  assert.deepEqual(s.actions, []);
  s.scene.dispose();

  const gone = backFromWindow();
  gone.tick(0.1);
  gone.scene.dispose();
  await settle();
  assert.equal(gone.game.flags.ud_saw_told, undefined);
  assert.equal(gone.actors.size, 0);
  assert.deepEqual(gone.actions, []);
});
