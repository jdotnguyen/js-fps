import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEFAULT_MOTOR, moveBody } from '../actors/motor.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { RoomData } from '../data/types/level.ts';
import { loadLevel } from './headlessSlice.ts';

// research-wing "The Track Maintenance workers are revealed with a hit and give chase", scenario "Backing off into the hall"
// (openspec ep02-jay-encounters D6d): the workers walk from W13 up the tunnel and into the Keeper's Service Hall (W10) once the
// switchboard holds D_keeper_tunnel open, through the 3-step stairs at both ends of the sunken tunnel.

const { level } = loadLevel('research_wing');
const rooms = (readLevel('research_wing') as { rooms: RoomData[] }).rooms;
const workers = (rooms.find((r) => r.id === 'W13')!.spawns ?? []).filter((s) => s.group === 'wing_jay_w13');
const w10 = rooms.find((r) => r.id === 'W10')!;
/** The centre of each of W10's cells (a cell is 4 m, centred on cell * 4). */
const hall = w10.layout!.cells.map(([cx, cz]) => ({ x: cx! * 4, y: 0, z: cz! * 4 }));

/** The last waypoint of a route, or null if there is none. */
const endOf = (route: ReadonlyArray<{ x: number; z: number }> | null) => (route && route.length ? route[route.length - 1]! : null);
const reaches = (from: { x: number; y: number; z: number }, to: { x: number; z: number }): boolean => {
  const end = endOf(level.navGraph().findPath(from, { ...to, y: 0 }));
  return end !== null && Math.hypot(end.x - to.x, end.z - to.z) < 1;
};

test('the W13 workers have a walking route into the Keeper\'s Service Hall once D_keeper_tunnel is held open, and none before', () => {
  assert.ok(workers.length >= 2);
  const from = (s: (typeof workers)[number]) => ({ x: s.pos[0], y: s.pos[1], z: s.pos[2] });
  // As the level stands, the pass-gated door never opens for an actor, so the route ends below its stairs.
  for (const s of workers) assert.ok(!reaches(from(s), hall[0]!), `${s.id}: no route into the hall while the door is shut`);
  // The switchboard's `doorState open` holds it.
  assert.equal(level.setDoor('D_keeper_tunnel', 'open'), true);
  // Let the leaves part, as they do in the second after the switchboard.
  const eye = new THREE.Vector3(84, 1.62, 44);
  for (let i = 0; i < 180; i++) level.update(i / 60, 1 / 60, eye, false);
  for (const s of workers) {
    for (const cell of hall) assert.ok(reaches(from(s), cell), `${s.id} reaches the hall at ${cell.x}, ${cell.z}: ${JSON.stringify(endOf(level.navGraph().findPath(from(s), cell)))}`);
  }
});

test('the player can climb from the override to the platform through the released doors', () => {
  const [x, y, z] = rooms.find(r => r.id === 'W12')!.anchors!.find(a => a.id === 'jay_tunnel_jump')!.pos;
  const body = { x, y, z, vy: 0, grounded: true };
  const world = level.playerWorld;
  const eye = new THREE.Vector3();
  // The ambush has cleared. Both leaves must still open on approach.
  assert.equal(level.setDoor('D_maint_R16a', 'closed'), true);
  let t = 0;
  for (const [tx, tz] of [[84, 44], [84, 40]] as const) {
    const distance = () => Math.hypot(tx - body.x, tz - body.z);
    for (let i = 0; i < 300 && distance() > 0.2; i++) {
      const k = 3.2 / 60 / distance();
      moveBody(body, k * (tx - body.x), k * (tz - body.z), 1 / 60, DEFAULT_MOTOR, world.playerColliders ?? world.colliders);
      eye.set(body.x, body.y + 1.65, body.z);
      level.update(t += 1 / 60, 1 / 60, eye, false);
    }
    assert.ok(distance() <= 0.2, `blocked before ${tx},${tz} at ${JSON.stringify(body)}`);
  }
  assert.equal(level.roomAt(eye)?.data.id, 'R16a');
});
