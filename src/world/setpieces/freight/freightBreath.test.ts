import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { Stalker } from '../../../render/fx/stalker.ts';
import { CONDENSATION, FREIGHT_BREATH, freightCondensation } from '../../kit/freight.ts';
import { BREATH_RIG, applyFreightBreath, freightBreathPose } from './freightBreath.ts';

const D2R = Math.PI / 180;
const CHANNELS = ['chest', 'shoulders', 'inhale', 'throat', 'sniff', 'tilt', 'exhale', 'hold', 'weight'] as const;

interface FakeOptions {
  progress?: number;
  adjusted?: string[];
}

/** A small stand-in skeleton with the Stalker's chains: pelvis > spine1 > spine2 > (neck > head > jaw, clavicles > arms). */
function fakeStalker(options: FakeOptions = {}) {
  const bone = (name: string, parent: THREE.Object3D | null, x = 0.2): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, 0, 0);
    b.quaternion.setFromEuler(new THREE.Euler(0.1, 0.05, -0.08));
    parent?.add(b);
    return b;
  };
  const model = new THREE.Group();
  const pelvis = bone('pelvis', model, 0);
  const spine1 = bone('spine1', pelvis);
  const spine2 = bone('spine2', spine1);
  const neck = bone('neck', spine2);
  const head = bone('head', neck);
  const jaw = bone('jaw', head, 0.1);
  const clavL = bone('clavL', spine2, 0.1);
  const armL = bone('armL', clavL);
  const clavR = bone('clavR', spine2, 0.1);
  const armR = bone('armR', clavR);
  const all = [pelvis, spine1, spine2, neck, head, jaw, clavL, armL, clavR, armR];
  const joints = all.map((b) => ({ name: b.name, bone: b, neutralQ: b.quaternion.clone(), neutralS: b.scale.clone() }));
  const byName = new Map(joints.map((j) => [j.name, j]));
  const chains: Record<string, string[]> = {
    spine: ['pelvis', 'spine1', 'spine2'], neck: ['neck'], head: ['head'], 'arm.L': ['clavL', 'armL'], 'arm.R': ['clavR', 'armR'],
  };
  const adjusted = new Set(options.adjusted ?? []);
  const rig = {
    model,
    joints,
    basePose: { name: 'stand', progress: options.progress ?? 1 },
    chain: (role: string) => (chains[role] ?? []).map((n) => byName.get(n)!),
    poseRotation: (_pose: string, _joint: string, out = new THREE.Quaternion()) => out.identity(),
    getAdjustment: (name: string) => (adjusted.has(name) ? new THREE.Quaternion() : null),
  };
  /** What the rig's update does: every joint back to its (here neutral) pose. */
  const update = (): void => {
    for (const j of joints) {
      j.bone.quaternion.copy(j.neutralQ);
      j.bone.scale.copy(j.neutralS);
    }
    model.updateMatrixWorld(true);
  };
  model.updateMatrixWorld(true);
  return { stalker: { rig } as unknown as Stalker, bones: { pelvis, spine1, spine2, neck, head, jaw, clavL, armL, clavR, armR }, joints, update };
}

function snapshot(bones: Record<string, THREE.Object3D>): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const [name, b] of Object.entries(bones)) out[name] = [...b.quaternion.toArray(), ...b.scale.toArray()];
  return out;
}

function near(a: number[], b: number[], eps = 1e-9): boolean {
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]!) <= eps);
}

function sameRotation(a: THREE.Quaternion, b: THREE.Quaternion, eps = 1e-9): boolean {
  return Math.abs(Math.abs(a.dot(b)) - 1) <= eps;
}

test('the breath follows the D2 phases: inhale, throat, two sniffs, exhale below rest, back to rest at the hold', () => {
  const B = FREIGHT_BREATH;
  const at = freightBreathPose;
  assert.equal(at(-1).weight, 0);
  assert.equal(at(0).chest, 0);
  assert.ok(at((B.settle + B.inhaleEnd) / 2).inhale > 0.5, 'drawing breath during the inhale');
  assert.ok(at(B.inhaleEnd).chest > 0.99 && at(B.sniffEnd).chest > 0.99, 'the chest holds full through the throat and sniffs');
  assert.ok(at((B.inhaleEnd + B.throatEnd) / 2).throat > 0.9, 'the throat flutters after the inhale');
  assert.equal(at(B.settle).throat, 0);
  for (const s of B.sniffs) assert.ok(at(s + 0.06).sniff > 0.95, `a sniff peaks at ${s}`);
  assert.equal(at(1.5).sniff, 0, 'no sniff before the first');
  assert.ok(at((B.sniffs[0]! + B.sniffs[1]!) / 2).tilt > 0.9, 'the head tilts to the glass through the sniffs');
  assert.equal(at(1.5).tilt, 0);
  assert.ok(at(B.exhaleEnd).chest < -0.2, 'the exhale empties the chest below rest');
  assert.ok(at((B.sniffEnd + B.exhaleEnd) / 2).exhale > 0.9);
  for (const k of CHANNELS) if (k !== 'weight') assert.ok(Math.abs(at(B.hold)[k]) < 1e-6, `${k} is back to rest at the hold`);
  for (const k of CHANNELS) assert.equal(at(B.hold + B.release + 0.01)[k], 0, `${k} is off after the release`);
});

test('the breath never jumps between frames', () => {
  let prev = freightBreathPose(0);
  for (let t = 0.001; t <= FREIGHT_BREATH.hold + FREIGHT_BREATH.release; t += 0.001) {
    const pose = freightBreathPose(t);
    for (const k of CHANNELS) {
      assert.ok(Math.abs(pose[k]) <= 1, `${k} within one unit at ${t.toFixed(3)}`);
      assert.ok(Math.abs(pose[k] - prev[k]) < 0.05, `${k} steps ${(pose[k] - prev[k]).toFixed(3)} at ${t.toFixed(3)}`);
    }
    prev = pose;
  }
});

test('the pane fogs on the exhale after the sniffs and clears afterward', () => {
  assert.ok(CONDENSATION.from >= FREIGHT_BREATH.sniffEnd, 'no bloom before the breath goes out');
  assert.ok(CONDENSATION.gone > FREIGHT_BREATH.hold, 'the bloom outlasts the stare');
  assert.equal(freightCondensation(-1).opacity, 0);
  assert.equal(freightCondensation(CONDENSATION.from - 0.01).opacity, 0);
  assert.equal(freightCondensation(CONDENSATION.full).opacity, 1);
  assert.equal(freightCondensation(FREIGHT_BREATH.exhaleEnd).opacity, 1);
  assert.equal(freightCondensation(CONDENSATION.gone + 0.01).opacity, 0);
  let last = 1;
  for (let t = FREIGHT_BREATH.exhaleEnd; t <= CONDENSATION.gone; t += 0.05) {
    const c = freightCondensation(t);
    assert.ok(c.opacity <= last + 1e-9, 'it only evaporates once the breath stops');
    assert.ok(c.opacity >= 0 && c.opacity <= 1 && c.spread >= 0 && c.spread <= 1);
    last = c.opacity;
  }
});

test('applying the breath twice in a frame is the same as once, and a rig update starts it again', () => {
  const { stalker, bones, update } = fakeStalker();
  update();
  const rest = snapshot(bones);
  applyFreightBreath(stalker, 1.6);
  const once = snapshot(bones);
  assert.ok(!near(rest['spine2']!, once['spine2']!), 'it posed the chest');
  applyFreightBreath(stalker, 1.6);
  const twice = snapshot(bones);
  for (const name of Object.keys(once)) assert.ok(near(once[name]!, twice[name]!), `${name} unchanged by a second call`);
  update();
  applyFreightBreath(stalker, 1.6);
  const again = snapshot(bones);
  for (const name of Object.keys(once)) assert.ok(near(once[name]!, again[name]!), `${name} the same after an update`);
});

test('-1 puts back what the rig wrote, but leaves a newer update alone', () => {
  const { stalker, bones, update } = fakeStalker();
  update();
  const rest = snapshot(bones);
  applyFreightBreath(stalker, 2.2);
  assert.ok(!near(rest['head']!, snapshot(bones)['head']!), 'the head moved');
  applyFreightBreath(stalker, -1);
  const back = snapshot(bones);
  for (const name of Object.keys(rest)) assert.ok(near(rest[name]!, back[name]!), `${name} restored`);

  applyFreightBreath(stalker, 2.2);
  bones.head.quaternion.setFromEuler(new THREE.Euler(0.4, 0, 0));
  const written = bones.head.quaternion.clone();
  applyFreightBreath(stalker, -1);
  assert.ok(sameRotation(bones.head.quaternion, written), 'a rig write after the breath is not undone');
});

test('the swelling chest and throat leave the arms and the head their own size', () => {
  const { stalker, bones, update } = fakeStalker();
  update();
  const pose = freightBreathPose(1.6);
  assert.ok(pose.chest > 0.9 && pose.throat > 0.9);
  applyFreightBreath(stalker, 1.6);
  const scale = new THREE.Vector3();
  assert.ok(bones.spine2.getWorldScale(scale).x > 1.02, 'the chest swells');
  assert.ok(bones.neck.getWorldScale(scale).x > 1, 'the throat swells');
  for (const name of ['clavL', 'armL', 'clavR', 'armR'] as const) {
    bones[name].getWorldScale(scale);
    assert.ok(near(scale.toArray(), [1, 1, 1], 1e-9), `${name} keeps its size`);
  }
  // The head carries only its own flare: no sniff at 1.6, so just the inhale's (none: the inhale ended at 1.4).
  bones.head.getWorldScale(scale);
  assert.ok(near(scale.toArray(), [1, 1, 1], 1e-9), 'the head keeps its size outside the sniffs');
  update();
  applyFreightBreath(stalker, FREIGHT_BREATH.sniffs[0]! + 0.06);
  bones.head.getWorldScale(scale);
  assert.ok(scale.y > 1.015 && scale.z > 1.015 && scale.x < 1, 'a sniff flares the head');
});

test('the torso follows the performance over the gait breath only while the base pose is settled and unadjusted', () => {
  const t = 1.6;
  const delta = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, BREATH_RIG.spine1Z * freightBreathPose(t).chest * D2R, 'XYZ'));
  const layer = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 2 * D2R));
  const run = (options: FakeOptions) => {
    const fake = fakeStalker(options);
    fake.update();
    fake.bones.spine1.quaternion.multiply(layer);
    const written = fake.bones.spine1.quaternion.clone();
    const neutral = fake.joints.find((j) => j.name === 'spine1')!.neutralQ;
    applyFreightBreath(fake.stalker, t);
    return { got: fake.bones.spine1.quaternion, written, neutral };
  };
  const settled = run({});
  assert.ok(sameRotation(settled.got, settled.neutral.clone().multiply(delta)), 'the gait layer is replaced');
  for (const options of [{ progress: 0.5 }, { adjusted: ['spine1'] }]) {
    const r = run(options);
    assert.ok(sameRotation(r.got, r.written.clone().multiply(delta)), `added on top (${JSON.stringify(options)})`);
  }
});
