import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Interactions } from '../actors/interaction.ts';
import { DEFAULT_MOTOR, moveBody } from '../actors/motor.ts';
import { clearWalk, NavGraph, type P3 } from '../ai/nav.ts';
import { initNavmesh, NavMeshNav } from '../ai/navmesh.ts';
import type { UpperSession } from '../app/episodes/ep04/upperDeck.ts';
import { wireUpperOpening } from '../app/upperOpening.ts';
import { Rng } from '../core/rng.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { createMaterials } from '../render/materials.ts';
import { CollisionWorld } from './collision.ts';
import { at } from './kit/geom.ts';
import { STRUCTURE_PIECES } from './kit/structure.ts';
import { CELL, DECK_H, type PieceParams } from './kit/types.ts';
import { accessHatch, UPPER_OPENING_PIECES } from './kit/upperOpening.ts';
import { UPPER_OFFICE_PIECES } from './kit/upperOffice.ts';

// Only the opening's static collision. The campaign test covers live door states.
function opening() {
  const world = new CollisionWorld();
  const mats = createMaterials(8, 1);
  const level = readLevel('upper_deck') as LevelData;
  const nodes: P3[] = [];
  const defs = [accessHatch, ...STRUCTURE_PIECES, ...UPPER_OPENING_PIECES, ...UPPER_OFFICE_PIECES];
  const rng = new Rng('muster');
  function place(kit: string, params: PieceParams, matrix: THREE.Matrix4) {
    const def = defs.find(d => d.id === kit);
    assert.ok(def, kit);
    const piece = def.generate(params, rng, mats);
    for (const c of piece.colliders) {
      const box = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max)).applyMatrix4(matrix);
      world.add({ min: box.min.toArray(), max: box.max.toArray() }, kit);
    }
    for (const n of piece.navNodes) nodes.push(new THREE.Vector3(...n.pos).applyMatrix4(matrix));
  }
  for (const id of ['U01', 'U02', 'U03']) {
    const room = level.rooms.find(r => r.id === id)!;
    for (const p of room.pieces) {
      for (const [x, y, z] of p.cells ?? (p.cell ? [p.cell] : [])) {
        place(p.kit, { height: room.height!, ...p.params }, at(x * CELL, y * DECK_H, z * CELL, 0, THREE.MathUtils.degToRad(p.rot ?? 0)));
      }
    }
    for (const p of room.props ?? []) {
      if (p.kit !== 'door_sign') place(p.kit, p.params ?? {}, at(...p.pos, 0, THREE.MathUtils.degToRad(p.rot ?? 0)));
    }
  }
  return { world, nav: new NavGraph({ world, nodes }) };
}

const { world, nav } = opening();

test('the Recast mesh links both stair flights and the exit from Muster', async () => {
  await initNavmesh();
  // Recast rasterises relative to the level bounds. With the full deck's origin a riser
  // on a voxel boundary can lose its walkable strip even when a local bake succeeds.
  const origin = { min: [6, -0.2, -30], max: [7, 0, -29] } as const;
  const mesh = new NavMeshNav({ world, boxes: [...world.colliders, origin] });
  try {
    const start = { x: 52, y: 0, z: 29 };
    assert.ok(mesh.findPath(start, { x: 58.5, y: 4, z: 12 })?.length);
  } finally {
    mesh.destroy();
  }
});

test('Jay can walk the arrival threshold and climb the full stair in both directions, with a route for Katie', () => {
  const body = { x: 52, y: 0, z: 29.5, vy: 0, grounded: true };
  function walk(x: number, z: number, y: number) {
    const dx = x - body.x;
    const dz = z - body.z;
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.05);
    for (let i = 0; i < steps; i++) moveBody(body, dx / steps, dz / steps, 1 / 60, DEFAULT_MOTOR, world);
    assert.ok(Math.hypot(x - body.x, y - body.y, z - body.z) < 0.05, `blocked at ${JSON.stringify(body)} going to ${x}, ${y}, ${z}`);
  }
  walk(52, 24, 0);
  walk(64, 24, 4);
  walk(64, 21.25, 4);
  walk(64, 24, 4);
  walk(52, 24, 0);
  walk(52, 29.5, 0);
});

test('the opening controller can place the watch and walk Katie to each mark without crossing furniture', () => {
  const watch: P3[] = [];
  const route: P3[] = [];
  let room = 'U02';
  const actor = { moving: true, moveTo: (to: P3) => route.push(to) };
  const session = {
    game: { flags: { ud_departed: true, ud_opening_started: true } },
    player: { alive: true, body: { x: 52, y: 0, z: 28 } },
    interactions: new Interactions(),
    npcs: {
      actor: () => actor,
      command(action: string, opts: { npc: string; at: [number, number, number] }) {
        if (action !== 'spawn') return;
        if (opts.npc === 'heins') route.push(new THREE.Vector3(...opts.at));
        if (opts.npc.startsWith('ud_watch_')) watch.push(new THREE.Vector3(...opts.at));
      },
    },
    level: { currentRoomId: () => room, setDoor() {} },
    speech: { say: () => ({ done: Promise.resolve() }), stopChannel() {} },
    signal() {},
  };
  const story = wireUpperOpening(session as unknown as UpperSession, () => {});
  story.update(1 / 60);
  room = 'U03';
  story.update(1 / 60);
  story.dispose();
  assert.ok(watch.length && route.length >= 2, 'no opening marks checked');
  for (const p of [...route, ...watch]) {
    const r = 0.36;
    const near = world.find(p.x - r, p.z - r, p.x + r, p.z + r, [], true);
    for (const c of near) {
      if (c.minY >= p.y + DEFAULT_MOTOR.height || c.maxY <= p.y + 0.01) continue;
      const dx = Math.max(0, c.minX - p.x, p.x - c.maxX);
      const dz = Math.max(0, c.minZ - p.z, p.z - c.maxZ);
      assert.ok(Math.hypot(dx, dz) >= r, `${c.tag} blocks ${JSON.stringify(p)}`);
    }
    assert.ok(nav.findPath(p, { x: 64, y: 4, z: 16 }, { radius: r })?.length, `isolated ${JSON.stringify(p)}`);
  }
  for (let i = 1; i < route.length; i++) assert.ok(nav.findPath(route[i - 1]!, route[i]!, { radius: 0.36 })?.length);
});

test('Muster leaves 1.2 m of aisle between the stair, Security and Operations approaches', () => {
  const bend = { x: 64, y: 4, z: 12 };
  for (const [x, z] of [[64, 21.8], [58.2, 12], [68, 6.2]] as const) {
    assert.ok(clearWalk(world, bend, { x, y: 4, z }, 0.6), `blocked approach at ${x}, ${z}`);
  }
});
