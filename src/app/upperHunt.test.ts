import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Interactions } from '../actors/interaction.ts';
import { director, room } from '../ai/enemyTestKit.ts';
import { CollisionWorld } from '../world/collision.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Flags } from '../game/upperDeck.ts';
import { motorState } from '../game/upperMotor.ts';
import type { SetPieceEnemies } from '../world/setpieces/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { restorePoweredRoute, wireUpperHunt } from './upperHunt.ts';
import { plantPosts } from './upperPlant.ts';

test('a manual load after the swipe can leave the workshop and return via the running motor', () => {
  const doors = new Map<string, string>();
  const flags = { ud_lift_power: true, ud_shortcut: true, ud_override: true, ud_sump: true };
  const seen = new Map<string, unknown>();
  restorePoweredRoute({
    game: { flags },
    events: { emit(id: string, value: unknown) { seen.set(id, value); } },
    level: { setDoor(id: string, state: string) { doors.set(id, state); }, setLight() {} },
  } as unknown as UpperSession);
  for (const id of ['D_U06_U26', 'D_U06_U09', 'D_U09_U13', 'D_U13_U21', 'D_U21_U23', 'D_U23_U15', 'D_U15_U16']) {
    assert.equal(doors.get(id), 'open', id);
  }
  assert.deepEqual(seen.get('upper:drive'), motorState(flags));
  assert.ok((seen.get('upper:power') as { ready: boolean }).ready);
  assert.ok(!seen.has('upper:stage'));
});

const desk = new THREE.Vector3(72.75, 5.5, -4);
const source = readLevel('upper_deck') as LevelData;
const anchors = new Map(source.rooms.flatMap(r => r.anchors ?? []).map(a => [a.id, new THREE.Vector3(...a.pos)]));
const motor = anchors.get('ud_motor_start')!;
function alignMotor(s: ReturnType<typeof setup>) {
  assert.equal(s.use(motor), 'ud_motor');
  assert.ok(!s.flags.ud_motor);
  for (let step = 0; step < 12 && motorState(s.flags).mark; step++) {
    const side = motorState({ ...s.flags, ud_override: true }).guide!;
    const id = 'ud_jog_' + side;
    assert.equal(s.use(anchors.get(id)!), id);
  }
  assert.equal(motorState(s.flags).mark, 0);
}
const start = new THREE.Vector3(26.2, 4, -25);
const call = ['patch', 'mina_04', 'mina_05', 'mina_06', 'mina_07', 'mina_08', 'mina_09'].map((l) => 'ud_hunt_' + l);

function setup(flags: Flags = {}, hold = false) {
  const { dir, events } = director(room(), { enemyHp: 1.25 });
  const steam: boolean[] = [];
  events.on('upper:steam', ({ isolated }) => steam.push(isolated));
  const interactions = new Interactions();
  const body = new THREE.Vector3(20, 4, -16);
  const group = new THREE.Group();
  const collision = new CollisionWorld();
  collision.add({ min: [22, 4.15, -24.7], max: [27, 6, -24.3], playerOnly: true });
  const doors = new Map<string, string>();
  const saves = new Map<string, Flags>();
  const objectives: string[] = [];
  const lines: string[] = [];
  const onAir: (() => void)[] = [];
  const air = () => { for (const done of onAir.splice(0)) done(); };
  let delayed = false;
  let here = 'U12';
  let advanced = 0;
  let rushes = 0;
  let burns = 0;
  let stops = 0;
  let busy = false;
  const enemies: SetPieceEnemies = {
    spawn(variant, at, yaw, opts) {
      if (delayed) return null;
      // Keep actual weapon, enemy and damage rules. The test room has no cast assets.
      assert.ok(variant === 'priyaArm' || variant === 'shambler');
      const { look: _look, ...combat } = opts ?? {};
      const e = dir.spawn(variant, { x: 0, y: 0, z: -3 }, yaw, { ...combat, model: null });
      dir.update(1 / 60, null);
      return {
        id: e.id, body: e.body,
        get alive() { return e.body.alive; },
        feet: () => at,
        head: () => new THREE.Vector3().copy(at).add(new THREE.Vector3(0, 1.6, 0)),
        errand() {},
        hunt() { rushes++; },
        attacking: () => false,
        remove() { dir.despawn(e); },
      };
    },
  };
  const scene = wireUpperHunt({
    player: { body, alive: true, damage() { burns++; } },
    level: {
      source: { rooms: [{ id: 'U14', props: [{ kit: 'ud_steam_trap', pos: [43, 4, -19.5] }] }] },
      collision,
      anchor: (id: string) => ({ pos: id === 'ud_laundry_priya' ? start.clone() : anchors.get(id)!.clone(), yaw: Math.PI }),
      setDoor(id: string, state: string) { doors.set(id, state); },
      currentRoomId: () => here,
      setLight() {},
      roomGroup: () => group,
    },
    game: { flags },
    speech: {
      speaking: () => busy,
      queuedIds: () => [],
      say(id: string) {
        lines.push(id);
        return { done: hold ? new Promise<void>((r) => onAir.push(r)) : Promise.resolve() };
      },
      stopChannel() { stops++; air(); },
    },
    events, enemies, interactions,
    score() {},
    signal(stage: string) { objectives.push(stage); },
    checkpoint(id: string) { saves.set(id, { ...flags }); },
    sound() {},
  } as unknown as UpperSession, () => advanced++);
  return {
    scene, flags, doors, saves, lines, group, objectives, dir, air, steam,
    get advanced() { return advanced; },
    get rushes() { return rushes; },
    get burns() { return burns; },
    get stops() { return stops; },
    delayModel(value: boolean) { delayed = value; },
    busy(value: boolean) { busy = value; },
    async step(dt = 0.1) {
      await Promise.resolve();
      scene.update(dt);
    },
    shoot(region: 'head' | 'torso', weapon: 'pistol' | 'rifle' | 'shotgun' = 'rifle') {
      const e = dir.list[0]!;
      const at = e.body.jointWorld(region === 'head' ? 'head' : 'chest');
      if (region === 'head') at.copy(e.body.bones.head.localToWorld(new THREE.Vector3(0, 0.105, -0.01)));
      const from = at.clone().add(new THREE.Vector3(0, 0, 3));
      const shot = dir.playerShot(weapon, from, new THREE.Vector3(0, 0, -1), 1, () => 0, 0);
      assert.ok(shot.bodyHits > 0);
      return e.body.damage;
    },
    enter(id: string, x: number, z: number) {
      here = id;
      body.set(x, 4, z);
    },
    use(at: THREE.Vector3) {
      return interactions.update(1, at, { x: 0, y: -1, z: 0 }, true, true, true)?.id;
    },
  };
}

test('a workshop link that clears an overload confirms the transfer once Jay returns to Operations', async () => {
  const s = setup({ ud_lock: true, ud_patch: true, ud_sump: true, ud_reserve: true, ud_transfer: true });
  s.enter('U16', 61.6, -12);
  await s.step();
  assert.equal(s.saves.size, 0);
  s.enter('U26', 24, 8);
  s.flags.ud_override = true;
  await s.step();
  assert.equal(s.saves.size, 0);
  assert.deepEqual(s.lines, []);
  s.enter('U16', 61.6, -12);
  await s.step();
  const saved = s.saves.get('cp_ud_relinked')!;
  assert.ok(saved.ud_balanced && saved.ud_override);
  await s.step();
  assert.deepEqual(s.lines, ['ud_hunt_desk']);
  s.scene.dispose();
  const resumed = setup({ ...saved });
  resumed.enter('U16', 61.6, -12);
  await resumed.step();
  assert.deepEqual(resumed.lines, []);
  assert.equal(resumed.use(desk), 'ud_lift_power');
  assert.ok(resumed.flags.ud_swiped);
  resumed.scene.dispose();
});

test('early decapitation, chest rupture and a separate skull shot drop one card', async () => {
  for (const weapon of ['rifle', 'pistol'] as const) {
    const s = setup({}, true);
    if (weapon === 'pistol') await s.step();
    assert.equal(s.doors.get('D_U12_U13'), 'locked');
    const human = s.shoot('head', weapon);
    assert.ok(human.isSevered('head') && !human.dead);
    assert.equal(s.flags.ud_form, 1);
    assert.equal(s.dir.list.length, 1);
    const saved = setup({ ...s.flags });
    assert.ok(saved.dir.list[0]!.body.damage.isSevered('head'));
    saved.scene.dispose();
    s.shoot('torso', 'shotgun');
    assert.equal(s.flags.ud_form, 2);
    const damage = s.shoot('head', weapon);
    assert.ok(damage.isSevered('head') && damage.dead);
    assert.ok(s.stops);
    assert.deepEqual(s.lines.slice(-2), ['ud_hunt_finish', 'ud_hunt_relay']);
    assert.equal(s.scene.stage(), 'card');
    assert.equal(s.group.children.length, 1);
    assert.equal(s.use(desk), undefined);
    s.scene.dispose();
    assert.equal(s.group.children.length, 0);

    const loaded = setup({ ...s.flags });
    assert.equal(loaded.dir.list.length, 0);
    assert.equal(loaded.scene.stage(), 'card');
    assert.ok(Number(s.flags.ud_drop_z) > -24.3, 'the card clears player-only clothes toward Jay');
    const eye = new THREE.Vector3(Number(s.flags.ud_drop_x), 5.6, Number(s.flags.ud_drop_z));
    assert.equal(loaded.use(eye), 'ud_card');
    assert.equal(loaded.use(eye), undefined);
    assert.equal(loaded.group.children.length, 0);
    assert.equal(loaded.doors.get('D_U12_U13'), 'open');
    assert.equal(loaded.doors.get('D_U09_U13'), 'locked');
    assert.equal(loaded.doors.get('D_U13_U15'), 'locked');
    loaded.scene.dispose();
  }
});

test('delayed forms retain one target and carry the missing claw through reload', async () => {
  const s = setup({ ud_part_foreArm_L: 0 });
  const first = s.dir.list[0]!;
  assert.ok(first.body.damage.isSevered('foreArm_L'));
  s.delayModel(true);
  s.shoot('head', 'shotgun');
  await s.step();
  assert.equal(s.dir.list.length, 1);
  assert.equal(s.dir.list[0], first);
  assert.equal(s.flags.ud_form, 1);
  s.delayModel(false);
  await s.step();
  assert.equal(s.dir.list.length, 1);
  assert.notEqual(s.dir.list[0], first);
  assert.ok(s.dir.list[0]!.body.damage.isSevered('foreArm_L'));
  s.shoot('torso', 'shotgun');
  assert.equal(s.flags.ud_form, 2);
  const loaded = setup({ ...s.flags });
  s.scene.dispose();
  assert.ok(loaded.dir.list[0]!.body.damage.isSevered('foreArm_L'));
  assert.ok(!loaded.dir.list[0]!.body.damage.isSevered('head'));
  loaded.shoot('head', 'pistol');
  assert.equal(loaded.scene.stage(), 'card');
  loaded.scene.dispose();
});

test('point blank pellets advance just one form and a third blast must hit the new skull', () => {
  const s = setup();
  s.shoot('head', 'shotgun');
  assert.equal(s.flags.ud_form, 1);
  s.shoot('torso', 'shotgun');
  assert.equal(s.flags.ud_form, 2);
  s.shoot('torso', 'shotgun');
  assert.equal(s.scene.stage(), 'laundry');
  for (let i = 0; i < 45; i++) s.dir.update(1 / 60, null);
  s.shoot('head', 'shotgun');
  assert.equal(s.scene.stage(), 'card');
  s.scene.dispose();
});

test('a wound during the parting exchange brings a rush, and body damage cannot bypass the skull', async () => {
  const s = setup();
  s.busy(true);
  await s.step();
  assert.deepEqual(s.lines, []);
  const damage = s.shoot('torso');
  assert.ok(!damage.dead);
  assert.equal(s.rushes, 1);
  for (let i = 0; i < 12 && !damage.dead; i++) s.shoot('torso');
  assert.equal(s.flags.ud_form, 2);
  assert.equal(s.scene.stage(), 'laundry');
  s.shoot('head');
  assert.equal(s.scene.stage(), 'card');
  s.scene.dispose();
});

test('hesitating lets the approach turn into an attack, but the player need not wait for a voice to finish', async () => {
  const s = setup({}, true);
  await s.step();
  assert.ok(s.lines.includes('armfight_priya_03'));
  s.air();
  s.enter('U12', 27, -21);
  await s.step();
  assert.deepEqual(s.lines, ['armfight_priya_03', 'ud_sorry']);
  assert.equal(s.rushes, 1);
  s.scene.dispose();
  assert.equal(s.dir.list.length, 0);
});

test('card holder can release the Washroom only from service and return without relocking it', async () => {
  const s = setup({ ud_card: true, ud_defeated: true });
  s.enter('U09', 40, -9);
  await s.step();
  assert.equal(s.doors.get('D_U09_U13'), 'locked');
  s.enter('U13', 40, -11);
  await s.step();
  assert.equal(s.doors.get('D_U09_U13'), 'open');
  assert.equal(s.doors.get('D_U06_U09'), 'open');
  assert.ok(s.saves.get('cp_ud_plant')!.ud_card);
  s.scene.dispose();
  const loaded = setup({ ...s.flags });
  assert.equal(loaded.doors.get('D_U09_U13'), 'open');
  assert.ok(loaded.dir.list.every(e => e.variant === 'shambler'));
  loaded.scene.dispose();
});

test('north isolation requires the card and restores a quiet bypass without replaying the call', async () => {
  const reader = new THREE.Vector3(40, 5.65, -29.55);
  const early = setup();
  early.enter('U13', 40, -28.6);
  assert.equal(early.use(reader), undefined);
  early.scene.dispose();
  const s = setup({ ud_card: true }, true);
  s.enter('U13', 40, -28.6);
  await s.step();
  assert.equal(s.doors.get('D_U13_U14_N'), 'locked');
  assert.equal(s.use(reader), 'ud_isolate_steam');
  assert.equal(s.use(reader), undefined);
  assert.equal(s.steam.at(-1), true);
  assert.equal(s.doors.get('D_U13_U14_N'), 'open');
  assert.equal(s.doors.get('D_U13_U15'), 'locked');
  assert.equal(s.doors.get('D_U13_U21'), 'open');
  assert.equal(s.rushes, 0);
  assert.deepEqual(s.lines, call);
  s.air();
  await s.step();
  const save = s.saves.get('cp_ud_isolated')!;
  assert.ok(save.ud_patch && save.ud_isolated);
  s.scene.dispose();
  assert.equal(s.dir.list.length, 0);
  const restored = setup(save);
  assert.deepEqual(restored.lines, []);
  assert.equal(restored.steam.at(-1), true);
  restored.enter('U14', 43, -19.5);
  await restored.step();
  assert.equal(restored.burns, 0);
  restored.enter('U15', 56, -12);
  await restored.step();
  assert.equal(restored.scene.stage(), 'annex');
  restored.scene.dispose();
});

test('cleared posts stay empty on reload and the last kill releases the route before the outlet', async () => {
  const s = setup({ ud_card: true });
  s.enter('U14', 40, -20);
  await s.step();
  assert.equal(s.rushes, plantPosts.length);
  for (const e of s.dir.list) e.body.hurt('torso', 1e6);
  s.dir.update(1 / 60, null);
  await s.step();
  assert.equal(s.scene.stage(), 'annex');
  const saved = s.saves.get('cp_ud_ring')!;
  s.scene.dispose();
  const loaded = setup(saved);
  assert.equal(loaded.dir.list.length, 0);
  loaded.scene.dispose();
});

test('service restores migrate past Priya, the Plant hazard is avoidable and Mina’s call follows the live traversal', async () => {
  const s = setup({ ud_guided: true }, true);
  assert.equal(s.dir.list.length, plantPosts.length);
  assert.ok(s.flags.ud_card);
  assert.equal(s.doors.get('D_U13_U15'), 'locked');
  s.enter('U14', 40, -20);
  await s.step();
  assert.equal(s.burns, 0);
  assert.deepEqual(s.lines, []);
  s.enter('U14', 43, -19.5);
  await s.step();
  await s.step();
  assert.equal(s.burns, 1);
  s.enter('U14', 49, -20);
  await s.step();
  assert.deepEqual(s.lines, call);
  assert.equal(s.doors.get('D_U13_U15'), 'locked');
  assert.ok(s.saves.get('cp_ud_outlet')!.ud_driven);
  s.enter('U21', 56, -24);
  await s.step();
  assert.equal(s.scene.stage(), 'motor');
  s.enter('U21', 84, -24);
  alignMotor(s);
  assert.equal(s.use(motor), 'ud_motor');
  assert.ok(s.saves.get('cp_ud_motor')!.ud_motor);
  assert.equal(s.doors.get('D_U13_U15'), 'open');
  s.enter('U15', 56, -12);
  await s.step();
  assert.equal(s.scene.stage(), 'power');
  assert.equal(s.doors.get('D_U15_U16'), 'open');
  assert.ok(!s.saves.has('cp_ud_lock'));
  assert.ok(!s.flags.ud_patch);
  s.air();
  await s.step();
  assert.ok(s.saves.get('cp_ud_lock')!.ud_patch);
  s.scene.dispose();
  assert.equal(s.dir.list.length, 0);

  const next = setup({ ...s.saves.get('cp_ud_lock')! });
  assert.equal(next.dir.list.length, 0);
  assert.equal(next.scene.stage(), 'power');
  assert.deepEqual(next.objectives, ['power']);
  assert.deepEqual(next.lines, []);
  assert.equal(next.use(desk), 'ud_lift_power');
  assert.ok(!next.flags.ud_swiped, 'offline reader diagnoses the board');
  assert.equal(next.use(anchors.get('ud_transfer')!), 'ud_transfer');
  assert.equal(next.use(anchors.get('ud_reserve')!), 'ud_reserve');
  assert.ok(next.saves.get('cp_ud_north')!.ud_balanced);
  assert.deepEqual(next.lines, ['ud_hunt_desk']);
  assert.equal(next.use(desk), 'ud_lift_power');
  await next.step();
  await next.step();
  assert.equal(next.advanced, 1);
  assert.ok(next.flags.ud_lift_power);
  next.scene.dispose();
});

test('a fast swipe while the Arrival call is pending does not truncate it or start a second handoff', async () => {
  const s = setup({ ud_driven: true, ud_lock: true, ud_reserve: true, ud_transfer: true }, true);
  assert.ok(s.flags.ud_motor, 'saves already inside the lock retain access');
  assert.deepEqual(s.lines, call);
  assert.equal(s.use(desk), 'ud_lift_power');
  assert.equal(s.use(desk), undefined);
  await s.step();
  assert.equal(s.advanced, 0);
  const beforeRadioEnds = { ...s.flags };
  s.air();
  await s.step();
  await s.step();
  assert.equal(s.advanced, 1);
  assert.ok(s.flags.ud_patch && s.flags.ud_lift_power);
  s.scene.dispose();
  const loaded = setup(beforeRadioEnds, true);
  assert.deepEqual(loaded.lines, call);
  assert.equal(loaded.use(desk), undefined);
  await loaded.step();
  assert.equal(loaded.advanced, 0);
  loaded.air();
  await loaded.step();
  assert.equal(loaded.advanced, 1);
  assert.ok(loaded.flags.ud_lift_power);
  loaded.scene.dispose();
});

test('a drained crossing survives an overload and the desk cannot commit until the load is shed', async () => {
  const s = setup({ ud_card: true, ud_driven: true, ud_patch: true, ud_annex: true });
  s.enter('U22', 59, -39);
  await s.step();
  assert.equal(s.use(new THREE.Vector3(59, 5.5, -40.2)), 'ud_drain');
  const save = s.saves.get('cp_ud_sump')!;
  assert.ok(save.ud_sump && !save.ud_motor);
  s.scene.dispose();
  const drained = setup(save);
  drained.enter('U21', 84, -24);
  alignMotor(drained);
  assert.equal(drained.use(motor), 'ud_motor');
  drained.enter('U15', 56, -12);
  await drained.step();
  assert.equal(drained.use(anchors.get('ud_reserve')!), 'ud_reserve');
  assert.equal(drained.use(anchors.get('ud_transfer')!), 'ud_transfer');
  assert.equal(drained.use(desk), 'ud_lift_power');
  assert.ok(!drained.flags.ud_swiped && !drained.flags.ud_balanced);
  drained.scene.dispose();
  for (const control of ['ud_lights', 'ud_sump']) {
    const last = setup({ ...drained.flags });
    assert.equal(last.use(anchors.get(control)!), control);
    assert.equal(last.flags[control], false);
    assert.ok(last.flags.ud_balanced);
    assert.equal(last.use(desk), 'ud_lift_power');
    assert.equal(last.use(anchors.get(control)!), undefined);
    assert.ok(last.flags.ud_swiped);
    last.scene.dispose();
    assert.equal(last.use(desk), undefined);
  }
});
