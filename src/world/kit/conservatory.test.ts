import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { DEFAULT_MOTOR, jumpApex } from '../../actors/motor.ts';
import { CollisionWorld } from '../collision.ts';
import {
  annulusBoxes,
  CONSERVATORY_PROPS,
  conservatoryDomeCollision,
  conservatoryDomeWaypoints,
  DOME_DOORWAYS,
  DOME_LIGHT_SLOTS,
  DOME_PADS,
  DOME_RADIUS,
  FOREST_FLOOR_Y,
  KERB_HEIGHT,
  LIFT_DOORS,
  liftDoorCollision,
  PAD_HEIGHT,
  WALKWAY_INNER_RADIUS,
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

// D15: the machinery stands on raised pads a player walks onto without a jump.
test('every machinery pad is a step up from the soil and inside the forest', () => {
  assert.ok(PAD_HEIGHT < DEFAULT_MOTOR.stepHeight, 'a pad is no more than a step');
  for (const p of DOME_PADS) for (const x of [p.minX, p.maxX]) for (const z of [p.minZ, p.maxZ]) assert.ok(Math.hypot(x, z) < 25.7, `pad ${p.id} runs under the walkway`);
});

const piece = (id: string) => CONSERVATORY_PROPS.find((p) => p.id === id)!.generate({}, new Rng('t'), {} as Materials);

// D15: LIFT 01's doors are shut in the dome wall until the Stalker forces them: closed, nobody passes the lobby's bay;
// forced, the doorway is open.
test('the lift doors close the lobby bay until they are forced open', () => {
  const closed = [...conservatoryDomeCollision(), ...liftDoorCollision()];
  const blocked = (boxes: ReadonlyArray<{ min: readonly number[]; max: readonly number[] }>, x: number): boolean =>
    boxes.some((b) => b.min[0]! <= x && b.max[0]! >= x && b.max[2]! > 28 && b.min[2]! < 30 && b.min[1]! < 1.5 && b.max[1]! > 1.5);
  for (let x = -9.9; x <= -6.1; x += 0.05) assert.ok(blocked(closed, x), `a gap beside the lift doors at x ${x.toFixed(2)}`);
  for (let x = LIFT_DOORS.x - 0.9; x <= LIFT_DOORS.x + 0.9; x += 0.05) assert.ok(!blocked(conservatoryDomeCollision(), x), `the doorway is walled at x ${x.toFixed(2)}`);

  const dome = piece('conservatory_dome');
  const doors = dome.colliders.slice(conservatoryDomeCollision().length);
  assert.equal(doors.length, liftDoorCollision().length);
  const enabled = (): boolean[] => doors.map((b) => b.enabled !== false);
  const emit = (open: boolean): void => {
    for (const l of dome.listeners ?? []) if (l.event === 'conservatory:lift_doors') l.fn({ open });
  };
  assert.ok(enabled().every(Boolean), 'the doors start shut');
  emit(true);
  assert.ok(enabled().every((e) => !e), 'forced open, they let the Stalker through');
  emit(false);
  assert.ok(enabled().every(Boolean), 'a reset shuts them');
  for (const name of ['lift01_door_l', 'lift01_door_r']) assert.ok(dome.object.getObjectByName(name), `the encounter slides ${name}`);
});

// D15: the rock shelf the floodlights show stays outside the dome, and out of the stairwell, vestibule and lift shaft
// that stand behind its south wall (piece space: world x -6..6, z -10..6).
test('the shelf outside never shows inside a room', () => {
  const ground = piece('conservatory_dome').object.getObjectByName('seabed-ground') as THREE.Mesh;
  const pos = ground.geometry.getAttribute('position');
  const index = ground.geometry.index!;
  assert.ok(index.count > 3000, 'the shelf is built');
  for (let i = 0; i < index.count; i++) {
    const v = index.getX(i);
    const x = pos.getX(v);
    const z = pos.getZ(v);
    assert.ok(Math.hypot(x, z) > WALKWAY_INNER_RADIUS, 'the shelf runs under the forest');
    assert.ok(!(x > -10 && x < 2 && z > 30), `the shelf runs into the stairwell at (${x}, ${z})`);
  }
});

// D15: the birds are a tape: the speakers play with the breather's music and stop with it.
test('the nature speakers play only while the calm music does', () => {
  const speaker = piece('nature_speaker');
  const loop = speaker.soundLoops![0]!;
  const music = (on: boolean): void => {
    for (const l of speaker.listeners ?? []) if (l.event === 'conservatory:calm_music') l.fn({ on });
  };
  assert.equal(loop.active!(), false, 'silent before the player enters');
  music(true);
  assert.equal(loop.active!(), true);
  music(false);
  assert.equal(loop.active!(), false, 'the first bang silences them');
});
