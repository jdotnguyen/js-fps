import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import type { LevelData } from '../../data/types/level.ts';
import type { Materials } from '../../render/materials.ts';
import { createRapierEngine } from '../../physics/rapierAdapter.ts';
import { PhysicsWorld } from '../../physics/world.ts';
import { PhysicsProps } from '../../physics/interaction.ts';
import { Level } from '../level.ts';
import { KitRegistry } from '../registry.ts';

// openspec stalker-weight-and-clearance task 4.2 (D6): a knockable freight_rack's `fall` side.

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= k === 'glass' ? new THREE.MeshPhysicalMaterial({ transparent: true }) : Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

/** A 20 m floor with two knockable racks along x at z = 10: `north_rack` at x 6 (the default side), `south_rack` at x 14. */
function rackLevel() {
  const cells: Array<[number, number, number]> = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) cells.push([x, 0, z]);
  const events = new EventBus();
  const data: LevelData = {
    id: 'freight_rack_test',
    seed: 3,
    playerStart: { room: 'A', pos: [2, 0, 2], yaw: 0 },
    rooms: [
      {
        id: 'A',
        name: 'A',
        height: 7,
        pieces: [{ kit: 'floor', cells }],
        props: [
          { kit: 'freight_rack', pos: [6, 0, 10], rot: 0, params: { knockId: 'north_rack' } },
          { kit: 'freight_rack', pos: [14, 0, 10], rot: 0, params: { knockId: 'south_rack', fall: 'south' } },
        ],
      },
    ],
    doors: [],
    checkpoints: [],
  };
  const level = new Level(data, { materials: mats, registry: new KitRegistry({ glb: {} }), events, scene: new THREE.Scene() });
  return { level, events };
}

/** Is there a solid at body height (0.3-1.5 m) over the floor point? */
function solidAt(level: Level, x: number, z: number): boolean {
  return level.collision.query(x - 0.01, z - 0.01, x + 0.01, z + 0.01, []).some((b) => b.max[1] > 0.3 && b.min[1] < 1.5);
}

test('a rack set to fall south lies flat to the south, about 4.8 m out, while the default still falls north', () => {
  const { level, events } = rackLevel();
  // Upright: each stands on its own footprint (z 9.2-10.8) and nothing lies either side.
  for (const x of [6, 14]) {
    assert.ok(solidAt(level, x, 10), `the rack at x ${x} stands`);
    assert.ok(!solidAt(level, x, 7.5) && !solidAt(level, x, 13), `nothing lies beside the rack at x ${x} yet`);
  }
  events.emit('freight:rack_knock' as never, { id: 'north_rack', knocked: true, instant: true } as never);
  events.emit('freight:rack_knock' as never, { id: 'south_rack', knocked: true, instant: true } as never);
  // South: from its south rail out across the floor, nothing left standing on its old footprint or to the north.
  assert.ok(solidAt(level, 14, 11.2) && solidAt(level, 14, 13) && solidAt(level, 14, 15.3), 'the south rack lies across z 11-15.3');
  assert.ok(!solidAt(level, 14, 16), 'and reaches no further than its height');
  assert.ok(!solidAt(level, 14, 9.6) && !solidAt(level, 14, 7.5), 'nothing of it north of its south rail');
  assert.ok(level.collision.query(13.99, 12.99, 14.01, 13.01, []).every((b) => b.max[1] <= 1.6), 'it lies low, not leaning');
  // North (the default, rack_a's): as before, onto the north lane.
  assert.ok(solidAt(level, 6, 8.6) && solidAt(level, 6, 6.8), 'the north rack lies to the north');
  assert.ok(!solidAt(level, 6, 11.5), 'and nothing of it to the south');
  // Upright again on a reset.
  events.emit('freight:rack_knock' as never, { id: 'south_rack', knocked: false, instant: true } as never);
  assert.ok(solidAt(level, 14, 10) && !solidAt(level, 14, 13), 'stood back up');
  level.dispose();
});

test("each rack's shelf cargo leaves on its fall side", async () => {
  const { level, events } = rackLevel();
  const world = await PhysicsWorld.create(createRapierEngine, level.collision);
  const props = new PhysicsProps(world, level);
  const cargo = (rack: string) => level.physicsProps().filter((p) => p.id.startsWith(`${rack}_cargo_`)).map((p) => p.id);
  assert.equal(cargo('north_rack').length, 10);
  assert.equal(cargo('south_rack').length, 10);
  const meanZ = (ids: string[]) => ids.reduce((sum, id) => sum + level.propState(id)!.pos.z, 0) / ids.length;
  const start = { north: meanZ(cargo('north_rack')), south: meanZ(cargo('south_rack')) };
  events.emit('freight:rack_knock' as never, { id: 'north_rack', knocked: true } as never);
  events.emit('freight:rack_knock' as never, { id: 'south_rack', knocked: true } as never);
  let t = 0;
  for (let i = 0; i < 90; i++) {
    t += 1 / 60;
    level.update(t, 1 / 60, new THREE.Vector3(2, 1.6, 2), false);
    world.step(1 / 60);
    props.sync(1 / 60);
  }
  const south = meanZ(cargo('south_rack'));
  const north = meanZ(cargo('north_rack'));
  assert.ok(south > start.south + 1, `the south rack's cargo went south (mean z ${start.south.toFixed(2)} -> ${south.toFixed(2)})`);
  assert.ok(north < start.north - 1, `the north rack's cargo went north (mean z ${start.north.toFixed(2)} -> ${north.toFixed(2)})`);
  world.destroy();
  level.dispose();
});

test('standing a rack back up leaves its cargo on its own shelves, not at the level origin', () => {
  // Before this, a stand-up (every checkpoint restore, and the freight scene's arrival) put each item at its place in
  // the rack's own frame, though the level hangs it from the room's group, so it spilled from the level's origin.
  const { level, events } = rackLevel();
  const cargo = level.physicsProps().filter((p) => p.id.startsWith('south_rack_cargo_'));
  const before = cargo.map((p) => level.propState(p.id)!.pos.clone());
  events.emit('freight:rack_knock' as never, { id: 'south_rack', knocked: false, instant: true } as never);
  for (const [i, p] of cargo.entries()) {
    const at = level.propState(p.id)!.pos;
    assert.ok(at.distanceTo(before[i]!) < 1e-6, `${p.id} stays where it stood`);
    assert.ok(Math.abs(at.x - 14) < 3.2 && Math.abs(at.z - 10) < 0.9, `${p.id} is on the rack at x 14 (at ${at.x.toFixed(2)}, ${at.z.toFixed(2)})`);
  }
  level.dispose();
});

test('without physics the cargo goes over with its rack, lying on it, instead of hanging where the shelves stood', () => {
  const { level, events } = rackLevel();
  const ids = level.physicsProps().filter((p) => p.id.startsWith('south_rack_cargo_')).map((p) => p.id);
  const upright = ids.map((id) => level.propState(id)!.pos.clone());
  events.emit('freight:rack_knock' as never, { id: 'south_rack', knocked: true } as never);
  let t = 0;
  for (let i = 0; i < 60; i++) level.update((t += 1 / 60), 1 / 60, new THREE.Vector3(2, 1.6, 2), false);
  for (const [i, id] of ids.entries()) {
    const at = level.propState(id)!.pos;
    assert.ok(at.y < 1.75, `${id} came down with the rack (y ${at.y.toFixed(2)}, was ${upright[i]!.y.toFixed(2)})`);
    assert.ok(at.z > 10.4 && at.z < 15.6, `${id} lies over the fallen rack's footprint (z ${at.z.toFixed(2)})`);
    assert.ok(Math.abs(at.x - upright[i]!.x) < 1e-6, `${id} keeps its place along the rack`);
  }
  // An instant restore to fallen (a load) puts it there at once, and a stand-up back on its shelves.
  events.emit('freight:rack_knock' as never, { id: 'south_rack', knocked: false, instant: true } as never);
  for (const [i, id] of ids.entries()) assert.ok(level.propState(id)!.pos.distanceTo(upright[i]!) < 1e-6, `${id} back on its shelf`);
  events.emit('freight:rack_knock' as never, { id: 'south_rack', knocked: true, instant: true } as never);
  for (const id of ids) assert.ok(level.propState(id)!.pos.y < 1.75, `${id} lies on the rack after an instant fall`);
  level.dispose();
});
