import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import '../../../world/headlessSlice.ts';
import { Rng } from '../../../core/rng.ts';
import { DEFAULT_MOTOR } from '../../../actors/motor.ts';
import { INTERACT_RANGE, rayAabb } from '../../../actors/interaction.ts';
import { initNavmesh, NavMeshNav } from '../../../ai/navmesh.ts';
import { CollisionWorld } from '../../../world/collision.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import type { Materials } from '../../../render/materials.ts';
import { joinOffset } from '../../../world/roomJoin.ts';
import { transformBox, type BoxSpec } from '../../../world/kit/types.ts';

const { files, offices, officeState, slider } = await import('../../../data/episodes/ep02/telemetryStudy.ts');
const { KitRegistry } = await import('../../../world/registry.ts');
const { at } = await import('../../../world/kit/geom.ts');
const registry = new KitRegistry({ glb: {} });
const mats = new Proxy({} as Record<string, THREE.MeshStandardMaterial>, {
  get: (m, k: string) => (m[k] ??= new THREE.MeshStandardMaterial({ map: new THREE.Texture() })),
}) as unknown as Materials;

test('W4 door and sealed partition meet W2 under one translation', () => {
  const offset = joinOffset({ kind: 'door', facing: 'e', at: [90, 0, 68], width: 2, height: 2.4 }, slider);
  assert.deepEqual(joinOffset({ kind: 'window', facing: 'e', at: [90, 0.35, 72], width: 3.9, height: 2.25 }, offices.window), offset);
  const panes = offices.pieces.filter(p => p.kit === 'wall_glass_partition');
  assert.equal(panes.length, 1);
  const pane = panes[0]!;
  const wall = registry.create(pane.kit, pane.params ?? {}, new Rng(1), mats);
  const seal = wall.colliders.find(c => c.acoustic === 'sealed')!;
  const box = transformBox(seal, at(...pane.pos, 0, THREE.MathUtils.degToRad(pane.rot ?? 0)));
  assert.equal(box.min[0] + 0, offices.window.at[0]);
  assert.equal((box.min[2] + box.max[2]) / 2, offices.window.at[2]);
});

for (const campaign of [false, true]) {
  test(`${campaign ? 'W4' : 'study'} keeps reading positions reachable from the slider in both shelf states`, async () => {
    const room = (readLevel('research_wing') as LevelData).rooms.find(r => r.id === 'W4')!;
    const [dx, , dz] = campaign
      ? joinOffset({ kind: 'door', facing: 'e', at: [90, 0, 68], width: 2, height: 2.4 }, slider)
      : [0, 0, 0] as const;
    for (const breach of [false, true]) {
      const active = new Set(breach ? ['wing_office_dead', 'act_jay'] : []);
      const pieces = campaign
        ? room.props!.filter(p => (!p.shownWhen || active.has(p.shownWhen)) && (!p.hiddenWhen || !active.has(p.hiddenWhen)))
        : [...offices.pieces, ...officeState(breach).pieces, ...(breach ? files : [])];
      const blocks = checkPaths(pieces, dx, dz, breach, campaign);
      if (campaign && !breach) {
        // Use the real navmesh shrink and the actual seats and cover anchors.
        await initNavmesh();
        const world = new CollisionWorld(2);
        for (const box of blocks) if (!box.playerOnly) world.add(box);
        world.add({ min: [0, -0.2, -4], max: [12, 0, 4] });
        world.add({ min: [0, 0, 0], max: [0.25, 3.6, 4] });
        world.add({ min: [0, 0, 3.75], max: [12, 3.6, 4] });
        const nav = new NavMeshNav({ world, boxes: world.colliders });
        try {
          for (const id of ['hartley', 'petrakis']) {
            const at = room.npcs!.find(n => n.id === id)!.at;
            const seat = typeof at === 'string' ? room.anchors!.find(a => a.id === at)!.pos : at;
            const cover = room.anchors!.find(a => a.id === id + '_cover')!.pos;
            const path = nav.findPath({ x: seat[0] - dx, y: 0, z: seat[2] - dz }, { x: cover[0] - dx, y: 0, z: cover[2] - dz });
            const end = path?.at(-1);
            assert.ok(end && Math.hypot(end.x + dx - cover[0], end.z + dz - cover[2]) < 0.6, `${id} reaches cover`);
          }
        } finally {
          nav.destroy();
        }
      }
    }
  });
}

function checkPaths(pieces: typeof offices.pieces, dx: number, dz: number, breach: boolean, campaign: boolean) {
  const blocks: BoxSpec[] = [];
  const targets = [];
  for (const { kit, params, pos, rot } of pieces) {
    const part = registry.create(kit, params ?? {}, new Rng(kit + pos.join('/')), mats);
    const matrix = at(pos[0] - dx, pos[1], pos[2] - dz, 0, THREE.MathUtils.degToRad(rot ?? 0));
    for (const box of part.colliders) blocks.push(transformBox(box, matrix));
    for (const item of part.interactions ?? []) {
      if (item.id.startsWith('document:')) targets.push({ id: item.id, box: transformBox(item.box, matrix) });
    }
  }
  assert.equal(targets.length, breach ? 4 : 1);
  const { height } = DEFAULT_MOTOR;
  let radius = DEFAULT_MOTOR.radius;
  function walk(x: number, z: number, u: number, w: number) {
    const steps = Math.ceil(Math.hypot(u - x, w - z) / 0.05);
    for (let i = 0; i <= steps; i++) {
      const a = x + (u - x) * i / steps, b = z + (w - z) * i / steps;
      assert.ok(!blocks.some(({ min, max }) => min[1] < height && max[1] > 0.14 &&
        min[0] - radius < a && max[0] + radius > a && min[2] - radius < b && max[2] + radius > b),
      `blocked at ${a},${b} (breach ${breach})`);
    }
  }
  walk(0, -2, 2.12, -2);
  walk(2.12, -2, 2.12, -1.35);
  walk(2.12, -2, 2.12, -2.66);
  walk(2.12, -2.66, 6.83, -2.66);
  walk(6.83, -2.66, 6.83, 2.25);
  // Saves in the original rear bay need a route back to the exit.
  if (campaign) walk(6.83, 0, 10, 0);
  if (campaign) {
    // The window bay can be entered from the reading aisle past the end of the racks.
    walk(2.12, -1.35, 3.61, -1.35);
    walk(3.61, -1.35, 3.61, 1.3);
  } else if (!breach) {
    // Once out of their own seats each analyst has a separate path round
    // the east corner of the pod. Use the NPC motor's 30 cm radius.
    radius = 0.3;
    for (const side of [-1, 1]) {
      walk(5.55, side * 1.26, 6.32, side * 1.26);
      walk(6.32, side * 1.26, 6.32, side * 0.48);
    }
  }
  for (const target of targets) {
    const eye = target.id.endsWith('uplink') ? new THREE.Vector3(6.83, 1.7, 2.25) : new THREE.Vector3(2.12, 1.7, campaign ? -2.35 : -1.35);
    const direction = new THREE.Vector3(...target.box.min).lerp(new THREE.Vector3(...target.box.max), 0.5).sub(eye).normalize();
    assert.ok((rayAabb(eye, direction, target.box) ?? Infinity) <= INTERACT_RANGE, target.id);
  }
  return blocks;
}
