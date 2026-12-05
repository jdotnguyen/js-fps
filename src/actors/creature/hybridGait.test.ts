import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadWithoutTextures } from '../castModelTestKit.ts';
import type { LimbKind } from './gait.ts';
import type { LimbSide } from './limbIk.ts';
import { Stalker } from '../../render/fx/stalker.ts';
import type { MoveContact, MoveMark } from './hybridGait.ts';
import { compileLimit, limitUse, swingTwist } from './limits.ts';
import { STALKER_DEF, STALKER_POSES } from './stalker.ts';

// openspec rig-stalker, spec creature-motion: HybridGait prowl, explosive tripod bound, corner banking, coil, and frantic sweep.

const MODEL = new URL('../../../public/assets/models/infected/rusher.glb', import.meta.url);

async function makeStalker(): Promise<Stalker> {
  return new Stalker(await loadWithoutTextures(MODEL));
}

test('bipedal prowl: reaches path end within 5 cm, hands stay free, planted feet drift under 2 cm, touchdowns fire once per landing', async () => {
  const s = await makeStalker();
  const touchdowns: Array<{ side: LimbSide; kind: LimbKind; at: THREE.Vector3 }> = [];
  s.onFootfall = (side, kind, at) => touchdowns.push({ side, kind, at: at.clone() });

  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.prowl([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 4)], 0.9);

  const dt = 1 / 60;
  const plantedAt = new Map<LimbSide, THREE.Vector3>();
  let maxDrift = 0;

  for (let i = 0; i < 420 && s.gait.active; i++) {
    s.update(dt);
    assert.equal(s.rig.limb('arm.L').weight, 0, 'arm.L stays free during prowl');
    assert.equal(s.rig.limb('arm.R').weight, 0, 'arm.R stays free during prowl');

    for (const side of ['leg.L', 'leg.R'] as const) {
      const p = s.rig.limb(side).contactPoint(new THREE.Vector3());
      if (s.gait.isPlanted(side)) {
        assert.ok(p.y <= 0.025, `planted ${side} off ground: y=${p.y.toFixed(3)}`);
        const anchor = plantedAt.get(side);
        if (anchor) maxDrift = Math.max(maxDrift, Math.hypot(p.x - anchor.x, p.z - anchor.z));
        else plantedAt.set(side, p.clone());
      } else {
        plantedAt.delete(side);
      }
    }
  }

  assert.equal(s.gait.mode, 'standing', 'prowl finishes standing');
  const endErr = Math.hypot(s.root.position.x, s.root.position.z - 4);
  assert.ok(endErr <= 0.05, `end error ${(endErr * 100).toFixed(2)} cm`);
  const yawErrDeg = Math.abs(THREE.MathUtils.radToDeg(s.root.rotation.y));
  assert.ok(yawErrDeg <= 5, `yaw error ${yawErrDeg.toFixed(2)} deg`);
  assert.ok(maxDrift <= 0.02, `max planted foot drift ${(maxDrift * 100).toFixed(2)} cm`);
  assert.ok(touchdowns.length >= 4, `expected >= 4 foot touchdowns, got ${touchdowns.length}`);
  assert.ok(touchdowns.every((t) => t.kind === 'foot'), 'only feet land during bipedal prowl');
});

test('explosive bound: plants right hand with hand touchdowns, enters a flight phase, and keeps planted limb drift under 3 cm', async () => {
  const s = await makeStalker();
  const touchdowns: Array<{ side: LimbSide; kind: LimbKind; at: THREE.Vector3 }> = [];
  s.onFootfall = (side, kind, at) => touchdowns.push({ side, kind, at: at.clone() });

  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.bound([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 6)], 4.0);

  const dt = 1 / 60;
  const plantedAt = new Map<LimbSide, THREE.Vector3>();
  let maxDrift = 0;
  let flightFrames = 0;

  for (let i = 0; i < 240 && s.gait.active; i++) {
    s.update(dt);
    if (s.gait.inFlight) flightFrames++;

    if (s.gait.mode === 'bound') {
      for (const side of ['leg.L', 'leg.R', 'arm.R'] as const) {
        if (side === 'arm.R' && s.rig.limb('arm.R').weight < 0.95) continue;
        const p = s.rig.limb(side).contactPoint(new THREE.Vector3());
        if (s.gait.isPlanted(side)) {
          const anchor = plantedAt.get(side);
          if (anchor) maxDrift = Math.max(maxDrift, Math.hypot(p.x - anchor.x, p.z - anchor.z));
          else plantedAt.set(side, p.clone());
        } else {
          plantedAt.delete(side);
        }
      }
    }
  }

  assert.equal(s.gait.mode, 'standing', 'bound settles to standing');
  assert.ok(flightFrames >= 4, `expected airborne flight frames during bound, got ${flightFrames}`);
  const handHits = touchdowns.filter((t) => t.kind === 'hand');
  const footHits = touchdowns.filter((t) => t.kind === 'foot');
  assert.ok(handHits.length >= 1, `expected right-hand touchdowns, got ${handHits.length}`);
  assert.ok(footHits.length >= 2, `expected foot touchdowns, got ${footHits.length}`);
  assert.ok(maxDrift <= 0.03, `max planted bound limb drift ${(maxDrift * 100).toFixed(2)} cm`);
});

test('banking into a 90 degree turn while bounding rolls inward on the corner and levels out on the straight', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  // Left turn (+Z then +X -> yaw goes 0 -> +PI/2, inward lean is negative Z roll).
  s.gait.bound([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 3), new THREE.Vector3(5, 0, 3)], 4.0);

  const dt = 1 / 60;
  let peakInwardDeg = 0;
  let straightDeg = 999;

  for (let i = 0; i < 240 && s.gait.active; i++) {
    s.update(dt);
    const bankDeg = THREE.MathUtils.radToDeg(s.gait.bankAngle);
    if (s.root.position.z > 2.2 && s.root.position.x < 1.5 && bankDeg < 0) {
      peakInwardDeg = Math.max(peakInwardDeg, -bankDeg);
    }
    if (s.gait.mode === 'bound' && s.root.position.x > 3.5) {
      straightDeg = Math.abs(bankDeg);
    }
  }

  assert.ok(peakInwardDeg >= 5, `expected inward corner bank >= 5 deg, got ${peakInwardDeg.toFixed(2)} deg`);
  assert.ok(straightDeg <= 1.5, `expected level straight <= 1.5 deg, got ${straightDeg.toFixed(2)} deg`);
});

test('freeze and coil halts forward speed within 0.25 s, lowers torso >= 0.2 m, plants right hand on floor, and aims head at sound', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.prowl([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 6)], 1.0);

  const dt = 1 / 60;
  for (let i = 0; i < 45; i++) s.update(dt);
  const pelvisBefore = s.rig.joint('Bone_SM_Pelvis_1').bone.getWorldPosition(new THREE.Vector3()).y;

  // Sound target 40 degrees to the right (-X is right when facing +Z).
  const rad = THREE.MathUtils.degToRad(40);
  const headNow = s.rig.joint('Bone_SM_Head_17').bone.getWorldPosition(new THREE.Vector3());
  const soundTarget = headNow.clone().add(new THREE.Vector3(-Math.sin(rad) * 4, -0.2, Math.cos(rad) * 4));
  s.gait.coil(soundTarget);

  let stoppedAt = Infinity;
  for (let i = 1; i <= 36; i++) {
    s.update(dt);
    if (s.gait.speed === 0 && stoppedAt === Infinity) stoppedAt = i * dt;
  }

  assert.ok(stoppedAt <= 0.25, `coil stopped in ${stoppedAt.toFixed(3)} s (> 0.25 s)`);
  const pelvisAfter = s.rig.joint('Bone_SM_Pelvis_1').bone.getWorldPosition(new THREE.Vector3()).y;
  const drop = pelvisBefore - pelvisAfter;
  assert.ok(drop >= 0.2, `torso drop ${drop.toFixed(3)} m (< 0.2 m)`);

  const handPos = s.rig.limb('arm.R').contactPoint(new THREE.Vector3());
  assert.ok(handPos.y <= 0.035 && s.rig.limb('arm.R').lastError <= 0.02, `right hand at y=${handPos.y.toFixed(3)} m, err=${s.rig.limb('arm.R').lastError.toFixed(3)} m`);

  const lookErrDeg = THREE.MathUtils.radToDeg(s.rig.lookAt.error(s.rig.joint('Bone_SM_Head_17')));
  assert.ok(lookErrDeg <= 5, `head look error ${lookErrDeg.toFixed(2)} deg`);
});

test('frantic sweep keeps feet planted within 2 cm, stays inside limits, and returns to standing prowl', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  const footL0 = s.rig.limb('leg.L').contactPoint(new THREE.Vector3());
  const footR0 = s.rig.limb('leg.R').contactPoint(new THREE.Vector3());

  s.gait.sweep(s.acts);
  const dt = 1 / 60;
  let maxFootDrift = 0;
  let sawWideArm = false;

  for (let i = 0; i < 300 && s.gait.active; i++) {
    s.update(dt);
    const fl = s.rig.limb('leg.L').contactPoint(new THREE.Vector3());
    const fr = s.rig.limb('leg.R').contactPoint(new THREE.Vector3());
    maxFootDrift = Math.max(maxFootDrift, fl.distanceTo(footL0), fr.distanceTo(footR0));
    const handR = s.rig.limb('arm.R').contactPoint(new THREE.Vector3());
    if (handR.y > 1.2) sawWideArm = true;
  }

  assert.equal(s.gait.mode, 'standing', 'sweep returns to standing');
  assert.equal(s.rig.basePose.name, 'standing_prowl');
  assert.ok(maxFootDrift <= 0.02, `max foot drift during sweep ${(maxFootDrift * 100).toFixed(2)} cm`);
  assert.ok(sawWideArm, 'right arm reared/swept clear during frantic_sweep');
});

test('onCue fires coil, bound, sweep, and two armSwing cues during frantic_sweep', async () => {
  const s = await makeStalker();
  const cues: string[] = [];
  s.onCue = (cue) => cues.push(cue);

  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.coil(new THREE.Vector3(0, 1, 4));
  s.gait.bound([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 3)], 4.0);
  s.gait.sweep(s.acts);

  const dt = 1 / 60;
  for (let i = 0; i < 120 && s.gait.active; i++) s.update(dt);

  assert.deepEqual(cues, ['coil', 'bound', 'sweep', 'armSwing', 'armSwing']);
});

// openspec stalker-motion-and-kills, spec creature-motion: living stand, search, head snap.

const ALIVE_JOINTS = ['Bone_SM_Spine1_14', 'Bone_SM_Spine2_15', 'Bone_SM_Neck_16', 'Bone_SM_Head_17'];

/**
 * Longest stretch (s) in which every spine, neck and head joint stays within `deg` of where the stretch began and the root
 * moves less than 1 cm: how long the body reads as frozen.
 */
function stillTracker(s: Stalker, deg = 0.5) {
  const joints = ALIVE_JOINTS.map((n) => s.rig.joint(n).bone);
  let anchor = joints.map((b) => b.quaternion.clone());
  let anchorRoot = s.root.position.clone();
  let run = 0;
  let longest = 0;
  const limit = THREE.MathUtils.degToRad(deg);
  return {
    step(dt: number) {
      const moved = joints.some((b, i) => b.quaternion.angleTo(anchor[i]!) >= limit) || s.root.position.distanceTo(anchorRoot) >= 0.01;
      if (moved) {
        anchor = joints.map((b) => b.quaternion.clone());
        anchorRoot = s.root.position.clone();
        run = 0;
      } else {
        run += dt;
        longest = Math.max(longest, run);
      }
    },
    get longest() {
      return longest;
    },
  };
}

/** The head's facing yaw relative to the body (degrees). */
function headYawDeg(s: Stalker): number {
  const f = s.rig.lookAt.forward(s.rig.joint('Bone_SM_Head_17'), new THREE.Vector3());
  return THREE.MathUtils.radToDeg(Math.atan2(f.x, f.z) - s.root.rotation.y);
}

function atLimit(s: Stalker): string[] {
  return s.rig.jointsAtLimit().map((j) => j.name).filter((n) => ALIVE_JOINTS.includes(n));
}

test('standing after a sweep stays alive: chest and head keep moving, feet stay planted, root height holds', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  s.gait.sweep(s.acts);
  const dt = 1 / 60;
  for (let i = 0; i < 600 && s.gait.active; i++) s.update(dt);
  assert.equal(s.gait.mode, 'standing');

  const footL0 = s.rig.limb('leg.L').contactPoint(new THREE.Vector3());
  const footR0 = s.rig.limb('leg.R').contactPoint(new THREE.Vector3());
  const pelvis = s.rig.joint('Bone_SM_Pelvis_1').bone;
  let minY = Infinity;
  let maxY = -Infinity;
  let maxFoot = 0;
  const still = stillTracker(s);
  for (let i = 0; i < 8 * 60; i++) {
    s.update(dt);
    still.step(dt);
    const y = pelvis.getWorldPosition(new THREE.Vector3()).y;
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    const fl = s.rig.limb('leg.L').contactPoint(new THREE.Vector3());
    const fr = s.rig.limb('leg.R').contactPoint(new THREE.Vector3());
    maxFoot = Math.max(maxFoot, fl.distanceTo(footL0), fr.distanceTo(footR0));
    assert.equal(s.root.position.y, 0, 'root stays on the floor');
  }
  assert.equal(s.gait.mode, 'standing', 'still standing with no new order');
  assert.ok(still.longest < 1, `frozen for ${still.longest.toFixed(2)} s`);
  assert.ok(maxFoot <= 0.02, `feet moved ${(maxFoot * 100).toFixed(2)} cm`);
  assert.ok(maxY - minY < 0.005, `pelvis height varied ${((maxY - minY) * 1000).toFixed(2)} mm`);
});

test('listening turns: standing 10 s makes a neck-and-head turn of 15 degrees or more and returns, inside joint limits', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  const dt = 1 / 60;
  // Let the living stand fade in before taking the baseline.
  for (let i = 0; i < 24; i++) s.update(dt);
  const before = atLimit(s);
  const yaw0 = headYawDeg(s);
  let peak = 0;
  let returned = false;
  for (let i = 0; i < 10 * 60; i++) {
    s.update(dt);
    const d = Math.abs(headYawDeg(s) - yaw0);
    if (d > peak) peak = d;
    if (peak >= 15 && d <= 5) returned = true;
    assert.deepEqual(atLimit(s).filter((n) => !before.includes(n)), [], 'spine, neck and head stay inside their limits');
  }
  assert.ok(peak >= 15, `largest head turn ${peak.toFixed(1)} deg`);
  assert.ok(returned, 'the head turned back after listening');
});

test('the living stand fades out over 0.2 s when another mode starts', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  for (let i = 0; i < 60; i++) s.update(1 / 60);
  assert.equal(s.gait.aliveWeight, 1);
  s.gait.prowl([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 3)], 0.9);
  for (let i = 0; i < 6; i++) s.update(1 / 60);
  assert.ok(s.gait.aliveWeight > 0 && s.gait.aliveWeight < 1, 'fading, not cut');
  for (let i = 0; i < 7; i++) s.update(1 / 60);
  assert.equal(s.gait.aliveWeight, 0);
});

test('searching a thrown object landing point: stays in radius, probes at two or more stops, never still over 1.2 s', async () => {
  const s = await makeStalker();
  const center = new THREE.Vector3(0.4, 0, 0.6);
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  const head = s.rig.joint('Bone_SM_Head_17').bone;
  const headStand = head.getWorldPosition(new THREE.Vector3()).y;
  let headLow = headStand;
  s.gait.search(center, 2.5, 6);
  assert.equal(s.gait.mode, 'search');

  const dt = 1 / 60;
  const still = stillTracker(s);
  const plantedAt = new Map<LimbSide, THREE.Vector3>();
  let maxDrift = 0;
  let maxDist = 0;
  let stops = 0;
  let wasSniffing = false;
  let t = 0;
  for (; t < 12 && s.gait.active; t += dt) {
    s.update(dt);
    if (t < 6) still.step(dt);
    maxDist = Math.max(maxDist, Math.hypot(s.root.position.x - center.x, s.root.position.z - center.z));
    const sniffing = s.rig.basePose.name === 'sniff_low_l';
    if (sniffing && !wasSniffing) stops++;
    wasSniffing = sniffing;
    headLow = Math.min(headLow, head.getWorldPosition(new THREE.Vector3()).y);
    for (const side of ['leg.L', 'leg.R'] as const) {
      const p = s.rig.limb(side).contactPoint(new THREE.Vector3());
      if (s.gait.isPlanted(side)) {
        const anchor = plantedAt.get(side);
        if (anchor) maxDrift = Math.max(maxDrift, Math.hypot(p.x - anchor.x, p.z - anchor.z));
        else plantedAt.set(side, p.clone());
      } else {
        plantedAt.delete(side);
      }
    }
  }
  assert.equal(s.gait.mode, 'standing', 'stands when the search time ends');
  assert.ok(t < 10, `search ran to ${t.toFixed(1)} s for a 6 s search`);
  assert.ok(maxDist <= 2.5 + 0.72, `wandered ${maxDist.toFixed(2)} m from the point`);
  assert.ok(stops >= 2 && s.gait.searchProbes >= 2, `head-down probes at ${stops} stops`);
  assert.ok(headStand - headLow >= 0.25, `head lowered ${(headStand - headLow).toFixed(2)} m to probe`);
  assert.ok(still.longest <= 1.2, `motionless for ${still.longest.toFixed(2)} s`);
  assert.ok(maxDrift <= 0.02, `planted foot drift ${(maxDrift * 100).toFixed(2)} cm`);
});

test('a search only walks legs its reach check allows', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  // A wall along x = 0.3: only stops on the -X side are reachable.
  s.gait.search(new THREE.Vector3(0, 0, 0), 2.5, 6, { canReach: (_from, to) => to.x < 0.3 });
  for (let i = 0; i < 600 && s.gait.active; i++) {
    s.update(1 / 60);
    assert.ok(s.root.position.x < 0.35, `crossed the wall at x=${s.root.position.x.toFixed(2)}`);
  }
});

test('glass breaks behind its shoulder: the head snaps to a point 70 degrees right within 0.2 s, feet unmoved', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  const dt = 1 / 60;
  for (let i = 0; i < 30; i++) s.update(dt);
  const footL0 = s.rig.limb('leg.L').contactPoint(new THREE.Vector3());
  const footR0 = s.rig.limb('leg.R').contactPoint(new THREE.Vector3());
  const head = s.rig.joint('Bone_SM_Head_17');
  const headAt = head.bone.getWorldPosition(new THREE.Vector3());
  // -X is the Stalker's right when it faces +Z.
  const rad = THREE.MathUtils.degToRad(70);
  const glass = headAt.clone().add(new THREE.Vector3(-Math.sin(rad) * 3, 0, Math.cos(rad) * 3));
  s.gait.snap(glass);

  let reachedAt = Infinity;
  for (let i = 1; i <= 30; i++) {
    s.update(dt);
    const to = glass.clone().sub(head.bone.getWorldPosition(new THREE.Vector3())).normalize();
    const err = THREE.MathUtils.radToDeg(s.rig.lookAt.forward(head, new THREE.Vector3()).angleTo(to));
    const limited = s.rig.jointsAtLimit().some((j) => j.name === 'Bone_SM_Head_17' || j.name === 'Bone_SM_Neck_16');
    if (reachedAt === Infinity && (err <= 5 || limited)) reachedAt = i * dt;
  }
  assert.ok(reachedAt <= 0.2 + 1e-6, `head reached the sound in ${reachedAt.toFixed(3)} s`);
  assert.ok(reachedAt > dt, 'the snap blends rather than jumping in one frame');
  assert.equal(s.gait.mode, 'standing', 'a snap does not change the gait mode');
  const fl = s.rig.limb('leg.L').contactPoint(new THREE.Vector3());
  const fr = s.rig.limb('leg.R').contactPoint(new THREE.Vector3());
  assert.ok(fl.distanceTo(footL0) <= 0.01 && fr.distanceTo(footR0) <= 0.01, 'feet stay where they stood');
});

test('onCue reports snap on a head snap and search when a search starts', async () => {
  const s = await makeStalker();
  const cues: Array<{ cue: string; at: THREE.Vector3 }> = [];
  s.onCue = (cue, at) => cues.push({ cue, at: at.clone() });
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  s.gait.snap(new THREE.Vector3(2, 1.5, 2));
  s.gait.search(new THREE.Vector3(0, 0, 1), 2, 2);
  for (let i = 0; i < 60; i++) s.update(1 / 60);
  assert.deepEqual(cues.map((c) => c.cue), ['snap', 'search']);
  assert.ok(cues.every((c) => c.at.y > 1), 'cues carry the head position');
});

// openspec stalker-motion-and-kills, spec creature-motion: upright charge, scripted moves, lunge and shoulder-charge.

const worldOf = (s: Stalker, joint: string) => s.rig.joint(joint).bone.getWorldPosition(new THREE.Vector3());
const HEAD = 'Bone_SM_Head_17';
const HAND_R = 'Bone_SM_Hand_R_43';
const CLAW_R = 'Bone_SM_Fing_Middle3_R_52';

/** Root-local point to world, for a body facing `yaw` with its root at `at`. */
function fromRoot(at: THREE.Vector3, yaw: number, x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).add(at).setY(at.y + y);
}

/** Planted-foot drift tracker: the farthest a foot's contact moves while `isPlanted` holds. */
function driftTracker(s: Stalker) {
  const anchors = new Map<LimbSide, THREE.Vector3>();
  let max = 0;
  return {
    step() {
      for (const side of ['leg.L', 'leg.R'] as const) {
        const p = s.rig.limb(side).contactPoint(new THREE.Vector3());
        if (!s.gait.isPlanted(side)) {
          anchors.delete(side);
          continue;
        }
        const a = anchors.get(side);
        if (a) max = Math.max(max, Math.hypot(p.x - a.x, p.z - a.z));
        else anchors.set(side, p);
      }
    },
    get max() {
      return max;
    },
  };
}

/** Rig joints whose rotation lies outside its limit (a tiny tolerance for float error). */
function outsideLimits(s: Stalker): string[] {
  const st = { twist: 0, su: 0, sv: 0 };
  return s.rig.joints.filter((j) => {
    swingTwist(s.rig.delta(j), j.limit, st);
    const use = limitUse(st, j.limit);
    return use.twist > 1.002 || use.swing > 1.002;
  }).map((j) => j.name);
}

test('charging down an aisle: head stays at 85% of standing height, no hand on the floor, each foot landing reported once, drift under 3 cm', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  for (let i = 0; i < 10; i++) s.update(1 / 60);
  const standHead = worldOf(s, HEAD).y;
  const touchdowns: Array<{ side: LimbSide; kind: LimbKind }> = [];
  s.onFootfall = (side, kind) => touchdowns.push({ side, kind });
  s.gait.charge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 8)], 4.5);
  assert.equal(s.gait.mode, 'charge');

  const dt = 1 / 60;
  const drift = driftTracker(s);
  const landings: Record<string, number> = { 'leg.L': 0, 'leg.R': 0 };
  const was: Record<string, boolean> = { 'leg.L': s.gait.isPlanted('leg.L'), 'leg.R': s.gait.isPlanted('leg.R') };
  let minHead = Infinity;
  let minHand = Infinity;
  let topSpeed = 0;
  let flight = 0;
  for (let i = 0; i < 240 && s.gait.mode === 'charge'; i++) {
    s.update(dt);
    minHead = Math.min(minHead, worldOf(s, HEAD).y);
    minHand = Math.min(minHand, worldOf(s, HAND_R).y, worldOf(s, CLAW_R).y, worldOf(s, 'Bone_SM_Hand_L_21').y);
    topSpeed = Math.max(topSpeed, s.gait.speed);
    if (s.gait.inFlight) flight++;
    drift.step();
    for (const side of ['leg.L', 'leg.R'] as const) {
      const planted = s.gait.isPlanted(side);
      if (planted && !was[side]) landings[side]!++;
      was[side] = planted;
    }
  }
  const footHits = touchdowns.filter((t) => t.kind === 'foot');
  assert.ok(minHead >= 0.85 * standHead, `head fell to ${minHead.toFixed(2)} m of ${standHead.toFixed(2)} m standing`);
  assert.ok(minHand > 0.15, `a hand or the claw came down to ${minHand.toFixed(2)} m`);
  assert.equal(touchdowns.filter((t) => t.kind === 'hand').length, 0, 'no hand touchdowns in the charge');
  assert.ok(landings['leg.L']! + landings['leg.R']! >= 4, `only ${landings['leg.L']! + landings['leg.R']!} landings`);
  for (const side of ['leg.L', 'leg.R'] as const) {
    assert.equal(footHits.filter((t) => t.side === side).length, landings[side], `${side}: one report per landing`);
  }
  assert.ok(topSpeed >= 3.5 && topSpeed <= 5, `charge speed ${topSpeed.toFixed(2)} m/s`);
  assert.ok(flight >= 2, `flight frames ${flight}`);
  assert.ok(drift.max <= 0.03, `planted foot drift ${(drift.max * 100).toFixed(2)} cm`);
  for (let i = 0; i < 240 && s.gait.active; i++) s.update(dt);
  assert.equal(s.gait.mode, 'standing', 'the charge settles into a stand');
  assert.ok(Math.hypot(s.root.position.x, s.root.position.z - 8) < 0.1, 'ends at the path end');
});

test('the bound is still available: told to bound instead of charge it runs low with its right hand planting', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  for (let i = 0; i < 10; i++) s.update(1 / 60);
  const standHead = worldOf(s, HEAD).y;
  const hands: LimbSide[] = [];
  s.onFootfall = (side, kind) => {
    if (kind === 'hand') hands.push(side);
  };
  s.gait.bound([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 6)], 4);
  let lowHead = Infinity;
  for (let i = 0; i < 240 && s.gait.active; i++) {
    s.update(1 / 60);
    if (s.gait.mode === 'bound') lowHead = Math.min(lowHead, worldOf(s, HEAD).y);
  }
  assert.ok(lowHead < 0.6 * standHead, `bound head at ${lowHead.toFixed(2)} m`);
  assert.ok(hands.length >= 1 && hands.every((h) => h === 'arm.R'), 'the right hand plants');
});

test('back-pedal drag: marks reached on time, the held hand stays on its point, planted feet do not slide', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  for (let i = 0; i < 10; i++) s.update(1 / 60);
  // Walking backward (facing +Z, travelling -Z) along a gentle curve, dragging what the claw holds in front of it.
  const marks: Array<{ t: number; pos: [number, number, number]; yaw: number; sequence?: string }> = [
    { t: 0, pos: [0, 0, 0], yaw: 0, sequence: 'drag' },
    { t: 1.1, pos: [0.3, 0, -1.5], yaw: 0.12 },
    { t: 2.2, pos: [0.75, 0, -3], yaw: 0.2 },
    { t: 3.3, pos: [1, 0, -4.5], yaw: 0.12 },
    { t: 4.4, pos: [1, 0, -6], yaw: 0 },
  ];
  const ankle = () => fromRoot(s.root.position, s.root.rotation.y, -0.35, 0.45, 0.75);
  s.gait.move([{ ...marks[0]!, contacts: [{ limb: 'arm.R', at: ankle }] }, ...marks.slice(1)]);
  assert.equal(s.gait.mode, 'move');

  const dt = 1 / 60;
  const drift = driftTracker(s);
  let next = 1;
  let worstMark = 0;
  let worstYaw = 0;
  let worstHand = 0;
  let maxJump = 0;
  let prev = s.root.position.clone();
  while (s.gait.mode === 'move') {
    s.update(dt);
    maxJump = Math.max(maxJump, s.root.position.distanceTo(prev));
    prev = s.root.position.clone();
    const t = s.gait.moveTime;
    if (next < marks.length && t >= marks[next]!.t - 1e-6) {
      const m = marks[next++]!;
      worstMark = Math.max(worstMark, s.root.position.distanceTo(new THREE.Vector3(...m.pos)));
      worstYaw = Math.max(worstYaw, Math.abs(s.root.rotation.y - m.yaw));
    }
    if (t > 0.25) worstHand = Math.max(worstHand, worldOf(s, HAND_R).distanceTo(ankle()));
    drift.step();
  }
  assert.equal(next, marks.length, 'every mark passed');
  assert.ok(worstMark <= 0.1, `missed a mark by ${worstMark.toFixed(3)} m`);
  assert.ok(worstYaw <= 0.02, `facing off a mark by ${THREE.MathUtils.radToDeg(worstYaw).toFixed(1)} deg`);
  assert.ok(worstHand <= 0.05, `held hand strayed ${(worstHand * 100).toFixed(1)} cm`);
  assert.ok(drift.max <= 0.03, `planted feet slid ${(drift.max * 100).toFixed(2)} cm`);
  assert.ok(maxJump < 0.3, `root jumped ${maxJump.toFixed(3)} m in a frame`);
  for (let i = 0; i < 240 && s.gait.active; i++) s.update(dt);
  assert.equal(s.gait.mode, 'standing', 'it stands when the move ends');
  assert.equal(s.rig.limb('arm.R').weight, 0, 'the claw lets go');
});

test('haul up into a chute: the root rises with the marks, held hands and feet keep their points, joints stay in limits', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  for (let i = 0; i < 10; i++) s.update(1 / 60);
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const grip1 = v(-0.45, 2.45, 0.55);
  const grip2 = v(-0.45, 3.5, 0.75);
  // The climb: the root rises 2.5 m over 2 s; every 0.25 s one foot takes a new hold on the chute wall a little below the
  // hip, alternating, and the claw moves to a higher grip halfway up.
  const marks: MoveMark[] = [{ t: 0, pos: v(0, 0, 0), sequence: 'haul', contacts: [{ limb: 'arm.R', at: grip1 }] }];
  const feet: Partial<Record<'leg.L' | 'leg.R', THREE.Vector3>> = {};
  const rise = (t: number) => THREE.MathUtils.clamp((t - 0.6) / 2, 0, 1);
  for (let i = 0; i <= 8; i++) {
    const t = 0.6 + i * 0.25;
    const k = rise(t);
    const root = v(0, 2.5 * k, 0.55 * k);
    const side = i % 2 === 0 ? 'leg.L' : 'leg.R';
    const hip = root.y + 1.2;
    feet[side] = i === 8 ? v(side === 'leg.L' ? 0.25 : -0.28, 2.5, 0.6) : v(side === 'leg.L' ? 0.25 : -0.28, Math.max(0, hip - 0.4), root.z + 0.5);
    if (i === 8) feet[side === 'leg.L' ? 'leg.R' : 'leg.L'] = v(side === 'leg.L' ? -0.28 : 0.25, 2.5, 0.6);
    const contacts: MoveContact[] = [{ limb: 'arm.R', at: t < 1.6 ? grip1 : grip2 }];
    for (const [limb, at] of Object.entries(feet)) contacts.push({ limb: limb as 'leg.L' | 'leg.R', at: at! });
    marks.push({ t, pos: root, contacts });
  }
  marks.push({ t: 3.0, pos: v(0, 2.5, 0.7), contacts: [] });
  s.gait.move(marks);
  const dt = 1 / 60;
  let next = 1;
  let worstMark = 0;
  let worstHold = 0;
  let worstHoldAt = '';
  let maxJump = 0;
  let prev = s.root.position.clone();
  let lastSwap = 0;
  const outside = new Set<string>();
  while (s.gait.mode === 'move') {
    s.update(dt);
    maxJump = Math.max(maxJump, s.root.position.distanceTo(prev));
    prev = s.root.position.clone();
    const t = s.gait.moveTime;
    if (next < marks.length && t >= marks[next]!.t - 1e-6) {
      worstMark = Math.max(worstMark, s.root.position.distanceTo(marks[next]!.pos as THREE.Vector3));
      lastSwap = marks[next]!.t;
      next++;
    }
    // Held limbs, once each blend into its point has had time to finish.
    if (t - lastSwap > 0.25 && next < marks.length) {
      for (const c of marks[next - 1]!.contacts ?? []) {
        const err = s.rig.limb(c.limb).lastError;
        if (err > worstHold) {
          worstHold = err;
          worstHoldAt = `${c.limb} at ${t.toFixed(2)} s`;
        }
      }
    }
    for (const n of outsideLimits(s)) outside.add(n);
  }
  assert.ok(worstMark <= 0.1, `missed a mark by ${worstMark.toFixed(3)} m`);
  assert.ok(s.root.position.y >= 2.49, `root rose to ${s.root.position.y.toFixed(2)} m`);
  assert.ok(worstHold <= 0.08, `a held limb was ${(worstHold * 100).toFixed(1)} cm off its point (${worstHoldAt})`);
  assert.ok(maxJump < 0.3, `root jumped ${maxJump.toFixed(3)} m in a frame`);
  assert.deepEqual([...outside], [], 'no joint leaves its limits');
});

test('a move that starts later than now is reached from where the root stands, without jumping', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(1, 0, 1), Math.PI);
  for (let i = 0; i < 10; i++) s.update(1 / 60);
  s.gait.move([{ t: 0.8, pos: [1, 0, 3], yaw: 0 }, { t: 1.6, pos: [2, 0, 4], yaw: 0.6 }]);
  let prev = s.root.position.clone();
  let maxJump = 0;
  let end: THREE.Vector3 | null = null;
  for (let i = 0; i < 120 && s.gait.mode === 'move'; i++) {
    s.update(1 / 60);
    maxJump = Math.max(maxJump, s.root.position.distanceTo(prev));
    prev = s.root.position.clone();
    if (s.gait.moveTime >= 1.6 - 1e-6) end = s.root.position.clone();
  }
  assert.ok(maxJump < 0.3, `root jumped ${maxJump.toFixed(3)} m in a frame`);
  assert.ok(end && end.distanceTo(new THREE.Vector3(2, 0, 4)) < 0.05, 'it reaches the last mark');
});

test('lunge from a stand-off: the striking hand reaches the point within 0.5 s and the blow is reported once, there and then', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  for (let i = 0; i < 30; i++) s.update(1 / 60);
  const point = new THREE.Vector3(0.2, 1.1, 2);
  const blows: Array<{ kind: string; at: THREE.Vector3; t: number; hand: THREE.Vector3 | null }> = [];
  let t = 0;
  s.onBlow = (kind, at) => blows.push({ kind, at: at.clone(), t, hand: null });
  s.gait.lunge(point);
  const dt = 1 / 60;
  let reachedAt = Infinity;
  let closest = Infinity;
  for (let i = 0; i < 180 && s.gait.active; i++) {
    t += dt;
    s.update(dt);
    const hand = worldOf(s, HAND_R);
    const d = hand.distanceTo(point);
    closest = Math.min(closest, d);
    if (d <= 0.25 && reachedAt === Infinity) reachedAt = t;
    for (const b of blows) if (!b.hand) b.hand = hand;
  }
  assert.ok(reachedAt <= 0.5 + 1e-6, `hand reached the point at ${reachedAt.toFixed(3)} s (closest ${closest.toFixed(3)} m)`);
  assert.equal(blows.length, 1, 'one blow');
  const b = blows[0]!;
  assert.equal(b.kind, 'strike');
  assert.ok(b.t <= 0.5 + 1e-6, `blow at ${b.t.toFixed(3)} s`);
  assert.ok(b.at.distanceTo(b.hand!) < 0.01, 'reported at the hand');
  assert.ok(b.at.distanceTo(point) <= 0.25, `blow ${b.at.distanceTo(point).toFixed(3)} m from the point`);
  assert.equal(s.gait.mode, 'standing', 'it stands afterwards');
});

test('shoulder-charge into an object: the lead shoulder meets the face at the impact time and the impact is reported then', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  for (let i = 0; i < 10; i++) s.update(1 / 60);
  const face = new THREE.Vector3(0.4, 1.7, 4);
  const impacts: Array<{ at: THREE.Vector3; t: number }> = [];
  let t = 0;
  s.onBlow = (kind, at) => {
    if (kind === 'impact') impacts.push({ at: at.clone(), t });
  };
  const impact = s.gait.shoulderCharge(face);
  const dt = 1 / 60;
  let atImpact: THREE.Vector3 | null = null;
  for (let i = 0; i < 240 && s.gait.active; i++) {
    t += dt;
    s.update(dt);
    if (!atImpact && s.gait.mode === 'move' && s.gait.moveTime >= impact - 1e-6) atImpact = worldOf(s, '_guideBn_UpperArm_L_19');
  }
  assert.ok(atImpact, 'the move reached its impact time');
  assert.ok(atImpact!.distanceTo(face) <= 0.15, `shoulder ${atImpact!.distanceTo(face).toFixed(3)} m from the face at impact`);
  assert.equal(impacts.length, 1, 'one impact');
  assert.ok(Math.abs(impacts[0]!.t - impact) <= 1 / 60 + 1e-6, `reported at ${impacts[0]!.t.toFixed(3)} s for ${impact.toFixed(3)} s`);
  assert.equal(s.gait.mode, 'standing');
});

test('every Stalker pose loads with each joint inside its limits', () => {
  const st = { twist: 0, su: 0, sv: 0 };
  const bad: string[] = [];
  for (const [name, pose] of Object.entries(STALKER_POSES.poses)) {
    for (const [joint, r] of Object.entries(pose.joints)) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(r[0]), THREE.MathUtils.degToRad(r[1]), THREE.MathUtils.degToRad(r[2]), 'XYZ'));
      const lim = compileLimit(STALKER_DEF.limits[joint]!);
      swingTwist(q, lim, st);
      const use = limitUse(st, lim);
      if (use.twist > 1.002 || use.swing > 1.002) bad.push(`${name} ${joint}`);
    }
  }
  assert.deepEqual(bad, []);
  for (const seq of ['strike', 'pin', 'drag', 'haul', 'shoulder_charge']) assert.ok(STALKER_POSES.sequences?.[seq], `sequence ${seq}`);
});

test('onCue reports charge on launch, lunge as the lunge starts and strike once when the blow lands', async () => {
  const s = await makeStalker();
  const cues: string[] = [];
  s.onCue = (cue) => cues.push(cue);
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  s.gait.charge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 3)], 4.5);
  for (let i = 0; i < 20; i++) s.update(1 / 60);
  s.gait.lunge(s.root.position.clone().add(new THREE.Vector3(0, 1.1, 2)));
  for (let i = 0; i < 120 && s.gait.active; i++) s.update(1 / 60);
  assert.deepEqual(cues, ['charge', 'lunge', 'strike']);
});

// openspec stalker-weight-and-clearance task 3.1 (D3): the headroom crouch.
const DECK = { z0: 6, z1: 10, underside: 1.94 };
const underDeck = (_x: number, z: number): number => (z >= DECK.z0 && z <= DECK.z1 ? DECK.underside : Infinity);

test('charging under a 1.94 m deck: it slows to a crouch before the edge, keeps every bone below the deck, and rises past it', async () => {
  const s = await makeStalker();
  s.gait.headroom = underDeck;
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.charge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 16)], 4.5);
  const bones: THREE.Bone[] = [];
  s.root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone); });
  assert.ok(bones.length >= s.rig.joints.length, 'every bone of the skeleton');
  const dt = 1 / 60;
  const p = new THREE.Vector3();
  let crouched = false;
  let fastest = 0;
  let underFastest = 0;
  for (let i = 0; i < 60 * 14 && s.gait.active; i++) {
    s.update(dt);
    fastest = Math.max(fastest, s.gait.speed);
    crouched ||= s.gait.crouching;
    for (const bone of bones) {
      bone.getWorldPosition(p);
      if (p.z >= DECK.z0 - 0.05 && p.z <= DECK.z1 + 0.05) {
        assert.ok(p.y < DECK.underside, `${bone.name} at ${p.y.toFixed(2)} m reaches into the deck (root z ${s.root.position.z.toFixed(2)})`);
      }
    }
    if (s.root.position.z >= DECK.z0 && s.root.position.z <= DECK.z1) underFastest = Math.max(underFastest, s.gait.speed);
  }
  assert.ok(crouched, 'it crouched');
  assert.ok(fastest > 4, `it charged on open floor (${fastest.toFixed(2)} m/s)`);
  assert.ok(underFastest <= 0.95, `no faster than a prowl under the deck (${underFastest.toFixed(2)} m/s)`);
  assert.ok(!s.gait.crouching, 'it rose once past the deck');
  assert.ok(Math.abs(s.root.position.z - 16) < 0.1, 'and reached the end of its path');
  s.rig.update(1);
  let top = 0;
  for (const bone of bones) top = Math.max(top, bone.getWorldPosition(p).y);
  assert.ok(top > 1.95, `standing upright again (${top.toFixed(2)} m)`);
});

test('with clear headroom every gait moves exactly as it does without a headroom probe', async () => {
  const run = async (probe: boolean, mode: 'prowl' | 'bound' | 'charge') => {
    const s = await makeStalker();
    if (probe) s.gait.headroom = () => Infinity;
    s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
    s.gait[mode]([new THREE.Vector3(0, 0, 0), new THREE.Vector3(2, 0, 5), new THREE.Vector3(2, 0, 9)]);
    const out: number[] = [];
    const head = new THREE.Vector3();
    for (let i = 0; i < 240 && s.gait.active; i++) {
      s.update(1 / 60);
      s.rig.joint('Bone_SM_Head_17').bone.getWorldPosition(head);
      out.push(s.root.position.x, s.root.position.y, s.root.position.z, s.root.rotation.y, head.y);
    }
    return out;
  };
  for (const mode of ['prowl', 'bound', 'charge'] as const) {
    assert.deepEqual(await run(true, mode), await run(false, mode), `${mode} unchanged`);
  }
});

test('a sound behind the prowling Stalker: its head snaps round within 0.2 s, its body takes at least 1.2 s to come round', async () => {
  // openspec stalker-weight-and-clearance task 3.3 (D4).
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.prowl([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 6)]);
  const dt = 1 / 60;
  for (let i = 0; i < 90; i++) s.update(dt);
  const head = s.rig.joint('Bone_SM_Head_17');
  const here = s.root.position.clone().setY(0);
  const sound = here.clone().add(new THREE.Vector3(0, 0, -4));
  const soundAt = sound.clone().setY(head.bone.getWorldPosition(new THREE.Vector3()).y);
  s.gait.snap(soundAt);
  s.gait.prowl([here, sound]);
  let headAt = Infinity;
  let bodyAt = Infinity;
  const faceYaw = Math.PI;
  for (let i = 1; i <= 240 && bodyAt === Infinity; i++) {
    s.update(dt);
    if (headAt === Infinity) {
      const to = soundAt.clone().sub(head.bone.getWorldPosition(new THREE.Vector3())).normalize();
      const err = THREE.MathUtils.radToDeg(s.rig.lookAt.forward(head, new THREE.Vector3()).angleTo(to));
      const limited = s.rig.jointsAtLimit().some((j) => j.name === 'Bone_SM_Head_17' || j.name === 'Bone_SM_Neck_16');
      if (err <= 5 || limited) headAt = i * dt;
    }
    const off = Math.abs(Math.atan2(Math.sin(s.root.rotation.y - faceYaw), Math.cos(s.root.rotation.y - faceYaw)));
    if (off < THREE.MathUtils.degToRad(10)) bodyAt = i * dt;
  }
  assert.ok(headAt <= 0.2 + 1e-6, `head round in ${headAt.toFixed(3)} s`);
  assert.ok(bodyAt >= 1.2 && bodyAt < 4, `body round in ${bodyAt.toFixed(2)} s`);
});

test('a path that doubles back is taken as a swing round, not a pivot: it barely moves on until it faces its way', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.charge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -8)]);
  let moved = 0;
  const start = s.root.position.clone();
  for (let i = 0; i < 30; i++) {
    s.update(1 / 60);
    moved = Math.max(moved, s.root.position.distanceTo(start));
  }
  assert.ok(moved < 0.35, `moved ${moved.toFixed(2)} m in its first half-second, still facing away`);
  // A kill's timed run opts out: it faces its way at once and is off.
  const k = await makeStalker();
  k.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  k.gait.charge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -8)], 4.5, { snapFacing: true });
  for (let i = 0; i < 30; i++) k.update(1 / 60);
  assert.ok(k.root.position.z < -1, `the kill charge ran ${(-k.root.position.z).toFixed(2)} m`);
});

test('flail at a point: it swings round onto it with its feet planted, the first right claw reports the blow there, and each of three swings is cued', async () => {
  // openspec stalker-weight-and-clearance task 4.1 (D5).
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), Math.PI / 2);
  for (let i = 0; i < 20; i++) s.update(1 / 60);
  const point = new THREE.Vector3(0, 1.4, 1.25);
  const blows: Array<{ kind: string; at: THREE.Vector3; t: number }> = [];
  const swings: Array<{ arm: string; claw: THREE.Vector3; dir: THREE.Vector3; t: number }> = [];
  let cues = 0;
  let t = 0;
  s.onBlow = (kind, at) => blows.push({ kind, at: at.clone(), t });
  s.gait.onSwing = (arm, claw, dir) => swings.push({ arm, claw: claw.clone(), dir: dir.clone(), t });
  const onCue = s.gait.onCue;
  s.gait.onCue = (cue, at) => { if (cue === 'armSwing') cues++; onCue?.(cue, at); };
  let feet0: THREE.Vector3[] = [];
  const blowAt = s.gait.flail(point);
  let drift = 0;
  for (let i = 0; i < 60 * 4 && s.gait.active; i++) {
    t += 1 / 60;
    s.update(1 / 60);
    // The feet stay planted once it rears up (its turn and step onto the point done, the last foot landed).
    if (t < blowAt - 0.54 + 0.3) continue;
    const feet = (['leg.L', 'leg.R'] as const).map((side) => s.rig.limb(side).contactPoint(new THREE.Vector3()).setY(0));
    if (feet0.length === 0) feet0 = feet;
    feet.forEach((f, k) => { drift = Math.max(drift, f.distanceTo(feet0[k]!)); });
  }
  assert.equal(blows.length, 1, 'one blow');
  assert.equal(blows[0]!.kind, 'flail');
  assert.ok(Math.abs(blows[0]!.t - blowAt) < 0.05, `on time (${blows[0]!.t.toFixed(2)} s, said ${blowAt.toFixed(2)} s)`);
  assert.ok(blows[0]!.at.distanceTo(point) < 0.35, `the claw reaches the point (${blows[0]!.at.distanceTo(point).toFixed(2)} m off)`);
  assert.deepEqual(swings.map((w) => w.arm), ['arm.R', 'arm.L', 'arm.R'], 'right, left, right');
  assert.equal(cues, 3, 'an armSwing cue for each swing');
  for (let i = 1; i < swings.length; i++) assert.ok(swings[i]!.t - swings[i - 1]!.t >= 0.25, 'each swing reads as heavy');
  const facing = Math.atan2(Math.sin(s.root.rotation.y), Math.cos(s.root.rotation.y));
  assert.ok(Math.abs(facing) < THREE.MathUtils.degToRad(35), `it faces the point (${THREE.MathUtils.radToDeg(facing).toFixed(1)}°)`);
  assert.ok(swings[0]!.dir.x > 0.5, 'the right claw sweeps across to its left');
  assert.ok(swings[1]!.dir.x < -0.5, 'the left claw sweeps back to its right');
  assert.ok(drift < 0.03, `feet stay planted (${(drift * 100).toFixed(1)} cm)`);
  assert.equal(s.gait.mode, 'standing');
});
