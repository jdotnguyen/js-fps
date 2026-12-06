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
import { StalkerAttacker } from './stalkerAttacker.ts';
import { STALKER_DRAG_STYLE, STALKER_FULL_STYLE, STALKER_KILL_MARKS, STALKER_PIN_STYLE, stalkerKillStep } from './stalkerKillTestStyles.ts';

// openspec stalker-motion-and-kills, specs infection-kills and creature-rig: the Stalker as a `mauled` kill's attacker.

const MODEL = new URL('../../../public/assets/models/infected/rusher.glb', import.meta.url);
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

test('Missing attacker model: a Stalker kill with no Stalker warns, naming the kill and the attacker, and lays down its end state', async () => {
  const g = await stalkerKill({ noStalker: true });
  await g.npcs.command('kill', { ...STEP, kind: 'stalkerPinTest' });
  const w = g.warnings.find((m) => m.includes('stalkerPinTest'));
  assert.ok(w && w.includes('"stalker"'), g.warnings.join('; '));
  assert.equal(g.victim().body.alive, false, 'she lies dead, as a skipped kill leaves her');
});
