import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { loadSlice01 } from '../world/headlessSlice.ts';
import { impactSound } from '../audio/impacts.ts';
import { INSTRUMENT_CART } from '../world/kit/slice.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { PhysicsProps, type PropImpact } from './interaction.ts';
import { createRapierEngine } from './rapierAdapter.ts';
import { PhysicsWorld } from './world.ts';
import { R08_GROUPS, r08Kill } from './r08KillTestKit.ts';

// priya-cart-throw-death: the real R08 carts and their loose instruments, knocked over by the real kill (kills.json
// `mauled`). Run this file alone while iterating (it loads the whole level several times).
//
// The instruments' `after` poses are recorded from the played kill here: `R08_RECORD=1 npm test -- src/physics/r08.test.ts`
// writes them into R08.json (docs/physics.md). Re-record them when the tips, their bursts or the items change.
const STEP = 1 / 60;
/** The medical bay's side of the centre pane (z), and its walls. */
const PANE_Z = 45.72;
const ROOM = { x0: -5.8, x1: 5.8, z1: 53.8 };
const R08_FILE = new URL('../data/episodes/ep01/levels/slice01/rooms/R08.json', import.meta.url);
/** The played kill, from its start to the creature back in the surgery and the instruments still. */
const PLAY_S = 36;

interface Pose {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

/** The ids in an `after` group, and each one's pose there, read from the level data. */
function afterGroup(name: string): Map<string, Pose> {
  const data = readLevel('slice01') as { rooms: Array<{ props?: Array<{ params?: { id?: unknown }; after?: { group: string; pos: number[]; quat?: number[] } }> }> };
  const out = new Map<string, Pose>();
  for (const r of data.rooms) for (const p of r.props ?? []) {
    if (p.after?.group !== name || typeof p.params?.id !== 'string') continue;
    const q = p.after.quat ?? [0, 0, 0, 1];
    out.set(p.params.id, { pos: new THREE.Vector3(...(p.after.pos as [number, number, number])), quat: new THREE.Quaternion(q[0], q[1], q[2], q[3]).normalize() });
  }
  return out;
}

async function r08() {
  const { level } = loadSlice01();
  const world = await PhysicsWorld.create(createRapierEngine, level.collision);
  const heard: PropImpact[] = [];
  const props = new PhysicsProps(world, level, (i) => void (impactSound(i.material, i.speed) && heard.push(i)));
  const items = level.physicsProps().filter((p) => p.loose && p.id.startsWith('r08_cart'));
  let time = 0;
  const run = (seconds: number, each?: (t: number) => void): void => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      each?.(time);
      world.step(STEP);
      props.sync(STEP);
      time += STEP;
    }
  };
  const pos = (id: string): THREE.Vector3 => items.find((p) => p.id === id)!.object.position.clone();
  return { level, world, props, heard, items, run, pos };
}

const poseOf = (o: THREE.Object3D): Pose => ({ pos: o.position.clone(), quat: o.quaternion.clone() });

test('R08: the instruments stand flush on both carts, still and silent, and nothing on them blocks movement', async () => {
  const g = await r08();
  const first = g.items.filter((p) => p.id.startsWith('r08_cart_'));
  const second = g.items.filter((p) => p.id.startsWith('r08_cart2_'));
  assert.ok(first.length >= 8, `the first cart carries at least eight (${first.map((p) => p.id).join(', ')})`);
  assert.ok(second.length >= 1, 'the second cart carries a few');
  for (const id of ['r08_cart', 'r08_cart2']) assert.ok(g.level.physicsProps().find((p) => p.id === id)!.kinematic, `${id} is a scripted body`);
  for (const p of g.items) {
    assert.ok(p.loose && p.sound, `${p.id} is loose and sounds`);
    assert.equal(p.colliders.length, 0, `${p.id} is no obstacle`);
    const y = p.object.position.y;
    assert.ok([INSTRUMENT_CART.top, INSTRUMENT_CART.shelf].some((s) => Math.abs(y - s) < 0.002), `${p.id} stands on the tray or the shelf (${y})`);
  }
  const placed = new Map(g.items.map((p) => [p.id, poseOf(p.object)]));
  g.run(3);
  for (const p of g.items) {
    const was = placed.get(p.id)!;
    assert.ok(p.object.position.distanceTo(was.pos) < 0.01, `${p.id} stayed put (${(p.object.position.distanceTo(was.pos) * 100).toFixed(1)} cm)`);
    assert.ok(p.object.quaternion.angleTo(was.quat) < 0.05, `${p.id} stayed upright`);
  }
  assert.equal(g.heard.length, 0, 'a settling room is silent');
  g.world.destroy();
});

test('R08: a kinematic cart carries what rests on it, and its collision follows it', async () => {
  const g = await r08();
  g.run(0.5);
  const cart = g.level.propPose('r08_cart')!;
  const dish = g.pos('r08_cart_dish');
  const colliderBefore = g.level.physicsProps().find((p) => p.id === 'r08_cart')!.colliders[0]!.min[2];
  const to = cart.pos.clone().add(new THREE.Vector3(0, 0, -0.05));
  g.run(0.5, (t) => {
    const u = Math.min(1, (t - 0.5) / 0.3);
    const p = cart.pos.clone().lerp(to, u);
    g.level.setPropPose('r08_cart', p, cart.rotation);
    g.props.drive('r08_cart', p, cart.rotation);
  });
  g.run(0.5);
  assert.ok(Math.abs(g.pos('r08_cart_dish').z - (dish.z - 0.05)) < 0.02, `the dish rode along (${(g.pos('r08_cart_dish').z - dish.z).toFixed(3)} m)`);
  const colliderAfter = g.level.physicsProps().find((p) => p.id === 'r08_cart')!.colliders[0]!.min[2];
  assert.ok(Math.abs(colliderAfter - colliderBefore + 0.05) < 0.005, 'the cart blocks movement where it is now');
  g.world.destroy();
});

/** The played kill: when each cart starts over, the first cart's pose while the second goes over, and the end. */
async function played(physics: boolean) {
  const g = await r08Kill({ physics });
  g.run(0.5);
  const placed = new Map(g.all.map((p) => [p.id, poseOf(p.object)]));
  g.kill();
  const started = new Map<string, number>();
  let firstWhileSecond = 0;
  let firstAfter: Pose | null = null;
  g.run(PLAY_S, (t) => {
    for (const id of ['r08_cart', 'r08_cart2']) {
      if (!started.has(id) && g.level.propPose(id)!.pos.distanceTo(placed.get(id)!.pos) > 1e-4) started.set(id, t);
    }
    if (started.has('r08_cart2')) {
      const now = g.level.propPose('r08_cart')!;
      firstAfter ??= { pos: now.pos.clone(), quat: now.rotation.clone() };
      firstWhileSecond = Math.max(firstWhileSecond, now.pos.distanceTo(firstAfter.pos) + now.rotation.angleTo(firstAfter.quat));
    }
  });
  return { g, placed, started, firstWhileSecond };
}

test('medbay-attack "Thrown into the cart", "A second cart is knocked over": played with physics, both carts go over to their resting poses, each with one crash, and their loads spill inside the bay, away from the glass and her body', async () => {
  const { g, placed, started, firstWhileSecond } = await played(true);
  const landed = g.emitted.find((e) => e.name === 'kill:impact' && g.emitted.some((b) => b.name === 'kill:toss' && b.at <= e.at))!;
  assert.ok(landed, 'her landing from the toss is an impact');
  const first = started.get('r08_cart')!;
  assert.ok(Math.abs(first - landed.at) <= 0.2, `the first cart starts over as her body reaches it (${(first - landed.at).toFixed(2)} s from her landing)`);
  const crawl = g.beatAt('crawl');
  const stab = g.beatAt('stab');
  const second = started.get('r08_cart2')!;
  assert.ok(second > crawl && second < stab, `the second cart goes over on its way to her (${(second - crawl).toFixed(2)} s into the crawl)`);
  assert.ok(firstWhileSecond < 1e-6, `the first cart does not move while the second goes over (${firstWhileSecond})`);
  for (const id of ['r08_cart', 'r08_cart2']) {
    const after = afterGroup(id).get(id)!;
    const now = g.level.propPose(id)!;
    assert.ok(now.pos.distanceTo(after.pos) < 1e-3 && now.rotation.angleTo(after.quat) < 1e-3, `${id} lies at its resting pose`);
    // On its side, the top toward the back of the room (away from the glass).
    const top = new THREE.Vector3(0, 1, 0).applyQuaternion(now.rotation);
    assert.ok(top.z > 0.9, `${id} fell toward the back of the room (top points ${top.toArray().map((v) => v.toFixed(2)).join(', ')})`);
    const crashes = g.sounds.filter((s) => s.id === 'cart_crash' && s.pos.distanceTo(after.pos) < 0.2);
    assert.equal(crashes.length, 1, `one crash from ${id}`);
  }
  // Blood where she first landed, by the first cart.
  const tossPool = g.pools.find((p) => p.t >= landed.at && p.t < landed.at + 0.5);
  assert.ok(tossPool, 'a pool where she lands');
  const blood = g.level.anchor('r08_toss_blood')!.pos;
  assert.ok(Math.hypot(tossPool.at.x - blood.x, tossPool.at.z - blood.z) < 0.25, `at r08_toss_blood, where a restore puts it (${tossPool.at.x.toFixed(2)}, ${tossPool.at.z.toFixed(2)})`);
  // The loads.
  const rest = g.level.anchor('priya_rest')!.pos;
  const recorded = new Map([...afterGroup('r08_cart_load'), ...afterGroup('r08_cart2_load')]);
  const loose = g.all.filter((p) => p.loose);
  assert.deepEqual(loose.map((p) => p.id).sort(), [...recorded.keys()].sort(), 'every loose instrument is in a load group');
  const record: Record<string, Pose> = {};
  for (const p of loose) {
    const q = p.object.position;
    assert.ok(q.distanceTo(placed.get(p.id)!.pos) > 0.1, `${p.id} spilled`);
    assert.ok(q.y > -0.05, `${p.id} is not through the floor (${q.y.toFixed(2)})`);
    assert.ok(q.z > PANE_Z + 0.3 && q.z < ROOM.z1 && q.x > ROOM.x0 && q.x < ROOM.x1, `${p.id} stays in the medical bay, off the glass (${q.x.toFixed(2)}, ${q.z.toFixed(2)})`);
    assert.ok(Math.hypot(q.x - rest.x, q.z - rest.z) > 0.5, `${p.id} is not under her body`);
    record[p.id] = poseOf(p.object);
    if (!process.env['R08_RECORD']) {
      const at = recorded.get(p.id)!;
      assert.ok(q.distanceTo(at.pos) < 0.3, `${p.id} lands near where a skip lays it out (${q.distanceTo(at.pos).toFixed(2)} m off; re-record with R08_RECORD=1)`);
    }
  }
  const sounds = new Set(g.heard.map((i) => impactSound(i.material, i.speed)!.sound));
  assert.ok(sounds.has('propMetal') && sounds.has('propDishSpin'), `steel clinks and the dish spins down (${[...sounds].join(', ')})`);
  if (process.env['R08_RECORD']) writeAfterPoses(record);
  g.world!.destroy();
});

test('medbay-attack "It roars with her on its blade", "The window throw is unchanged": one scream, before the throw, with her raised on the blade; then the same throw to the same rest', async () => {
  const { g } = await played(false);
  const screams = g.sounds.filter((s) => s.id === 'creatureScreamFar');
  assert.equal(screams.length, 1, 'it screams once in the scene');
  const roar = g.beatAt('roar');
  const thrown = g.beatAt('throw');
  assert.ok(screams[0]!.at > roar && screams[0]!.at < thrown, 'in the roar, before the throw');
  const order = g.emitted.filter((e) => e.name.startsWith('kill:') && !['kill:impact', 'kill:say', 'kill:cut', 'kill:thrown', 'kill:noticed'].includes(e.name)).map((e) => e.name.slice(5));
  assert.deepEqual(order, ['plead', 'beg', 'windup', 'impale', 'carry', 'toss', 'crawl', 'stab', 'roar', 'throw', 'still', 'done']);
  // The throw lands her where it always has: its mark 0.6 m out from the pane, on the floor, slumped.
  const at = g.level.anchor('r08_throw_point')!.pos;
  const p = g.priya().position;
  assert.ok(Math.hypot(p.x - at.x, p.z - (at.z + 0.6)) < 0.05 && Math.abs(p.y) < 0.02, `she rests at the foot of the pane (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
  const rest = g.level.anchor('priya_rest')!.pos;
  assert.ok(Math.hypot(p.x - rest.x, p.z - rest.z) < 0.15, 'by priya_rest, where a skip lays her');
});

test('medbay-attack "She crawls toward the glass", "It stabs her down as she crawls", infection-kills "The attacker holds the victim on its blade": she crawls closer to the pane, it stabs from behind her, and holds her on its blade up into the roar', async () => {
  const g = await r08Kill({ physics: false });
  g.run(0.5);
  g.kill();
  const pane = g.level.anchor('medbay_c_glass')!.pos;
  const fromPane = (): number => Math.hypot(g.priya().position.x - pane.x, g.priya().position.z - pane.z);
  let crawlFrom = -1;
  let crawlTo = -1;
  let stabStart: { her: THREE.Vector3; it: THREE.Vector3 } | null = null;
  let worstHold = 0;
  let highest = 0;
  let stabHeight = Infinity;
  g.run(PLAY_S, () => {
    const b = g.beat();
    if (b === 'crawl' && crawlFrom < 0) crawlFrom = fromPane();
    if (b === 'stab' && crawlTo < 0) crawlTo = fromPane();
    if (b === 'stab' && !stabStart) stabStart = { her: g.priya().body.jointWorld('spine', new THREE.Vector3()), it: g.thing().position.clone() };
    const hold = g.npcs.kills.gripPoints('priya');
    if ((b === 'stab' || b === 'roar') && hold?.drawn) {
      worstHold = Math.max(worstHold, hold.joint.distanceTo(hold.hand));
      if (b === 'stab') stabHeight = Math.min(stabHeight, hold.hand.y);
      if (b === 'roar') highest = Math.max(highest, g.priya().position.y);
    }
  });
  assert.ok(stabStart, 'the stab played');
  assert.ok(crawlFrom - crawlTo >= 0.6, `she crawls ${(crawlFrom - crawlTo).toFixed(2)} m closer to the centre pane`);
  const { her, it } = stabStart as { her: THREE.Vector3; it: THREE.Vector3 };
  assert.ok(Math.hypot(it.x - her.x, it.z - her.z) <= 1.5, `it stands within 1.5 m of her as the stab begins (${Math.hypot(it.x - her.x, it.z - her.z).toFixed(2)} m)`);
  assert.ok(Math.hypot(it.x - pane.x, it.z - pane.z) > Math.hypot(her.x - pane.x, her.z - pane.z), 'on the side of her away from the glass');
  assert.ok(worstHold <= 0.1, `her held joint stays on the blade (${worstHold.toFixed(3)} m at worst)`);
  assert.ok(stabHeight < 0.6, `the stab holds her down near the floor (blade at ${stabHeight.toFixed(2)} m)`);
  assert.ok(highest > 0.6, `the roar lifts her off the floor (${highest.toFixed(2)} m)`);
});

test('medbay-attack "Physics off": both carts go over on the same frames to the same poses, and each load appears at its layout as its cart starts over', async () => {
  const on = await played(true);
  const off = await played(false);
  for (const id of ['r08_cart', 'r08_cart2']) {
    assert.ok(Math.abs(on.started.get(id)! - off.started.get(id)!) <= STEP + 1e-6, `${id} starts over on the same frame (${on.started.get(id)!.toFixed(3)} / ${off.started.get(id)!.toFixed(3)})`);
    const a = on.g.level.propPose(id)!;
    const b = off.g.level.propPose(id)!;
    assert.ok(a.pos.distanceTo(b.pos) < 1e-4 && a.rotation.angleTo(b.rotation) < 1e-4, `${id} rests in the same pose`);
  }
  for (const [group, cart] of [['r08_cart_load', 'r08_cart'], ['r08_cart2_load', 'r08_cart2']] as const) {
    for (const [id, at] of afterGroup(group)) {
      const now = off.g.level.propPose(id)!;
      assert.ok(now.pos.distanceTo(at.pos) < 1e-4, `${id} lies at its layout with physics off`);
    }
    assert.ok(off.started.has(cart));
  }
  on.g.world!.destroy();
});

for (const physics of [true, false]) {
  test(`medbay-attack "Skip and restore lay out the cart throw's end state" (physics ${physics ? 'on' : 'off'}): a restored kill lays both carts and their loads out at rest, silently, with her at her rest`, async () => {
    const g = await r08Kill({ physics });
    g.run(0.5);
    g.kill(true);
    g.run(3);
    const groups = new Map(R08_GROUPS.flatMap((name) => [...afterGroup(name)]));
    assert.ok(groups.size >= 14, `both carts and their loads (${groups.size})`);
    for (const [id, at] of groups) {
      const now = g.level.propPose(id)!;
      assert.ok(now.pos.distanceTo(at.pos) < 0.03, `${id} lies at its layout (${(now.pos.distanceTo(at.pos) * 100).toFixed(1)} cm off)`);
      assert.ok(now.rotation.angleTo(at.quat) < 0.1, `${id} turned as laid out`);
    }
    assert.equal(g.heard.length, 0, 'a restored kill is silent');
    const rest = g.level.anchor('priya_rest')!.pos;
    assert.ok(g.priya().position.distanceTo(rest) < 0.05, 'she lies at her rest');
    g.world?.destroy();
  });
}

test('medbay-attack "Skipped mid-crawl": a skip during the crawl ends with the same carts, loads and rest as a restore', async () => {
  const s = await r08Kill({ physics: true });
  s.run(0.5);
  s.kill();
  let skipped = false;
  s.run(PLAY_S, () => {
    if (!skipped && s.beat() === 'crawl' && s.time() > s.beatAt('crawl') + 2.2) {
      skipped = true;
      s.kill(true);
    }
  });
  assert.ok(skipped, 'skipped in the crawl');
  const groups = new Map(R08_GROUPS.flatMap((name) => [...afterGroup(name)]));
  for (const [id, at] of groups) {
    const now = s.level.propPose(id)!;
    assert.ok(now.pos.distanceTo(at.pos) < 0.03 && now.rotation.angleTo(at.quat) < 0.1, `${id} lies at its layout (${(now.pos.distanceTo(at.pos) * 100).toFixed(1)} cm off)`);
  }
  assert.ok(s.priya().position.distanceTo(s.level.anchor('priya_rest')!.pos) < 0.05, 'she lies at her rest');
  assert.equal(s.sounds.filter((x) => x.id === 'creatureScreamFar').length, 0, 'the skipped roar is never heard');
  s.world!.destroy();
});

/** R08_RECORD=1: write each loose instrument's resting pose into its `after` in R08.json (CRLF kept). */
function writeAfterPoses(record: Record<string, Pose>): void {
  let raw = readFileSync(R08_FILE, 'utf8');
  const nl = raw.includes('\r\n') ? '\r\n' : '\n';
  const r = (v: number): number => Math.round(v * 1e4) / 1e4 + 0;
  for (const [id, p] of Object.entries(record)) {
    const at = raw.indexOf(`"id": "${id}"`);
    const after = raw.indexOf('"after": {', at);
    const end = raw.indexOf(`${nl}      }`, after);
    const group = /"group": "([^"]+)"/.exec(raw.slice(after, end))![1]!;
    const arr = (v: number[]): string => `[${nl}${v.map((x) => `          ${r(x)}`).join(`,${nl}`)}${nl}        ]`;
    const body = `"after": {${nl}        "group": "${group}",${nl}        "pos": ${arr(p.pos.toArray())},${nl}        "quat": ${arr(p.quat.toArray() as number[])}`;
    raw = raw.slice(0, after) + body + raw.slice(end);
  }
  JSON.parse(raw);
  writeFileSync(R08_FILE, raw);
}
