import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Humanoid } from '../actors/humanoid.ts';
import { JOINTS, type JointName } from '../actors/skeleton.ts';
import { CRAWL_ROOT_MIN, type Enemy } from './enemy.ts';
import { cripple, squadArena } from './squadFightKit.ts';

/**
 * squad-hit-reactions task 5.7, design D13 (enemy-encounters "A leg latch is physical and never clips", "A crawler or dragger
 * never clips through its target"). A crawler or dragger latches a mate's leg; every frame from its reach until it has been
 * stomped off and pushed clear, nothing of it may sink into his foot, shin or thigh, its pelvis keeps CRAWL_ROOT_MIN from his
 * feet, and the holding hand stays on the held ankle or shin. `LATCH_CONTACT=print` prints the worst figures.
 */

/** Most a crawler joint may sink into one of the mate's leg capsules (m). */
const MAX_PENETRATION = 0.03;
/** The holding wrist stays this near its grip point (the held ankle or shin, out by the contact offset) while latched (m). */
const HAND_ON_LEG = 0.08;
/** And the grip point itself sits on the leg: no further than this from the held bone point (m). */
const GRIP_ON_LEG = 0.09;

const LEG_JOINTS: JointName[] = ['thigh_L', 'shin_L', 'foot_L', 'thigh_R', 'shin_R', 'foot_R'];
const TRUNK: JointName[] = ['pelvis', 'spine', 'chest', 'neck', 'head'];

interface Capsule {
  a: THREE.Vector3;
  b: THREE.Vector3;
  r: number;
  name: JointName;
}

const scaleTmp = new THREE.Vector3();

/** A joint's hit capsule in world space (the skeleton's own capsule, through the bone's world matrix). */
function capsuleOf(body: Humanoid, name: JointName): Capsule {
  const def = JOINTS.find((j) => j.name === name)!.capsule!;
  const bone = body.bones[name];
  bone.updateWorldMatrix(true, false);
  const s = scaleTmp.setFromMatrixScale(bone.matrixWorld);
  return {
    a: new THREE.Vector3(...def.a).applyMatrix4(bone.matrixWorld),
    b: new THREE.Vector3(...def.b).applyMatrix4(bone.matrixWorld),
    r: def.r * Math.max(s.x, s.y, s.z),
    name,
  };
}

const segTmp = new THREE.Line3();
const closest = new THREE.Vector3();
function distToSegment(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): number {
  segTmp.set(a, b);
  segTmp.closestPointToPoint(p, true, closest);
  return closest.distanceTo(p);
}

/** Closest distance between two segments (sampled finely enough for capsules this size). */
function segToSeg(a0: THREE.Vector3, a1: THREE.Vector3, b0: THREE.Vector3, b1: THREE.Vector3): number {
  let best = Infinity;
  const p = new THREE.Vector3();
  for (let i = 0; i <= 16; i++) best = Math.min(best, distToSegment(p.lerpVectors(a0, a1, i / 16), b0, b1));
  return best;
}

interface Worst {
  penetration: number;
  joint: string;
  trunkOverlap: number;
  trunkAt?: string;
  handAt?: string;
  pelvis: number;
  hand: number;
  grip: number;
  frames: number;
  latchedFrames: number;
}

/** Sample one frame: the worst joint sinking into the mate's leg capsules, the trunk overlap, the pelvis distance. */
function sample(e: Enemy, mate: Humanoid, w: Worst): void {
  const legs = LEG_JOINTS.map((n) => capsuleOf(mate, n));
  for (const j of JOINTS) {
    if (j.name === 'root') continue;
    const p = e.body.jointWorld(j.name as JointName);
    for (const c of legs) {
      const pen = c.r - distToSegment(p, c.a, c.b);
      if (pen > w.penetration) {
        w.penetration = pen;
        w.joint = `${j.name} in ${c.name}`;
      }
    }
  }
  // The head and torso stay outside his legs: their capsules do not overlap the leg capsules at all (2 cm slack).
  for (const n of TRUNK) {
    const t = capsuleOf(e.body, n);
    for (const c of legs) {
      const o = t.r + c.r - segToSeg(t.a, t.b, c.a, c.b);
      if (o > w.trunkOverlap) {
        w.trunkOverlap = o;
        w.trunkAt = `${n} on ${c.name}, ${e.state} ${e.latchT.toFixed(2)}`;
      }
    }
  }
  const pelvis = e.body.jointWorld('pelvis');
  const feet = mate.group.position;
  w.pelvis = Math.min(w.pelvis, Math.hypot(pelvis.x - feet.x, pelvis.z - feet.z));
  w.frames++;
}

async function latchRun(mateId: 'medic' | 'engineer', mode: 'crawl' | 'drag', approach: { x: number; z: number; yaw: number }) {
  const a = await squadArena({ seed: `contact-${mateId}-${mode}` });
  a.jay.dead = true;
  const m = a.squad.mate(mateId);
  const other = a.squad.mate(mateId === 'medic' ? 'engineer' : 'medic');
  m.place({ x: 0, y: 0, z: 0 }, Math.PI);
  other.place({ x: 7, y: 0, z: 7 }, 0);
  a.player.body.x = 0;
  a.player.body.z = 2.5;
  // Nobody shoots it here: the hold and the stomp are what is measured (a shot jolts its arm off for a beat, which is
  // the flinch, not the hold).
  for (const mate of a.squad.mates) if (mate.armed) mate.ammo = 0;
  const e = a.dir.spawn('shambler', { x: approach.x, y: 0, z: approach.z }, approach.yaw, { hp: 400 });
  a.dir.update(a.dt, null);
  cripple(a.dir, e, mode === 'crawl' ? ['shin_L'] : ['shin_L', 'shin_R']);
  assert.equal(e.body.locomotion.mode, mode);
  for (let i = 0; i < 90; i++) a.dir.update(a.dt, null);
  e.sense(m.position.clone(), 'sound', mateId, a.dir);
  const w: Worst = { penetration: -Infinity, joint: '', trunkOverlap: -Infinity, pelvis: Infinity, hand: 0, grip: 0, frames: 0, latchedFrames: 0 };
  const held = new THREE.Vector3();
  let latched = false;
  let released = false;
  let after = 0;
  for (let t = 0; t < 30 && after < 1; t += a.dt) {
    a.step();
    // From the moment it is within about three metres of his feet (the approach and the reach count too).
    if (Math.hypot(e.position.x - m.position.x, e.position.z - m.position.z) < 3.2) sample(e, m.body, w);
    if (e.state === 'latch') {
      latched = true;
      // Past the grip: the hand is on the leg.
      const reach = e.body.latchReach;
      if (e.latchT > 0.15 && reach && m.latchPoint(held)) {
        const hand = e.body.jointWorld(`hand_${reach.side}`);
        if (hand.distanceTo(reach.at) > w.hand) {
          w.hand = hand.distanceTo(reach.at);
          w.handAt = e.latchT.toFixed(2);
        }
        w.grip = Math.max(w.grip, reach.at.distanceTo(held));
        w.latchedFrames++;
      }
    } else if (latched) released = true;
    if (released) after += a.dt;
  }
  if (process.env['LATCH_CONTACT'] === 'print') console.log(`[contact] ${mateId} ${mode}`, JSON.stringify(w));
  return { w, latched, released };
}

for (const [mateId, mode] of [['medic', 'crawl'], ['engineer', 'crawl'], ['medic', 'drag'], ['engineer', 'drag']] as const) {
  test(`5.7 latch contact: a ${mode === 'crawl' ? 'crawler' : 'dragger'} on ${mateId === 'medic' ? 'Okafor' : 'Giles'} never sinks into his legs, keeps its pelvis off his feet, holds on with its hand`, async () => {
    const { w, latched, released } = await latchRun(mateId, mode, { x: 0.3, z: -2.6, yaw: 0 });
    assert.ok(latched, 'it latched');
    assert.ok(released, 'and was stomped off');
    assert.ok(w.penetration <= MAX_PENETRATION, `a joint sank ${(w.penetration * 100).toFixed(1)} cm into his leg (${w.joint})`);
    assert.ok(w.trunkOverlap <= 0.02, `its head or torso overlapped his legs by ${(w.trunkOverlap * 100).toFixed(1)} cm`);
    assert.ok(w.pelvis >= CRAWL_ROOT_MIN, `its pelvis came within ${w.pelvis.toFixed(2)} m of his feet (min ${CRAWL_ROOT_MIN})`);
    assert.ok(w.latchedFrames > 10, 'sampled the hold');
    assert.ok(w.hand <= HAND_ON_LEG, `its hand strayed ${(w.hand * 100).toFixed(1)} cm off its grip`);
    assert.ok(w.grip <= GRIP_ON_LEG, `its grip sat ${(w.grip * 100).toFixed(1)} cm off the held leg`);
  });
}

test('5.7 the same spacing when a crawler closes on Jay: it bites from short of his feet, its pelvis no nearer than CRAWL_ROOT_MIN', async () => {
  const { director, run, stubTarget } = await import('./enemyTestKit.ts');
  const { dir } = director();
  const p = stubTarget('player', [0, 0, 0]);
  dir.addTarget(p);
  const e = dir.spawn('shambler', { x: 0.2, y: 0, z: -3.5 }, 0, { hp: 400 });
  run(dir, 0.1);
  cripple(dir, e, ['shin_L']);
  assert.equal(e.body.locomotion.mode, 'crawl');
  run(dir, 1.5);
  e.sense(p.pos, 'sound', 'player', dir);
  let pelvis = Infinity;
  let head = Infinity;
  run(dir, 20, () => p.hits.length >= 2, () => {
    const pv = e.body.jointWorld('pelvis');
    const hd = e.body.jointWorld('head');
    pelvis = Math.min(pelvis, Math.hypot(pv.x, pv.z));
    head = Math.min(head, Math.hypot(hd.x, hd.z));
  });
  assert.ok(p.hits.length > 0 && p.hits.every((h) => h.kind === 'bite'), 'it bites Jay, never latches');
  assert.ok(pelvis >= CRAWL_ROOT_MIN, `pelvis ${pelvis.toFixed(2)} m from his feet`);
  // Jay's feet are a 0.35 m circle: the head stays outside it.
  assert.ok(head >= 0.3, `head ${head.toFixed(2)} m from his feet`);
});
