import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { loadLevel } from './headlessSlice.ts';
import { at } from './kit/geom.ts';
import { transformBox } from './kit/types.ts';
import { KitRegistry } from './registry.ts';

// freight-storage spec "Industrial freight connectors" (openspec ep02-playtest-fixes D5): the Port Transfer Vestibule has
// no sign, lockers line its south wall to the east end, and nothing stands in a wall pilaster.

const data = readLevel('research_wing') as LevelData;
const vestibule = data.rooms.find((r) => r.id === 'freight_exit_vestibule')!;

test('the vestibule carries no directional sign', () => {
  assert.deepEqual(
    (vestibule.props ?? []).filter((p) => p.kit.endsWith('_sign')).map((p) => p.kit),
    [],
  );
});

test('lockers line the south wall from the gate end to the east end wall', () => {
  const lockers = (vestibule.props ?? []).filter((p) => p.kit === 'locker');
  assert.ok(lockers.length >= 2);
  const spans = lockers.map((p) => {
    const half = (Number(p.params?.['count'] ?? 1) * 0.62) / 2;
    assert.ok(p.pos[2] > 65, `locker on the south wall (z ${p.pos[2]})`);
    return [p.pos[0] - half, p.pos[0] + half] as const;
  });
  assert.ok(Math.min(...spans.map((s) => s[0])) < 71, 'starts near the gate end (x 70)');
  assert.ok(Math.max(...spans.map((s) => s[1])) > 77.4, 'runs to the east end wall (x 78)');
});

test('no floor prop in the vestibule stands in a wall pilaster', () => {
  const { level } = loadLevel('research_wing');
  const keepouts = level.debug.keepouts.filter((k) => k.room === 'freight_exit_vestibule');
  assert.ok(keepouts.length > 0, 'the room has wall keep-outs');
  const mats = new Proxy({} as Record<string, THREE.Material>, {
    get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
  }) as unknown as Materials;
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy({}, { get: () => () => ({ addColorStop: () => undefined }) }), style: {} }) };
  (globalThis as { Path2D?: unknown }).Path2D ??= class { moveTo(): void {} lineTo(): void {} closePath(): void {} arc(): void {} rect(): void {} bezierCurveTo(): void {} quadraticCurveTo(): void {} addPath(): void {} };
  const reg = new KitRegistry({ glb: {} });
  const clashes: string[] = [];
  for (const prop of vestibule.props ?? []) {
    if (!['locker', 'console'].includes(prop.kit)) continue;
    const out = reg.create(prop.kit, { ...(prop.params ?? {}) } as Record<string, string | number | boolean>, new Rng(1), mats);
    const matrix = at(prop.pos[0], prop.pos[1], prop.pos[2], 0, (((prop.rot ?? 0) * Math.PI) / 180), 0);
    for (const c of out.colliders) {
      const w = transformBox(c, matrix);
      for (const k of keepouts) {
        // Wall relief that is not the trim rail (pilasters run the wall's height): only boxes reaching the floor count.
        if (k.box.min.y > 0.5) continue;
        const ox = Math.min(w.max[0], k.box.max.x) - Math.max(w.min[0], k.box.min.x);
        const oy = Math.min(w.max[1], k.box.max.y) - Math.max(w.min[1], k.box.min.y);
        const oz = Math.min(w.max[2], k.box.max.z) - Math.max(w.min[2], k.box.min.z);
        if (ox > 0.005 && oy > 0.005 && oz > 0.005) clashes.push(`${prop.kit}@${prop.pos.join(',')} overlaps ${k.source}`);
      }
    }
  }
  assert.deepEqual(clashes, []);
});
