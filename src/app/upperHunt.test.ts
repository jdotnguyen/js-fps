import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ControlStack } from '../actors/control.ts';
import { Interactions } from '../actors/interaction.ts';
import { EventBus } from '../core/events.ts';
import type { Flags } from '../game/upperDeck.ts';
import type { SetPieceEnemies } from '../world/setpieces/types.ts';
import type { UpperSession } from './upperDeck.ts';
import { wireUpperHunt } from './upperHunt.ts';

/** `hold`: lines stay on air until `air()` lets every one finish, as a long call would. */
function setup(flags: Flags = {}, opts: { hold?: boolean } = {}) {
  const events = new EventBus();
  const control = new ControlStack();
  const interactions = new Interactions();
  const body = new THREE.Vector3(20, 4, -16);
  const group = new THREE.Group();
  const doors = new Map<string, string>();
  const saves = new Map<string, Flags>();
  const reached: string[] = [];
  const objectives: string[] = [];
  const lines: string[] = [];
  const onAir: (() => void)[] = [];
  let hold = !!opts.hold;
  const models: string[] = [];
  let room = 'U12';
  let advanced = 0;
  let clouded = false;
  let failNext = false;
  let current = { id: '', alive: false, pos: new THREE.Vector3() };
  const enemies: SetPieceEnemies = {
    spawn(_variant, at, _yaw, opts) {
      if (failNext) {
        failNext = false;
        return null;
      }
      const actor = { id: opts!.id!, alive: true, pos: new THREE.Vector3().copy(at) };
      current = actor;
      models.push(opts!.model!);
      return {
        id: actor.id,
        get alive() { return actor.alive; },
        feet: () => actor.pos,
        head: () => actor.pos.clone().add(new THREE.Vector3(0, 1.6, 0)),
        errand() {},
        hunt() {},
        attacking: () => false,
        remove() { actor.alive = false; },
      };
    },
  };
  const laundry: string[] = [];
  const scene = wireUpperHunt({
    npcs: { command(action: string) { laundry.push(action); } },
    player: { body, control, alive: true, frameView() {} },
    level: {
      setDoor(id: string, state: string) { doors.set(id, state); },
      currentRoomId: () => room,
      setLight() {},
      seenByPlayer: () => false,
      roomGroup: () => group,
    },
    game: { flags },
    speech: {
      say(id: string) {
        lines.push(id);
        return { done: hold ? new Promise<void>((r) => onAir.push(r)) : Promise.resolve() };
      },
      stopChannel() {},
    },
    events, enemies, interactions,
    signal(stage: string) { objectives.push(stage); },
    checkpoint(id: string) {
      reached.push(id);
      saves.set(id, { ...flags });
    },
    sound() {},
    cloudEye() { clouded = true; },
    burst() {},
  } as unknown as UpperSession, () => advanced++);
  const step = async (dt = 0.1) => {
    await Promise.resolve();
    scene.update(dt);
  };
  return {
    scene, step, flags, doors, saves, reached, lines, control, group, models, objectives, laundry,
    get current() { return current; },
    get advanced() { return advanced; },
    get clouded() { return clouded; },
    nextSpawnDelayed() { failNext = true; },
    hold(on: boolean) { hold = on; },
    async air() {
      for (const done of onAir.splice(0)) done();
      await new Promise((r) => setImmediate(r));
    },
    hit(id = current.id) {
      events.emit('enemy:hit', { id, amount: 1000, region: 'torso', killed: false, severed: null, weakSpot: false, by: 'player' });
    },
    enter(id: string, x: number, z: number) {
      room = id;
      body.set(x, 4, z);
    },
    use(at: THREE.Vector3) {
      return interactions.update(1, at, { x: 0, y: -1, z: 0 }, true, true, true)?.id;
    },
    async until(phase: string) {
      for (let i = 0; i < 400 && scene.stage() !== phase; i++) await step();
      assert.equal(scene.stage(), phase);
    },
  };
}

const north = new THREE.Vector3(44, 5.6, -29.45);
const desk = new THREE.Vector3(72.75, 5.5, -4);
const call = ['shortcut', 'patch', 'mina_04', 'mina_05', 'mina_06', 'mina_07', 'mina_08', 'mina_09'].map((l) => 'ud_hunt_' + l);
const beat = ['armfight_priya_02', 'ud_hunt_hear', 'ud_hunt_doc', 'ud_hunt_know'];
const once = (lines: string[]) => assert.equal(new Set(lines).size, lines.length, lines.join(', '));

test('Restoring the service approach reopens both doors but keeps the lock secured', () => {
  const s = setup({ ud_guided: true });
  assert.deepEqual(s.laundry, []);
  assert.equal(s.doors.get('D_U12_U13'), 'open');
  assert.equal(s.doors.get('D_U13_U14_W'), 'open');
  assert.equal(s.doors.get('D_U13_U15'), 'locked');
  assert.equal(s.use(north), undefined);
  s.scene.dispose();
});

test('Priya\'s second call in Laundry waits for the relay and guide, then Okafor, Jay and Okafor answer it once', async () => {
  const s = setup({}, { hold: true });
  assert.deepEqual(s.lines, ['armfight_priya_01', 'ud_hunt_relay', 'ud_hunt_guide']);
  for (let i = 0; i < 150; i++) await s.step();
  assert.equal(s.lines.length, 3);
  await s.air();
  await s.step();
  assert.deepEqual(s.lines.slice(3), beat);
  for (let i = 0; i < 50; i++) await s.step();
  assert.equal(s.scene.stage(), 'laundry');
  assert.equal(s.doors.get('D_U12_U13'), 'locked');
  assert.equal(s.lines.length, 7);
  await s.air();
  await s.until('entry');
  assert.equal(s.doors.get('D_U12_U13'), 'open');
  s.scene.dispose();

  // A quick relay still leaves the two calls twelve seconds apart.
  const fast = setup();
  for (let t = 1; t < 12; t++) {
    await fast.step(1);
    assert.ok(!fast.lines.includes('armfight_priya_02'));
  }
  await fast.step(1);
  assert.deepEqual(fast.lines.slice(3), beat);
  await fast.until('entry');
  fast.enter('U13', 36, -20);
  await fast.step();
  assert.equal(fast.lines.at(-1), 'ud_hunt_watch');
  once(fast.lines);
  fast.scene.dispose();
});

test('Priya opens the shortcut as the call starts. Jay reaches Operations under it, and the eye and lock save wait for it.', async () => {
  const s = setup();
  await s.until('entry');
  assert.deepEqual(s.laundry, ['spawn']);
  s.enter('U13', 36, -20);
  await s.step();
  assert.deepEqual(s.laundry, ['spawn', 'despawn']);
  s.enter('U14', 40, -20);
  await s.until('arm');
  s.hit('unrelated');
  await s.step();
  assert.equal(s.scene.stage(), 'arm');
  s.hit();
  await s.until('tear');
  const arm = s.current;
  s.nextSpawnDelayed();
  await s.step(1);
  assert.ok(arm.alive);
  await s.until('chest');
  assert.ok(!arm.alive);
  assert.deepEqual(s.current.pos, arm.pos);
  assert.deepEqual(s.models, ['priya_arm', 'priya_chest']);
  assert.equal(s.doors.get('D_U13_U15'), 'locked');
  s.hold(true);
  const said = s.lines.length;
  s.hit();
  await s.until('pursuit');
  assert.deepEqual(s.lines.slice(said).filter((l) => l.startsWith('ud_hunt_')), call);
  assert.equal(s.objectives.at(-1), 'lock');
  assert.ok(!s.objectives.includes('patch') && !s.objectives.includes('isolate'));
  assert.equal(s.doors.get('D_U13_U14_N'), 'open');
  assert.equal(s.doors.get('D_U13_U15'), 'open');
  assert.ok(s.flags.ud_breaker && s.flags.ud_driven && !s.flags.ud_patch);
  assert.equal(s.use(north), undefined);

  // She cuts across the route while Mina is still talking.
  for (let i = 0; i < 30; i++) await s.step();
  assert.equal(s.scene.stage(), 'pursuit');
  assert.equal(s.current.id, 'ud_hunt_ring');
  assert.deepEqual(s.models, ['priya_arm', 'priya_chest', 'priya_chest']);
  const chaser = s.current;
  assert.deepEqual(s.reached, ['cp_ud_plant', 'cp_ud_ring']);
  assert.ok(s.saves.get('cp_ud_ring')!.ud_driven);
  assert.ok(!s.saves.get('cp_ud_ring')!.ud_patch);

  s.enter('U15', 56, -12);
  await s.step();
  assert.equal(s.scene.stage(), 'quiet');
  assert.ok(!chaser.alive);
  assert.equal(s.doors.get('D_U13_U15'), 'locked');
  assert.equal(s.doors.get('D_U15_U16'), 'open');
  assert.ok(s.flags.ud_lock);
  assert.deepEqual(s.reached, ['cp_ud_plant', 'cp_ud_ring']);

  s.enter('U16', 60, -12);
  for (let i = 0; i < 20; i++) await s.step();
  assert.equal(s.scene.stage(), 'quiet');
  assert.notEqual(s.control.state.move, 'locked');
  await s.air();
  s.hold(false);
  await s.step();
  assert.equal(s.scene.stage(), 'eye');
  assert.deepEqual(s.reached, ['cp_ud_plant', 'cp_ud_ring', 'cp_ud_lock']);
  assert.ok(s.saves.get('cp_ud_lock')!.ud_patch);
  assert.deepEqual(s.objectives.filter((o) => o === 'lock' || o === 'finish'), ['lock', 'finish']);
  once(s.lines);
  s.scene.dispose();
});

test('A call heard out before the lock saves the shortcut once. Its restore and older breaker saves keep the lock open without the call.', async () => {
  const s = setup({ ud_guided: true, ud_driven: true });
  assert.equal(s.scene.stage(), 'pursuit');
  assert.deepEqual(s.lines, call);
  assert.equal(s.doors.get('D_U13_U14_N'), 'open');
  assert.equal(s.doors.get('D_U13_U15'), 'open');
  for (let i = 0; i < 5; i++) await s.step();
  assert.deepEqual(s.reached, ['cp_ud_ring']);
  assert.ok(s.saves.get('cp_ud_ring')!.ud_patch);
  s.enter('U15', 56, -12);
  await s.step();
  assert.equal(s.scene.stage(), 'quiet');
  for (let i = 0; i < 5; i++) await s.step();
  assert.deepEqual(s.reached, ['cp_ud_ring', 'cp_ud_lock']);
  assert.deepEqual(s.lines, call);
  s.scene.dispose();

  for (const save of [s.saves.get('cp_ud_ring')!, { ud_guided: true, ud_driven: true, ud_patch: true }]) {
    const next = setup({ ...save });
    assert.equal(next.scene.stage(), 'pursuit');
    assert.equal(next.objectives.at(-1), 'lock');
    assert.equal(next.doors.get('D_U13_U15'), 'open');
    assert.ok(next.flags.ud_breaker);
    assert.equal(next.use(north), undefined);
    next.enter('U15', 56, -12);
    await next.until('quiet');
    assert.deepEqual(next.reached, ['cp_ud_lock']);
    assert.deepEqual(next.lines, []);
    next.scene.dispose();
  }
});

test('A save past the lock made mid-call replays the call, and the eye waits for it', async () => {
  const s = setup({ ud_guided: true, ud_driven: true, ud_breaker: true, ud_lock: true }, { hold: true });
  assert.equal(s.scene.stage(), 'quiet');
  assert.deepEqual(s.lines, call);
  assert.equal(s.doors.get('D_U13_U15'), 'locked');
  assert.equal(s.doors.get('D_U15_U16'), 'open');
  s.enter('U16', 60, -12);
  for (let i = 0; i < 10; i++) await s.step();
  assert.equal(s.scene.stage(), 'quiet');
  assert.notEqual(s.control.state.move, 'locked');
  await s.air();
  s.hold(false);
  await s.step();
  assert.equal(s.scene.stage(), 'eye');
  assert.deepEqual(s.reached, ['cp_ud_lock']);
  assert.deepEqual(s.lines, [...call, 'ud_hunt_last']);
  s.scene.dispose();
});

test('The last form gates a persistent drop. Only taking the card and using the desk hands off the story.', async () => {
  const s = setup({ ud_lock: true, ud_breaker: true });
  s.enter('U16', 60, -12);
  await s.until('eye');
  assert.equal(s.control.state.interact, false);
  await s.until('rage');
  assert.ok(s.clouded);
  assert.deepEqual(s.models, ['priya_chest', 'priya_head']);
  await s.step(1);
  assert.equal(s.control.state.interact, true);
  assert.equal(s.use(desk), undefined);
  const at = s.current.pos.clone().set(71, 4, -3);
  s.current.pos.copy(at);
  s.current.alive = false;
  await s.until('card');
  assert.equal(s.group.children.length, 1);
  s.scene.dispose();
  assert.equal(s.group.children.length, 0);
  const next = setup({ ...s.flags });
  assert.equal(next.use(desk), undefined);
  assert.equal(next.use(at.clone().setY(5.6)), 'ud_card');
  assert.equal(next.group.children.length, 0);
  assert.equal(next.use(desk), 'ud_lift_power');
  await next.step();
  await next.step();
  assert.equal(next.advanced, 1);
  assert.ok(next.flags.ud_lift_power);
  assert.equal(next.models.length, 0);
  next.scene.dispose();
});

test('Disposing the eye reveal releases control, even with a line pending', () => {
  const s = setup({ ud_lock: true });
  s.enter('U16', 60, -12);
  s.scene.update(0.1);
  assert.equal(s.control.state.move, 'locked');
  s.scene.dispose();
  assert.notEqual(s.control.state.move, 'locked');
  assert.equal(s.current.alive, false);
});
