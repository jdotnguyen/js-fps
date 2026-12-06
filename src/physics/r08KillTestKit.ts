/**
 * Test helper (not a test file): the real medical bay with the real Priya kill (`kills.json` `mauled`, the kill step's
 * marks read from `action_security.json`), its props wired the way `session.ts` wires them (priya-cart-throw-death D12):
 * both carts driven on their scripted tips, their loads thrown by physics, the `after` groups laid out by a skipped kill.
 * The creature wears its real model, so its blade points are the game's. `physics: false` is a session with every
 * physics feature off.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { GoreSystem } from '../actors/gore.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { creatureLib, necromorphModel } from '../actors/blade/bladeTestKit.ts';
import { impactSound } from '../audio/impacts.ts';
import { NpcDirector } from '../ai/npcs.ts';
import { validate } from '../core/validate.ts';
import { validateKillTable } from '../data/types/kills.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { posesJson } from '../data/poseFiles.ts';
import { loadSlice01 } from '../world/headlessSlice.ts';
import { PhysicsProps, type PropImpact } from './interaction.ts';
import { createRapierEngine } from './rapierAdapter.ts';
import { PhysicsWorld } from './world.ts';

export const STEP = 1 / 60;
const json = (p: string): unknown => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url), 'utf8'));

/** The kill step that plays the scene (`action_security.json`), found by its kind and victim. */
export function r08KillStep(): Record<string, unknown> {
  const seq = json('episodes/ep01/sequences/action_security.json');
  let found: Record<string, unknown> | null = null;
  const walk = (v: unknown): void => {
    if (found || v === null || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach(walk);
    const o = v as Record<string, unknown>;
    if (o['do'] === 'kill' && o['npc'] === 'priya' && o['kind'] === 'mauled') found = o;
    else Object.values(o).forEach(walk);
  };
  walk(seq);
  if (!found) throw new Error('no R08 kill step');
  return found;
}

/** The `after` groups the R08 kill lays out. */
export const R08_GROUPS = ['r08_cart', 'r08_cart_load', 'r08_cart2', 'r08_cart2_load'] as const;

export async function r08Kill(opts: { physics?: boolean } = {}) {
  const physics = opts.physics ?? true;
  const model = await necromorphModel();
  const { level, doors } = loadSlice01();
  // The scene opens the surgery door before the kill (action_security.json).
  for (const d of doors) if (d.data.id === 'D_R08_R08b') d.collider.enabled = false;
  const world = physics ? await PhysicsWorld.create(createRapierEngine, level.collision) : null;
  let now = 0;
  const heard: Array<PropImpact & { at: number }> = [];
  const props = world ? new PhysicsProps(world, level, (i) => void (impactSound(i.material, i.speed) && heard.push({ ...i, at: now }))) : null;
  const sounds: Array<{ id: string; pos: THREE.Vector3; at: number }> = [];
  const pools: Array<{ at: THREE.Vector3; size: number; t: number }> = [];
  const all = level.physicsProps().filter((p) => p.id.startsWith('r08_cart'));
  const noop = (): void => undefined;
  const gore = new Proxy({}, { get: (_t, k) => (k === 'pool' ? (at: THREE.Vector3, size: number) => void pools.push({ at: at.clone(), size, t: now }) : noop) }) as unknown as GoreSystem;
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const emitted: Array<{ name: string; at: number; payload: unknown }> = [];
  const emit = (name: string, payload: unknown): void => {
    emitted.push({ name, at: now, payload });
    for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
  };
  const eye = level.anchor('r07_glass_jay')!.pos;
  const npcs = new NpcDirector({
    ctx: { poses: new PoseLibrary(loadPoseFile(posesJson)), gore, bodyModels: creatureLib(model) },
    nav: level.navGraph(),
    colliders: level.collision,
    player: () => ({ feet: new THREE.Vector3(eye.x, 0, eye.z), head: new THREE.Vector3(eye.x, 1.62, eye.z) }),
    emit,
    listen: (name, fn) => {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      set.add(fn);
      return () => set.delete(fn);
    },
    sfx: (ids, pos) => {
      sounds.push({ id: ids[0]!, pos: new THREE.Vector3(pos.x, pos.y, pos.z), at: now });
      return true;
    },
    warn: noop,
    kills: validate(validateKillTable, json('kills.json'), 'kills'),
    // As session.ts.
    knock: (from, travel, reach, strength, done) => void props?.knock(from, travel, reach, strength, done),
    burst: (at, reach, strength, o) => {
      if (!props) return false;
      const { duck: _duck, ...rest } = o;
      props.burst(at, reach, strength, rest);
      return true;
    },
    propPose: (id) => level.propPose(id),
    afterPose: (id) => level.afterPose(id),
    moveProp: (id, pos, rotation) => {
      level.setPropPose(id, pos, rotation);
      props?.drive(id, pos, rotation);
    },
    layOut: (group) => {
      for (const a of level.layOut(group)) props?.place(a.id, a.pos, a.rotation);
    },
  });
  npcs.setResolver((ref) => {
    const a = level.anchor(String(ref).replace('anchor:', ''));
    return a ? { pos: a.pos, yaw: a.yaw } : null;
  });
  const sit = level.anchor('priya_sit')!;
  const lurk = level.anchor('r08_lurk')!;
  npcs.spawnFromLevel([
    { id: 'priya', look: 'priya', pos: sit.pos, yaw: sit.yaw ?? 0, pose: 'idle' },
    { id: 'r08_thing', look: 'lab_creature', pos: lurk.pos, yaw: lurk.yaw ?? 0, pose: 'idle' },
  ]);
  const camera = new THREE.Vector3(eye.x, 1.62, eye.z);
  const run = (seconds: number, each?: (t: number) => void): void => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      now += STEP;
      npcs.update(STEP, camera);
      world?.step(STEP);
      props?.sync(STEP);
      each?.(now);
    }
  };
  const kill = (instant = false): void => {
    void npcs.command('kill', { ...r08KillStep(), ...(instant ? { instant: true } : {}) });
  };
  const beat = (): string | null => npcs.kills.running('priya')?.beatId ?? null;
  const beatAt = (b: string): number => emitted.find((e) => e.name === `kill:${b}`)?.at ?? -1;
  return { level, world, props, heard, sounds, pools, all, npcs, run, kill, beat, beatAt, emitted, time: () => now, priya: () => npcs.actor('priya')!, thing: () => npcs.actor('r08_thing')! };
}
