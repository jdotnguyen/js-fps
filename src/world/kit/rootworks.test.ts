import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_MOTOR, jumpApex } from '../../actors/motor.ts';
import { PLAYER_TUNING } from '../../actors/player.ts';
import { Rng } from '../../core/rng.ts';
import { readLevel } from '../../data/levels/readLevel.ts';
import type { LevelData } from '../../data/types/level.ts';
import type { Materials } from '../../render/materials.ts';
import { CollisionWorld } from '../collision.ts';
import { conservatoryDomeCollision } from './conservatory.ts';
import { PLAYER_ONLY_GATES, ROOTWORKS_PIECES, rootworksLowerCollision, rootworksUpperCollision } from './rootworks.ts';
import {
  CROUCH_CLEAR,
  FILTER_BAND,
  FILTER_TUNNEL,
  FLIGHTS,
  FOREST_Y,
  GALLERY_ARC,
  GLASS_IN,
  LOWER_Y,
  RAIL_STOP,
  ROOTWORKS_ANCHORS,
  ROOTWORKS_WAYPOINTS,
  ringPoint,
  SHUTTER,
  toWorld,
  VESTIBULE_ARC,
} from './rootworksLayout.ts';

type Box = { min: readonly number[]; max: readonly number[]; tag: string; gate?: string };

/** Every collider of the garden and the Rootworks as they load: gates shut, the shutter down. */
const allBoxes = (): Box[] => [...conservatoryDomeCollision(), ...rootworksUpperCollision(), ...rootworksLowerCollision()];

const worldOf = (boxes: readonly Box[]): CollisionWorld => {
  const w = new CollisionWorld();
  for (const c of boxes) w.add({ min: c.min as [number, number, number], max: c.max as [number, number, number] }, c.tag, 'metal');
  return w;
};

/** Boxes that overlap an axis-aligned volume (strictly). */
const inVolume = (boxes: readonly Box[], min: readonly number[], max: readonly number[]): Box[] =>
  boxes.filter((c) => [0, 1, 2].every((a) => c.max[a]! > min[a]! && c.min[a]! < max[a]!));

// Data-to-code contract: the room files hold the layout's anchors at the same places (spec rootworks).
test('the room files hold every Rootworks anchor where the layout puts it', () => {
  const level = readLevel('stairwell') as LevelData;
  const rooms = new Map(level.rooms.map((r) => [r.id, r]));
  for (const [id, a] of Object.entries(ROOTWORKS_ANCHORS)) {
    const roomId = a.pos[1] < FOREST_Y - 0.5 ? 'R01_rootworks' : 'C01_conservatory';
    const anchor = (rooms.get(roomId)?.anchors ?? []).find((x) => x.id === id);
    assert.ok(anchor, `${id} is in ${roomId}`);
    const w = toWorld(a.pos);
    for (let i = 0; i < 3; i++) assert.ok(Math.abs(anchor.pos[i]! - w[i]!) < 0.011, `${id} at ${anchor.pos.join(',')}, layout ${w.join(',')}`);
    assert.equal(anchor.yaw ?? 0, a.yaw, `${id} yaw`);
  }
  const level2 = level as unknown as { checkpoints: Array<{ id: string; room: string }> };
  for (const id of ['cp_rootworks', 'cp_rootworks_filter', 'cp_conservatory_tank']) {
    assert.equal(level2.checkpoints.find((c) => c.id === id)?.room, 'R01_rootworks', `${id} is in the Rootworks`);
  }
});

// Every stop and hunter waypoint stands on a floor with room for a standing body (the creature routes and the player).
test('every Rootworks anchor and waypoint stands on a floor with room for a player capsule', () => {
  const world = worldOf(allBoxes());
  const r = 0.35;
  const h = 1.75;
  const points = [...Object.entries(ROOTWORKS_ANCHORS).map(([id, a]) => ({ id, pos: a.pos })), ...ROOTWORKS_WAYPOINTS];
  for (const { id, pos } of points) {
    const [x, y, z] = pos;
    const floor = world.find(x - 0.1, z - 0.1, x + 0.1, z + 0.1).some((c) => c.maxY >= y - 0.05 && c.maxY <= y + 0.15);
    assert.ok(floor, `no floor under ${id}`);
    const clips = world.find(x - r, z - r, x + r, z + r).filter((c) => c.maxY > y + 0.05 && c.minY < y + h);
    assert.equal(clips.length, 0, `${id} clipped by ${clips.map((c) => c.tag).join(', ')}`);
  }
});

// Spec rootworks: the filter tunnel takes a crouch and not a standing body; the bypass round the filters takes a standing one.
test('the filter tunnel is a crouch, and the bypass beside it a standing walk', () => {
  const boxes = allBoxes().filter((c) => !(c.max[1]! <= LOWER_Y + 0.01));
  const crouch = PLAYER_TUNING.crouchBodyHeight;
  assert.ok(CROUCH_CLEAR > crouch && CROUCH_CLEAR < 1.75, `tunnel clearance ${CROUCH_CLEAR} m`);
  const inTunnel = inVolume(boxes, [FILTER_TUNNEL.minX + 0.05, LOWER_Y + 0.02, FILTER_BAND.minZ], [FILTER_TUNNEL.maxX - 0.05, FILTER_TUNNEL.underside - 0.01, FILTER_BAND.maxZ]);
  assert.deepEqual(inTunnel.map((c) => c.tag), [], 'the tunnel is clear to its underside');
  const over = inVolume(boxes, [FILTER_TUNNEL.minX + 0.2, FILTER_TUNNEL.underside + 0.02, FILTER_BAND.minZ + 0.2], [FILTER_TUNNEL.maxX - 0.2, LOWER_Y + 1.75, FILTER_BAND.maxZ - 0.2]);
  assert.ok(over.length > 0, 'the tunnel has a roof under standing height');
  const bypass = inVolume(boxes, [-0.3, LOWER_Y + 0.02, FILTER_BAND.minZ], [1.9, LOWER_Y + 2.0, FILTER_BAND.maxZ]);
  assert.deepEqual(bypass.map((c) => c.tag), [], 'the bypass is clear to 2 m');
});

// The creature (2.35 m) stands everywhere below, and no flight step is more than a step.
test('the Rootworks has the creature\'s headroom and every flight climbs by steps', () => {
  const soil = conservatoryDomeCollision().filter((c) => c.tag.startsWith('conservatory:floor_'));
  for (const c of soil) assert.ok(c.min[1] >= LOWER_Y + 2.35, `the garden slab hangs to ${c.min[1]}`);
  for (const f of FLIGHTS) {
    const rise = (f.topY - LOWER_Y) / f.steps;
    assert.ok(rise <= DEFAULT_MOTOR.stepHeight, `${f.id} rises ${rise.toFixed(2)} m a step`);
    assert.ok(f.width >= 2.0, `${f.id} is wide enough for the creature`);
  }
  // A hole's rail is out of a standing jump, so nobody hops into a hole.
  assert.ok(RAIL_STOP > jumpApex(DEFAULT_MOTOR.jumpSpeed, DEFAULT_MOTOR.gravity));
});

// D1: the partition runs from the gallery's south end round to the vestibule's west end, closed but for its doors.
test('the partition seals the gallery and the vestibule off the walkway, and the shutter is the gallery\'s door', () => {
  const boxes = allBoxes();
  const blocked = (deg: number, r: number, y: number, set: readonly Box[]): boolean => {
    const [x, z] = ringPoint(deg, r);
    return set.some((c) => x > c.min[0]! - 0.3 && x < c.max[0]! + 0.3 && z > c.min[2]! - 0.3 && z < c.max[2]! + 0.3 && y > c.min[1]! && y < c.max[1]!);
  };
  for (const deg of [GALLERY_ARC.from, VESTIBULE_ARC.to]) {
    for (let r = 26.4; r < GLASS_IN - 0.2; r += 0.25) assert.ok(blocked(deg, r, 1.0, boxes), `the walkway is open at ${deg} degrees, r ${r.toFixed(2)}`);
  }
  // Shut, the shutter fills its opening; up, its opening is clear.
  const atShutter = (set: readonly Box[]): boolean => set.some((c) => SHUTTER.x > c.min[0]! - 0.05 && SHUTTER.x < c.max[0]! + 0.05 && 0 > c.min[2]! && 0 < c.max[2]! && c.min[1]! < 1.0 && c.max[1]! > 1.0);
  assert.ok(atShutter(boxes), 'the shutter is shut');
  assert.ok(!atShutter(boxes.filter((c) => c.gate !== 'shutter')), 'the shutter is the only thing in its opening');
});

const piece = (id: string) => ROOTWORKS_PIECES.find((p) => p.id === id)!.generate({}, new Rng('t'), {} as Materials);

// The gates the encounter drives: each turns its colliders off and on; the ramp and the upper door never stop the hunter.
test('the gates open and shut on rootworks:gate and the shutter on conservatory:shutter', () => {
  const emit = (out: ReturnType<typeof piece>, event: string, payload: unknown): void => {
    for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
  };
  const upper = piece('rootworks_upper');
  const specs = rootworksUpperCollision();
  assert.equal(upper.colliders.length, specs.length, 'the upper piece collides as its layout says');
  const of = (gate: string): number[] => specs.flatMap((s, i) => (s.gate === gate ? [i] : []));
  for (const g of ['descent', 'ramp', 'upper', 'shutter']) assert.ok(of(g).length > 0, `${g} has a collider`);
  for (const g of PLAYER_ONLY_GATES) for (const i of of(g)) assert.equal(upper.colliders[i]!.playerOnly, true, `${g} lets the hunter by`);
  for (const i of of('descent')) assert.notEqual(upper.colliders[i]!.playerOnly, true, 'the descent gate stops the hunter');
  const on = (out: ReturnType<typeof piece>, ids: number[]): boolean[] => ids.map((i) => out.colliders[i]!.enabled !== false);
  for (const g of ['descent', 'ramp', 'upper']) {
    assert.ok(on(upper, of(g)).every(Boolean), `${g} starts shut`);
    emit(upper, 'rootworks:gate', { id: g, open: true, instant: true });
    assert.ok(on(upper, of(g)).every((e) => !e), `${g} opens`);
    emit(upper, 'rootworks:gate', { id: g, open: false, instant: true });
    assert.ok(on(upper, of(g)).every(Boolean), `${g} shuts`);
  }
  assert.ok(on(upper, of('shutter')).every(Boolean), 'the shutter starts down');
  emit(upper, 'conservatory:shutter', { closed: false });
  assert.ok(on(upper, of('shutter')).every((e) => !e), 'the shutter goes up');
  emit(upper, 'level:reset', {});
  assert.ok(on(upper, of('shutter')).every(Boolean), 'a reset brings it down');

  const lower = piece('rootworks_lower');
  const lowerSpecs = rootworksLowerCollision();
  assert.equal(lower.colliders.length, lowerSpecs.length, 'the lower piece collides as its layout says');
  for (const g of ['service', 'escape']) {
    const ids = lowerSpecs.flatMap((s, i) => (s.gate === g ? [i] : []));
    assert.ok(ids.length > 0 && on(lower, ids).every(Boolean), `${g} starts shut`);
    emit(lower, 'rootworks:gate', { id: g, open: true, instant: true });
    assert.ok(on(lower, ids).every((e) => !e), `${g} opens`);
    emit(lower, 'level:reset', {});
    assert.ok(on(lower, ids).every(Boolean), `a reset shuts ${g}`);
  }
  // The room file claims every one of the lower piece's slots, one light each.
  const room = (readLevel('stairwell') as LevelData).rooms.find((r) => r.id === 'R01_rootworks')!;
  const slots = (room.lights ?? []).map((l) => l.slot).filter((s): s is number => typeof s === 'number').sort((a, b) => a - b);
  assert.deepEqual(slots, lower.lightSlots.map((_, i) => i), 'one room light per lower piece slot');
});
