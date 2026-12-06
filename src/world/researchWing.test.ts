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
import { addDockSub } from './kit/dockSub.ts';
import { PieceBuilder } from './kit/types.ts';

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

/** Cells `x0..x1` by `z0..z1`, as "x,z". */
const span = (x0: number, x1: number, z0: number, z1: number): string[] => {
  const out: string[] = [];
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) out.push(`${x},${z}`);
  return out;
};

/** Design D3's table. */
const WING: Record<string, string[]> = {
  W0: span(18, 18, 12, 12),
  W1: span(19, 20, 12, 13),
  W2: span(21, 22, 13, 21),
  W9: span(21, 22, 22, 22),
  W5a: span(19, 20, 14, 15),
  W5b: span(23, 25, 14, 16),
  // The vault observation room (ep02-jay-pass D6): north of the Specimen Vault, off the spine's north-east corner.
  W5c: span(23, 24, 13, 13),
  W4: span(23, 25, 17, 18),
  W3: span(23, 25, 19, 20),
  W8: span(19, 24, 23, 25),
  W6: span(18, 18, 13, 15),
  // The sector comms post off the service corridor, where Josh meets Heins (ep02-heins-call-and-josh-end D1).
  W7: span(16, 17, 13, 13),
};

/** Freight storage where the hall stands in the wing, turned 180° (design D4). */
const FREIGHT: Record<string, string[]> = {
  freight_hall: span(10, 17, 14, 19),
  freight_entry_hall: span(18, 20, 18, 18),
  freight_exit_vestibule: span(18, 19, 16, 16),
};

const cellsOf = (r: RoomData): string[] => (r.layout?.cells ?? []).map(([x, z]) => `${x},${z}`);

test('every wing and freight room has exactly the cells in the design', () => {
  for (const [id, cells] of Object.entries({ ...WING, ...FREIGHT })) assert.deepEqual(cellsOf(room(id)).sort(), [...cells].sort(), id);
});

test("R16c keeps two cells: its east cell is the wing's decontamination room, the only way in; its north door opens on Episode 2's own concourse", () => {
  assert.deepEqual(cellsOf(room('R16c')).sort(), ['16,12', '17,12']);
  const out = level.doors.filter((d) => d.between.includes('R16c')).map((d) => d.id).sort();
  assert.deepEqual(out, ['D_R16b_R16c', 'D_R16c_W0']);
  // Episode 2 has its own copies of the concourse and track dock (ep02-heins-call-and-josh-end D2): Episode 1's rooms
  // on their cells, without Episode 1's scene anchors or its dead.
  assert.deepEqual(level.doors.find((d) => d.id === 'D_R16b_R16c')?.between, ['R16b', 'R16c']);
  assert.equal(level.rooms.find((r) => r.id === 'W16b'), undefined);
  for (const id of ['R16b', 'R16a']) {
    const mine = room(id);
    const theirs = episode1.rooms.find((r) => r.id === id)!;
    assert.deepEqual(cellsOf(mine).sort(), cellsOf(theirs).sort(), id);
    // R16a gives its south end to the South Track Tunnel (ep02-keeper-and-track-escape D1): the bore, an electrical box and
    // the ceiling over the tunnel's two cells go, and a flight of steps joins the maintenance door.
    if (id === 'R16a') {
      assert.deepEqual({ ...mine.layout, extraPieces: undefined }, { ...theirs.layout, extraPieces: undefined }, id);
      assert.equal(mine.props?.length, (theirs.props?.length ?? 0) - 2, id);
      continue;
    }
    assert.deepEqual(mine.layout, theirs.layout, id);
    assert.equal(mine.props?.length, theirs.props?.length, id);
    assert.deepEqual([mine.anchors, mine.npcs], [undefined, undefined], `${id} has no Episode 1 scene anchors or bodies`);
  }
  // The perimeter door out of the comms post ends in a sealed one-cell stub that only it reaches (design D1).
  assert.deepEqual(level.doors.filter((d) => d.between.includes('W7a')).map((d) => d.id), ['D_W7_perim']);
  assert.deepEqual(cellsOf(room('W7a')), ['15,13']);
});

test("two acts: Josh's starts on the dock by the sub, Jay's in R16c facing away from the concourse door (ep02-josh-arrival)", () => {
  assert.deepEqual(level.acts, [
    { id: 'josh', body: 'josh', armed: false },
    { id: 'jay', flag: 'act_jay', body: 'jay', armed: true },
  ]);
  assert.equal(level.playerStart.room, 'W8');
  const dock = room('W8');
  const arrival = dock.anchors?.find((a) => a.id === 'josh_arrival');
  assert.deepEqual(arrival?.pos, level.playerStart.pos, 'the level opens where the arrival places Josh');
  const jay = room('R16c').anchors?.find((a) => a.id === 'jay_act_start');
  assert.ok(jay, 'jay_act_start');
  // D_R16b_R16c is on R16c's north edge (z 46, x 67-69): Jay stands just inside it, facing south to south-east into the
  // room (180 is due south), the door behind him. ep02-josh-death D9 moved him off the R16c/W0 wall line (x 70), where
  // the browser found him facing a corner.
  assert.ok(jay.yaw !== undefined && jay.yaw >= 180 && jay.yaw <= 225);
  assert.ok(jay.pos[2] > 46.5 && jay.pos[2] < 48 && jay.pos[0] >= 66.5 && jay.pos[0] <= 69.5);
});

test('the wing and freight routes use the dock finishes, with smooth epoxy in decontamination and slate in the vaults', () => {
  const vaults = new Set(['W5a', 'W5b']);
  const decon = new Set(['W0', 'W9']);
  for (const id of [...Object.keys(WING), ...Object.keys(FREIGHT)]) {
    assert.equal(room(id).area, 'research', id);
    assert.equal(room(id).palette, vaults.has(id) ? 'vault' : 'dock', id);
    if (vaults.has(id)) continue;
    assert.ok(room(id).layout?.walls?.includes('wall_panel'), id);
    assert.equal(room(id).layout?.floorMaterial, decon.has(id) ? 'deconFloor' : 'concretePainted', id);
    assert.equal(room(id).layout?.wallMaterial, id === 'freight_hall' ? 'cleanSlate' : undefined, id);
  }
});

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

/** The door's two cells, as "x,z", by its edge (rot n=0, w=90, s=180, e=270). */
function doorCells(d: DoorData): [string, string] {
  const [x, , z] = d.cell;
  const [dx, dz] = ({ 0: [0, -1], 90: [-1, 0], 180: [0, 1], 270: [1, 0] } as Record<number, [number, number]>)[d.rot]!;
  return [`${x},${z}`, `${x + dx},${z + dz}`];
}

const DOORS: Array<[id: string, a: string, b: string, aCell: string, bCell: string]> = [
  ['D_R16c_W0', 'R16c', 'W0', '17,12', '18,12'],
  ['D_W0_W1', 'W0', 'W1', '18,12', '19,12'],
  ['D_W0_W6', 'W0', 'W6', '18,12', '18,13'],
  ['D_W2_W9', 'W2', 'W9', '21,21', '21,22'],
  ['D_W9_W8', 'W9', 'W8', '21,22', '21,23'],
  ['D_W1_W2', 'W1', 'W2', '20,13', '21,13'],
  ['D_W2_W5a', 'W2', 'W5a', '21,14', '20,14'],
  ['D_W2_W5b', 'W2', 'W5b', '22,15', '23,15'],
  ['D_W2_W5c', 'W2', 'W5c', '22,13', '23,13'],
  ['D_W2_W4', 'W2', 'W4', '22,17', '23,17'],
  ['D_W2_W3', 'W2', 'W3', '22,19', '23,19'],
  ['D_W2_freight', 'W2', 'freight_entry_hall', '21,18', '20,18'],
  ['D_freight_entry', 'freight_entry_hall', 'freight_hall', '18,18', '17,18'],
  ['D_W6_freight', 'W6', 'freight_exit_vestibule', '18,15', '18,16'],
  ['D_W6_W7', 'W6', 'W7', '18,13', '17,13'],
  ['D_W7_perim', 'W7', 'W7a', '16,13', '15,13'],
  ['D_W5c_keeper', 'W5c', 'W10', '23,13', '23,12'],
  ['D_W5b_keeper', 'W10', 'W5b', '25,13', '25,14'],
  ['D_keeper_prep', 'W10', 'W11', '25,12', '26,12'],
  ['D_keeper_tunnel', 'W10', 'W12', '23,12', '22,12'],
  ['D_tunnel_maint', 'W12', 'W13', '22,11', '21,11'],
  ['D_maint_R16a', 'W13', 'R16a', '21,11', '21,10'],
];

test('the doors join the rooms the design names, on the edges it gives', () => {
  for (const [id, a, b, aCell, bCell] of DOORS) {
    const d = level.doors.find((x) => x.id === id);
    assert.ok(d, id);
    assert.deepEqual(d.between, [a, b], id);
    assert.deepEqual(doorCells(d), [aCell, bCell], id);
    assert.ok(cellsOf(room(a)).includes(aCell) && cellsOf(room(b)).includes(bCell), `${id} stands between its rooms`);
  }
});

test('the freight exit opens onto the hall as authored, with mutual portal visibility, and the vestibule leads to the service corridor', () => {
  assert.deepEqual(room('freight_hall').layout?.open, ['17,16,e']);
  assert.deepEqual(room('freight_exit_vestibule').layout?.open, ['18,16,w']);
  assert.deepEqual(room('freight_hall').visibleFrom, ['freight_exit_vestibule']);
  assert.deepEqual(room('freight_exit_vestibule').visibleFrom, ['freight_hall']);
});

test('the spine reaches the dock only through its decontamination room, and has no window into either vault, only screens', () => {
  assert.equal(room('W9').layout?.open, undefined);
  // The vaults are seen only from the observation room (2026-12-04 refinement); the spine shows each vault's specimen on
  // a blueprint screen and a telemetry screen where the windows were.
  assert.equal(room('W5a').layout?.wallOverride, undefined);
  assert.equal(room('W5b').layout?.wallOverride, undefined);
  assert.equal(room('W5a').visibleFrom, undefined);
  assert.deepEqual(room('W5b').visibleFrom, ['W5c']);
  const spine = room('W2');
  for (const v of ['W5a', 'W5b']) assert.ok(!spine.visibleFrom?.includes(v), `the spine does not see into ${v}`);
  for (const e of ['21,15,w', '22,14,e']) assert.ok(!spine.layout?.open?.includes(e), `the spine walls ${e}`);
  const screens = (spine.props ?? []).filter((p) => p.kit === 'specimen_screen');
  for (const [specimen, x] of [['stalker', 82], ['juggernaut', 90]] as const) {
    const mine = screens.filter((p) => p.params?.['specimen'] === specimen);
    assert.deepEqual(mine.map((p) => p.params?.['page']).sort(), ['blueprint', 'telemetry'], specimen);
    for (const p of mine) assert.ok(Math.abs(p.pos[0] - x) < 0.5, `${specimen} screen on the vault's wall`);
  }
});

/** Every wing window (design D10): [owner, glass edge, neighbour, the neighbour's open edge]. */
const WINDOWS: Array<[owner: string, edge: string, other: string, open: string]> = [
  ['W5c', '23,13,s', 'W5b', '23,14,n'],
  ['W5c', '24,13,s', 'W5b', '24,14,n'],
  ['W4', '23,18,w', 'W2', '22,18,e'],
  ['W3', '23,20,w', 'W2', '22,20,e'],
  ['W1', '19,13,w', 'W6', '18,13,e'],
];

/**
 * The dock decontamination room's windows are double glazed: the spine and the dock each glaze their own side in their
 * own kit pieces.
 */
const DOUBLE: Array<[owner: string, edge: string, other: string, glass: string]> = [
  ['W9', '22,22,n', 'W2', '22,21,s'],
  ['W9', '22,22,s', 'W8', '22,23,n'],
];

test('the dock decontamination room is double glazed: the spine and the dock each have their own sealed pane', () => {
  for (const [owner, edge, other, glass] of DOUBLE) {
    for (const [id, e] of [[owner, edge], [other, glass]] as const) {
      assert.equal(room(id).layout?.wallOverride?.[e], 'wall_glass_partition', `${id} ${e}`);
      assert.equal(room(id).layout?.wallParams?.[e]?.acoustic, 'sealed', `${id} ${e}`);
      assert.ok(!room(id).layout?.open?.includes(e), `${id} does not open ${e}`);
    }
    assert.ok(room(owner).visibleFrom?.includes(other) && room(other).visibleFrom?.includes(owner), `${owner} and ${other} see each other`);
  }
  for (const id of ['D_W2_W9', 'D_W9_W8']) assert.equal(level.doors.find((d) => d.id === id)?.params?.['split'], true, `${id} is painted per side`);
});

test('each wing room has a sealed glass window onto a neighbour, which opens that edge and sees through it', () => {
  const OPP: Record<string, [number, number, string]> = { n: [0, -1, 's'], s: [0, 1, 'n'], e: [1, 0, 'w'], w: [-1, 0, 'e'] };
  for (const [owner, edge, other, open] of WINDOWS) {
    const [x, z, side] = edge.split(',');
    const [dx, dz, back] = OPP[side!]!;
    const at = `${owner} ${edge}`;
    assert.equal(open, `${Number(x) + dx},${Number(z) + dz},${back}`, `${at}: the neighbour's edge faces it`);
    assert.equal(room(owner).layout?.wallOverride?.[edge], 'wall_glass_partition', at);
    assert.equal(room(owner).layout?.wallParams?.[edge]?.acoustic, 'sealed', at);
    assert.ok(cellsOf(room(other)).includes(open.split(',').slice(0, 2).join(',')), `${open} is ${other}'s`);
    assert.ok(room(other).layout?.open?.includes(open), `${other} opens ${open}`);
    assert.ok(room(owner).visibleFrom?.includes(other) && room(other).visibleFrom?.includes(owner), `${owner} and ${other} see each other`);
  }
  const opens = level.rooms.filter((r) => r.id in WING).flatMap((r) => (r.layout?.open ?? []).map((e) => `${r.id} ${e}`)).sort();
  assert.deepEqual(opens, WINDOWS.map(([, , o, e]) => `${o} ${e}`).sort(), 'no wing room opens an edge without glass across it');
  const owners = new Set([...WINDOWS, ...DOUBLE].flatMap(([o, , n]) => [o, n]));
  // W0 is walled in by doors and R16b; the Stalker Vault is seen only on the spine's screens (2026-12-04 refinement); the
  // comms post is a closed security room.
  assert.deepEqual(Object.keys(WING).filter((id) => !owners.has(id)).sort(), ['W0', 'W5a', 'W7'], 'only W0, the Stalker Vault and the comms post have no window');
});

test("both vault doors are locked and R16c's door to the concourse stays shut, opened only by script; the observation room's door is unlocked", () => {
  for (const id of ['D_W2_W5a', 'D_W2_W5b', 'D_R16b_R16c']) {
    const d = level.doors.find((x) => x.id === id)!;
    assert.equal(d.state, 'locked', id);
    assert.equal(d.unlockBy, 'script', id);
    assert.equal(d.unlockOn, undefined, `${id}: no event unlocks it`);
  }
  // The observation room is open to Josh too (2026-12-04 refinement): a shut door he opens himself.
  const obs = level.doors.find((x) => x.id === 'D_W2_W5c')!;
  assert.equal(obs.state, 'closed');
  assert.equal(obs.unlockBy, undefined);
});

test("the juggernaut's vault is 8 m tall, and the moon pool is an opening in the dock floor", () => {
  assert.equal(room('W5b').height, 8);
  assert.deepEqual(room('W8').layout?.floorOverride, { '21,24': 'floor_pool_opening', '22,24': 'floor_pool_opening' });
});

test('the Episode 2 intro sub keeps its scale and clears the coaming and gantry', () => {
  const berth = room('W8');
  const sub = berth.props?.find((p) => p.kit === 'dock_sub');
  assert.ok(sub);
  const materials = createMaterials(32, 1);
  const piece = new PieceBuilder();
  try {
    addDockSub(materials, piece);
    piece.object.position.set(...sub.pos);
    piece.object.rotation.y = THREE.MathUtils.degToRad(sub.rot ?? 0);
    const bounds = new THREE.Box3().setFromObject(piece.object);
    const size = bounds.getSize(new THREE.Vector3());
    assert.ok(size.x >= SUB_VOLUME.to - SUB_VOLUME.from - 0.15);
    assert.ok(size.z >= 2 * SUB_VOLUME.radius - 0.15);
    assert.ok(bounds.max.y >= SUB_VOLUME.axisY + SUB_VOLUME.radius - 0.15);
    assert.ok(bounds.min.x > 82.2 && bounds.max.x < 89.8 && bounds.min.z > 94.2 && bounds.max.z < 97.8);
    const hook = berth.props?.find((p) => p.kit === 'gantry_crane')?.params?.['hook'];
    assert.ok(typeof hook === 'number' && bounds.max.y < hook - 0.15);
  } finally {
    piece.object.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    disposeMaterials(materials);
  }
});

test('Episode 1 holds no wing or freight room or door, and its R16c is as it was: three cells, one door to the concourse', () => {
  const ids = new Set(Object.keys({ ...WING, ...FREIGHT }));
  assert.deepEqual(episode1.rooms.filter((r) => ids.has(r.id)).map((r) => r.id), []);
  assert.deepEqual(episode1.doors.filter((d) => d.between.some((r) => ids.has(r))).map((d) => d.id), []);
  assert.deepEqual(episode1.checkpoints.filter((c) => c.id.startsWith('cp_freight')).map((c) => c.id), []);
  assert.equal(episode1.areas?.['research'], undefined);
  const r16c = episode1.rooms.find((r) => r.id === 'R16c')!;
  assert.deepEqual(cellsOf(r16c).sort(), ['16,12', '17,12', '18,12']);
  const doors = episode1.doors.filter((d) => d.between.includes('R16c'));
  assert.deepEqual(doors.map((d) => [d.id, d.state]), [['D_R16b_R16c', 'closed']]);
});

test('no Episode 1 trigger, anchor, spawn or NPC lies in a wing room, and no Episode 1 file names a wing anchor', () => {
  const wing = new Set(Object.values({ ...WING, ...FREIGHT }).flat());
  const inWing = (x: number, z: number): boolean => wing.has(`${Math.round(x / 4)},${Math.round(z / 4)}`);
  const found: string[] = [];
  for (const r of episode1.rooms) {
    for (const t of r.triggers ?? []) if (inWing((t.box[0][0] + t.box[1][0]) / 2, (t.box[0][2] + t.box[1][2]) / 2)) found.push(`trigger ${t.id}`);
    for (const a of r.anchors ?? []) if (inWing(a.pos[0], a.pos[2])) found.push(`anchor ${a.id}`);
    for (const s of r.spawns ?? []) if (inWing(s.pos[0], s.pos[2])) found.push(`spawn ${s.id}`);
    for (const n of r.npcs ?? []) if (Array.isArray(n.at) && inWing(n.at[0], n.at[2])) found.push(`npc ${n.id}`);
  }
  for (const id of Object.keys(WING)) {
    const r = room(id);
    // The synthesis lab has Neil (ep02-synth-lab D1), the dock decontamination room its cycle trigger (ep02-josh-arrival D5),
    // and the spine the vault desk's guards and trigger (ep02-vault-checkpoint D1-D3) and the lobby fire's trigger
    // (ep02-wing-breach D4), the service corridor the trigger that starts the way out (ep02-josh-death D1); nothing else
    // in the wing has a trigger, spawn or NPC yet, but the offices' two analysts at their desks and Heins at the comms post's
    // console (ep02-heins-call-and-josh-end D1). Jay's return up the spine has its trigger in W2 and risen Kerrigan's spawn
    // in W5b (ep02-jay-encounters D3).
    const triggers = (r.triggers ?? []).map((t) => t.id);
    const wantTriggers = id === 'W9' ? ['wing_dock_decon'] : id === 'W2' ? ['wing_vault_desk', 'wing_lobby_approach', 'wing_kerrigan_return'] : id === 'W6' ? ['wing_service_in'] : [];
    const wantSpawns = id === 'W5b' ? ['w5b_kerrigan'] : [];
    const wantNpcs = id === 'W3' ? ['freight_sci_a'] : id === 'W2' ? ['kerrigan', 'pruitt'] : id === 'W4' ? ['petrakis', 'hartley'] : id === 'W7' ? ['heins'] : [];
    assert.deepEqual([triggers, (r.spawns ?? []).map((sp) => sp.id), (r.npcs ?? []).map((n) => n.id)], [wantTriggers, wantSpawns, wantNpcs], `${id} holds no trigger, spawn or other NPC yet`);
  }
  const wingAnchors = Object.keys(WING).flatMap((id) => (room(id).anchors ?? []).map((a) => a.id));
  for (const kind of ['sequences', 'dialogue'] as const) {
    for (const f of contentFiles(kind).filter((c) => !c.key.startsWith('episodes/ep02/'))) {
      const text = readFileSync(f.url, 'utf8');
      for (const a of wingAnchors) if (text.includes(`"anchor:${a}"`) || text.includes(`"${a}"`)) found.push(`${f.key} names ${a}`);
    }
  }
  assert.deepEqual(found, []);
});

test('the spine is a freight corridor: painted concrete, panelled walls and a pipe ceiling, lit like the synthesis lab by shadowed lights', () => {
  const spine = room('W2');
  assert.equal(spine.layout?.ceiling, 'ceiling_pipes');
  assert.equal(spine.layout?.floorMaterial, 'concretePainted');
  assert.equal(spine.layout?.ceilingParams, undefined);
  const ceiling = (spine.lights ?? []).filter((l) => typeof l.slot === 'number');
  // As densely lit as the lab: a fixture for every two cells (2026-12-04 refinement), all throwing shadows.
  assert.equal(ceiling.length, 9);
  assert.ok(ceiling.length * 2 >= (spine.layout?.cells.length ?? 0));
  assert.ok(ceiling.every((l) => (l.intensity ?? 0) >= 15 && (l.intensity ?? 0) <= 18));
  assert.ok(ceiling.every((l) => l.shadow === true));
});

test('six sirens on each spine wall, evenly spaced, each sweeping its own red light, off until the wing switches them on', () => {
  const spine = room('W2');
  const sirens = (spine.props ?? []).filter((p) => p.kit === 'transit_rotating_beacon');
  // Mounted on the walls' faces (cells 21 and 22 span x 82..90, walls 0.25 m thick), not out in the hall.
  for (const x of [82.27, 89.73]) {
    const zs = sirens.filter((p) => p.pos?.[0] === x).map((p) => p.pos![2]!);
    assert.deepEqual(zs, [53, 59, 65, 71, 77, 83], `wall at x ${x}`);
  }
  assert.equal(sirens.length, 12);
  assert.ok(sirens.every((p) => p.params?.['sweep'] === true && p.params?.['beams'] === undefined && p.params?.['event'] === 'wing:sirens'));
  // Each claims an emergency slot: a red shadowed light the beacon itself switches (render-lighting).
  const lights = (spine.lights ?? []).filter((l) => l.slot === 'emergency');
  assert.equal(lights.length, 12);
  assert.ok(lights.every((l) => l.shadow === true && l.color === '#ff2a1a'));
});

test('the keeper perimeter: its rooms sit clear of the ocean windows, and its doors lock or require the pass as designed (ep02-keeper-and-track-escape D1)', () => {
  assert.deepEqual(cellsOf(room('W10')).sort(), ['23,12', '24,12', '25,12', '25,13']);
  assert.deepEqual(cellsOf(room('W11')).sort(), span(26, 27, 12, 13).sort());
  assert.deepEqual(cellsOf(room('W12')).sort(), ['22,11', '22,12']);
  assert.deepEqual(cellsOf(room('W13')).sort(), ['20,11', '21,11', '21,12']);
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
  assert.equal(room('W12').floorY, -0.6);
  assert.deepEqual(room('R16a').visibleFrom?.slice().sort(), ['R16b', 'W12']);
  assert.ok(room('W12').visibleFrom?.includes('R16a'));
});

test("the tunnel's grille spans its north mouth, R16a's track ends there, and a cut seal hangs on the vault hatch", () => {
  const grille = room('W12').props?.find((p) => p.kit === 'track_grille');
  assert.ok(grille);
  assert.equal(grille.pos[2], 42);
  assert.ok((grille.params?.['width'] as number) >= 3.4, 'covers the track bed');
  const bed = room('R16a').props!.find((p) => p.kit === 'track_bed')!;
  assert.ok(Math.abs(bed.pos[2] + (bed.params!['length'] as number) / 2 - 42) < 1e-6, 'R16a bed ends at z = 42');
  assert.equal(room('R16a').props!.some((p) => p.kit === 'transit_dark_bore'), false);
  const seal = room('W5b').props?.find((p) => p.kit === 'tamper_seal');
  assert.equal(seal?.params?.['seal'], 'cut');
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
    ['wing_batch47', 'wing_breach_alarm', 'wing_breach_hide', 'wing_lab_meet', 'wing_lobby_fire', 'wing_vaults_stop'],
  );
});
