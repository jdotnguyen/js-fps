import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { readLevel } from '../data/levels/readLevel.ts';
import { contentFiles } from '../data/contentFolders.ts';
import type { DoorData, LevelData, RoomData } from '../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../render/materials.ts';
import { SUB_VOLUME } from '../render/fx/personnelSub.ts';
import { Rng } from '../core/rng.ts';
import { pieces as berthPieces } from './kit/ep02/arrival-art/campaign.ts';

// research-wing spec (openspec ep02-research-wing D1-D3, D6): the wing's rooms are Episode 2's own level, `research_wing`,
// on the cells the design's grid gives them; they join each other, its copy of R16c and freight as the table says, and
// Episode 1's `slice01` holds none of it.

const level = readLevel('research_wing') as LevelData;
const episode1 = readLevel('slice01') as LevelData;
const room = (id: string): RoomData => {
  const r = level.rooms.find((x) => x.id === id);
  assert.ok(r, `room ${id}`);
  return r;
};

/** The wing's own rooms: Episode 2's, absent from Episode 1. */
const wingIds = level.rooms.map((r) => r.id).filter((id) => /^(W[0-9][abc]?|freight_.*)$/.test(id));
const cellsOf = (r: RoomData): string[] => (r.layout?.cells ?? []).map(([x, z]) => `${x},${z}`);

test('no cell belongs to two rooms', () => {
  const owner = new Map<string, string>();
  const twice: string[] = [];
  for (const r of level.rooms) {
    for (const c of cellsOf(r)) {
      const was = owner.get(c);
      if (was) twice.push(`${c}: ${was} and ${r.id}`);
      owner.set(c, r.id);
    }
  }
  assert.deepEqual(twice, []);
});

/** Every wing window (design D10): [owner, glass edge, neighbour, the neighbour's open edge]. */
const WINDOWS: Array<[owner: string, edge: string, other: string, open: string]> = [
  ['W5c', '23,13,s', 'W5b', '23,14,n'],
  ['W5c', '24,13,s', 'W5b', '24,14,n'],
  ['W4', '23,18,w', 'W2', '22,18,e'],
  ['W3', '23,20,w', 'W2', '22,20,e'],
  ['W3', '23,21,w', 'W2', '22,21,e'],
  ['W1', '19,13,w', 'W6', '18,13,e'],
];

test('each wing room has a sealed glass window onto a neighbour, which opens that edge and sees through it', () => {
  const OPP: Record<string, [number, number, string]> = { n: [0, -1, 's'], s: [0, 1, 'n'], e: [1, 0, 'w'], w: [-1, 0, 'e'] };
  for (const [owner, edge, other, open] of WINDOWS) {
    const [x, z, side] = edge.split(',');
    const [dx, dz, back] = OPP[side!]!;
    const at = `${owner} ${edge}`;
    assert.equal(open, `${Number(x) + dx},${Number(z) + dz},${back}`, `${at}: the neighbour's edge faces it`);
    assert.equal(room(owner).layout?.wallOverride?.[edge], 'wall_glass_partition', at);
    assert.equal(room(owner).layout?.wallParams?.[edge]?.acoustic, 'sealed', at);
    assert.ok(cellsOf(room(owner)).includes(`${x},${z}`), `${at} needs a cell to carry its glass`);
    assert.ok(cellsOf(room(other)).includes(open.split(',').slice(0, 2).join(',')), `${open} is ${other}'s`);
    assert.ok(room(other).layout?.open?.includes(open), `${other} opens ${open}`);
    assert.ok(room(owner).visibleFrom?.includes(other) && room(other).visibleFrom?.includes(owner), `${owner} and ${other} see each other`);
  }
  const opens = level.rooms.filter((r) => /^W[0-9][abc]?$/.test(r.id)).flatMap((r) => (r.layout?.open ?? []).map((e) => `${r.id} ${e}`)).sort();
  assert.deepEqual(opens, WINDOWS.map(([, , o, e]) => `${o} ${e}`).sort(), 'no wing room opens an edge without glass across it');
});

test("both vault doors are locked and R16c's door to the concourse stays shut, opened only by script; the observation room's door is unlocked", () => {
  for (const id of ['D_W2_W5a', 'D_W2_W5b', 'D_R16b_R16c']) {
    const d = level.doors.find((x) => x.id === id)!;
    assert.equal(d.state, 'locked', id);
    assert.equal(d.unlockBy, 'script', id);
    assert.equal(d.unlockOn, undefined, `${id}: no event unlocks it`);
  }
  // Josh can open it before BS-03. Once locked, using the panel cannot override the lock.
  const obs = level.doors.find((x) => x.id === 'D_W2_W5c')!;
  assert.equal(obs.state, 'closed');
  assert.equal(obs.unlockBy, 'script');
});

test('the Episode 2 intro sub keeps its scale and clears the coaming and gantry', () => {
  const berth = room('W8');
  const sub = berth.props?.find((p) => p.kit === 'arrival_ps3');
  assert.ok(sub);
  const definition = berthPieces.find(p => p.id === sub.kit);
  assert.ok(definition);
  const materials = createMaterials(32, 1);
  const piece = definition.generate(sub.params ?? {}, new Rng(1), materials);
  try {
    piece.object.position.set(...sub.pos);
    piece.object.rotation.y = THREE.MathUtils.degToRad(sub.rot ?? 0);
    const bounds = new THREE.Box3().setFromObject(piece.object);
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok(size.x >= SUB_VOLUME.to - SUB_VOLUME.from - 0.15);
    assert.ok(size.z >= 2 * SUB_VOLUME.radius - 0.15);
    assert.ok(bounds.max.y >= SUB_VOLUME.axisY + SUB_VOLUME.radius - 0.15);
    const pool = berth.props!.find(p => p.kit === 'arrival_pool')!.pos;
    const center = bounds.getCenter(new THREE.Vector3());
    assert.ok(Math.hypot(center.x - pool[0], center.z - pool[2]) < 0.1, 'center the whole sub including thrusters');
    assert.ok(bounds.min.x > 82.2 && bounds.max.x < 91.8 && bounds.min.z > 94.2 && bounds.max.z < 99);
    const hook = berth.props?.find((p) => p.kit === 'gantry_crane')?.params?.['hook'];
    assert.ok(typeof hook === 'number' && bounds.max.y < hook - 0.15);
  } finally {
    piece.object.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    disposeMaterials(materials);
  }
});

test('Dispatch has the same footprint in both acts and only the concourse door in Episode 1', () => {
  const dispatch = episode1.rooms.find(r => r.id === 'R16c')!;
  assert.deepEqual(cellsOf(dispatch), cellsOf(room('R16c')));
  assert.deepEqual(episode1.doors.filter(d => d.between.includes(dispatch.id)).map(d => d.id), ['D_R16b_R16c']);
  const ids = new Set(wingIds);
  assert.deepEqual(episode1.rooms.filter((r) => ids.has(r.id)).map((r) => r.id), []);
  assert.deepEqual(episode1.doors.filter((d) => d.between.some((r) => ids.has(r))).map((d) => d.id), []);
  assert.deepEqual(episode1.checkpoints.filter((c) => c.id.startsWith('cp_freight')).map((c) => c.id), []);
  assert.equal(episode1.areas?.['research'], undefined);
});

test('no Episode 1 trigger, anchor, spawn or NPC lies in a wing room, and no Episode 1 file names a wing anchor', () => {
  const wing = new Set(wingIds.flatMap((id) => cellsOf(room(id))));
  const inWing = (x: number, z: number): boolean => wing.has(`${Math.round(x / 4)},${Math.round(z / 4)}`);
  const found: string[] = [];
  for (const r of episode1.rooms) {
    for (const t of r.triggers ?? []) if (inWing((t.box[0][0] + t.box[1][0]) / 2, (t.box[0][2] + t.box[1][2]) / 2)) found.push(`trigger ${t.id}`);
    for (const a of r.anchors ?? []) if (inWing(a.pos[0], a.pos[2])) found.push(`anchor ${a.id}`);
    for (const s of r.spawns ?? []) if (inWing(s.pos[0], s.pos[2])) found.push(`spawn ${s.id}`);
    for (const n of r.npcs ?? []) if (Array.isArray(n.at) && inWing(n.at[0], n.at[2])) found.push(`npc ${n.id}`);
  }
  const wingAnchors = wingIds.flatMap((id) => (room(id).anchors ?? []).map((a) => a.id));
  for (const kind of ['sequences', 'dialogue'] as const) {
    for (const f of contentFiles(kind).filter((c) => !c.key.startsWith('episodes/ep02/'))) {
      const text = readFileSync(f.url, 'utf8');
      for (const a of wingAnchors) if (text.includes(`"anchor:${a}"`) || text.includes(`"${a}"`)) found.push(`${f.key} names ${a}`);
    }
  }
  assert.deepEqual(found, []);
});

test('the keeper perimeter: its rooms sit clear of the ocean windows, and its doors lock or require the pass as designed (ep02-keeper-and-track-escape D1)', () => {
  for (const id of ['W10', 'W11', 'W12', 'W13']) {
    for (const c of cellsOf(room(id))) {
      const [x, z] = c.split(',').map(Number) as [number, number];
      assert.ok(!(x >= 23 && z <= 10), `${id} ${c} stays off R16a's east windows`);
    }
  }
  const door = (id: string): DoorData => level.doors.find((d) => d.id === id)!;
  for (const id of ['D_W5c_keeper', 'D_W5b_keeper', 'D_maint_R16a']) {
    assert.equal(door(id).state, 'locked', id);
    assert.equal(door(id).unlockBy, 'script', id);
  }
  assert.deepEqual(door('D_keeper_tunnel').access, { requires: 'track_maint_pass' });
});

test("the track pass lies on the dock only in Jay's act", () => {
  const pk = level.pickups?.find((p) => p.item === 'track_maint_pass');
  assert.ok(pk);
  assert.equal(pk.room, 'W8');
  assert.equal(pk.shownWhen, 'act_jay');
});

test('every Episode 2 story dialogue line ships with an existing voice recording (ep02-missing-vo-and-train-lines)', () => {
  const ep02Dialogue = contentFiles('dialogue').filter((f) => f.key.startsWith('episodes/ep02/dialogue/'));
  assert.ok(ep02Dialogue.length > 0, 'ep02 dialogue files found');
  const missing: string[] = [];
  for (const file of ep02Dialogue) {
    const data = JSON.parse(readFileSync(file.path, 'utf8')) as { lines?: Array<{ id: string; audio?: string | string[] | null }> };
    for (const line of data.lines ?? []) {
      const clips = Array.isArray(line.audio) ? line.audio : line.audio ? [line.audio] : [];
      if (clips.length === 0) {
        missing.push(`${file.name}:${line.id} (audio is null/empty)`);
        continue;
      }
      for (const rel of clips) {
        const full = join(process.cwd(), 'public', rel);
        if (!existsSync(full)) missing.push(`${file.name}:${line.id} (missing ${rel})`);
      }
    }
  }
  assert.deepEqual(missing, [], `Episode 2 dialogue lines missing VO:\n${missing.join('\n')}`);
});

test("Josh's story scenes never talk over each other: from the lab to the fire, every scene that locks him is in one exclusive group (ep02-wing-pacing D2)", () => {
  type Seq = { id: string; exclusive?: string; steps: unknown[] };
  const locks = (steps: unknown[]): boolean =>
    steps.some((s) => {
      const step = s as Record<string, unknown>;
      if (Array.isArray(step['parallel']) && locks(step['parallel'])) return true;
      if (['then', 'else', 'steps'].some((k) => Array.isArray(step[k]) && locks(step[k] as unknown[]))) return true;
      return step['do'] === 'playerControl' && step['reset'] !== true;
    });
  const story = ['wing_lab.json', 'wing_vaults.json', 'wing_breach.json'].flatMap(
    (name) => [JSON.parse(readFileSync(contentFiles('sequences').find((f) => f.key === `episodes/ep02/sequences/${name}`)!.path, 'utf8'))].flat() as Seq[],
  );
  for (const s of story.filter((x) => locks(x.steps))) assert.equal(s.exclusive, 'wing_story', `${s.id} locks Josh, so it waits its turn`);
  assert.deepEqual(
    story.filter((s) => s.exclusive === 'wing_story').map((s) => s.id).sort(),
    ['wing_batch47', 'wing_breach_alarm', 'wing_breach_hide', 'wing_freight_release', 'wing_lab_meet', 'wing_lobby_fire', 'wing_vaults_stop'],
  );
});
