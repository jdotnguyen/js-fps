import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { posesJson } from '../data/poseFiles.ts';
import killsJson from '../data/kills.json' with { type: 'json' };
import type { GoreSystem } from '../actors/gore.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { validate } from '../core/validate.ts';
import type { EventMap } from '../core/events.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { validateKillTable } from '../data/types/kills.ts';
import { NpcDirector } from './npcs.ts';
import { JOINT_NAMES, type JointName } from '../actors/skeleton.ts';
import type { BodyModelLibrary } from '../actors/bodyModelLibrary.ts';
import { creatureLib, necromorphModel } from '../actors/blade/bladeTestKit.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import vossPack from '../data/cast/voss/mocap.json' with { type: 'json' };
import priyaPack from '../data/cast/priya/mocap.json' with { type: 'json' };
import climaxJson from '../data/episodes/ep01/sequences/action_climax.json' with { type: 'json' };
import { sharedMocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { ANKLE_CLEARANCE, OVERSTRETCH_RELEASE_S } from '../actors/footIk.ts';
import type { FootstepEvent } from '../actors/humanoid.ts';
import { loadMainCast, makeLib, type MainCastModel } from '../actors/castModelTestKit.ts';

/**
 * Lab B's anchors from slice01 (her route and contact marks), moved so the gallery glass (`labb_glass`) is at the origin:
 * the pane at z = 0, Lab B toward +z. She waits at `labb_victim`, 4.5 m behind the glass.
 */
const LAB_B: Record<string, Spot> = (() => {
  const all = (readLevel('slice01') as { rooms: Array<{ anchors?: Array<{ id: string; pos: number[] }> }> }).rooms.flatMap((r) => r.anchors ?? []);
  const glass = all.find((a) => a.id === 'labb_glass')!.pos;
  return Object.fromEntries(all.map((a) => [a.id, { x: a.pos[0]! - glass[0]!, y: a.pos[1]!, z: a.pos[2]! - glass[2]! }]));
})();

/** The Lab B kill on Voss (optional bodyModels for real blade creature), on Lab B's anchors with the glass at z = 0. */
function setup(opts: { bodyModels?: BodyModelLibrary; fps?: number; kills?: unknown; playerHead?: THREE.Vector3 } = {}) {
  const fps = opts.fps ?? 60;
  /** Every sound and gore call, with when it came. */
  const fired: Array<{ name: string; at: number }> = [];
  const goreCalls: Array<{ kind: string; at?: THREE.Vector3; size?: number; band?: { min: number; max: number }; anchor?: THREE.Object3D; s?: number }> = [];
  const goreCall = (c: (typeof goreCalls)[number]): void => {
    goreCalls.push(c);
    fired.push({ name: `gore ${c.kind}`, at: now });
  };
  const gore = {
    // A tight burst (spread under 1) is blood she coughs up.
    burst: (at: THREE.Vector3, _dir: unknown, _count?: number, _dark?: boolean, _clip?: unknown, spread = 1) =>
      goreCall({ kind: spread < 1 ? 'cough' : 'burst', at: at.clone() }),
    chunks: () => goreCall({ kind: 'chunks' }),
    pool: () => goreCall({ kind: 'pool' }),
    spurt: () => goreCall({ kind: 'spurt' }),
    drip: (anchor: THREE.Object3D, point: THREE.Vector3, s: number) => {
      anchor.updateWorldMatrix(true, false);
      goreCall({ kind: 'drip', anchor, at: anchor.localToWorld(point.clone()), s });
    },
    glassMark: (at: THREE.Vector3, _n: THREE.Vector3, kind: string, size: number, opts: { band?: { min: number; max: number } }) =>
      goreCall({ kind: `glass:${kind}`, at: at.clone(), size, ...(opts.band ? { band: opts.band } : {}) }),
  } as unknown as GoreSystem;
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const emitted: Array<{ name: string; at: number; payload?: unknown }> = [];
  const sounds: string[] = [];
  const warnings: string[] = [];
  let now = 0;
  const npcs = new NpcDirector({
    ctx: { poses: new PoseLibrary(loadPoseFile(posesJson)), gore, ...(opts.bodyModels ? { bodyModels: opts.bodyModels } : {}) },
    nav: null,
    colliders: null,
    player: () => {
      const head = opts.playerHead ?? new THREE.Vector3(0, 1.62, -3);
      return { feet: head.clone().setY(0), head: head.clone() };
    },
    emit: (name, payload) => {
      emitted.push({ name, at: now, payload });
      for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
    },
    listen: (name, fn) => {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      set.add(fn);
      return () => set.delete(fn);
    },
    sfx: (ids) => {
      fired.push({ name: `sfx ${ids[0]}`, at: now });
      const id = ids.find((i) => ['fleshTear', 'glassThud', 'drip', 'zombieVoice'].includes(i));
      if (id) sounds.push(id);
      return id !== undefined;
    },
    warn: (m) => warnings.push(m),
    kills: validate(validateKillTable, opts.kills ?? killsJson, 'kills'),
  });
  npcs.setResolver((ref) => {
    const a = LAB_B[String(ref).replace(/^anchor:/, '')];
    return { pos: a ?? { x: 0, y: 1.5, z: 0 } };
  });
  npcs.spawnFromLevel([{ id: 'researcher_b', look: 'voss', pos: LAB_B['labb_victim']!, yaw: 0, pose: 'typing', transformable: true }]);
  const camera = new THREE.Vector3(0, 1.62, -3);
  const step = (seconds: number, each?: () => void): void => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      now += 1 / fps;
      npcs.update(1 / fps, camera);
      each?.();
    }
  };
  const say = (id: string): void => {
    for (const fn of [...(handlers.get('speech:ended') ?? [])]) fn({ id, speaker: 'crew_lab' });
  };
  const beatAt = (b: string): number => emitted.find((e) => e.name === `kill:${b}`)?.at ?? -1;
  return { npcs, goreCalls, emitted, fired, sounds, warnings, step, say, beatAt, time: () => now };
}

const KILL = { npc: 'researcher_b', kind: 'grownInside', glass: 'anchor:labb_glass', lines: { scratch: 'drop_voss_01', glass: 'drop_voss_02' } };

// ------------------------------------------------------------------ the fixed clock (voss-death-scene, infection-kills)

/**
 * One Lab B kill whose question ends `asked` s in, played at `fps`; the scream ends 5 s after the glass beat starts, or
 * never. Every beat start from panic to the end of still, and every sound, gore call and stinger in that time, in seconds
 * on the kill's clock: from the frame the question's end reaches the kill, where panic begins.
 */
function onTheClock(opts: { asked: number; fps?: number; scream?: boolean }) {
  const g = setup(opts.fps !== undefined ? { fps: opts.fps } : {});
  void g.npcs.command('kill', KILL);
  g.step(opts.asked);
  const asked = g.time();
  g.say('drop_voss_01');
  let screamed = false;
  g.step(16, () => {
    if (opts.scream === false || screamed || g.beatAt('glass') < 0 || g.time() - g.beatAt('glass') < 5) return;
    screamed = true;
    g.say('drop_voss_02');
  });
  const start = g.beatAt('panic');
  assert.ok(start > asked && start - asked <= 1 / (opts.fps ?? 60) + 1e-6, `panic begins on the frame after the question (${(start - asked).toFixed(3)} s)`);
  const end = g.beatAt('creature');
  assert.ok(end > 0, 'the still beat ended');
  const beats = ['panic', 'glass', 'arch', 'burst', 'still', 'creature'].map((b) => ({ name: b, at: g.beatAt(b) - start }));
  const events = [...g.fired, ...g.emitted.filter((e) => e.name === 'score:stinger')]
    .filter((e) => e.at > start - 1e-6 && e.at < end - 1e-6)
    .map((e) => ({ name: e.name, at: e.at - start }));
  return { beats, events };
}

/** The same things, each within one frame of `fps` (the slower run). */
function sameTimes(a: ReturnType<typeof onTheClock>, b: ReturnType<typeof onTheClock>, fps: number): void {
  for (const key of ['beats', 'events'] as const) {
    // By name, so two events a frame apart in one run and in the same frame in the other still pair up.
    const byName = (list: typeof a.beats): typeof a.beats => [...list].sort((p, q) => p.name.localeCompare(q.name) || p.at - q.at);
    const [x, y] = [byName(a[key]), byName(b[key])];
    assert.deepEqual(x.map((e) => e.name), y.map((e) => e.name), key);
    x.forEach((e, i) => assert.ok(Math.abs(e.at - y[i]!.at) <= 1 / fps + 1e-6, `${e.name} at ${e.at.toFixed(3)} s and ${y[i]!.at.toFixed(3)} s`));
  }
}

test('Different arrivals: the question ending at 3 s or at 12 s gives the same beats and events, to the frame', () => {
  sameTimes(onTheClock({ asked: 3 }), onTheClock({ asked: 12 }), 60);
});

test('Different frame rates: 30 fps and 144 fps give the same beats and events, to a frame of the slower', () => {
  sameTimes(onTheClock({ asked: 3, fps: 30 }), onTheClock({ asked: 3, fps: 144 }), 30);
});

test('Scream missing: the arch, burst and still beats start when they do with it', () => {
  sameTimes(onTheClock({ asked: 3 }), onTheClock({ asked: 3, scream: false }), 60);
});

// ------------------------------------------------------------------ waiting for the question (voss-death-scene D6, gallery-drop)

test('look: a glance at an NPC follows their head while it lasts; an unknown target warns and does nothing', () => {
  const beat = { id: 'wait', poses: ['idle'], convulse: 0, until: 'time', s: 3, max: 3, events: [{ t: 0.2, do: 'look', target: 'npc:watcher', hold: 1.5 }, { t: 2, do: 'look', target: 'npc:nobody' }] };
  const g = motionSetup({ beats: [beat] });
  g.npcs.spawnFromLevel([{ id: 'watcher', look: 'giles', pos: { x: -2.5, y: 0, z: -3 }, yaw: 0, pose: 'idle' }]);
  const watcher = g.npcs.actor('watcher')!;
  g.start();
  g.step(1.2);
  const target = g.actor.body.lookTarget;
  // (Read as her frame began; his body has moved on a little since.)
  assert.ok(target && target.distanceTo(watcher.body.jointWorld('head', new THREE.Vector3())) < 0.05, 'she looks at his head');
  watcher.place({ x: 2.5, y: 0, z: -3 }, 0);
  g.step(0.1);
  assert.ok(g.actor.body.lookTarget!.x > 2, 'and follows him when he moves');
  g.step(0.6);
  assert.equal(g.actor.body.lookTarget, null, 'the glance ends after its hold');
  g.step(0.5);
  assert.ok(g.warnings.some((w) => w.includes('nobody to look at as "npc:nobody"')), g.warnings.join('; '));
  assert.equal(g.actor.body.lookTarget, null);
});

test('live palm contacts use the same lab-face points and frames as the prints and strikes', () => {
  const g = setup();
  void g.npcs.command('kill', KILL);
  g.step(1);
  g.say('drop_voss_01');
  g.step(11);
  const hits = g.emitted.filter((e) => e.name === 'kill:palm');
  const prints = g.goreCalls.filter((c) => c.kind === 'glass:print');
  const strikes = g.fired.filter((c) => c.name === 'sfx palm_glass_hit');
  assert.ok(hits.length > 0);
  assert.equal(hits.length, prints.length);
  assert.deepEqual(hits.map((hit) => hit.at), strikes.map((strike) => strike.at));
  for (const [i, hit] of hits.entries()) {
    const p = hit.payload as EventMap['kill:palm'];
    assert.equal(p.npc, KILL.npc);
    assert.equal(p.glass, KILL.glass);
    assert.deepEqual(p.at, prints[i]!.at);
    assert.ok(Math.abs(p.at.z - 0.06) < 1e-6 && p.mouth.z === p.at.z);
  }
  assert.deepEqual(new Set(hits.map((hit) => (hit.payload as EventMap['kill:palm']).hand)), new Set(['L', 'R']));
});

test('a restored kill (instant) leaves the torn corpse and the standing creature, with no gore or sounds replayed', () => {
  const g = setup();
  void g.npcs.command('kill', { ...KILL, instant: true });
  const voss = g.npcs.actor('researcher_b')!;
  assert.equal(voss.body.alive, false);
  assert.ok(voss.body.chestTorn);
  assert.ok(g.npcs.actor('researcher_b_creature', false));
  g.step(2);
  assert.ok(!g.emitted.some((e) => e.name === 'creature:glassHit' || e.name === 'creature:pound'));
  assert.ok(!g.fired.some((e) => e.name === 'sfx creature_glass_hit'));
  assert.equal(g.goreCalls.length, 0);
  assert.ok(!g.emitted.some((e) => e.name === 'kill:palm'));
  assert.equal(g.sounds.length, 0);
  g.npcs.reset();
  const again = g.npcs.actor('researcher_b')!;
  assert.ok(again.body.alive && !again.body.chestTorn, 'a new game has Voss alive at her desk');
  assert.equal(g.npcs.actor('researcher_b_creature', false), null);
});

test('a converted kill turns the victim herself and spawns no creature', () => {
  const g = setup();
  void g.npcs.command('kill', { npc: 'researcher_b', kind: 'converted', instant: true });
  assert.equal(g.npcs.actor('researcher_b')!.body.infection, 3);
  assert.equal(g.npcs.actor('researcher_b_creature', false), null);
});

test('a restored kill fires no stingers', () => {
  const g = setup();
  void g.npcs.command('kill', { ...KILL, instant: true });
  assert.equal(g.emitted.filter((e) => e.name === 'score:stinger').length, 0);
});

// ---- mauled (infection-kills / medbay-attack specs): an attacker that is already there kills her by hand.
// A pane on z = 0 seen from z < 0 (Jay's side); Priya pleads at it from z = 0.4; the cart is 1.4 m behind it.

const MARKS: Record<string, { x: number; y: number; z: number }> = {
  pane: { x: 0, y: 1.5, z: 0 },
  // She sits against the west wall, then backs into the corner away from it.
  sit: { x: -2.2, y: 0, z: 0.9 },
  cower: { x: -2.7, y: 0, z: 0.6 },
  // It comes along the glass from the surgery door, past Jay, and takes her in the corner.
  along: { x: 2.4, y: 0, z: 0.7 },
  impale: { x: -2.1, y: 0, z: 0.6 },
  around: { x: 1.3, y: 0, z: 1.2 },
  // The attacker's right hand reaches 0.61 m ahead and 0.32 m to its right in its slam pose: it stands so that lands on the cart.
  slamSpot: { x: -0.32, y: 0, z: 2.01 },
  slamFace: { x: -0.32, y: 0, z: 0.5 },
  cart: { x: 0, y: 0.925, z: 1.4 },
  throwAt: { x: -0.2, y: 1.45, z: 0.0 },
  rest: { x: -0.2, y: 0, z: 0.6 },
  exit: { x: 2.4, y: 0, z: 0.7 },
  surgery: { x: 4.2, y: 0, z: 3.5 },
};

/** The R08 beats on a small test room (design D16): plead, impale, carry, slam, throw, still. */
export const MAULED_TEST_STYLE = {
  kind: 'mauled',
  glassStand: 0.55,
  beats: [
    {
      id: 'plead', poses: ['kill_backaway_0', 'kill_backaway_1'], period: 0.5, convulse: 0, until: 'time', s: 6.5, max: 8, lines: ['plea'],
      events: [{ t: 0, do: 'haulTo', mark: 'impale', via: ['along'], faceMark: 'cower', speed: 1.1 }, { t: 0.4, do: 'backTo', mark: 'cower', speed: 0.45 }],
    },
    {
      id: 'impale', startWhen: 'inReach', reach: 0.75, poses: ['kill_impaled'], blend: 0.08, convulse: 0.5, until: 'time', s: 1.4, max: 2, lines: ['scream'],
      events: [
        { t: 0, do: 'attackerPose', pose: 'maul_impale', blend: 0.08 },
        { t: 0, do: 'grip', hand: 'R', joint: 'chest' },
        { t: 0, do: 'sfx', id: ['impale_backstab'], joint: 'chest' },
        { t: 0.05, do: 'gore', kind: 'spurt', joint: 'chest', s: 2 },
        { t: 0.08, do: 'gore', kind: 'burst', joint: 'chest', count: 120 },
        { t: 0.3, do: 'gore', kind: 'pool', joint: 'chest', size: 0.8 },
      ],
    },
    {
      id: 'carry', poses: ['kill_carried'], blend: 0.35, convulse: 0.35, until: 'time', s: 3.2, max: 4,
      events: [{ t: 0, do: 'attackerPose', pose: 'maul_carry' }, { t: 0, do: 'haulTo', mark: 'slamSpot', faceMark: 'slamFace', speed: 1.2 }, { t: 1, do: 'gore', kind: 'pool', joint: 'chest', size: 0.3 }],
    },
    {
      id: 'slam', poses: ['kill_slammed'], convulse: 0.6, until: 'impacts', impacts: 3, max: 6,
      lines: ['scream_full', 'cry_cut', 'gasp_wet', ''],
      events: [{ t: 0, do: 'grip', hand: 'R', joint: 'head' }, { t: 0.4, do: 'slam', mark: 'cart' }, { t: 1.5, do: 'slam', mark: 'cart' }, { t: 2.5, do: 'slam', mark: 'cart' }],
    },
    {
      id: 'throw', poses: ['kill_thrown'], blend: 0.08, convulse: 0.2, until: 'time', s: 1.8, max: 2.5,
      events: [{ t: 0, do: 'grip', release: true }, { t: 0, do: 'throw', mark: 'throwAt', s: 0.5 }, { t: 0.55, do: 'pose', pose: 'kill_slide', blend: 0.5 }],
    },
    {
      id: 'still', poses: ['corpseProne'], convulse: 0, until: 'time', s: 6, max: 6,
      events: [
        { t: 0, do: 'die', pose: 'corpseProne', blend: 0.6 },
        { t: 0.3, do: 'gore', kind: 'pool', joint: 'chest', size: 1.0 },
        { t: 0.8, do: 'haulTo', mark: 'surgery', via: ['exit'], speed: 1.2 },
        { t: 2, do: 'gore', kind: 'pool', joint: 'chest', size: 1.4 },
      ],
    },
  ],
};

/** The engine's older grips (still in the engine for other users): pinned by the hair, then dragged by the ankle. */
const DRAG_TEST_STYLE = {
  kind: 'mauled',
  beats: [
    { id: 'plead', poses: ['kill_glass_0'], convulse: 0, until: 'time', s: 0.5, max: 1 },
    { id: 'grab', poses: ['kill_grabbed'], convulse: 0.3, until: 'time', s: 4.5, max: 5, events: [{ t: 0, do: 'pin', behind: 0.42, side: 0.1 }, { t: 0, do: 'attackerPose', pose: 'maul_grip' }, { t: 0, do: 'grip', hand: 'R', joint: 'head' }] },
    { id: 'haul', poses: ['kill_hauled'], convulse: 0.4, until: 'time', s: 3.2, max: 4, events: [{ t: 0, do: 'attackerPose', pose: 'maul_haul' }, { t: 0, do: 'haulTo', mark: 'around', speed: 1.3 }] },
    {
      id: 'drag', poses: ['kill_dragged'], convulse: 0.05, until: 'time', s: 5, max: 6,
      events: [{ t: 0, do: 'attackerPose', pose: 'maul_drag' }, { t: 0, do: 'pin', behind: 1.2, side: 0.15 }, { t: 0, do: 'grip', hand: 'R', joint: 'foot_R' }, { t: 0, do: 'drag', mark: 'exit', speed: 1.0 }, { t: 2.6, do: 'drag', mark: 'surgery', speed: 1.0 }],
    },
    { id: 'still', poses: ['corpseProne'], convulse: 0, until: 'time', s: 1, max: 1, events: [{ t: 0, do: 'grip', release: true }, { t: 0, do: 'die', pose: 'corpseProne', blend: 0.6 }] },
  ],
};

type Spot = { x: number; y: number; z: number };
function mauledSetup(
  extraStyles: Record<string, unknown> = {},
  opts: { marks?: Record<string, Spot>; priya?: Spot; thing?: Spot; jay?: Spot; bodyModels?: BodyModelLibrary } = {},
) {
  const marks = opts.marks ?? MARKS;
  const jay = opts.jay ?? { x: 0.3, y: 0, z: -0.5 };
  type Clip = { axis: string; at: number; keep: string };
  const goreCalls: Array<{ kind: string; at?: THREE.Vector3; clip?: Clip | undefined; along?: THREE.Vector3 | undefined; size?: number }> = [];
  const gore = {
    burst: (at: THREE.Vector3, _d: THREE.Vector3, _n: number, _dark: unknown, clip?: Clip) => void goreCalls.push({ kind: 'burst', at: at.clone(), clip }),
    chunks: (at: THREE.Vector3, _d: THREE.Vector3, _n: number, clip?: Clip) => void goreCalls.push({ kind: 'chunks', at: at.clone(), clip }),
    pool: (at: THREE.Vector3, size: number) => void goreCalls.push({ kind: 'pool', at: at.clone(), size }),
    spurt: (bone: THREE.Object3D, _p: THREE.Vector3, _d: THREE.Vector3, _s: number, _dark: unknown, clip?: Clip) =>
      void goreCalls.push({ kind: 'spurt', at: bone.getWorldPosition(new THREE.Vector3()), clip }),
    glassMark: (at: THREE.Vector3, _n: THREE.Vector3, kind: string, size: number, opts: { along?: THREE.Vector3 } = {}) =>
      void goreCalls.push({ kind: `glass:${kind}`, at: at.clone(), along: opts.along?.clone(), size }),
  } as unknown as GoreSystem;
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const emitted: Array<{ name: string; at: number; payload: unknown }> = [];
  const sounds: string[] = [];
  /** livelier-cart-slam: what the slams play (with the take), throw, move and lay out. */
  const takes: Array<{ id: string; variant: number | undefined }> = [];
  const bursts: Array<{ at: THREE.Vector3; reach: number; strength: number; along?: THREE.Vector3Like; toward?: THREE.Vector3Like }> = [];
  const props = new Map<string, { pos: THREE.Vector3; rotation: THREE.Quaternion }>([['r08_cart', { pos: new THREE.Vector3(0, 0, 47.4), rotation: new THREE.Quaternion() }]]);
  const moves: Array<{ id: string; pos: THREE.Vector3; rotation: THREE.Quaternion }> = [];
  const layouts: string[] = [];
  const warnings: string[] = [];
  let now = 0;
  const kills = validate(validateKillTable, { ...killsJson, mauledTest: MAULED_TEST_STYLE, dragTest: DRAG_TEST_STYLE, ...extraStyles }, 'kills');
  const emit = (name: string, payload: unknown): void => {
    emitted.push({ name, at: now, payload });
    for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
  };
  const npcs = new NpcDirector({
    ctx: { poses: new PoseLibrary(loadPoseFile(posesJson)), gore, ...(opts.bodyModels ? { bodyModels: opts.bodyModels } : {}) },
    nav: null,
    colliders: null,
    player: () => ({ feet: new THREE.Vector3(jay.x, 0, jay.z), head: new THREE.Vector3(jay.x, 1.62, jay.z) }),
    emit,
    listen: (name, fn) => {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      set.add(fn);
      return () => set.delete(fn);
    },
    sfx: (ids, _at, _gain, variant) => {
      sounds.push(ids[0]!);
      takes.push({ id: ids[0]!, variant });
      return true;
    },
    warn: (m) => warnings.push(m),
    kills,
    burst: (at, reach, strength, o) => void bursts.push({ at: new THREE.Vector3(at.x, at.y, at.z), reach, strength, ...(o.along ? { along: o.along } : {}), ...(o.toward ? { toward: o.toward } : {}) }),
    propPose: (id) => {
      const q = props.get(id);
      return q ? { pos: q.pos.clone(), rotation: q.rotation.clone() } : null;
    },
    moveProp: (id, pos, rotation) => {
      props.set(id, { pos: pos.clone(), rotation: rotation.clone() });
      moves.push({ id, pos: pos.clone(), rotation: rotation.clone() });
    },
    layOut: (group) => void layouts.push(group),
  });
  npcs.setResolver((ref) => {
    const name = String(ref).replace(/^anchor:/, '');
    const p = marks[name];
    return p ? { pos: p } : null;
  });
  npcs.spawnFromLevel([
    { id: 'priya', look: 'priya', pos: opts.priya ?? MARKS['sit']!, yaw: 0, pose: 'idle' },
    { id: 'r08_thing', look: 'lab_creature', pos: opts.thing ?? { x: 3.2, y: 0, z: 3.0 }, yaw: 0, pose: 'idle' },
  ]);
  const camera = new THREE.Vector3(jay.x, 1.62, jay.z);
  const step = (seconds: number, each?: () => void): void => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      now += 1 / 60;
      npcs.update(1 / 60, camera);
      each?.();
    }
  };
  const beatAt = (b: string): number => emitted.find((e) => e.name === `kill:${b}`)?.at ?? -1;
  const beat = (): string | null => npcs.kills.running('priya')?.beatId ?? null;
  return { npcs, goreCalls, emitted, sounds, takes, bursts, props, moves, layouts, warnings, step, beatAt, beat, emit, time: () => now };
}

const MAUL_STEP = {
  npc: 'priya',
  kind: 'mauledTest',
  attacker: 'r08_thing',
  glass: 'anchor:pane',
  marks: Object.fromEntries(Object.keys(MARKS).map((k) => [k, `anchor:${k}`])),
};

/** The kill's beats as they began, without the impact, voice and throw events. */
const beatOrder = (g: ReturnType<typeof mauledSetup>): string[] =>
  g.emitted.filter((e) => e.name.startsWith('kill:') && !['kill:impact', 'kill:say', 'kill:cut', 'kill:thrown', 'kill:noticed'].includes(e.name)).map((e) => e.name.slice(5));

/** medbay-attack "No jump" (task 8.1): the attacker's largest move between two frames of a kill played live. */
function largestStep(g: ReturnType<typeof mauledSetup>, seconds: number, each?: () => void): number {
  const thing = g.npcs.actor('r08_thing')!;
  let last = thing.position.clone();
  let worst = 0;
  g.step(seconds, () => {
    worst = Math.max(worst, thing.position.distanceTo(last));
    last = thing.position.clone();
    each?.();
  });
  return worst;
}

test('mauled: the beats run plead, impale, carry, slam, throw, still, and she ends dead, limbs whole', async () => {
  const g = mauledSetup();
  let done = false;
  void g.npcs.command('kill', MAUL_STEP).then(() => (done = true));
  // Every new pose on both bodies: no bone is stretched or squashed (the posesSandbox check, headless).
  const bodies = [g.npcs.actor('priya')!.body, g.npcs.actor('r08_thing')!.body];
  let stretch = 0;
  g.step(26, () => {
    for (const b of bodies) for (const j of JOINT_NAMES) if (j !== 'root') stretch = Math.max(stretch, Math.abs(b.bones[j].scale.y - 1));
  });
  assert.ok(stretch < 1e-6, `bones keep their length (worst ${stretch.toFixed(4)})`);
  await Promise.resolve();
  assert.deepEqual(beatOrder(g), ['plead', 'impale', 'carry', 'slam', 'throw', 'still', 'done']);
  assert.ok(done, 'the kill step finishes');
  assert.equal(g.npcs.actor('priya')!.body.alive, false, 'she is dead');
  assert.ok(g.warnings.every((w) => !w.includes('unknown pose') && !w.includes('no mark') && !w.includes('never reached')), g.warnings.join('; '));
});

test('mauled: a kill with no attacker warns and does nothing', async () => {
  const g = mauledSetup();
  await g.npcs.command('kill', { ...MAUL_STEP, attacker: 'nobody' });
  assert.ok(g.warnings.some((w) => w.includes('needs an "attacker"')));
  assert.equal(g.npcs.kills.running('priya'), null);
});

test('No jump: the attacker never moves more than 0.3 m between two frames, from its first step to the end of the kill', () => {
  const g = mauledSetup();
  void g.npcs.command('kill', MAUL_STEP);
  const worst = largestStep(g, 26);
  assert.ok(worst <= 0.3, `largest step ${worst.toFixed(3)} m`);
});

test('No jump with a pin: a pinned attacker walks to her during play (the pin only places it for a skip or restore)', () => {
  const g = mauledSetup({}, { priya: { x: 0, y: 0, z: 0.4 } });
  void g.npcs.command('kill', { ...MAUL_STEP, kind: 'dragTest' });
  const worst = largestStep(g, 16);
  assert.ok(worst <= 0.3, `largest step ${worst.toFixed(3)} m`);
  assert.deepEqual(beatOrder(g), ['plead', 'grab', 'haul', 'drag', 'still', 'done']);
});

test('engine: a front impale (startWhen inReach, the test style) begins only once the creature stands within arm\'s reach of her, in front of her', () => {
  const g = mauledSetup();
  void g.npcs.command('kill', MAUL_STEP);
  const thing = g.npcs.actor('r08_thing')!;
  const priya = g.npcs.actor('priya')!;
  let gap = -1;
  let facing = Infinity;
  g.step(14, () => {
    if (gap < 0 && g.beat() === 'impale') {
      gap = Math.hypot(thing.position.x - priya.position.x, thing.position.z - priya.position.z);
      const want = Math.atan2(-(priya.position.x - thing.position.x), -(priya.position.z - thing.position.z));
      facing = Math.abs(Math.atan2(Math.sin(want - thing.body.heading), Math.cos(want - thing.body.heading)));
    }
  });
  assert.ok(gap >= 0 && gap <= 0.75, `it is ${gap.toFixed(2)} m from her when the impale begins`);
  assert.ok(facing < THREE.MathUtils.degToRad(60), `it faces her (${THREE.MathUtils.radToDeg(facing).toFixed(0)} deg off)`);
});

test('Backing away: she backs to the corner facing the creature, a step at a time, never moved instantly', () => {
  const g = mauledSetup();
  void g.npcs.command('kill', MAUL_STEP);
  const priya = g.npcs.actor('priya')!;
  const thing = g.npcs.actor('r08_thing')!;
  let last = priya.position.clone();
  let worstStep = 0;
  let worstFace = 0;
  g.step(6, () => {
    if (g.beat() !== 'plead') return;
    worstStep = Math.max(worstStep, priya.position.distanceTo(last));
    last = priya.position.clone();
    if (g.time() > 1.5) {
      const want = Math.atan2(-(thing.position.x - priya.position.x), -(thing.position.z - priya.position.z));
      worstFace = Math.max(worstFace, Math.abs(Math.atan2(Math.sin(want - priya.body.heading), Math.cos(want - priya.body.heading))));
    }
  });
  const cower = MARKS['cower']!;
  assert.ok(Math.hypot(priya.position.x - cower.x, priya.position.z - cower.z) < 0.1, `she reached the corner (${priya.position.x.toFixed(2)}, ${priya.position.z.toFixed(2)})`);
  assert.ok(worstStep < 0.05, `she backs away in small steps (${worstStep.toFixed(3)} m a frame at most)`);
  assert.ok(worstFace < THREE.MathUtils.degToRad(45), `she keeps facing it (${THREE.MathUtils.radToDeg(worstFace).toFixed(0)} deg off at worst)`);
  const said = g.emitted.filter((e) => e.name === 'kill:say').map((e) => (e.payload as { line: string }).line);
  assert.equal(said[0], 'plea', 'her plea plays as she backs away');
});

test('engine: pinned by the hair her head stays in the hand; dragged by the ankle her foot does (drag stays for other users)', () => {
  const g = mauledSetup({}, { priya: { x: 0, y: 0, z: 0.4 } });
  void g.npcs.command('kill', { ...MAUL_STEP, kind: 'dragTest' });
  const priya = g.npcs.actor('priya')!;
  const worst: Record<string, number> = { haul: 0, drag: 0 };
  let stepping = 0;
  g.step(16, () => {
    const b = g.beat();
    if (b !== 'haul' && b !== 'drag') return;
    if (g.time() - g.beatAt(b) < (b === 'drag' ? 1.6 : 0.2)) return; // the drag's pin walks round her first
    const gp = g.npcs.kills.gripPoints('priya');
    if (!gp) return;
    worst[b] = Math.max(worst[b]!, gp.joint.distanceTo(gp.hand));
    if (b === 'drag' && priya.body.carried === null) stepping++;
  });
  assert.ok(worst['haul']! <= 0.1, `her head was ${worst['haul']!.toFixed(3)} m from the hand at worst while hauled`);
  assert.ok(worst['drag']! <= 0.1, `her ankle was ${worst['drag']!.toFixed(3)} m from the hand at worst while dragged`);
  assert.equal(stepping, 0, 'she lies in the dragged pose, no walking legs');
});

test('mauled: thrown into the pane where it was aimed, she slides to the floor at its base and is left there', () => {
  const g = mauledSetup();
  void g.npcs.command('kill', MAUL_STEP);
  const priya = g.npcs.actor('priya')!;
  const hit: { contact: THREE.Vector3 | null } = { contact: null };
  g.step(26, () => {
    if (!hit.contact && g.emitted.some((e) => e.name === 'kill:thrown')) hit.contact = priya.body.jointWorld('head', new THREE.Vector3());
  });
  const contact = hit.contact;
  assert.ok(contact, 'she struck the pane');
  const aim = new THREE.Vector3(MARKS['throwAt']!.x, MARKS['throwAt']!.y, MARKS['throwAt']!.z);
  assert.ok(contact.distanceTo(aim) < 0.3, `her head met the pane ${contact.distanceTo(aim).toFixed(2)} m from the aimed point`);
  assert.ok(g.goreCalls.some((c) => c.kind === 'glass:splat' && c.at!.distanceTo(aim) < 0.15), 'the mark is where she struck');
  assert.ok(Math.abs(priya.position.y) < 0.02, `she is on the floor (${priya.position.y.toFixed(2)})`);
  assert.ok(priya.position.z > 0 && priya.position.z < 0.75, `at the base of the pane (z ${priya.position.z.toFixed(2)})`);
});

// priya-cart-throw-death D2: a toss flies her off the blade onto a floor mark; the landing is an impact, and no glass is struck.
test('mauled: a toss flies her off the hold along an arc onto its floor mark, and the landing cuts her voice as an impact', () => {
  const style = {
    kind: 'mauled',
    beats: [
      { id: 'hold', poses: ['kill_carried'], convulse: 0, until: 'time', s: 1, max: 1, events: [{ t: 0, do: 'grip', hand: 'R', joint: 'chest', lift: 0.6 }] },
      { id: 'toss', poses: ['kill_thrown'], convulse: 0, until: 'time', s: 1.2, max: 1.5, lines: ['scream_toss', ''], events: [{ t: 0, do: 'toss', mark: 'land', s: 0.5, arc: 0.7 }] },
      { id: 'still', poses: ['crawl'], convulse: 0, until: 'time', s: 0.5, max: 0.5 },
    ],
  };
  const g = mauledSetup({ tossTest: style }, { marks: { ...MARKS, land: { x: 1.6, y: 0, z: 1.9 } }, priya: { x: 0, y: 0, z: 1.2 }, thing: { x: 0, y: 0, z: 1.75 } });
  void g.npcs.command('kill', { ...MAUL_STEP, kind: 'tossTest', marks: { ...MAUL_STEP.marks, land: 'anchor:land' } });
  const priya = g.npcs.actor('priya')!;
  let last = priya.position.clone();
  let worst = 0;
  let peak = 0;
  g.step(3.5, () => {
    if (g.beat() === 'toss') {
      worst = Math.max(worst, priya.position.distanceTo(last));
      peak = Math.max(peak, priya.position.y);
    }
    last = priya.position.clone();
  });
  assert.deepEqual(beatOrder(g), ['hold', 'toss', 'still', 'done']);
  assert.ok(Math.hypot(priya.position.x - 1.6, priya.position.z - 1.9) < 1e-3 && Math.abs(priya.position.y) < 1e-6, `she lies on the mark (${priya.position.x.toFixed(2)}, ${priya.position.y.toFixed(2)}, ${priya.position.z.toFixed(2)})`);
  assert.ok(worst < 0.5, `never more than 0.5 m in a frame (${worst.toFixed(3)})`);
  assert.ok(peak > 0.3, `she flies (${peak.toFixed(2)} m up)`);
  const tossAt = g.beatAt('toss');
  const impact = g.emitted.find((e) => e.name === 'kill:impact');
  assert.ok(impact && Math.abs(impact.at - tossAt - 0.5) < 2 / 60, `the landing is an impact as she lands (${impact ? (impact.at - tossAt).toFixed(3) : 'none'})`);
  assert.ok(g.emitted.some((e) => e.name === 'kill:cut' && Math.abs(e.at - impact!.at) < 1e-9), 'and cuts her voice');
  assert.ok(g.emitted.some((e) => e.name === 'kill:say' && (e.payload as { line: string }).line === 'scream_toss'), 'she screamed as she was thrown');
  assert.ok(!g.goreCalls.some((c) => c.kind.startsWith('glass:')), 'no glass is struck');
  assert.ok(!g.emitted.some((e) => e.name === 'kill:thrown'));
});

// ---- "It notices him" (medbay-attack spec): the attacker stops once on its way to her and stares at Jay.

const STARE_STYLE = {
  ...MAULED_TEST_STYLE,
  noticed: { kind: 'stare', at: 2.2, hold: 1.5, target: 'player' },
  beats: [
    { id: 'plead', poses: ['kill_glass_0', 'kill_glass_1'], period: 0.5, convulse: 0, until: 'time', s: 6, max: 7, events: [{ t: 0, do: 'haulTo', mark: 'approach', faceMark: 'pane', speed: 1.0 }] },
    ...MAULED_TEST_STYLE.beats.slice(1),
  ],
};
MARKS['approach'] = { x: 0.15, y: 0, z: 0.85 };

function stareSetup() {
  const g = mauledSetup({ stareTest: STARE_STYLE }, { priya: { x: 0, y: 0, z: 0.4 } });
  const step = { ...MAUL_STEP, kind: 'stareTest', marks: { ...MAUL_STEP.marks, approach: 'anchor:approach' } };
  return { g, step };
}

/** Yaw (rad) from the attacker's facing to Jay's eye. */
function offJay(thing: { position: THREE.Vector3; body: { heading: number } }): number {
  const eye = new THREE.Vector3(0.3, 1.62, -0.5);
  const want = Math.atan2(-(eye.x - thing.position.x), -(eye.z - thing.position.z));
  return Math.abs(Math.atan2(Math.sin(want - thing.body.heading), Math.cos(want - thing.body.heading)));
}

function runStare(bangAt: number[]) {
  const { g, step } = stareSetup();
  void g.npcs.command('kill', step);
  const thing = g.npcs.actor('r08_thing')!;
  const stares: Array<{ at: number; pos: THREE.Vector3 }> = [];
  let still = 0;
  let faced = Infinity;
  let approachGap = -1;
  const pending = [...bangAt];
  g.step(8, () => {
    while (pending.length && g.time() >= pending[0]!) {
      pending.shift();
      g.emit('kill:notice', { npc: 'priya' });
    }
    const staring = g.npcs.kills.staring('priya');
    if (staring && (stares.length === 0 || g.time() - stares[stares.length - 1]!.at > 1 / 30)) stares.push({ at: g.time(), pos: thing.position.clone() });
    if (staring) {
      still = Math.max(still, thing.position.distanceTo(stares[0]!.pos));
      if (g.time() - stares[0]!.at > 0.8) faced = Math.min(faced, offJay(thing));
    }
    if (approachGap < 0 && g.beat() === 'impale') approachGap = Math.hypot(thing.position.x - MARKS['approach']!.x, thing.position.z - MARKS['approach']!.z);
  });
  const noticed = g.emitted.filter((e) => e.name === 'kill:noticed');
  const stareSpan = stares.length ? stares[stares.length - 1]!.at - stares[0]!.at : 0;
  return { g, stares, noticed, still, faced, stareSpan, impaleAt: g.beatAt('impale'), approachGap };
}

test('it notices him: the first bang brings the stare forward; it stops, turns to Jay and holds still, then goes on', () => {
  const r = runStare([0.8]);
  assert.equal(r.noticed.length, 1);
  assert.ok(r.noticed[0]!.at - 0.8 < 0.3, `the stare starts ${(r.noticed[0]!.at - 0.8).toFixed(2)} s after the bang`);
  assert.ok(r.stareSpan > 1.3 && r.stareSpan < 1.7, `it holds about 1.5 s (${r.stareSpan.toFixed(2)})`);
  assert.ok(r.still < 0.05, `it stands still while it stares (moved ${r.still.toFixed(3)} m)`);
  assert.ok(r.faced < THREE.MathUtils.degToRad(25), `it faces Jay (${THREE.MathUtils.radToDeg(r.faced).toFixed(0)} deg off)`);
});

test('it notices him: with no bang it still stops and stares at its authored point', () => {
  const r = runStare([]);
  assert.equal(r.noticed.length, 1);
  assert.ok(Math.abs(r.noticed[0]!.at - 2.2) < 0.05, `at ${r.noticed[0]!.at.toFixed(2)} s`);
});

test('it notices him only once: later bangs get no reaction', () => {
  const r = runStare([0.8, 2.6, 3.0, 4.2]);
  assert.equal(r.noticed.length, 1, 'one stare');
  assert.ok(r.stares.every((s) => s.at < r.noticed[0]!.at + 1.7), 'no stopping or turning after it');
});

test('it notices him: the impale starts at the same time with an early stare and without one, and it has reached her', () => {
  const early = runStare([0.05]);
  const authored = runStare([]);
  assert.ok(Math.abs(early.impaleAt - authored.impaleAt) < 1 / 60 + 1e-6, `impale at ${early.impaleAt.toFixed(3)} vs ${authored.impaleAt.toFixed(3)}`);
  assert.ok(early.approachGap < 0.35 && authored.approachGap < 0.35, `it is at her when the impale begins (${early.approachGap.toFixed(2)} / ${authored.approachGap.toFixed(2)} m)`);
});

test('Splatter at the impact: on the struck pane only, one crack and a splat on her head\'s point of contact, a ring, runs and a smear', () => {
  const g = mauledSetup();
  void g.npcs.command('kill', MAUL_STEP);
  const priya = g.npcs.actor('priya')!;
  const hit: { head: THREE.Vector3 | null } = { head: null };
  g.step(26, () => {
    if (!hit.head && g.emitted.some((e) => e.name === 'kill:thrown')) hit.head = priya.body.jointWorld('head', new THREE.Vector3());
  });
  const marks = g.goreCalls.filter((c) => c.kind.startsWith('glass:'));
  // The pane is the plane z = 0 (its face toward her at z 0.06), x -2..2.
  for (const m of marks) {
    assert.ok(Math.abs(m.at!.z - 0.06) < 1e-6, `${m.kind} sits on the struck pane's face (z ${m.at!.z.toFixed(3)})`);
    assert.ok(Math.abs(m.at!.x) < 2, `${m.kind} is on that pane (x ${m.at!.x.toFixed(2)})`);
  }
  const aim = new THREE.Vector3(MARKS['throwAt']!.x, MARKS['throwAt']!.y, 0.06);
  const cracks = marks.filter((m) => m.kind === 'glass:crack');
  assert.equal(cracks.length, 1, 'one crack');
  const onPane = hit.head!.clone().setZ(0.06);
  assert.ok(cracks[0]!.at!.distanceTo(onPane) < 0.15, `the crack is ${cracks[0]!.at!.distanceTo(onPane).toFixed(2)} m from her head's point of contact`);
  const splats = marks.filter((m) => m.kind === 'glass:splat');
  assert.ok(splats.some((m) => m.at!.distanceTo(aim) < 1e-6), 'a splat exactly on the point (no jitter, no clear-band shift)');
  const ring = splats.filter((m) => m.at!.distanceTo(aim) > 1e-6 && m.at!.distanceTo(aim) <= 0.3);
  assert.ok(ring.length >= 6 && ring.length <= 10, `a ring of ${ring.length} small splats within 0.3 m`);
  const streaks = marks.filter((m) => m.kind === 'glass:streak');
  assert.ok(streaks.length >= 3, `runs under the splatter and a smear down the pane (${streaks.length})`);
  assert.ok(streaks.every((s) => s.along === undefined && s.at!.y <= aim.y + 0.31), 'they run down from the splatter');
});

test('mauled: nothing on Jay\'s side - every spray, spurt and chunk is clipped at the pane', () => {
  const g = mauledSetup();
  void g.npcs.command('kill', MAUL_STEP);
  g.step(26);
  const sprays = g.goreCalls.filter((c) => c.kind === 'spurt' || c.kind === 'burst' || c.kind === 'chunks');
  assert.ok(sprays.length >= 3);
  for (const c of sprays) {
    assert.ok(c.clip, `${c.kind} has a clip plane`);
    assert.deepEqual({ axis: c.clip.axis, keep: c.clip.keep }, { axis: 'z', keep: 'above' }, 'it keeps to her side');
    assert.ok(Math.abs(c.clip.at - 0.06) < 1e-6, `at the pane's face (${c.clip.at})`);
  }
});

// ---- The R08 kill itself (kills.json "mauled") on the real slice01 anchors (medbay-attack spec, task 9.3).


test('infection-kills "Thrown from the wrong side": a mauled kill started with her past the pane still lands her in her room', () => {
  const g = mauledSetup();
  const priya = g.npcs.actor('priya')!;
  priya.place({ x: priya.position.x, y: 0, z: -0.9 });
  void g.npcs.command('kill', MAUL_STEP);
  g.step(26);
  assert.ok(priya.position.z > 0 && priya.position.z < 0.75, `she lies at the base of the pane on her side (z ${priya.position.z.toFixed(2)})`);
});

test('infection-kills "The body stays on her side": once the throw lands, no joint of her body is past the pane', () => {
  const g = mauledSetup();
  void g.npcs.command('kill', MAUL_STEP);
  const priya = g.npcs.actor('priya')!;
  let worst = Infinity;
  const p = new THREE.Vector3();
  g.step(26, () => {
    if (g.beat() !== 'still') return;
    for (const j of JOINT_NAMES) worst = Math.min(worst, priya.body.jointWorld(j, p).z);
  });
  assert.ok(worst > 0, `her nearest joint is ${worst.toFixed(3)} m from the pane`);
});

// ------------------------------------------------------------------ routes, planted feet, footsteps, touches (voss-death-scene §2)

/**
 * A kill made only of the given beats, played on one victim (Voss, or `look`) standing at the origin facing -Z, with room
 * anchors at `anchors`. Her footsteps, the warnings and her joints are recorded; `fps` sets the frame rate.
 */
function motionSetup(opts: { beats: unknown[]; style?: Record<string, unknown>; anchors?: Record<string, Spot>; glass?: string; look?: string; bodyModels?: BodyModelLibrary; fps?: number }) {
  const fps = opts.fps ?? 60;
  const anchors = opts.anchors ?? {};
  const warnings: string[] = [];
  const steps: Array<FootstepEvent & { at: number }> = [];
  let now = 0;
  const kills = validate(validateKillTable, { motion: { kind: 'grownInside', ...opts.style, beats: opts.beats } }, 'kills');
  const npcs = new NpcDirector({
    ctx: {
      poses: new PoseLibrary(loadPoseFile(posesJson)),
      gore: { burst: () => undefined, chunks: () => undefined, pool: () => undefined, spurt: () => undefined, glassMark: () => undefined } as unknown as GoreSystem,
      onFootstep: (s) => void steps.push({ ...s, at: now }),
      ...(opts.bodyModels ? { bodyModels: opts.bodyModels } : {}),
    },
    nav: null,
    colliders: null,
    player: () => ({ feet: new THREE.Vector3(3, 0, 3), head: new THREE.Vector3(3, 1.62, 3) }),
    emit: () => undefined,
    listen: () => () => undefined,
    sfx: () => true,
    warn: (m) => warnings.push(m),
    kills,
  });
  npcs.setResolver((ref) => {
    const p = anchors[String(ref).replace(/^anchor:/, '')];
    return p ? { pos: p } : null;
  });
  npcs.spawnFromLevel([{ id: 'victim', look: opts.look ?? 'voss', pos: { x: 0, y: 0, z: 0 }, yaw: 0, pose: 'idle' }]);
  const actor = npcs.actor('victim')!;
  const camera = new THREE.Vector3(3, 1.62, 3);
  const step = (seconds: number, each?: () => void): void => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      now += 1 / fps;
      npcs.update(1 / fps, camera);
      each?.();
    }
  };
  const start = (instant = false, marks?: Record<string, string>): void => void npcs.command('kill', { npc: 'victim', kind: 'motion', glass: opts.glass, ...(instant ? { instant: true } : {}), ...(marks ? { marks } : {}) });
  const run = (): ReturnType<typeof npcs.kills.running> => npcs.kills.running('victim');
  const hips = (): THREE.Vector3 => actor.body.jointWorld('pelvis', new THREE.Vector3());
  return { npcs, actor, warnings, steps, step, start, run, hips, anchors, time: () => now };
}

// Voss's and Priya's own clips (a pack is loaded with its body in the game; Node adds them here and holds them for the file).
for (const [id, pack] of [['voss', vossPack], ['priya', priyaPack]] as const) {
  sharedMocapLibrary().addPack(id, pack as unknown as RawMocapFile);
  sharedMocapLibrary().retainPack(id);
}

/** Her walk take, laid end to end over `seconds` (a looping base clip is §3's; here each cycle is its own piece). */
function walkPieces(seconds: number, from = 0): Array<{ at: number; clip: string; blend: number }> {
  const cycle = sharedMocapLibrary().get('voss_walk').duration;
  const out: Array<{ at: number; clip: string; blend: number }> = [];
  for (let at = from; at < seconds - 1e-6; at += cycle) out.push({ at: Math.round(at * 1000) / 1000, clip: 'voss_walk', blend: 0.05 });
  return out;
}

const ROUTE_ANCHORS: Record<string, Spot> = { m1: { x: 0, y: 0, z: -2.4 }, m2: { x: -1.2, y: 0, z: -4.2 }, m3: { x: -1.5, y: 0, z: -5 }, look: { x: -4, y: 1.5, z: -5 } };
const ROUTE_MARKS = [{ mark: 'm1', t: 2 }, { mark: 'm2', t: 3.5 }, { mark: 'm3', t: 4.5, face: 'look' }];
const WAIT_BEAT = { id: 'wait', poses: ['idle'], convulse: 0, until: 'time', s: 0.5, max: 0.5 };
const END_BEAT = { id: 'end', poses: ['idle'], convulse: 0, until: 'time', s: 1, max: 1 };
const routeBeat = (extra: Record<string, unknown> = {}) => ({ id: 'run', poses: ['idle'], convulse: 0, until: 'time', s: 5, max: 5, track: walkPieces(5), route: ROUTE_MARKS, ...extra });

/** Play the routed kill, sampling her hips every frame of the route beat (with the beat time). */
function playRoute(beat: Record<string, unknown>, opts: { fps?: number } = {}) {
  const g = motionSetup({ beats: [WAIT_BEAT, beat, END_BEAT], anchors: ROUTE_ANCHORS, ...opts });
  const samples: Array<{ t: number; hips: THREE.Vector3; origin: THREE.Vector3 }> = [];
  g.start();
  g.step(7, () => {
    const r = g.run();
    if (r?.beatId === 'run') samples.push({ t: r.beatTime, hips: g.hips(), origin: g.actor.position.clone() });
  });
  return { g, samples };
}

const across = (a: THREE.Vector3, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

test('infection-kills "A route beat moves her": playing a clip, she travels the route instead of staying where the beat began', () => {
  const routed = playRoute(routeBeat());
  const still = playRoute(routeBeat({ route: undefined }));
  assert.ok(across(routed.g.actor.position, ROUTE_ANCHORS['m3']!) < 0.05, 'she ends on the last mark');
  assert.ok(across(still.g.actor.position, { x: 0, y: 0, z: 0 }) < 0.05, 'without a route the clip plays where she stands');
});

test('infection-kills "Clip missing": she still travels the route on time with the beat\'s poses, and one warning is logged', () => {
  const { samples, g } = playRoute(routeBeat({ track: [{ at: 0, clip: 'voss_no_such_take' }, { at: 2.5, clip: 'voss_no_such_take' }] }));
  for (const m of ROUTE_MARKS) {
    const s = samples.reduce((best, x) => (Math.abs(x.t - m.t) < Math.abs(best.t - m.t) ? x : best));
    assert.ok(across(s.hips, ROUTE_ANCHORS[m.mark]!) < 0.1, `${m.mark} at ${m.t} s`);
  }
  assert.equal(g.warnings.filter((w) => w.includes('no clip')).length, 1, g.warnings.join('; '));
});

test('a skipped or restored kill puts her at the last mark of its last route beat', () => {
  const g = motionSetup({ beats: [WAIT_BEAT, routeBeat(), END_BEAT], anchors: ROUTE_ANCHORS });
  g.start(true);
  g.step(0.1);
  assert.ok(across(g.actor.position, ROUTE_ANCHORS['m3']!) < 1e-6, `at ${g.actor.position.x.toFixed(2)}, ${g.actor.position.z.toFixed(2)}`);
  assert.equal(g.steps.length, 0, 'and no footsteps');
});

test('Route speed check: a leg more than 35% off its clip\'s own speed warns once; within range it is silent', () => {
  // Her walk goes about 1.16 m/s. 2.4 m in 2.5 s (a 1.14 m/s cruise) is within range; 2.4 m in 0.8 s is not.
  const ok = playRoute(routeBeat({ route: [{ mark: 'm1', t: 2.5 }] }));
  assert.equal(ok.g.warnings.filter((w) => w.includes('route leg')).length, 0, ok.g.warnings.join('; '));
  const fast = playRoute(routeBeat({ route: [{ mark: 'm1', t: 0.8 }] }));
  const warned = fast.g.warnings.filter((w) => w.includes('route leg'));
  assert.equal(warned.length, 1, warned.join('; '));
  assert.match(warned[0]!, /"run" route leg to "m1" goes \d+\.\d\d m\/s, \d+% off its clip "voss_walk" \(1\.\d\d m\/s\)/);
});

test('infection-kills "Planted foot": while a foot is down on the run it moves under 3 cm until it lifts, its sole within 2 cm of the floor', () => {
  const g = motionSetup({ beats: [WAIT_BEAT, routeBeat({ route: [{ mark: 'm1', t: 2.5 }] }), END_BEAT], anchors: ROUTE_ANCHORS });
  const body = g.actor.body;
  const ankle = ANKLE_CLEARANCE * (body as unknown as { geo: { scale: { y: number } } }).geo.scale.y;
  const plant: Array<THREE.Vector3 | null> = [null, null];
  const down = [false, false];
  const lastW = [0, 0];
  let drift = 0;
  let sole = 0;
  let stances = 0;
  let fastest = 0;
  g.start();
  g.step(3, () => {
    const r = g.run();
    if (r?.beatId !== 'run' || r.beatTime < 0.3 || r.beatTime > 1.9) return;
    (['L', 'R'] as const).forEach((s, i) => {
      const c = body.killFootContacts[i]!;
      const w = body.footLockWeight(s);
      const at = body.jointWorld(`foot_${s}`, new THREE.Vector3());
      // A stance: from the frame its lock is full until it lifts (its contact falls under 0.5), or its leg, reaching
      // full stretch as the heel comes up, starts letting it go.
      if (!down[i] && c >= 0.5 && w > 0.999) {
        down[i] = true;
        plant[i] = at.clone();
        stances++;
      } else if (down[i] && (c < 0.5 || w < 0.999)) down[i] = false;
      if (down[i] && plant[i]) {
        drift = Math.max(drift, across(at, plant[i]!));
        sole = Math.max(sole, Math.abs(at.y - ankle));
      }
      // Letting go while still in contact takes at least OVERSTRETCH_RELEASE_S: never a pop.
      if (c >= 0.5) fastest = Math.max(fastest, lastW[i]! - w);
      lastW[i] = w;
    });
  });
  assert.ok(stances >= 2, `${stances} stances measured`);
  assert.ok(drift < 0.03, `a planted foot moved ${drift.toFixed(3)} m`);
  assert.ok(sole < 0.02, `a planted sole was ${sole.toFixed(3)} m off the floor`);
  assert.ok(fastest <= 1 / 60 / OVERSTRETCH_RELEASE_S + 1e-6, `a lock let go by ${fastest.toFixed(3)} in one frame`);
});
test('infection-kills "Footsteps heard": one footstep per landing on the run, at the landing frame, from the landing foot', () => {
  const g = motionSetup({ beats: [WAIT_BEAT, routeBeat({ route: [{ mark: 'm1', t: 2.5 }] }), END_BEAT], anchors: ROUTE_ANCHORS });
  const body = g.actor.body;
  const landings: Array<{ side: 'L' | 'R'; at: number; foot: THREE.Vector3 }> = [];
  const was = [true, true];
  g.start();
  g.step(3, () => {
    if (!body.killFeetOn) return;
    (['L', 'R'] as const).forEach((s, i) => {
      const c = body.killFootContacts[i]!;
      if (!was[i] && c >= 0.58) landings.push({ side: s, at: g.time(), foot: body.jointWorld(`foot_${s}`, new THREE.Vector3()) });
      if (c >= 0.58) was[i] = true;
      else if (c < 0.42) was[i] = false;
    });
  });
  assert.ok(landings.length >= 3, `${landings.length} landings`);
  assert.equal(g.steps.length, landings.length, 'a footstep for each landing, no more');
  g.steps.forEach((s, i) => {
    const l = landings[i]!;
    assert.equal(s.side, l.side);
    assert.ok(Math.abs(s.at - l.at) < 1e-9, `step ${i} on its landing frame`);
    assert.ok(Math.hypot(s.x - l.foot.x, s.z - l.foot.z) < 0.03 && Math.abs(s.y - 0.05) < 1e-6, `step ${i} from that foot, on the floor`);
    assert.equal(s.actor, body.spec.seed, 'through the NPC footstep path, as hers');
  });
});

test('beats with no route are unchanged: no foot lock and no footsteps through a clip played where she stands', () => {
  const g = motionSetup({ beats: [WAIT_BEAT, routeBeat({ route: undefined }), END_BEAT], anchors: ROUTE_ANCHORS });
  let on = false;
  g.start();
  g.step(6.5, () => void (on ||= g.actor.body.killFeetOn));
  assert.equal(on, false);
  assert.equal(g.steps.length, 0);
});

test('a glass brace retains the loaded foot silently and releases on exit, reset and skip', () => {
  const approach = { ...WAIT_BEAT, route: [{ t: 0.45, mark: 'glass' }], support: [{ at: 0.32, foot: 'both' }] };
  const brace = { ...END_BEAT, id: 'glass', needsGlass: true, braceGlass: true, convulse: 0.6, poses: ['kill_glass_0', 'kill_glass_1'], events: [{ t: 0, do: 'face' }] };
  const setup = () => motionSetup({
    beats: [approach, brace, END_BEAT], glass: 'anchor:pane', anchors: { pane: { x: 0, y: 1.5, z: -0.67 } },
  });
  const g = setup();
  const foot = () => g.actor.body.jointWorld('foot_L', new THREE.Vector3());
  g.start();
  g.step(0.48);
  const planted = foot();
  const count = g.steps.length;
  g.step(0.02);
  g.step(0.95, () => {
    assert.equal(g.run()?.beatId, 'glass');
    assert.ok(g.actor.body.killFeetOn);
    assert.ok(foot().distanceTo(planted) < 0.03);
  });
  assert.equal(g.steps.length, count);
  g.step(0.1);
  assert.equal(g.actor.body.killFeetOn, false);
  const reset = setup();
  reset.start();
  reset.step(0.95);
  reset.npcs.kills.reset();
  assert.equal(reset.actor.body.killFeetOn, false);
  assert.equal(reset.actor.body.killing, false);
  reset.start(true);
  assert.equal(reset.actor.body.killFeetOn, false);
  assert.equal(reset.run(), null);
});

test('stationary glass support and travelling foot plants have distinct, ordered inputs', () => {
  const check = (opts: Record<string, unknown>) => motionSetup({ beats: [{ ...WAIT_BEAT, ...opts }] });
  assert.throws(() => check({ braceGlass: true }), /stationary glass/);
  assert.throws(() => check({ track: [{ at: 0, pose: 'idle', clipTail: true }] }), /clipTail/);
  const route = [{ mark: 'm1', t: 0.5 }];
  assert.throws(() => check({ braceGlass: true, needsGlass: true, route }), /stationary glass/);
  const key = { at: 0.2, foot: 'L' };
  assert.throws(() => check({ support: [key] }), /support needs/);
  assert.throws(() => check({ route, support: [key, key] }), /support times/);
  assert.throws(() => check({ route, support: [{ ...key, at: 1 }] }), /support times/);
});

// voss-death-scene D4: `touch` puts a hand, a hip, a knee or the chest on a mark, on Voss's body and on a second woman's.
const TOUCHES: Array<{ part: 'hand_R' | 'hand_L' | 'hip_L' | 'knee_R' | 'chest'; joint: JointName; off: [number, number, number] }> = [
  { part: 'hand_R', joint: 'hand_R', off: [0.05, 0.25, -0.25] },
  { part: 'hand_L', joint: 'hand_L', off: [-0.05, 0.2, -0.22] },
  { part: 'hip_L', joint: 'thigh_L', off: [-0.06, 0, -0.05] },
  { part: 'knee_R', joint: 'shin_R', off: [0, -0.12, -0.15] },
  { part: 'chest', joint: 'chest', off: [0, -0.05, -0.12] },
];
const TOUCH_AT = 0.2;
const TOUCH_EVERY = 1.4;
const TOUCH_BLEND = 0.4;
const TOUCH_HOLD = 0.4;

async function touchRun(look: string, model: MainCastModel, key: string) {
  const g = motionSetup({
    look,
    bodyModels: makeLib({ [key]: await loadMainCast(model) }),
    beats: [
      { id: 'wait', poses: ['idle'], convulse: 0, until: 'time', s: 1, max: 1 },
      {
        id: 'touch', poses: ['idle'], convulse: 0, until: 'time', s: 7.4, max: 7.4,
        events: TOUCHES.map((tc, i) => ({ t: TOUCH_AT + i * TOUCH_EVERY, do: 'touch', part: tc.part, mark: `touch_${tc.part}`, blend: TOUCH_BLEND, hold: TOUCH_HOLD })),
      },
      END_BEAT,
    ],
  });
  g.start();
  // The pose as it stands before any touch: each mark is a reach away from its part.
  g.step(0.9);
  const rest = new Map<string, THREE.Vector3>();
  for (const tc of TOUCHES) {
    const p = g.actor.body.jointWorld(tc.joint, new THREE.Vector3());
    rest.set(tc.part, p.clone());
    g.anchors[`touch_${tc.part}`] = { x: p.x + tc.off[0], y: p.y + tc.off[1], z: p.z + tc.off[2] };
  }
  const result = TOUCHES.map(() => ({ worstHold: 0, worstStep: 0, back: 0 }));
  const last = TOUCHES.map((tc) => g.actor.body.jointWorld(tc.joint, new THREE.Vector3()));
  g.step(8, () => {
    const r = g.run();
    if (r?.beatId !== 'touch') return;
    TOUCHES.forEach((tc, i) => {
      const at = g.actor.body.jointWorld(tc.joint, new THREE.Vector3());
      const t = r.beatTime - (TOUCH_AT + i * TOUCH_EVERY);
      const res = result[i]!;
      const mark = g.anchors[`touch_${tc.part}`]!;
      if (t > TOUCH_BLEND + 2 / 60 && t < TOUCH_BLEND + TOUCH_HOLD) res.worstHold = Math.max(res.worstHold, at.distanceTo(new THREE.Vector3(mark.x, mark.y, mark.z)));
      if (t > -0.05 && t < 2 * TOUCH_BLEND + TOUCH_HOLD + 0.05) res.worstStep = Math.max(res.worstStep, at.distanceTo(last[i]!));
      if (t > 2 * TOUCH_BLEND + TOUCH_HOLD + 0.1 && t < TOUCH_EVERY - 0.05) res.back = Math.max(res.back, at.distanceTo(rest.get(tc.part)!));
      last[i]!.copy(at);
    });
  });
  return { result, warnings: g.warnings };
}

test(`Touch on Voss's body: each hand, hip, knee and the chest is within 5 cm of its mark while held, and lets go with no pop`, async () => {
  const { result, warnings } = await touchRun('voss', 'office_3', 'office3');
  TOUCHES.forEach((tc, i) => {
    const r = result[i]!;
    assert.ok(r.worstHold < 0.05, `${tc.part}: ${r.worstHold.toFixed(3)} m from its mark while held`);
    assert.ok(r.worstStep < 0.03, `${tc.part}: moved ${r.worstStep.toFixed(3)} m in one frame going on or off`);
    assert.ok(r.back < 0.01, `${tc.part}: back in her pose after (${r.back.toFixed(3)} m)`);
  });
  assert.ok(warnings.every((w) => !w.includes('touch')), warnings.join('; '));
});

test('a sliding touch (voss-death-scene §4): her hand keeps to the mark\'s height while her pose sweeps it across, then lets go', () => {
  const g = motionSetup({
    anchors: {},
    beats: [
      { id: 'wait', poses: ['idle'], convulse: 0, until: 'time', s: 0.5, max: 0.5 },
      {
        id: 'sweep', poses: ['idle'], convulse: 0, until: 'time', s: 2, max: 2,
        track: [{ at: 0, pose: 'kill_bench_hit', blend: 0.1 }, { at: 0.6, pose: 'kill_sweep', blend: 0.5 }],
        events: [{ t: 0.2, do: 'touch', part: 'hand_L', mark: 'top', slide: true, blend: 0.1, hold: 1.3 }],
      },
      END_BEAT,
    ],
  });
  g.start();
  g.step(0.6);
  // The bench top at her left hand's height as the hit pose holds it, 5 cm up.
  const y = g.actor.body.jointWorld('hand_L', new THREE.Vector3()).y + 0.05;
  g.anchors['top'] = { x: 0, y, z: 0 };
  let worst = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  g.step(2, () => {
    const r = g.run();
    if (r?.beatId !== 'sweep' || r.beatTime < 0.32 || r.beatTime > 1.55) return;
    const hand = g.actor.body.jointWorld('hand_L', new THREE.Vector3());
    worst = Math.max(worst, Math.abs(hand.y - y));
    minX = Math.min(minX, hand.x);
    maxX = Math.max(maxX, hand.x);
  });
  assert.ok(maxX - minX > 0.1, `her hand sweeps ${(maxX - minX).toFixed(2)} m across`);
  assert.ok(worst < 0.01, `and stays on the top (${(worst * 100).toFixed(1)} cm off it)`);
});

// ---- priya-backstab-at-glass: touches that follow, the stab from behind, the stare across beats, the smear.

/** A held victim carried across the floor on the blade, her left hand following a point along it (D2). */
const FOLLOW_STYLE = {
  kind: 'mauled',
  beats: [
    { id: 'start', poses: ['kill_backaway_0'], convulse: 0, until: 'time', s: 0.2, max: 0.2 },
    {
      id: 'carry', poses: ['kill_carried'], blend: 0.3, convulse: 0.3, until: 'time', s: 4, max: 4,
      events: [
        { t: 0, do: 'attackerPose', pose: 'maul_carry', blend: 0.3 },
        { t: 0, do: 'grip', hand: 'R', joint: 'spine', blade: 0.5 },
        { t: 0.8, do: 'haulTo', mark: 'carryTo', speed: 1.2 },
        { t: 0.5, do: 'touch', part: 'hand_L', follow: { blade: 'R', at: 0.6 }, blend: 0.25, hold: 10 },
        { t: 0.5, do: 'touch', part: 'hand_R', follow: { blade: 'R', at: 0.7 }, blend: 0.25, hold: 10 },
      ],
    },
  ],
};

test('priya-backstab-at-glass D2 "On the blade": a hand following a moving blade point stays within 8 cm of it while in reach', async () => {
  const g = mauledSetup({ followTest: FOLLOW_STYLE }, { marks: { ...MARKS, carryTo: { x: 1.3, y: 0, z: -0.4 } }, priya: { x: 0, y: 0, z: 1.2 }, thing: { x: 0, y: 0, z: 1.75 }, bodyModels: creatureLib(await necromorphModel()) });
  void g.npcs.command('kill', { ...MAUL_STEP, kind: 'followTest', marks: { ...MAUL_STEP.marks, carryTo: 'anchor:carryTo' } });
  const priya = g.npcs.actor('priya')!;
  const thing = g.npcs.actor('r08_thing')!;
  let worst = 0;
  let travelled = 0;
  let inReach = 0;
  let frames = 0;
  let last: THREE.Vector3 | null = null;
  g.step(4.1, () => {
    if (g.beat() !== 'carry' || g.time() - g.beatAt('carry') < 1.0) return;
    for (const [part, at] of [['hand_L', 0.6], ['hand_R', 0.7]] as const) {
      const blade = thing.body.bladePoint('R', at, new THREE.Vector3());
      frames++;
      // Out of her arm's reach the IK only reaches toward it (design D2); within it, the hand is on the blade.
      if (priya.body.jointWorld(part === 'hand_L' ? 'upperArm_L' : 'upperArm_R', new THREE.Vector3()).distanceTo(blade) > 0.5) continue;
      inReach++;
      worst = Math.max(worst, priya.body.jointWorld(part, new THREE.Vector3()).distanceTo(blade));
    }
    const b = thing.body.bladePoint('R', 0.6, new THREE.Vector3());
    if (last) travelled += b.distanceTo(last);
    last = b;
  });
  assert.ok(travelled > 1, `the blade moved (${travelled.toFixed(2)} m)`);
  assert.ok(inReach >= 0.8 * frames, `the blade was in her reach most of the time (${inReach} of ${frames})`);
  assert.ok(worst <= 0.08, `her hands stayed within ${(worst * 100).toFixed(1)} cm of the blade`);
  assert.ok(g.warnings.every((w) => !/follow/.test(w)), g.warnings.join('; '));
});

test('priya-backstab-at-glass D1: toGlass with a mark stands her at the mark, facing the pane', () => {
  const style = {
    kind: 'mauled',
    beats: [{ id: 'go', poses: ['kill_backaway_0'], convulse: 0, until: 'time', s: 4, max: 4, events: [{ t: 0, do: 'toGlass', mark: 'pound', speed: 1.2 }] }],
  };
  const g = mauledSetup({ glassTest: style }, { marks: { ...MARKS, pound: { x: -1.6, y: 0, z: 0.55 } }, priya: { x: 0.5, y: 0, z: 1.6 } });
  void g.npcs.command('kill', { ...MAUL_STEP, kind: 'glassTest', marks: { ...MAUL_STEP.marks, pound: 'anchor:pound' } });
  const priya = g.npcs.actor('priya')!;
  g.step(3.9);
  assert.ok(Math.hypot(priya.position.x + 1.6, priya.position.z - 0.55) < 0.15, `she stands at the mark (${priya.position.x.toFixed(2)}, ${priya.position.z.toFixed(2)})`);
  const off = Math.abs(Math.atan2(Math.sin(priya.body.heading), Math.cos(priya.body.heading)));
  assert.ok(off < THREE.MathUtils.degToRad(30), `facing the pane (${THREE.MathUtils.radToDeg(off).toFixed(0)} deg off)`);
});

test('priya-backstab-at-glass D3: a forward kick jolts her chest the way she faces', () => {
  const style = {
    kind: 'mauled',
    beats: [{ id: 'hit', poses: ['kill_backaway_0'], convulse: 0, until: 'time', s: 1, max: 1, events: [{ t: 0.4, do: 'kick', joint: 'chest', dir: 'fwd', strength: 1.4 }] }],
  };
  const g = mauledSetup({ kickTest: style }, { priya: { x: 0, y: 0, z: 1.2 } });
  void g.npcs.command('kill', { ...MAUL_STEP, kind: 'kickTest' });
  const priya = g.npcs.actor('priya')!;
  const ahead = (): number => {
    const c = priya.body.jointWorld('chest', new THREE.Vector3()).sub(priya.position);
    const h = priya.body.heading;
    return c.x * -Math.sin(h) + c.z * -Math.cos(h);
  };
  g.step(0.35);
  const before = ahead();
  let most = before;
  g.step(0.3, () => (most = Math.max(most, ahead())));
  assert.ok(most - before > 0.01, `her chest goes forward (${((most - before) * 100).toFixed(1)} cm)`);
});

test('priya-backstab-at-glass D3: a "side: back" beat waits for the attacker behind her, and closes in behind her when the beat before runs out', () => {
  const style = {
    kind: 'mauled',
    beats: [
      { id: 'wait', poses: ['kill_backaway_0'], convulse: 0, until: 'time', s: 0.5, max: 0.5 },
      { id: 'stab', startWhen: 'inReach', reach: 0.75, side: 'back', poses: ['kill_backaway_0'], convulse: 0, until: 'time', s: 0.5, max: 0.5 },
    ],
  };
  // It stands in front of her, between her and the pane, already within reach: in reach, but not behind her.
  const g = mauledSetup({ backTest: style }, { priya: { x: 0, y: 0, z: 1.2 }, thing: { x: 0.2, y: 0, z: 0.7 } });
  void g.npcs.command('kill', { ...MAUL_STEP, kind: 'backTest' });
  const priya = g.npcs.actor('priya')!;
  const thing = g.npcs.actor('r08_thing')!;
  let at: { gap: number; behind: number; facing: number } | null = null;
  const worst = largestStep(g, 6, () => {
    if (at || g.beat() !== 'stab') return;
    const dx = thing.position.x - priya.position.x;
    const dz = thing.position.z - priya.position.z;
    const h = priya.body.heading;
    const want = Math.atan2(-(priya.position.x - thing.position.x), -(priya.position.z - thing.position.z));
    at = { gap: Math.hypot(dx, dz), behind: dx * -Math.sin(h) + dz * -Math.cos(h), facing: Math.abs(Math.atan2(Math.sin(want - thing.body.heading), Math.cos(want - thing.body.heading))) };
  });
  assert.ok(at, 'the stab began');
  const r = at as { gap: number; behind: number; facing: number };
  assert.ok(g.beatAt('stab') > 0.6, `it waited for the attacker to come round (${g.beatAt('stab').toFixed(2)} s)`);
  assert.ok(r.gap <= 0.75 && r.behind < 0, `behind her within reach (${r.gap.toFixed(2)} m, ${r.behind.toFixed(2)} m along her facing)`);
  assert.ok(r.facing < THREE.MathUtils.degToRad(45), `facing her back (${THREE.MathUtils.radToDeg(r.facing).toFixed(0)} deg off)`);
  assert.ok(worst <= 0.3, `walked, never placed (${worst.toFixed(3)} m)`);
});

test('priya-backstab-at-glass D10: with noticed.until the stare can land in the second beat, at its time from the kill\'s start, or a bang brings it forward', () => {
  const style = {
    ...MAULED_TEST_STYLE,
    noticed: { kind: 'stare', at: 3, hold: 1.2, target: 'player', until: 'impale' },
    beats: [
      { id: 'plead', poses: ['kill_backaway_0'], convulse: 0, until: 'time', s: 1.5, max: 2, events: [{ t: 0, do: 'haulTo', mark: 'approach', faceMark: 'pane', speed: 0.5 }] },
      { id: 'beg', poses: ['kill_glass_0'], convulse: 0, until: 'time', s: 5, max: 6 },
      ...MAULED_TEST_STYLE.beats.slice(1),
    ],
  };
  const run = (bangAt: number | null) => {
    const g = mauledSetup({ untilTest: style }, { priya: { x: 0, y: 0, z: 0.4 } });
    void g.npcs.command('kill', { ...MAUL_STEP, kind: 'untilTest', marks: { ...MAUL_STEP.marks, approach: 'anchor:approach' } });
    let banged = bangAt === null;
    let beatAtStare: string | null = null;
    g.step(8, () => {
      if (!banged && g.time() >= bangAt!) {
        banged = true;
        g.emit('kill:notice', { npc: 'priya' });
      }
      if (beatAtStare === null && g.npcs.kills.staring('priya')) beatAtStare = g.beat();
    });
    const noticed = g.emitted.filter((e) => e.name === 'kill:noticed');
    return { g, noticed, beatAtStare };
  };
  const authored = run(null);
  assert.equal(authored.noticed.length, 1);
  assert.ok(Math.abs(authored.noticed[0]!.at - 3) < 0.05, `at 3 s into the kill (${authored.noticed[0]!.at.toFixed(2)})`);
  assert.equal(authored.beatAtStare, 'beg', 'during the second beat');
  const early = run(2.2);
  assert.equal(early.noticed.length, 1);
  assert.ok(Math.abs(early.noticed[0]!.at - 2.2) < 0.05, `a bang in the second beat brings it forward (${early.noticed[0]!.at.toFixed(2)})`);
  const late = run(7.5);
  assert.equal(late.noticed.filter((e) => e.at > 7).length, 0, 'no stare once that beat is reached');
});

test('priya-backstab-at-glass D5 "The smear": a palm dragged on the glass as it lets go leaves a print longer than it is wide', () => {
  const style = {
    kind: 'mauled',
    beats: [
      {
        id: 'pound', poses: ['kill_glass_0'], convulse: 0, until: 'time', s: 0.6, max: 0.6,
        events: [{ t: 0, do: 'touch', part: 'hand_L', mark: 'glass', blend: 0.2, hold: 10 }],
      },
      {
        id: 'pulled', poses: ['kill_glass_0'], convulse: 0, until: 'time', s: 1.2, max: 1.2,
        route: [{ mark: 'slid', t: 0.6 }],
        events: [
          { t: 0, do: 'glass', kind: 'print', hand: 'L', size: 0.2, drag: 0.4 },
          { t: 0.3, do: 'touch', part: 'hand_L', release: true, blend: 0.3 },
        ],
      },
    ],
  };
  const g = mauledSetup({ smearTest: style }, { marks: { ...MARKS, slid: { x: -0.55, y: 0, z: 0.75 } }, priya: { x: 0, y: 0, z: 0.61 } });
  void g.npcs.command('kill', { ...MAUL_STEP, kind: 'smearTest', marks: { ...MAUL_STEP.marks, slid: 'anchor:slid' } });
  g.step(2);
  const prints = g.goreCalls.filter((c) => c.kind === 'glass:print');
  assert.ok(prints.length >= 3, `overlapping prints along the way (${prints.length})`);
  for (const p of prints) assert.ok(Math.abs(p.at!.z - 0.06) < 1e-6, 'on the pane');
  let span = 0;
  for (const a of prints) for (const b of prints) span = Math.max(span, a.at!.distanceTo(b.at!));
  const size = prints[0]!.size!;
  const long = span + size;
  const wide = size * 0.8;
  assert.ok(long > wide * 1.5, `the smear is ${(long * 100).toFixed(0)} cm long and ${(wide * 100).toFixed(0)} cm wide`);
  const lastAt = g.emitted.find((e) => e.name === 'kill:pulled')!.at;
  assert.ok(g.goreCalls.length > 0 && prints.length < 40, 'it stops after its time');
  assert.ok(lastAt > 0);
});

// ------------------------------------------------------------------ an infection that comes on, calmly (ep01-priya-slow-rise D4)

/** One held pose for `s` seconds with the infection brought to stage 3 at `t`, over `over` s or (none) at once. */
const infected = (s: number, t: number, over?: number): unknown => ({ id: 'turn', poses: ['slumpedStand'], convulse: 0, until: 'time', s, max: s, events: [{ t, do: 'infect', stage: 3, ...(over ? { s: over } : {}) }] });

test('infection-kills "Over time": an infection with a time rises without a jump and reaches its stage after it', () => {
  const g = motionSetup({ beats: [infected(5, 0.5, 3)] });
  g.start();
  let last = 0;
  let most = 0;
  const follow = (): void => {
    const now = g.actor.body.infection;
    assert.ok(now >= last - 1e-9, 'it never falls back');
    most = Math.max(most, now - last);
    last = now;
  };
  g.step(0.4, follow);
  assert.equal(last, 0, 'nothing before its time');
  g.step(1.6, follow);
  assert.ok(last > 1.2 && last < 1.8, `half way through it is at ${last.toFixed(2)}`);
  g.step(1.6, follow);
  assert.equal(last, 3);
  assert.ok(most < 0.04, `it rose by ${most.toFixed(3)} in one frame`);
});

test('infection-kills: an infection with no time applies at once', () => {
  const g = motionSetup({ beats: [infected(5, 0.5)] });
  g.start();
  g.step(0.4);
  assert.equal(g.actor.body.infection, 0);
  g.step(0.2);
  assert.equal(g.actor.body.infection, 3);
});

test('infection-kills "Skipped partway": a kill skipped while the infection is coming on leaves it at its stage', () => {
  const g = motionSetup({ beats: [infected(5, 0.5, 3)] });
  g.start();
  g.step(1.5);
  assert.ok(g.actor.body.infection > 0 && g.actor.body.infection < 3);
  g.start(true);
  assert.equal(g.actor.body.infection, 3);
  g.step(1);
  assert.equal(g.actor.body.infection, 3, 'and nothing eases it any further');
});

/** The furthest any bone of her body (fingers too) gets from where it is now, over the next `s` seconds. */
function bodyTravel(g: ReturnType<typeof motionSetup>, s: number): number {
  const bones: THREE.Object3D[] = [];
  g.actor.body.group.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push(o);
  });
  const at = (b: THREE.Object3D): THREE.Vector3 => b.getWorldPosition(new THREE.Vector3());
  g.actor.body.group.updateMatrixWorld(true);
  const from = bones.map(at);
  let most = 0;
  g.step(s, () => bones.forEach((b, i) => (most = Math.max(most, at(b).distanceTo(from[i]!)))));
  return most;
}

test('infection-kills "Calm while the kill plays", "Others unchanged": a calm body at stage 3 holds still and crooked; without it she jerks; the calm ends with the kill', async () => {
  const bodyModels = makeLib({ priya: await loadMainCast('priya') });
  const run = (calm: boolean): ReturnType<typeof motionSetup> => {
    const g = motionSetup({ beats: [infected(6, 0, 1)], style: calm ? { calm: true } : {}, look: 'priya', bodyModels });
    g.start();
    return g;
  };
  const calm = run(true);
  calm.step(0.02);
  const head = calm.actor.body.jointWorld('head', new THREE.Vector3());
  calm.step(1.98);
  assert.equal(calm.actor.body.infection, 3);
  assert.ok(calm.actor.body.jointWorld('head', new THREE.Vector3()).distanceTo(head) > 0.005, 'the crooked posture shows');
  const still = bodyTravel(calm, 3);
  assert.ok(still < 0.001, `a calm body moved ${(still * 1000).toFixed(1)} mm`);
  const wild = run(false);
  wild.step(2);
  const jerks = bodyTravel(wild, 3);
  assert.ok(jerks > 0.03, `an infected body without it only moved ${(jerks * 1000).toFixed(1)} mm`);
  calm.step(1.5);
  assert.equal(calm.run(), null, 'the kill is over');
  assert.ok(bodyTravel(calm, 3) > 0.03, 'and she moves as any infected body does');
});

// ------------------------------------------------------------------ Episode 1's stinger: her body gets up (ep01-priya-slow-rise)

const RISE = killsJson.convertedRise;

test('infection-kills "Clear of the window", slice-stinger "Only her head turns": on her own body no joint goes nearer the pane than in the slump or through the floor, and her feet and hips stay put while she turns to the lens', async () => {
  const bodyModels = makeLib({ priya: await loadMainCast('priya') });
  // CAM 04 and her half-turn mark as in R08, moved and turned so she sits at the origin facing -Z with the pane behind her (+Z).
  const anchors = (readLevel('slice01') as { rooms: Array<{ anchors?: Array<{ id: string; pos: number[] }> }> }).rooms.flatMap((r) => r.anchors ?? []);
  const rest = anchors.find((a) => a.id === 'priya_rest')!.pos;
  const spot = (id: string): Spot => {
    const p = anchors.find((a) => a.id === id)!.pos;
    return { x: rest[0]! - p[0]!, y: p[1]!, z: rest[2]! - p[2]! };
  };
  const lens = spot('cam04_pos');
  const g = motionSetup({ beats: RISE.beats, style: { kind: RISE.kind, calm: RISE.calm }, anchors: { camera: lens, half: spot('priya_half_turn') }, look: 'priya', bodyModels });
  g.actor.body.killDie('corpseSlumped', 0.01);
  g.start(false, { camera: 'anchor:camera', half: 'anchor:half' });
  const at = (n: JointName): THREE.Vector3 => g.actor.body.jointWorld(n, new THREE.Vector3());
  g.step(1);
  const slump = Math.max(...JOINT_NAMES.map((n) => at(n).z));
  const planted: JointName[] = ['pelvis', 'foot_L', 'foot_R'];
  let stood: THREE.Vector3[] | null = null;
  let slid = 0;
  let off = Infinity;
  g.step(RISE.beats.reduce((s, b) => s + b.s, 0), () => {
    const beat = g.run()?.beatId;
    if (!beat) return;
    for (const n of JOINT_NAMES) {
      const p = at(n);
      assert.ok(p.z < slump + 0.005, `${n} ${((p.z - slump) * 1000).toFixed(0)} mm nearer the pane than the slump, in "${beat}"`);
      assert.ok(p.y > -0.001, `${n} ${(p.y * 1000).toFixed(0)} mm below the floor, in "${beat}"`);
    }
    if (beat !== 'face') return;
    stood ??= planted.map(at);
    planted.forEach((n, i) => (slid = Math.max(slid, at(n).distanceTo(stood![i]!))));
    const head = g.actor.body.bones.head;
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()));
    off = look.angleTo(new THREE.Vector3(lens.x, lens.y, lens.z).sub(at('head')));
  });
  assert.ok(stood, 'she reached the turn');
  assert.ok(slid < 0.02, `her feet or hips moved ${(slid * 1000).toFixed(0)} mm while her head turned`);
  assert.ok(off < THREE.MathUtils.degToRad(15), `her face ends ${THREE.MathUtils.radToDeg(off).toFixed(0)} degrees off the lens`);
  assert.deepEqual(g.warnings, []);
});

test('slice-stinger "The static waits for her": she turns to the lens before the feed gives up waiting, and the static comes while the kill still holds her', () => {
  const seq = climaxJson.find((s) => s.id === 'stinger_priya')!;
  const cut = (seq.steps as Array<{ parallel?: Array<{ steps?: Array<{ do: string; event?: string; timeout?: number; s?: number; state?: string }> }> }>).flatMap((s) => s.parallel ?? []).find((s) => s.steps)!.steps!;
  const [wait, delay, feed] = cut;
  assert.equal(wait!.event, 'kill:face');
  assert.equal(feed!.state, 'static');
  const face = RISE.beats.findIndex((b) => b.id === 'face');
  const starts = RISE.beats.slice(0, face).reduce((s, b) => s + b.max, 0);
  assert.ok(starts < wait!.timeout! - 2, `she turns at ${starts} s; the feed waits ${wait!.timeout} s`);
  // A calm body starts to twitch again when its kill ends, so that has to be behind the static.
  assert.ok(delay!.s! < RISE.beats[face]!.s, `the static comes ${delay!.s} s into a ${RISE.beats[face]!.s} s stare`);
});
