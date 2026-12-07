import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_MOTOR, jumpApex } from '../../actors/motor.ts';
import { CollisionWorld } from '../collision.ts';
import {
  annulusBoxes,
  conservatoryDomeCollision,
  conservatoryDomeWaypoints,
  DOME_DOORWAYS,
  DOME_LIGHT_SLOTS,
  DOME_RADIUS,
  FOREST_FLOOR_Y,
  KERB_HEIGHT,
  WALKWAY_Y,
} from './conservatory.ts';
import { readLevel } from '../../data/levels/readLevel.ts';
import type { LevelData } from '../../data/types/level.ts';
import { RENDER_TIERS } from '../../render/tiers.ts';

const corners = (c: { min: readonly number[]; max: readonly number[] }): Array<[number, number]> => [
  [c.min[0]!, c.min[2]!],
  [c.max[0]!, c.min[2]!],
  [c.min[0]!, c.max[2]!],
  [c.max[0]!, c.max[2]!],
];

test('conservatory waypoints stand on a floor with room for a player capsule', () => {
  const world = new CollisionWorld();
  for (const c of conservatoryDomeCollision()) world.add({ min: c.min, max: c.max }, c.tag, c.surface);
  const r = 0.35;
  const h = 1.75;
  for (const wp of conservatoryDomeWaypoints()) {
    const [x, y, z] = wp.pos;
    const floor = world.find(x - 0.1, z - 0.1, x + 0.1, z + 0.1).some((c) => c.maxY >= y - 0.05 && c.maxY <= y + 0.15);
    assert.ok(floor, `missing floor support at ${wp.id}`);
    const clips = world.find(x - r, z - r, x + r, z + r).filter((c) => c.maxY > y + 0.05 && c.minY < y + h);
    assert.equal(clips.length, 0, `waypoint ${wp.id} clipped ${clips.map((c) => c.tag).join(',')}`);
  }
});

// Spec conservatory "The dome is a real circle of the stated size" (ep03-conservatory-overhaul D1, D2).
test('the dome walls lie on a 30 m circle and nothing but a doorway leaves it', () => {
  const all = conservatoryDomeCollision();
  const walls = all.filter((c) => c.tag.startsWith('conservatory:wall_'));
  assert.ok(walls.length > 100, 'the glass ring is built');
  for (const w of walls) {
    for (const [x, z] of corners(w)) {
      const d = Math.hypot(x, z);
      assert.ok(Math.abs(d - DOME_RADIUS) <= 0.5, `${w.tag} corner at ${d.toFixed(2)} m, not on the 30 m circle`);
    }
  }
  // Nothing extends outside the circle except the doorways.
  for (const c of all) {
    if (c.tag.startsWith('conservatory:doorway')) continue;
    for (const [x, z] of corners(c)) assert.ok(Math.hypot(x, z) <= DOME_RADIUS + 1e-6, `${c.tag} reaches ${Math.hypot(x, z).toFixed(3)} m`);
  }
  // The ring is closed: every point of the wall circle is walled, except in a doorway.
  const inGap = (x: number, z: number): boolean => DOME_DOORWAYS.some((d) => x >= d.gap.minX && x <= d.gap.maxX && z >= d.gap.minZ && z <= d.gap.maxZ);
  for (let deg = 0; deg < 360; deg += 0.5) {
    const a = (deg * Math.PI) / 180;
    const x = Math.sin(a) * (DOME_RADIUS - 0.2);
    const z = Math.cos(a) * (DOME_RADIUS - 0.2);
    if (inGap(x, z)) continue;
    // A body 0.35 m round cannot slip through: some wall box lies within its radius.
    const near = walls.some((w) => Math.max(w.min[0] - x, 0, x - w.max[0]) ** 2 + Math.max(w.min[2] - z, 0, z - w.max[2]) ** 2 < 0.35 ** 2);
    assert.ok(near, `gap in the glass ring at ${deg} degrees`);
  }
});

test('annulus boxes never leave their annulus', () => {
  for (const [rIn, rOut, step] of [[0, 30, 1], [25.7, 30, 0.4], [26, 26.4, 0.4], [29.55, 30, 0.5]] as const) {
    for (const b of annulusBoxes(rIn, rOut, step, 0, 1)) {
      for (const [x, z] of corners(b)) assert.ok(Math.hypot(x, z) <= rOut + 1e-9, `box corner past ${rOut}`);
      // The nearest point of the box to the centre stays outside the hole.
      const nx = Math.max(b.min[0], 0, -b.max[0]) === 0 ? 0 : Math.min(Math.abs(b.min[0]), Math.abs(b.max[0]));
      const nz = Math.max(b.min[2], 0, -b.max[2]) === 0 ? 0 : Math.min(Math.abs(b.min[2]), Math.abs(b.max[2]));
      assert.ok(Math.hypot(nx, nz) >= rIn - 1e-9, `box reaches inside ${rIn}`);
    }
  }
});

// D4: the handrail looks 1 m tall but collides as a kerb a standing jump clears; the walkway is too high to jump back to.
test('the handrail kerb is under a standing jump and the walkway is beyond one', () => {
  const apex = jumpApex(DEFAULT_MOTOR.jumpSpeed, DEFAULT_MOTOR.gravity);
  const kerbs = conservatoryDomeCollision().filter((c) => c.tag.startsWith('conservatory:kerb_'));
  assert.ok(kerbs.length > 0, 'the kerb is built');
  for (const k of kerbs) {
    const top = k.max[1] - WALKWAY_Y;
    assert.ok(top < apex, `kerb top ${top.toFixed(2)} m is not under the jump apex ${apex.toFixed(2)} m`);
    assert.ok(top > DEFAULT_MOTOR.stepHeight, `kerb top ${top.toFixed(2)} m is low enough to walk over`);
  }
  assert.ok(KERB_HEIGHT < apex);
  assert.ok(WALKWAY_Y - FOREST_FLOOR_Y > DEFAULT_MOTOR.jumpReach, 'the walkway is out of a jump from the forest floor');
});

// ep03-conservatory-overhaul D3: the grow-light sun and its ring fills are pooled lights; all of them fit the smallest
// fill pool (Low) together, the dome builds a slot for each, and only the sun asks for a shadow.
test('the dome lights fit every fill pool and only the sun is shadowed', () => {
  const room = (readLevel('stairwell') as LevelData).rooms.find((r) => r.id === 'C01_conservatory')!;
  const lights = room.lights ?? [];
  assert.equal(lights.length, DOME_LIGHT_SLOTS, 'one light per dome slot');
  assert.ok(lights.length <= RENDER_TIERS.low.fillLights, `${lights.length} pooled lights, Low pool ${RENDER_TIERS.low.fillLights}`);
  assert.deepEqual(lights.filter((l) => l.shadow).map((l) => l.id), ['cons_sun']);
  assert.ok(lights.filter((l) => (l.priority ?? 0) > 0).every((l) => l.shadow));
});
