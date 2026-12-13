import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { levelFileIds, loadLevel } from './headlessSlice.ts';
import type { Materials } from '../render/materials.ts';
import type { PieceParams } from './kit/types.ts';

// level-kit spec, "Wall-mounted props stay clear of wall structure": no screen, poster, board,
// clock or CCTV wall in any level may overlap a wall tile's pilasters, trim rails or cable trays.
// Projecting corridor relief (ep02-research-spine-refinement D2: ribs, panel trim, window surrounds) is held to the
// same rule, and no other wall-mounted prop may overlap that relief.

const { Rng } = await import('../core/rng.ts');
const { KitRegistry } = await import('./registry.ts');
const { at } = await import('./kit/geom.ts');
const { PROJECTING_RELIEF_PROPS, WALL_MOUNTED_PROPS } = await import('./kit/types.ts');

/** Overlap must exceed this on every axis to count: props mount flush against trim (touching is fine). */
const EPS = 0.005;

/** As `level.debug` holds them: wall keep-outs, and the per-mesh world bounds of wall-mounted props (`<kit>[:<id>]@<pos>`). */
interface Keepout {
  room: string;
  source: string;
  box: THREE.Box3;
}
interface Mounted {
  room: string;
  source: string;
  boxes: THREE.Box3[];
}

const overlaps = (a: THREE.Box3, b: THREE.Box3): boolean =>
  Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x) > EPS &&
  Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y) > EPS &&
  Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z) > EPS;

const kitOf = (source: string): string => source.split(/[:@]/)[0]!;
const isRelief = (p: Mounted): boolean => PROJECTING_RELIEF_PROPS.includes(kitOf(p.source));

/** Every wall-mounted prop and projecting relief against the wall keep-outs. */
function wallClashes(props: readonly Mounted[], keepouts: readonly Keepout[]): string[] {
  const out: string[] = [];
  for (const p of props) {
    for (const k of keepouts) if (p.boxes.some((b) => overlaps(b, k.box))) out.push(`${p.room}: ${p.source} overlaps ${k.source} (${k.room})`);
  }
  return out;
}

/** Every other wall-mounted prop against projecting relief (relief pieces may meet each other). */
function reliefClashes(props: readonly Mounted[]): string[] {
  const relief = props.filter(isRelief);
  const out: string[] = [];
  for (const p of props) {
    if (isRelief(p)) continue;
    for (const r of relief) if (p.boxes.some((b) => r.boxes.some((rb) => overlaps(b, rb)))) out.push(`${p.room}: ${p.source} overlaps ${r.source} (${r.room})`);
  }
  return out;
}

for (const id of levelFileIds()) {
  test(`${id}: wall-mounted props and projecting relief stay clear of wall structure`, () => {
    const { level } = loadLevel(id);
    const { keepouts, wallProps } = level.debug;
    const clashes = [...wallClashes(wallProps, keepouts), ...reliefClashes(wallProps)];
    assert.deepEqual([...new Set(clashes)], []);
  });
}

// Fixtures with no level or episode state: pieces built from the registry and placed the way Level places them
// (props by `at(pos, rot)` with one box per mesh, wall tiles by their matrix with their keep-outs).

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= k === 'glass' ? new THREE.MeshPhysicalMaterial({ transparent: true }) : new THREE.MeshStandardMaterial()),
}) as unknown as Materials;
const registry = new KitRegistry({ glb: {} });

function wall(kit: string, height: number, matrix: THREE.Matrix4): Keepout[] {
  const out = registry.create(kit, { height }, new Rng(`fixture:${kit}`), mats);
  return (out.keepouts ?? []).map((k) => ({
    room: 'F',
    source: kit,
    box: new THREE.Box3(new THREE.Vector3(...k.min), new THREE.Vector3(...k.max)).applyMatrix4(matrix),
  }));
}

function prop(kit: string, params: PieceParams, pos: [number, number, number], rot = 0): Mounted {
  const matrix = at(pos[0], pos[1], pos[2], 0, THREE.MathUtils.degToRad(rot), 0);
  const out = registry.create(kit, params, new Rng(`fixture:${kit}`), mats);
  out.object.updateMatrixWorld(true);
  const boxes: THREE.Box3[] = [];
  out.object.traverse((c) => {
    if (c instanceof THREE.Mesh) boxes.push(new THREE.Box3().setFromObject(c).applyMatrix4(matrix));
  });
  return { room: 'F', source: `${kit}@${pos.join(',')}`, boxes };
}

const union = (p: Mounted): THREE.Box3 => p.boxes.reduce((u, b) => u.union(b), new THREE.Box3());

test('wall clearance covers the corridor relief and its fittings', () => {
  for (const kit of ['corridor_rib', 'corridor_trim', 'corridor_surround', 'corridor_fascia', 'corridor_fixture', 'corridor_plate']) {
    assert.ok(WALL_MOUNTED_PROPS.includes(kit), `${kit} is checked against wall structure`);
  }
  assert.ok(!WALL_MOUNTED_PROPS.includes('corridor_lane'), 'flat lane paint is not relief');
  for (const kit of PROJECTING_RELIEF_PROPS) assert.ok(registry.ids().prop.has(kit), `${kit} is a registered prop, so rooms place it where the check sees it`);
});

test('a rib reports its legs at its outer span and its full height', () => {
  for (const [span, height] of [[8, 4.5], [3.4, 3.6]] as const) {
    const box = union(prop('corridor_rib', { span, height, depth: 0.22 }, [0, 0, 0]));
    assert.ok(Math.abs(box.max.x - box.min.x - span) < 0.02, `outer width ${box.max.x - box.min.x} for span ${span}`);
    assert.ok(Math.abs(box.min.x + span / 2) < 0.02, `centred on its pivot (${box.min.x})`);
    assert.ok(box.min.y > -0.02 && Math.abs(box.max.y - height) < 0.02, `stands on the floor to ${height} (${box.min.y}..${box.max.y})`);
  }
});

/**
 * Two configurations: a rib across X against a wall turned to face +X, and a rib turned 90 degrees across Z against
 * an unturned wall. Both stand on the wall's mid-bay pilaster (0.16 m proud) and cross its trim rail.
 */
interface RibCase {
  name: string;
  span: number;
  height: number;
  rot: number;
  /** The wall tile's matrix when the rib's leg stands `gap` m off its face. */
  wallAt: (gap: number) => THREE.Matrix4;
  ribAt: (gap: number) => [number, number, number];
}
const CASES: RibCase[] = [
  {
    name: 'across X, 4.5 m',
    span: 3.6,
    height: 4.5,
    rot: 0,
    // wall_panel's face is at z = -1.75 facing +Z; turned 90 degrees it is at x = -1.75 facing +X, pilaster at z = 0.
    wallAt: (gap) => at(1.75 - 3.6 / 2 - gap, 0, 0, 0, Math.PI / 2, 0),
    ribAt: () => [0, 0, 0],
  },
  {
    name: 'turned across Z, 3.6 m',
    span: 3.0,
    height: 3.6,
    rot: 90,
    wallAt: () => new THREE.Matrix4(),
    // Turned 90 degrees the rib spans Z; its -Z leg's outer face sits `gap` off the wall face at z = -1.75.
    ribAt: (gap) => [0, 0, -1.75 + gap + 3.0 / 2],
  },
];

for (const c of CASES) {
  test(`a rib (${c.name}) clashes with a wall's pilaster and trim when its leg sits on the wall, and clears it 0.17 m off`, () => {
    const params = { span: c.span, height: c.height, depth: 0.22 };
    const touching = wallClashes([prop('corridor_rib', params, c.ribAt(0), c.rot)], wall('wall_panel', c.height, c.wallAt(0)));
    assert.ok(touching.length >= 2, `the leg overlaps the pilaster and the trim rail: ${JSON.stringify(touching)}`);
    assert.ok(touching.every((s) => s.includes('corridor_rib@') && s.includes('overlaps wall_panel')), JSON.stringify(touching));
    assert.deepEqual(wallClashes([prop('corridor_rib', params, c.ribAt(0.17), c.rot)], wall('wall_panel', c.height, c.wallAt(0.17))), []);
  });
}

test('a wall-mounted prop clashes with a rib leg it overlaps, and clears one further along the wall', () => {
  const span = 3.6;
  const rib = prop('corridor_rib', { span, height: 4.5, depth: 0.22 }, [0, 0, 1]);
  // A notice board's back is on its local z = 0 and it faces -Z; turned -90 degrees it hangs on a wall at x = -span / 2 facing +X.
  const onLeg = prop('notice_board', { width: 1 }, [-span / 2, 0, 1], -90);
  const along = prop('notice_board', { width: 1 }, [-span / 2, 0, -1], -90);
  assert.deepEqual(reliefClashes([rib, onLeg]), [`F: notice_board@${-span / 2},0,1 overlaps corridor_rib@0,0,1 (F)`]);
  assert.deepEqual(reliefClashes([rib, along]), []);
  // Relief pieces may meet each other (a surround against trim, ribs side by side): that is not a clash.
  assert.deepEqual(reliefClashes([rib, prop('corridor_rib', { span, height: 4.5, depth: 0.22 }, [0, 0, 1.2])]), []);
});
