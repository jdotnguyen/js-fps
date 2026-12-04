// openspec ep02-freight-storage design 11: Cutscene 1's kill (`freightAnkleDrag`) played with the real Stalker and the
// hall's own anchors. Neil crawls out of Lane 2, the claw lands on his ankle where he is, and he is yanked back face down; the kill ends there (the set
// piece blacks the hall out, and the drag to the hopper is only heard).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { posesJson } from '../../../data/poseFiles.ts';
import killsJson from '../../../data/kills.json' with { type: 'json' };
import freightSciAPack from '../../../data/cast/freight_sci_a/mocap.json' with { type: 'json' };
import type { RawMocapFile } from '../../../actors/mocap.ts';
import { validate } from '../../../core/validate.ts';
import { loadPoseFile } from '../../../data/types/poses.ts';
import { validateKillTable } from '../../../data/types/kills.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import { NpcDirector } from '../../../ai/npcs.ts';
import type { GoreSystem } from '../../../actors/gore.ts';
import { PoseLibrary } from '../../../actors/poses.ts';
import { Stalker } from '../../../render/fx/stalker.ts';
import { loadWithoutTextures } from '../../../actors/castModelTestKit.ts';
import { StalkerAttacker } from '../../../actors/creature/stalkerAttacker.ts';

const MODEL = new URL('../../../../public/assets/models/infected/rusher.glb', import.meta.url);

/** The hall's anchors, by id. */
function anchors(): Map<string, { pos: THREE.Vector3; yaw?: number }> {
  const level = readLevel('research_wing') as { rooms: Array<{ anchors?: Array<{ id: string; pos: [number, number, number]; yaw?: number }> }> };
  const out = new Map<string, { pos: THREE.Vector3; yaw?: number }>();
  for (const r of level.rooms) for (const a of r.anchors ?? []) out.set(a.id, { pos: new THREE.Vector3(...a.pos), ...(a.yaw !== undefined ? { yaw: a.yaw } : {}) });
  return out;
}

async function cutscene1() {
  const at = anchors();
  const stalker = new Stalker(await loadWithoutTextures(MODEL));
  const attacker = new StalkerAttacker(stalker);
  // Staged as the set piece stages it: in Lane 2 behind row 2, facing the hall's east (gait yaw is the hunter's yaw + PI).
  // The hall stands turned 180° in the station (ep02-research-wing D4), so its east is world -x: hunter yaw -PI / 2.
  stalker.gait.placeAt(at.get('freight_c1_stalker')!.pos.clone(), -Math.PI / 2 + Math.PI);
  const npcs = new NpcDirector({
    ctx: {
      poses: new PoseLibrary(loadPoseFile(posesJson)),
      gore: new Proxy({}, { get: () => () => {} }) as unknown as GoreSystem,
      loadMocapPack: async (lib, name) => {
        if (name === 'freight_sci_a') lib.addPack(name, freightSciAPack as unknown as RawMocapFile);
      },
    },
    nav: null,
    colliders: null,
    player: () => ({ feet: new THREE.Vector3(68 - 1.4, 0, 76 - 12), head: new THREE.Vector3(68 - 1.4, 1.62, 76 - 12) }),
    emit: () => {},
    listen: () => () => {},
    sfx: () => true,
    warn: () => {},
    kills: validate(validateKillTable, killsJson, 'kills'),
  });
  npcs.registerAttacker('stalker', () => attacker);
  npcs.setResolver((ref) => {
    const a = at.get(String(ref).replace(/^anchor:/, ''));
    return a ? { pos: a.pos } : null;
  });
  const start = at.get('freight_c1_sci_start')!;
  npcs.spawnFromLevel([{ id: 'freight_sci_a', look: 'freight_sci_a', pos: start.pos, yaw: ((start.yaw ?? 0) * Math.PI) / 180, pose: 'idle' }]);
  await Promise.resolve();
  const marks = { out: 'freight_c1_out', grab: 'freight_c1_grab', yank: 'freight_c1_yank' };
  void npcs.command('kill', { npc: 'freight_sci_a', kind: 'freightAnkleDrag', attacker: 'stalker', marks: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, `anchor:${v}`])) });
  const camera = new THREE.Vector3(68 - 1.4, 1.62, 76 - 12);
  const beat = (): string | null => npcs.kills.running('freight_sci_a')?.beatId ?? null;
  const step = (): void => {
    stalker.update(1 / 60);
    npcs.update(1 / 60, camera);
  };
  return { at, stalker, npcs, beat, step, victim: () => npcs.actor('freight_sci_a')! };
}

test('Cutscene 1: the claw lands on Neil where he crawls, then he goes down on his front and the kill ends with the yank', async () => {
  const g = await cutscene1();
  const seen: string[] = [];
  let highest = 0;
  let worstHead = 0;
  let held = 0;
  let yankFrames = 0;
  let grabFrames = 0;
  let ankleStart: THREE.Vector3 | null = null;
  let ankleJump = 0;
  for (let i = 0; i < 60 * 14 && (g.beat() !== null || seen.length === 0); i++) {
    g.step();
    const b = g.beat();
    if (b && seen.at(-1) !== b) seen.push(b);
    const body = g.victim().body;
    if (b === 'c1_grab') {
      // He stays in his crawl while the claw comes onto his ankle: the ankle does not leap up to meet it.
      grabFrames++;
      const ankle = body.jointWorld('foot_R', new THREE.Vector3());
      ankleStart ??= ankle.clone();
      ankleJump = Math.max(ankleJump, ankle.distanceTo(ankleStart));
      continue;
    }
    if (b !== 'c1_yank') continue;
    if (g.npcs.kills.gripPoints('freight_sci_a')) held++;
    // The first 0.2 s of the yank blend him from hands and knees onto his front; from then on he is down.
    if (++yankFrames <= 12) continue;
    highest = Math.max(highest, body.jointWorld('pelvis', new THREE.Vector3()).y);
    worstHead = Math.max(worstHead, body.jointWorld('head', new THREE.Vector3()).y);
  }
  assert.deepEqual(seen, ['c1_crawl', 'c1_grab', 'c1_yank'], 'the crawl, the grab, the yank, and nothing after it');
  assert.equal(g.beat(), null, 'the kill is over');
  assert.ok(ankleJump < 0.4, `his ankle stays where he crawls until the claw lands (moved ${ankleJump.toFixed(2)} m)`);
  assert.ok((grabFrames + yankFrames) / 60 < 1.4, `grab and yank are over in ${((grabFrames + yankFrames) / 60).toFixed(2)} s: then the lights go`);
  assert.ok(highest < 0.4, `his hips stay on the floor (highest ${highest.toFixed(2)} m)`);
  assert.ok(worstHead < 0.6, `his head stays low (highest ${worstHead.toFixed(2)} m)`);
  assert.ok(held > 20, `the claw holds his ankle through the yank (${held} frames)`);
});

test('Cutscene 1: the yank snatches him back behind the rack end, faster than any haul', async () => {
  const g = await cutscene1();
  for (let i = 0; i < 60 * 12 && g.beat() !== 'c1_grab'; i++) g.step();
  assert.equal(g.beat(), 'c1_grab', 'the Stalker came into reach and took hold');
  let fastest = 0;
  let last = g.stalker.root.position.clone();
  let victimZ = Infinity;
  for (let i = 0; i < 60 * 3 && g.beat() !== null; i++) {
    g.step();
    const p = g.stalker.root.position;
    fastest = Math.max(fastest, Math.hypot(p.x - last.x, p.z - last.z) * 60);
    last = p.clone();
    victimZ = 76 - g.victim().position.z; // the hall's own z, as authored (ep02-research-wing D4)
  }
  assert.ok(fastest > 1.8, `the yank is a snatch (${fastest.toFixed(2)} m/s)`);
  // Behind the end of row 2 (x 13.3, z 6.4..8.0) from the grille: by the end of the yank he is back north of the aisle.
  assert.ok(victimZ < 7.6, `yanked back behind the rack's end (z ${victimZ.toFixed(2)})`);
});
