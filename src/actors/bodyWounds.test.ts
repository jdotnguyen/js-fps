/** Wound slots on a body (squad-hit-reactions D8): bind-pose placement, the ring of six, drying and fading on game time. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { BodyWounds, createWoundUniforms, snapToSurface, WOUND_DRY, WOUND_FADE, WOUND_SLOTS, woundFade, woundWetness, worldToBindMatrix, type WoundPlacement } from './bodyWounds.ts';
import { GoreSystem } from './gore.ts';
import { Humanoid, type HumanoidContext } from './humanoid.ts';
import { PoseLibrary } from './poses.ts';

const noop = (): void => undefined;
const stubCtx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => stubCtx, style: {} }) };

const claw = (x = 0): WoundPlacement => ({
  kind: 'claw',
  centre: new THREE.Vector3(x, 1.3, -0.12),
  swing: new THREE.Vector3(1, -0.4, 0),
  normal: new THREE.Vector3(0, 0, -1),
  radius: 0.1,
});

const close = (a: THREE.Vector3, b: THREE.Vector3, eps: number, what: string): void =>
  assert.ok(a.distanceTo(b) < eps, `${what}: ${a.toArray().map((v) => v.toFixed(4))} vs ${b.toArray().map((v) => v.toFixed(4))}`);

test('a point mapped into bind pose through a posed bone skins back to the same world point', () => {
  const root = new THREE.Bone();
  const arm = new THREE.Bone();
  arm.position.set(0.2, 1.4, 0);
  root.add(arm);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton([root, arm]);
  const bindMatrix = new THREE.Matrix4().makeTranslation(0, 0.05, 0);
  // Pose: the body turned and moved, the arm swung down and forward.
  root.position.set(3, 0, -2);
  root.rotation.set(0, 1.1, 0);
  arm.rotation.set(-0.9, 0.3, 1.2);
  root.updateMatrixWorld(true);
  const toBind = worldToBindMatrix(arm.matrixWorld, skeleton.boneInverses[1]!, bindMatrix);
  const world = new THREE.Vector3(0.05, -0.12, 0.04).applyMatrix4(arm.matrixWorld);
  const bind = world.clone().applyMatrix4(toBind);
  // Skinning a vertex wholly on the arm: boneWorld × boneInverse × bindMatrix × p (the bind matrix inverse cancels the mesh).
  const skinned = bind.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(arm.matrixWorld, skeleton.boneInverses[1]!).multiply(bindMatrix));
  close(skinned, world, 1e-6, 'round trip');
});

test('a wound on a posed Humanoid lands in bind space where the bone skins it back to the struck point', () => {
  const gore = new GoreSystem(new Rng('wounds-gore'));
  const ctx: HumanoidContext = { poses: new PoseLibrary(loadPoseFile(posesJson)), gore };
  const body = new Humanoid({ seed: 'wounds', outfit: 'crew', role: 'npc', pose: 'idle' }, ctx);
  body.group.position.set(2, 0, -1);
  body.setHeading(0.7);
  for (let i = 0; i < 30; i++) body.update(1 / 60);
  body.group.updateMatrixWorld(true);
  const bone = body.bones.foreArm_L;
  const point = bone.localToWorld(new THREE.Vector3(0.03, -0.1, -0.02));
  body.addWound('foreArm_L', point, new THREE.Vector3(1, 0, 0), 'claw');
  assert.equal(body.woundCount, 1);
  const u = (body as unknown as { materials: { uniforms: ReturnType<typeof createWoundUniforms> } }).materials.uniforms;
  const slot = u.uWoundNormal.value.findIndex((n) => n.w > 0);
  const c = u.uWound.value[slot]!;
  const mesh = (body as unknown as { meshes: THREE.SkinnedMesh[] }).meshes[0]!;
  const index = mesh.skeleton.bones.indexOf(bone);
  const skin = new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, mesh.skeleton.boneInverses[index]!).multiply(mesh.bindMatrix);
  // The default normal points from the bone out to the point, carried the same way.
  const n = u.uWoundNormal.value[slot]!;
  const worldNormal = new THREE.Vector3(n.x, n.y, n.z).transformDirection(skin);
  const expected = point.clone().sub(bone.getWorldPosition(new THREE.Vector3())).normalize();
  close(worldNormal, expected, 1e-5, 'normal');
  // The centre skins back onto the struck point's normal line (snapped along it onto the body's surface).
  const back = new THREE.Vector3(c.x, c.y, c.z).applyMatrix4(skin).sub(point);
  const along = back.dot(expected);
  assert.ok(Math.abs(along) <= 0.15, `snapped ${along} m along the normal`);
  close(back.clone().addScaledVector(expected, -along), new THREE.Vector3(), 1e-5, 'humanoid round trip');
  // Moving on keeps it in place in bind space (it rides the skin), and clearing heals it.
  for (let i = 0; i < 30; i++) body.update(1 / 60);
  assert.deepEqual(u.uWound.value[slot]!.toArray(), c.toArray());
  body.clearWounds();
  assert.equal(body.woundCount, 0);
});

test('a centre snaps along its normal onto the outermost facing surface', () => {
  const ball = new THREE.SphereGeometry(0.1, 32, 16);
  const surfaces = [{ position: ball.getAttribute('position'), normal: ball.getAttribute('normal') }];
  // From inside the ball (a hit capsule under a coat) and from outside it, out along +Z: onto the near surface.
  for (const z of [0.03, 0.16]) {
    const c = new THREE.Vector3(0, 0, z);
    assert.ok(snapToSurface(c, new THREE.Vector3(0, 0, 1), surfaces, 0.03, 0.15));
    assert.ok(Math.abs(c.z - 0.1) < 0.005 && Math.hypot(c.x, c.y) < 1e-9, `from ${z}: ${c.toArray()}`);
  }
  // Never onto the far side, and nothing in reach leaves it.
  const far = new THREE.Vector3(0, 0, -0.5);
  assert.equal(snapToSurface(far, new THREE.Vector3(0, 0, -1), surfaces, 0.03, 0.15), false);
  assert.equal(far.z, -0.5);
});

test('the axis is a unit tangent and its rake runs along the swing', () => {
  const u = createWoundUniforms();
  const wounds = new BodyWounds(u);
  for (let i = 0; i < 8; i++) {
    const p = claw();
    const slot = wounds.add(p);
    const a = u.uWoundAxis.value[slot]!;
    const n = u.uWoundNormal.value[slot]!;
    const axis = new THREE.Vector3(a.x, a.y, a.z);
    const normal = new THREE.Vector3(n.x, n.y, n.z);
    assert.ok(Math.abs(axis.length() - 1) < 1e-6);
    assert.ok(Math.abs(axis.dot(normal)) < 1e-6);
    // Rebuild the rake direction the shader draws: cell pixel angle a (v up) in local (u, n × u), u flipped if mirrored.
    const code = a.w;
    const mirrored = code >= 8;
    const cell = code - (mirrored ? 8 : 0);
    const angle = cell < 4 ? [0.78, 0.62, 0.98, 0.74][cell]! : 0;
    const v = new THREE.Vector3().crossVectors(normal, axis);
    const rake = axis.clone().multiplyScalar(Math.cos(angle) * (mirrored ? -1 : 1)).addScaledVector(v, -Math.sin(angle));
    const swing = p.swing.clone().addScaledVector(normal, -p.swing.dot(normal)).normalize();
    assert.ok(rake.dot(swing) > 0.999, `rake ${rake.toArray()} vs swing ${swing.toArray()}`);
    assert.ok(cell >= 0 && cell < 4, 'claws use the swipe cells');
  }
  const bite = wounds.add({ ...claw(), kind: 'bite' });
  const cell = u.uWoundAxis.value[bite]!.w % 8;
  assert.ok(cell === 4 || cell === 5, 'bites use the bite cells');
});

test('a seventh wound replaces the oldest', () => {
  const u = createWoundUniforms();
  const wounds = new BodyWounds(u);
  const slots = Array.from({ length: WOUND_SLOTS }, (_, i) => {
    const s = wounds.add(claw(i));
    wounds.update(1);
    return s;
  });
  assert.equal(new Set(slots).size, WOUND_SLOTS);
  assert.equal(wounds.count, WOUND_SLOTS);
  const seventh = wounds.add(claw(99));
  assert.equal(seventh, slots[0], 'the first wound is the one replaced');
  assert.equal(wounds.count, WOUND_SLOTS);
  assert.equal(u.uWound.value[seventh]!.x, 99);
  assert.equal(u.uWoundAge.value[seventh], 0);
  // Added in one frame (no time between), the oldest is still the first made.
  const eighth = wounds.add(claw(100));
  assert.equal(eighth, slots[1]);
});

test('a wound is wet for about 20 s, fades from 60 s and is gone by 90 s', () => {
  const u = createWoundUniforms();
  const wounds = new BodyWounds(u);
  const slot = wounds.add({ ...claw(), strength: 0.8 });
  assert.equal(woundWetness(0), 1);
  const step = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.5) wounds.update(0.5);
  };
  step(WOUND_DRY);
  assert.ok(Math.abs(u.uWoundAge.value[slot]! - WOUND_DRY) < 1e-3);
  assert.equal(woundWetness(u.uWoundAge.value[slot]!), 0, 'dry by 20 s');
  assert.ok(woundWetness(5) > woundWetness(10) && woundWetness(10) > woundWetness(15));
  assert.ok(Math.abs(u.uWoundNormal.value[slot]!.w - 0.8) < 1e-6, 'full strength while drying');
  step(WOUND_FADE[0] - WOUND_DRY);
  assert.ok(u.uWoundNormal.value[slot]!.w > 0.79, 'full strength at 60 s');
  step(15);
  const mid = u.uWoundNormal.value[slot]!.w;
  assert.ok(mid > 0.2 && mid < 0.6, `half faded at 75 s: ${mid}`);
  step(WOUND_FADE[1] - WOUND_FADE[0] - 15);
  assert.equal(u.uWoundNormal.value[slot]!.w, 0, 'gone by 90 s');
  assert.equal(wounds.count, 0);
  assert.equal(woundFade(90), 0);
  assert.equal(woundFade(120), 0);
});

test('no game time, no ageing: a paused game holds wounds as they are', () => {
  const u = createWoundUniforms();
  const wounds = new BodyWounds(u);
  const slot = wounds.add(claw());
  wounds.update(30);
  const before = [u.uWoundAge.value[slot], u.uWoundNormal.value[slot]!.w];
  for (let i = 0; i < 600; i++) wounds.update(0);
  assert.deepEqual([u.uWoundAge.value[slot], u.uWoundNormal.value[slot]!.w], before);
});

test('reduced gore sets the dark flag; clearing heals every slot', () => {
  const u = createWoundUniforms();
  const wounds = new BodyWounds(u);
  assert.equal(wounds.count, 0, 'a new body has no wounds');
  wounds.setDark(true);
  assert.equal(u.uWoundDark.value, 1);
  wounds.setDark(false);
  assert.equal(u.uWoundDark.value, 0);
  for (let i = 0; i < 4; i++) wounds.add(claw(i));
  wounds.clear();
  assert.equal(wounds.count, 0);
  assert.ok(u.uWoundNormal.value.every((n) => n.w === 0));
});
