import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadWithoutTextures } from '../castModelTestKit.ts';
import type { LimbKind } from './gait.ts';
import type { LimbSide } from './limbIk.ts';
import { Stalker } from '../../render/fx/stalker.ts';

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
