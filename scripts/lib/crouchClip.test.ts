import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import * as THREE from 'three';
// @ts-expect-error plain JS bake helper without type declarations
import { THALASSA_JOINTS } from './bvhBake.mjs';
// @ts-expect-error plain JS bake helper without type declarations
import { crouchClip } from './crouchClip.mjs';

interface Clip { frames: number; pelvis: number[]; joints: Record<string, number[]> }
const clips = (JSON.parse(readFileSync('src/data/mocap-core.json', 'utf8')) as { clips: Record<string, Clip> }).clips;

/** Each frame's ankles, foot turns and head, on the shared skeleton. */
function frames(clip: Clip) {
  const rig: Record<string, THREE.Object3D> = {};
  for (const j of THALASSA_JOINTS as Array<{ name: string; parent: string | null; offset: [number, number, number] }>) {
    rig[j.name] = new THREE.Object3D();
    rig[j.name]!.position.set(...j.offset);
    if (j.parent) rig[j.parent]!.add(rig[j.name]!);
  }
  return Array.from({ length: clip.frames }, (_, f) => {
    for (const [n, t] of Object.entries(clip.joints)) rig[n]?.quaternion.fromArray(t, f * 4).normalize();
    rig.pelvis!.position.set(clip.pelvis[f * 3]!, 0.98 + clip.pelvis[f * 3 + 1]!, clip.pelvis[f * 3 + 2]!);
    rig.root!.updateMatrixWorld(true);
    const at = (n: string) => rig[n]!.getWorldPosition(new THREE.Vector3());
    const turn = (n: string) => rig[n]!.getWorldQuaternion(new THREE.Quaternion());
    return { feet: [at('foot_L'), at('foot_R')], turns: [turn('foot_L'), turn('foot_R')], knees: [at('shin_L'), at('shin_R')], head: at('head') };
  });
}

// ep03-conservatory-blackout D9: a planted foot may not slide more for the crouch.
test('a crouched walk keeps both feet where the upright one had them, with the head lower', () => {
  const walk = clips.giles_walk!;
  const before = frames(walk);
  const after = frames(crouchClip(walk, { drop: 0.28, lean: 26, back: 0.08 }) as Clip);
  before.forEach((b, f) => {
    const a = after[f]!;
    for (const i of [0, 1]) {
      assert.ok(a.feet[i]!.distanceTo(b.feet[i]!) < 0.01, `frame ${f}: foot moved ${a.feet[i]!.distanceTo(b.feet[i]!).toFixed(3)} m`);
      assert.ok(a.turns[i]!.angleTo(b.turns[i]!) < 0.02, `frame ${f}: foot turned`);
    }
    assert.ok(b.head.y - a.head.y > 0.25, `frame ${f}: head only ${(b.head.y - a.head.y).toFixed(2)} m lower`);
  });
});

test('the baked creep is a crouch with the knees off the floor', () => {
  frames(clips.crouch_walk!).forEach((p, f) => {
    assert.ok(Math.min(p.knees[0]!.y, p.knees[1]!.y) > 0.15, `frame ${f}: a knee on the floor`);
    assert.ok(p.head.y < 1.35, `frame ${f}: head at ${p.head.y.toFixed(2)} m`);
  });
});
