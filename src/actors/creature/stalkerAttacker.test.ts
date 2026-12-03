import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import defJson from '../../data/creatures/stalker/creature.json' with { type: 'json' };
import { posesJson } from '../../data/poseFiles.ts';
import killsJson from '../../data/kills.json' with { type: 'json' };
import freightSciAPack from '../../data/cast/freight_sci_a/mocap.json' with { type: 'json' };
import type { RawMocapFile } from '../mocap.ts';
import { validate } from '../../core/validate.ts';
import { loadPoseFile } from '../../data/types/poses.ts';
import { validateCreatureDef } from '../../data/types/creatures.ts';
import { validateKillTable } from '../../data/types/kills.ts';
import { NpcDirector } from '../../ai/npcs.ts';
import type { GoreSystem } from '../gore.ts';
import { PoseLibrary } from '../poses.ts';
import { Stalker } from '../../render/fx/stalker.ts';
import { loadWithoutTextures } from '../castModelTestKit.ts';
import type { JointName } from '../skeleton.ts';
import { StalkerAttacker } from './stalkerAttacker.ts';
import { STALKER_DRAG_STYLE, STALKER_FULL_STYLE, STALKER_KILL_MARKS, STALKER_PIN_STYLE, stalkerKillStep } from './stalkerKillTestStyles.ts';

// openspec stalker-motion-and-kills, specs infection-kills and creature-rig: the Stalker as a `mauled` kill's attacker.

const MODEL = new URL('../../../public/assets/models/infected/rusher.glb', import.meta.url);
const HEAD = 'Bone_SM_Head_17';

async function makeStalker(): Promise<Stalker> {
  return new Stalker(await loadWithoutTextures(MODEL));
}

const STEP = { ...stalkerKillStep('') };
const MARKS = STALKER_KILL_MARKS;

async function stalkerKill(opts: { noStalker?: boolean; fps?: number; look?: string } = {}) {
  const fps = opts.fps ?? 60;
  const stalker = opts.noStalker ? null : await makeStalker();
  const attacker = stalker ? new StalkerAttacker(stalker) : null;
  stalker?.gait.placeAt(new THREE.Vector3(0, 0, 5), Math.PI);
  const gore: Array<{ kind: string; at: THREE.Vector3 }> = [];
  const goreSystem = {
    burst: (at: THREE.Vector3) => void gore.push({ kind: 'burst', at: at.clone() }),
    chunks: (at: THREE.Vector3) => void gore.push({ kind: 'chunks', at: at.clone() }),
    pool: (at: THREE.Vector3) => void gore.push({ kind: 'pool', at: at.clone() }),
    spurt: (bone: THREE.Object3D) => void gore.push({ kind: 'spurt', at: bone.getWorldPosition(new THREE.Vector3()) }),
    glassMark: () => {},
  } as unknown as GoreSystem;
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const emitted: Array<{ name: string; at: number }> = [];
  const warnings: string[] = [];
  let now = 0;
  const emit = (name: string, payload: unknown): void => {
    emitted.push({ name, at: now });
    for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
  };
  const npcs = new NpcDirector({
    ctx: {
      poses: new PoseLibrary(loadPoseFile(posesJson)),
      gore: goreSystem,
      // Node cannot import a pack the way the game does; the crawler's is handed over directly.
      loadMocapPack: async (lib, name) => {
        if (name === 'freight_sci_a') lib.addPack(name, freightSciAPack as unknown as RawMocapFile);
      },
    },
    nav: null,
    colliders: null,
    player: () => ({ feet: new THREE.Vector3(0, 0, -4), head: new THREE.Vector3(0, 1.62, -4) }),
    emit,
    listen: (name, fn) => {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      set.add(fn);
      return () => set.delete(fn);
    },
    sfx: () => true,
    warn: (m) => warnings.push(m),
    kills: validate(validateKillTable, { ...killsJson, stalkerPinTest: STALKER_PIN_STYLE, stalkerDragTest: STALKER_DRAG_STYLE, stalkerFullTest: STALKER_FULL_STYLE }, 'kills'),
  });
  npcs.registerAttacker('stalker', () => attacker);
  npcs.setResolver((ref) => {
    const p = MARKS[String(ref).replace(/^anchor:/, '')];
    return p ? { pos: p } : null;
  });
  npcs.spawnFromLevel([{ id: 'sci', look: opts.look ?? 'priya', pos: MARKS['sci']!, yaw: 0, pose: 'idle' }]);
  await Promise.resolve();
  const camera = new THREE.Vector3(0, 1.62, -4);
  const step = (seconds: number, each?: () => void): void => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      now += 1 / fps;
      // The level updates the Stalker (its hunter) before the NPCs, so a grip reads the claw where it is this frame.
      stalker?.update(1 / fps);
      npcs.update(1 / fps, camera);
      each?.();
    }
  };
  const beat = (): string | null => npcs.kills.running('sci')?.beatId ?? null;
  const beatAt = (b: string): number => emitted.find((e) => e.name === `kill:${b}`)?.at ?? -1;
  const victim = () => npcs.actor('sci')!;
  return { stalker, attacker, npcs, gore, emitted, warnings, step, beat, beatAt, victim, emit, time: () => now };
}

/** Nearest distance (m) from a point to the victim's body (any joint). */
function toBody(body: { jointWorld: (j: JointName, out?: THREE.Vector3) => THREE.Vector3 }, p: THREE.Vector3): number {
  const joints: JointName[] = ['pelvis', 'spine', 'chest', 'neck', 'head', 'hand_L', 'hand_R', 'foot_L', 'foot_R', 'shin_L', 'shin_R', 'thigh_L', 'thigh_R', 'foreArm_L', 'foreArm_R'];
  return Math.min(...joints.map((j) => body.jointWorld(j, new THREE.Vector3()).distanceTo(p)));
}

test("The Stalker's claw: hand_R is the mapped grip point on its right hand, moving with that hand in every pose", async () => {
  const s = await makeStalker();
  const a = new StalkerAttacker(s);
  const hand = s.rig.joint('Bone_SM_Hand_R_43').bone;
  const offset = Math.hypot(...(defJson.killJoints.hand_R.offset as [number, number, number]));
  const seen: THREE.Vector3[] = [];
  for (const pose of ['standing_prowl', 'grab_low_r', 'drag_backpedal', 'pin_hold', 'strike_r']) {
    s.rig.setPose(pose, 0);
    s.rig.update(0);
    const claw = a.body.jointWorld('hand_R');
    const wrist = hand.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(claw.distanceTo(wrist) - offset) < 1e-3, `${pose}: the grip point rides the hand (${claw.distanceTo(wrist).toFixed(3)} m)`);
    // Between the claw's fingers and thumb.
    const middle = s.rig.joint('Bone_SM_Fing_Middle2_R_51').bone.getWorldPosition(new THREE.Vector3());
    const thumb = s.rig.joint('Bone_SM_Fing_Thumb3_R_49').bone.getWorldPosition(new THREE.Vector3());
    assert.ok(claw.distanceTo(middle.add(thumb).multiplyScalar(0.5)) < 0.1, `${pose}: the grip point is in the claw`);
    seen.push(claw);
  }
  assert.ok(seen[0]!.distanceTo(seen[1]!) > 0.5, 'it moves when the hand does');
});

test('Unknown joint in the map: loading the Stalker fails, naming the Stalker and the entry', () => {
  const bad = structuredClone(defJson) as unknown as { killJoints: Record<string, { joint: string }> };
  bad.killJoints['hand_R'] = { joint: 'Bone_SM_Claw_99' };
  assert.throws(() => validate(validateCreatureDef, bad, 'data/creatures/stalker/creature.json'), (e: Error) => /stalker/.test(e.message) && /killJoints > hand_R/.test(e.message) && /Bone_SM_Claw_99/.test(e.message));
  const missing = structuredClone(defJson) as unknown as { killJoints: Record<string, unknown> };
  delete missing.killJoints['chest'];
  assert.throws(() => validate(validateCreatureDef, missing, 'data/creatures/stalker/creature.json'), /chest/);
});

test('Stalker kill data naming a pose or sequence the Stalker does not have fails loading', () => {
  const pose = structuredClone(STALKER_PIN_STYLE);
  pose.beats[1]!.events![1] = { t: 0.4, do: 'attackerPose', pose: 'maul_grip', blend: 0.3 };
  assert.throws(() => validate(validateKillTable, { bad: pose }, 'kills'), /stalker has no pose "maul_grip"/);
  const perf = structuredClone(STALKER_PIN_STYLE);
  perf.beats[1]!.events![0] = { t: 0, do: 'attackerPerf', perf: 'scream' };
  assert.throws(() => validate(validateKillTable, { bad: perf }, 'kills'), /stalker has no sequence "scream"/);
  assert.doesNotThrow(() => validate(validateKillTable, { a: STALKER_PIN_STYLE, b: STALKER_DRAG_STYLE }, 'kills'));
});

test('The Stalker takes hold: it walks into reach before the grab begins, never moving more than 0.3 m in a frame', async () => {
  const g = await stalkerKill();
  void g.npcs.command('kill', { ...STEP, kind: 'stalkerDragTest' });
  let last = g.stalker!.root.position.clone();
  let worst = 0;
  let atGrab = -1;
  g.step(7, () => {
    const p = g.stalker!.root.position;
    worst = Math.max(worst, Math.hypot(p.x - last.x, p.z - last.z));
    last = p.clone();
    if (atGrab < 0 && g.beat() === 'grab') {
      const v = g.victim().position;
      atGrab = Math.hypot(p.x - v.x, p.z - v.z);
    }
  });
  assert.ok(atGrab >= 0, 'the grab began');
  assert.ok(atGrab <= 1.4 + 1e-6, `in reach when the grab began (${atGrab.toFixed(2)} m)`);
  assert.ok(worst <= 0.3, `largest step ${worst.toFixed(3)} m`);
  assert.ok(g.warnings.length === 0, g.warnings.join('; '));
});

test('An ankle drag: her ankle stays within 0.1 m of the claw the whole drag, and she trails behind it to the mark', async () => {
  const g = await stalkerKill();
  void g.npcs.command('kill', { ...STEP, kind: 'stalkerDragTest' });
  for (let i = 0; i < 900 && g.beat() !== 'drag'; i++) g.step(1 / 60);
  assert.equal(g.beat(), 'drag', `in the drag (${g.beat()})`);
  // The grip has drawn her into the claw during the grab.
  assert.ok(g.npcs.kills.gripPoints('sci')!.joint.distanceTo(g.npcs.kills.gripPoints('sci')!.hand) <= 0.1, 'held at the start of the drag');
  let worst = 0;
  let frames = 0;
  let jump = 0;
  let last = g.stalker!.root.position.clone();
  while (g.beat() === 'drag' && frames < 600) {
    g.step(1 / 60);
    const gp = g.npcs.kills.gripPoints('sci');
    if (g.beat() !== 'drag' || !gp) break;
    worst = Math.max(worst, gp.joint.distanceTo(gp.hand));
    const p = g.stalker!.root.position;
    jump = Math.max(jump, Math.hypot(p.x - last.x, p.z - last.z));
    last = p.clone();
    frames++;
  }
  assert.ok(frames > 200, `the drag ran (${frames} frames)`);
  assert.ok(worst <= 0.1, `ankle off the claw by ${worst.toFixed(3)} m`);
  assert.ok(jump <= 0.3, `largest step ${jump.toFixed(3)} m`);
  const p = g.stalker!.root.position;
  assert.ok(Math.hypot(p.x - MARKS['hole']!.x, p.z - MARKS['hole']!.z) < 0.15, `it reached the mark (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`);
  // It back-pedalled: facing her (toward -Z) as it went toward +Z.
  assert.ok(Math.abs(Math.cos(g.attacker!.body.heading)) > 0.8 && Math.cos(g.attacker!.body.heading) > 0, 'it faces back toward where it dragged her from');
  // Her body trails toward where it came from: her head further from the Stalker than her gripped ankle.
  const v = g.victim().body;
  const head = v.jointWorld('head', new THREE.Vector3());
  const ankle = v.jointWorld('foot_R', new THREE.Vector3());
  assert.ok(head.distanceTo(p) > ankle.distanceTo(p) + 0.5, 'her body trails behind the claw');
  assert.ok(head.y < 0.6, `she is on the floor (head at ${head.y.toFixed(2)} m)`);
});

test('Pinned on the floor: the claw stays within 0.25 m of her chest for the hold, and the blood starts on her body', async () => {
  const g = await stalkerKill();
  void g.npcs.command('kill', { ...STEP, kind: 'stalkerPinTest' });
  let worst = 0;
  let frames = 0;
  let pinFrames = 0;
  g.step(16, () => {
    if (g.beat() !== 'pin') return;
    pinFrames++;
    // The grip draws her in over its first few frames (never a snap); from then on it holds.
    if (pinFrames < 30) return;
    const gp = g.npcs.kills.gripPoints('sci')!;
    worst = Math.max(worst, gp.joint.distanceTo(gp.hand));
    frames++;
  });
  assert.ok(frames > 100, `the pin held (${frames} frames)`);
  assert.ok(worst <= 0.25, `claw off her chest by ${worst.toFixed(3)} m`);
  const blood = g.gore.filter((x) => x.kind === 'burst' || x.kind === 'pool');
  assert.ok(blood.length >= 2, 'blood came');
  // Each started on her body: measured at the moment it came, against where she then was (she lies still under the claw).
  const v = g.victim().body;
  for (const b of blood) assert.ok(toBody(v, b.at) <= 0.4, `${b.kind} ${toBody(v, b.at).toFixed(2)} m from her body`);
  assert.equal(g.victim().body.alive, false, 'she is dead');
});

test('A grip moving to another part: after the ankle drag, the claw lets go of the ankle and pins her chest within 0.25 m', async () => {
  const g = await stalkerKill();
  void g.npcs.command('kill', { ...STEP, kind: 'stalkerDragTest' });
  let worst = 0;
  let frames = 0;
  let pinFrames = 0;
  let near = 0;
  let settledAt = -1;
  g.step(16, () => {
    if (g.beat() !== 'pin') return;
    pinFrames++;
    const gp = g.npcs.kills.gripPoints('sci')!;
    assert.equal(gp.part, 'chest');
    const hold = gp.joint.distanceTo(gp.hand);
    // Her chest starts well off the claw (it held her ankle, and she swings into the pin pose): the new grip draws her
    // in, never a snap. Settled is within 0.25 m for 0.1 s running; from then on it holds.
    if (settledAt < 0) {
      near = hold <= 0.25 ? near + 1 : 0;
      if (near >= 6) settledAt = pinFrames;
      return;
    }
    worst = Math.max(worst, hold);
    frames++;
  });
  assert.ok(settledAt > 0 && settledAt <= 60, `the claw came onto her chest within 1 s (frame ${settledAt})`);
  assert.ok(frames > 60, `the pin held (${frames} frames)`);
  assert.ok(worst <= 0.25, `claw off her chest by ${worst.toFixed(3)} m`);
});

test('The whole kill: it charges in as she crawls, lunges, takes her ankle, drags her 5 m and pins her, each grip holding within 0.25 m', async () => {
  const g = await stalkerKill({ look: 'freight_sci_a' });
  void g.npcs.command('kill', { ...STEP, kind: 'stalkerFullTest' });
  const order: string[] = [];
  const worst: Record<string, number> = {};
  let part = '';
  let near = 0;
  let settled = false;
  let fastest = 0;
  let last = g.stalker!.root.position.clone();
  const dragFrom = new THREE.Vector3(NaN, 0, NaN);
  const dragTo = new THREE.Vector3();
  g.step(16, () => {
    const b = g.beat() ?? 'end';
    if (order.at(-1) !== b) order.push(b);
    if (b === 'crawl') fastest = Math.max(fastest, g.stalker!.root.position.distanceTo(last) * 60);
    last = g.stalker!.root.position.clone();
    if (b === 'drag' && Number.isNaN(dragFrom.x)) dragFrom.copy(g.stalker!.root.position);
    if (b === 'drag') dragTo.copy(g.stalker!.root.position);
    const gp = g.npcs.kills.gripPoints('sci');
    if (!gp || gp.part !== part) {
      settled = false;
      near = 0;
    }
    part = gp?.part ?? '';
    if (!gp) return;
    const hold = gp.joint.distanceTo(gp.hand);
    // A new grip draws her in (never a snap): settled is drawn, or within 0.25 m for 0.1 s running.
    if (!settled) {
      near = hold <= 0.25 ? near + 1 : 0;
      settled = gp.drawn || near >= 6;
      if (!settled) return;
    }
    worst[b] = Math.max(worst[b] ?? 0, hold);
  });
  assert.deepEqual(order, ['crawl', 'lunge', 'drag', 'pin', 'still', 'end']);
  assert.ok(fastest > 3.5, `it charged in (${fastest.toFixed(2)} m/s)`);
  for (const [b, w] of Object.entries(worst)) assert.ok(w <= 0.25, `${b}: hold ${w.toFixed(3)} m`);
  assert.ok(worst['drag'] !== undefined && worst['pin'] !== undefined, JSON.stringify(worst));
  // It drags her to the drop, then pounces forward onto her back for the pin.
  const p = dragTo;
  assert.ok(Math.hypot(p.x - MARKS['drop']!.x, p.z - MARKS['drop']!.z) < 0.15, 'it reached the drop');
  assert.ok(Math.hypot(p.x - dragFrom.x, p.z - dragFrom.z) > 4.8, 'it dragged her about 5 m');
  assert.equal(g.victim().body.alive, false, 'she is dead');
  assert.deepEqual(g.warnings, []);
});

test('Another mauled style: the Stalker kill plays freeze, strike, pin, still in that order, each when the one before ends', async () => {
  const g = await stalkerKill();
  void g.npcs.command('kill', { ...STEP, kind: 'stalkerPinTest' });
  g.step(16);
  const order = ['freeze', 'strike', 'pin', 'still'].map((b) => [b, g.beatAt(b)] as const);
  assert.ok(order.every(([, t]) => t >= 0), JSON.stringify(order));
  for (let i = 1; i < order.length; i++) assert.ok(order[i]![1] > order[i - 1]![1], `${order[i]![0]} after ${order[i - 1]![0]}`);
  // pin and still have no start condition: each begins as the one before runs out (strike's 1.2 s, pin's 3 s).
  assert.ok(Math.abs(g.beatAt('pin') - g.beatAt('strike') - 1.2) < 0.05);
  assert.ok(Math.abs(g.beatAt('still') - g.beatAt('pin') - 3) < 0.05);
});

test('Missing attacker model: a Stalker kill with no Stalker warns, naming the kill and the attacker, and lays down its end state', async () => {
  const g = await stalkerKill({ noStalker: true });
  await g.npcs.command('kill', { ...STEP, kind: 'stalkerPinTest' });
  const w = g.warnings.find((m) => m.includes('stalkerPinTest'));
  assert.ok(w && w.includes('"stalker"'), g.warnings.join('; '));
  assert.equal(g.victim().body.alive, false, 'she lies dead, as a skipped kill leaves her');
});

test('Glass falls behind the victim: brought forward, the Stalker snaps its head to the mark within 0.2 s, holds, and the beats keep their times', async () => {
  const quiet = await stalkerKill();
  void quiet.npcs.command('kill', { ...STEP, kind: 'stalkerPinTest' });
  quiet.step(16);

  const g = await stalkerKill();
  void g.npcs.command('kill', { ...STEP, kind: 'stalkerPinTest' });
  g.step(1.0);
  const head = g.stalker!.rig.joint(HEAD);
  const glass = new THREE.Vector3(MARKS['glassFall']!.x, MARKS['glassFall']!.y, MARKS['glassFall']!.z);
  g.emit('kill:notice', { npc: 'sci' });
  const t0 = g.time();
  let reachedAt = Infinity;
  let moved = 0;
  const start = g.stalker!.root.position.clone();
  g.step(0.8, () => {
    const to = glass.clone().sub(head.bone.getWorldPosition(new THREE.Vector3())).normalize();
    const err = THREE.MathUtils.radToDeg(g.stalker!.rig.lookAt.forward(head, new THREE.Vector3()).angleTo(to));
    const limited = g.stalker!.rig.jointsAtLimit().some((j) => j.name === HEAD || j.name === 'Bone_SM_Neck_16');
    if (reachedAt === Infinity && (err <= 8 || limited)) reachedAt = g.time() - t0;
    moved = Math.max(moved, g.stalker!.root.position.distanceTo(start));
  });
  assert.ok(reachedAt <= 0.2 + 1e-6, `head reached the glass in ${reachedAt.toFixed(3)} s`);
  assert.ok(g.emitted.filter((e) => e.name === 'kill:noticed').length === 1);
  assert.ok(moved < 0.35, `it held still while it listened (${moved.toFixed(2)} m)`);
  g.step(15);
  // Fixed beat clock: with the orient brought forward or not, every beat after the approach starts when it would.
  assert.equal(g.emitted.filter((e) => e.name === 'kill:noticed').length, 1, 'it plays once');
  for (const b of ['strike', 'pin', 'still']) {
    assert.ok(Math.abs(g.beatAt(b) - quiet.beatAt(b)) < 0.05, `${b}: ${g.beatAt(b).toFixed(2)} vs ${quiet.beatAt(b).toFixed(2)} s`);
  }
});
