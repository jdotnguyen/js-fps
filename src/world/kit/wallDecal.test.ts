import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';
import { DECAL_STANDOFF, WALL_RELIEF, pilasterSpans, wallDecalLookup, wallReliefDepth, type DecalWallTile, type ReliefStyle } from './detail.ts';
import { at } from './geom.ts';
import { WALL_T } from './types.ts';
import { withWallDecalLookup } from './transit.ts';

// spec level-kit "Wall decals sit in front of the wall's relief" (openspec ep02-playtest-fixes D2).

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;
const reg = new KitRegistry({ glb: {} });
const FACE = -2 + WALL_T;

/** A 4 m wall tile at the origin (inner face z = -1.75 facing +Z), and a decal prop on it facing into the room. */
function bloodOn(style: ReliefStyle, params: Record<string, string | number | boolean>, originZ = FACE + 0.01) {
  const tile: DecalWallTile = { toLocal: new THREE.Matrix4(), style, height: 3 };
  const matrix = at(0, 0, originZ, 0, Math.PI, 0);
  const out = withWallDecalLookup(wallDecalLookup([tile], matrix), () => reg.create('blood_decal', { surface: 'wall', ...params }, new Rng(1), mats));
  out.object.updateMatrixWorld(true);
  const verts: THREE.Vector3[] = [];
  out.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) verts.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m.matrixWorld).applyMatrix4(matrix));
  });
  return verts;
}

for (const style of ['wall_panel', 'wall_plain'] as const) {
  const relief: ReliefStyle = style === 'wall_panel' ? 'panel' : 'plain';
  test(`${style}: every stamp of a blood cluster stands in front of the relief under it`, () => {
    for (const seed of ['w4_north', 'w4_south', 'a', 'b']) {
      const verts = bloodOn(relief, { count: 110, width: 0.9, height: 0.9, spreadW: 3.4, spreadH: 2.8, y: 1.75, seed });
      assert.ok(verts.length >= 110 * 4, 'stamps built');
      const spans: Array<[number, number]> = [...pilasterSpans(relief, 4), [2, 2 + WALL_RELIEF.pilasterWidth]];
      for (const v of verts) {
        const proud = v.z - FACE;
        const need = wallReliefDepth(relief, 3, v.y, v.y);
        assert.ok(proud >= need + DECAL_STANDOFF - 1e-6, `${style} ${seed}: stamp ${proud.toFixed(4)} m proud at y ${v.y.toFixed(2)}, wall relief ${need}`);
        if (spans.some(([a, b]) => v.x > a && v.x < b)) assert.ok(proud >= WALL_RELIEF.pilaster + DECAL_STANDOFF - 1e-6, `${style} ${seed}: stamp over a pilaster at x ${v.x.toFixed(2)}`);
      }
    }
  });

  test(`${style}: a single stamp stands in front of the relief too`, () => {
    const verts = bloodOn(relief, { width: 0.8, height: 0.8, y: 1.2, variant: 'leak' });
    for (const v of verts) assert.ok(v.z - FACE >= wallReliefDepth(relief, 3, v.y, v.y) + DECAL_STANDOFF - 1e-6);
  });
}

test('a decal with no wall under it keeps its own 8 mm standoff', () => {
  const matrix = at(50, 0, 50, 0, Math.PI, 0);
  const out = withWallDecalLookup(wallDecalLookup([{ toLocal: new THREE.Matrix4(), style: 'panel', height: 3 }], matrix), () => reg.create('blood_decal', { surface: 'wall', width: 1, height: 1 }, new Rng(1), mats));
  const box = new THREE.Box3().setFromObject(out.object);
  assert.ok(Math.abs(box.max.z + 0.008) < 1e-6 && Math.abs(box.min.z + 0.008) < 1e-6, `plane z ${box.min.z}..${box.max.z}`);
});

test('a stamp that would cross a pilaster slides clear of it', () => {
  const tile: DecalWallTile = { toLocal: new THREE.Matrix4(), style: 'panel', height: 3 };
  const matrix = at(0, 0, FACE, 0, Math.PI, 0);
  // Tile x = -1.9 (inside the end pilaster at -2 .. -1.78) is prop-local x = +1.9 (the prop faces the other way).
  const placed = wallDecalLookup([tile], matrix)({ x: 1.9, y: 1.5, width: 0.5, height: 0.5, roll: 0 });
  assert.ok(placed);
  const cx = -(1.9 + placed.shiftX);
  assert.ok(cx - 0.25 >= -1.78 - 1e-6, `stamp now starts at ${cx - 0.25}`);
  assert.ok(Math.abs(placed.offset - (WALL_RELIEF.panel + DECAL_STANDOFF)) < 1e-9, 'standoff over the panels, not the pilaster');
});
