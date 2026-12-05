import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { PoseLibrary } from '../actors/poses.ts';
import { JOINTS } from '../actors/skeleton.ts';
import { posesJson } from '../data/poseFiles.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import type { LevelData } from '../data/types/level.ts';

// research-wing spec "Josh's body rests on the floor" (openspec ep02-playtest-fixes D7): the body lies in Priya's slumped
// corpse pose, seated on the floor with its back against the wall, and nothing of it passes through floor or wall.

const level = readLevel('research_wing') as LevelData;
const anchor = (id: string) => level.rooms.flatMap((r) => r.anchors ?? []).find((a) => a.id === id)!;
const death = JSON.parse(readFileSync(new URL('../data/episodes/ep02/sequences/wing_death.json', import.meta.url), 'utf8')) as Array<{ id: string; steps: Array<Record<string, unknown>> }>;
const lib = new PoseLibrary(loadPoseFile(posesJson));

/** Where the body's joints rest in a pose, in the body's frame (faces -Z, +Z is behind it), reference body. */
function posed(name: string): Map<string, THREE.Vector3> {
  const pose = lib.get(name);
  const world = new Map<string, THREE.Matrix4>();
  const out = new Map<string, THREE.Vector3>();
  JOINTS.forEach((j, i) => {
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...j.offset), pose.joints[i]!, new THREE.Vector3(1, 1, 1));
    if (j.name === 'pelvis') local.setPosition(new THREE.Vector3(...j.offset).add(pose.pelvis));
    const m = j.parent ? world.get(j.parent)!.clone().multiply(local) : local;
    world.set(j.name, m);
    out.set(j.name, new THREE.Vector3().setFromMatrixPosition(m));
  });
  return out;
}

test("Josh's body lies in the shared slumped pose, and the old wall-limp pose is gone", () => {
  const spawns = death.flatMap((d) => d.steps).filter((s) => s['do'] === 'spawn' && s['npc'] === 'josh_body');
  assert.ok(spawns.length >= 1);
  for (const s of spawns) assert.equal(s['pose'], 'corpseSlumped');
  assert.ok(!lib.has('corpseWallLimp'), 'corpseWallLimp is removed');
});

test('posed slumped, no foot or shin bone is below the floor', () => {
  const p = posed('corpseSlumped');
  const floor = -0.05; // Priya's own pose leaves her ankle 3 cm under; the old wall-limp pose drove the foot 18 cm under
  for (const name of ['thigh_L', 'shin_L', 'foot_L', 'thigh_R', 'shin_R', 'foot_R', 'pelvis']) {
    assert.ok(p.get(name)!.y >= floor, `${name} at y ${p.get(name)!.y.toFixed(3)}`);
  }
});

test("his back is within 0.1 m of the wall behind it, and not through it", () => {
  const p = posed('corpseSlumped');
  const spawn = death.flatMap((d) => d.steps).find((s) => s['do'] === 'spawn' && s['npc'] === 'josh_body')!;
  assert.equal(spawn['at'], 'anchor:josh_death');
  const a = anchor('josh_death');
  assert.equal(a.yaw ?? 0, 0, 'faces north (-z): his back is to the south wall');
  // Rear of the torso: the spine and chest origins plus the torso's half depth (capsule radius x section depth, about 0.1).
  const rear = Math.max(p.get('pelvis')!.z, p.get('spine')!.z, p.get('chest')!.z) + 0.1;
  const r16c = level.rooms.find((r) => r.id === 'R16c')!;
  const south = Math.max(...(r16c.layout!.cells as number[][]).map((c) => c[1]! * 4)) + 2 - 0.25;
  const gap = south - (a.pos[2] + rear);
  assert.ok(gap >= -0.01 && gap <= 0.1, `back ${gap.toFixed(3)} m from the wall (rear offset ${rear.toFixed(3)}, anchor z ${a.pos[2]}, wall ${south})`);
});
