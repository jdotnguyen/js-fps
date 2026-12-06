/**
 * Test helper (not a test file): the real Lab B kill (`kills.json` `grownInside`) on Voss's imported body, in the headless
 * slice01, so a test can sample her body against the room's furniture (voss-death-scene §4). The kill starts with the drop's
 * own step; `ask()` ends Okafor's question, which starts the fixed clock.
 */
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import type { GoreSystem } from '../actors/gore.ts';
import type { FootstepEvent } from '../actors/humanoid.ts';
import { PoseLibrary } from '../actors/poses.ts';
import { sharedMocapLibrary, type RawMocapFile } from '../actors/mocap.ts';
import { loadMainCast } from '../actors/castModelTestKit.ts';
import { NECROMORPH_DEF, necromorphModel } from '../actors/blade/bladeTestKit.ts';
import type { BodyModelLibrary } from '../actors/bodyModelLibrary.ts';
import { validate } from '../core/validate.ts';
import { validateKillTable } from '../data/types/kills.ts';
import { loadPoseFile } from '../data/types/poses.ts';
import { loadSlice01 } from '../world/headlessSlice.ts';
import { NpcDirector } from './npcs.ts';
import { posesJson } from '../data/poseFiles.ts';

const json = (p: string): unknown => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url), 'utf8'));

/** The drop's kill step (`drop.json`), and Okafor's question that ends the wait. */
export const LAB_B_KILL = { npc: 'researcher_b', kind: 'grownInside', glass: 'anchor:labb_glass', lines: { scratch: 'drop_okafor_01', glass: 'drop_voss_02' } } as const;

export async function labBKill(opts: { fps?: number; creature?: boolean } = {}) {
  const fps = opts.fps ?? 60;
  sharedMocapLibrary().addPack('voss', json('cast/voss/mocap.json') as RawMocapFile);
  sharedMocapLibrary().retainPack('voss');
  const models: Record<string, Awaited<ReturnType<typeof loadMainCast>>> = { office3: await loadMainCast('office_3') };
  if (opts.creature) models['necromorph'] = await necromorphModel();
  const { level } = loadSlice01();
  const noop = (): void => undefined;
  const handlers = new Map<string, Set<(p: unknown) => void>>();
  const emitted: Array<{ name: string; at: number; payload: unknown }> = [];
  const sounds: Array<{ ids: readonly string[]; at: number }> = [];
  const steps: Array<FootstepEvent & { at: number }> = [];
  const warnings: string[] = [];
  let now = 0;
  const emit = (name: string, payload: unknown): void => {
    emitted.push({ name, at: now, payload });
    for (const fn of [...(handlers.get(name) ?? [])]) fn(payload);
  };
  const npcs = new NpcDirector({
    ctx: {
      poses: new PoseLibrary(loadPoseFile(posesJson)),
      gore: new Proxy({}, { get: () => noop }) as unknown as GoreSystem,
      // Voss's imported body, and (with `creature`) the blade creature that comes out of her.
      bodyModels: { table: opts.creature ? { necromorph: NECROMORPH_DEF } : {}, get: (id: string) => models[id], pick: () => null } as unknown as BodyModelLibrary,
      onFootstep: (s) => void steps.push({ ...s, at: now }),
    },
    nav: level.navGraph(),
    colliders: level.collision,
    player: () => ({ feet: new THREE.Vector3(8, 0, 19.6), head: new THREE.Vector3(8, 1.62, 19.6) }),
    emit,
    listen: (name, fn) => {
      const set = handlers.get(name) ?? new Set();
      handlers.set(name, set);
      set.add(fn);
      return () => set.delete(fn);
    },
    sfx: (ids) => {
      sounds.push({ ids, at: now });
      return true;
    },
    warn: (m) => warnings.push(m),
    kills: validate(validateKillTable, json('kills.json'), 'kills'),
    // The cart moves as she pushes it over (voss-cart-push), as in the game with physics off.
    propPose: (id) => level.propPose(id),
    afterPose: (id) => level.afterPose(id),
    moveProp: (id, pos, rotation) => void level.setPropPose(id, pos, rotation),
    layOut: (group) => void level.layOut(group),
  });
  npcs.setResolver((ref) => {
    const a = level.anchor(String(ref).replace('anchor:', ''));
    return a ? { pos: a.pos, yaw: a.yaw } : null;
  });
  npcs.spawnFromLevel(level.npcSpawns().filter((n) => n.id === 'researcher_b'));
  const voss = npcs.actor('researcher_b')!;
  const camera = new THREE.Vector3(8, 1.62, 19.6);
  const run = (seconds: number, each?: () => void): void => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      now += 1 / fps;
      npcs.update(1 / fps, camera);
      each?.();
    }
  };
  const start = (instant = false): void => void npcs.command('kill', { ...LAB_B_KILL, ...(instant ? { instant: true } : {}) });
  const ask = (): void => emit('speech:ended', { id: LAB_B_KILL.lines.scratch });
  const beatAt = (b: string): number => emitted.find((e) => e.name === `kill:${b}`)?.at ?? -1;

  const anchor = (id: string): THREE.Vector3 => level.anchor(id)!.pos.clone();
  const creature = (): ReturnType<typeof npcs.actor> => npcs.actor('researcher_b_creature', false);
  return { level, npcs, voss, run, start, ask, beatAt, emitted, sounds, steps, warnings, anchor, creature, time: () => now };
}
