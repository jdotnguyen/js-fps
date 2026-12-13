import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng } from '../core/rng.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { CollisionWorld } from './collision.ts';
import { at } from './kit/geom.ts';
import { edgeDir } from './kit/grid.ts';
import { doorFrame } from './kit/structure.ts';
import { CELL, DECK_H, PieceBuilder, transformBox, WALL_T, type LightSlot } from './kit/types.ts';
import { UPPER_LAUNDRY_PIECES } from './kit/upperLaundry.ts';

// Build only U12's props. The NPC navmesh ignores hanging clothes, so check Jay's actual playerOnly solids.
function buildLaundry() {
  const level = readLevel('upper_deck') as LevelData;
  const room = level.rooms.find((r) => r.id === 'U12')!;
  const world = new CollisionWorld();
  const materials = {} as Materials;
  const slots: LightSlot[] = [];
  for (const p of room.props ?? []) {
    const def = UPPER_LAUNDRY_PIECES.find((piece) => piece.id === p.kit);
    assert.ok(def, 'include collision for ' + p.kit);
    const m = at(...p.pos, 0, (p.rot ?? 0) * Math.PI / 180);
    const out = def.generate({ ...p.params }, new Rng(p.kit), materials);
    for (const box of out.colliders) world.add(transformBox(box, m), p.kit);
    slots.push(...out.lightSlots);
  }
  return { level, room, materials, world, slots };
}

const { level, room, materials, world, slots } = buildLaundry();

test('Laundry wall lights can reach a light pool when their fixtures have a cone', () => {
  // Level.bindLights skips a cone without a shadow spot or explicit fill. This silently lost the shoe light.
  const fixtures = slots.filter((s) => s.kind === 'wall');
  for (const light of room.lights ?? []) {
    if (light.slot !== 'wall') continue;
    const fixture = fixtures.shift();
    assert.ok(fixture, 'missing wall fixture for ' + light.id);
    if (light.pool !== false && fixture.cone !== undefined) {
      assert.ok(light.shadow || fixture.fill, 'unlit beam ' + light.id);
    }
  }
});

test('Laundry checkpoint connects to both aisles and the service threshold through a 1.2 m clear path', () => {
  const checkpoint = level.checkpoints!.find((c) => c.id === 'cp_ud_laundry')!;
  const [sx, floor, sz] = checkpoint.pos;

  // Keep the flood inside Laundry, even when an adjacent room could offer another path.
  const cells = new Set(room.layout!.cells.map(([x, z]) => x + ',' + z));
  const inside = (x: number, z: number) => cells.has(Math.round(x / CELL) + ',' + Math.round(z / CELL));
  const door = level.doors.find((d) => d.id === 'D_U12_U13')!;
  const [cx, deck, cz] = door.cell;
  const [dx, dz] = edgeDir(door.rot);
  const exitX = (cx + dx / 2) * CELL;
  const exitZ = (cz + dz / 2) * CELL;
  const frame = new PieceBuilder();
  doorFrame(frame, materials, CELL, room.height!);
  const matrix = at(cx * CELL, deck * DECK_H, cz * CELL, 0, door.rot * Math.PI / 180);
  for (const box of frame.colliders) world.add(transformBox(box, matrix), door.id);

  const clear = (x: number, z: number, r: number) => world.find(x - r, z - r, x + r, z + r, [], true)
    .every((c) => c.maxY <= floor || c.minY >= floor + 1.75);
  const scale = 10;
  const key = (x: number, z: number) => Math.round(x * scale) + ',' + Math.round(z * scale);
  const reached = new Set<string>();
  const queue: [number, number][] = [[sx, sz]];
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i]!;
    const k = key(x, z);
    if (reached.has(k) || !clear(x, z, 0.6)) continue;
    const margin = WALL_T + 0.6;
    if (![x - margin, x + margin].every((px) => inside(px, z - margin) && inside(px, z + margin))) continue;
    reached.add(k);
    queue.push([x - 1 / scale, z], [x + 1 / scale, z], [x, z - 1 / scale], [x, z + 1 / scale]);
  }
  for (const id of ['ud_linen_view', 'ud_laundry_view']) {
    const mark = room.anchors!.find((a) => a.id === id);
    assert.ok(mark, id);
    assert.ok(reached.has(key(mark.pos[0], mark.pos[2])), 'blocked route to ' + id);
  }
  assert.ok(reached.has(key(exitX - dx, exitZ - dz)), 'inside approach to ' + door.id);
  for (let i = -scale; i <= scale; i++) {
    assert.ok(clear(exitX + dx * i / scale, exitZ + dz * i / scale, 0.35), 'blocked open threshold ' + door.id);
  }
});
