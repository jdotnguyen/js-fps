import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { INTERACT_RANGE } from '../actors/interaction.ts';
import { DEFAULT_MOTOR } from '../actors/motor.ts';
import { clearWalk } from '../ai/nav.ts';
import { NavMeshNav } from '../ai/navmesh.ts';
import { loadLevel } from './headlessSlice.ts';

const { level, doors } = loadLevel('south_line');
after(() => level.dispose());
// Test physical clearance after the story has opened each gate.
for (const door of doors) door.collider.enabled = false;
const nav = level.navGraph();
const view = (id: string) => level.anchor('sl_view_' + id)!.pos;

test('the squad can follow between adjacent stations and approach each control within use range', () => {
  assert.ok(nav instanceof NavMeshNav);
  for (const [i, room] of level.source.rooms.entries()) {
    const from = view(room.id);
    const next = level.source.rooms[i + 1];
    if (next) {
      assert.ok(nav.findPath(from, view(next.id)), room.id + ' to ' + next.id);
      assert.ok(nav.findPath(view(next.id), from), next.id + ' to ' + room.id);
    }
    const control = level.anchor('sl_control_' + room.id)!.pos;
    const spot = nav.closest({ x: control.x, y: from.y, z: control.z }, INTERACT_RANGE);
    assert.ok(spot && nav.findPath(from, spot), room.id + ' control');
    assert.ok(Math.hypot(spot.x - control.x, spot.z - control.z) <= INTERACT_RANGE, room.id);
  }
  for (const cp of level.source.checkpoints) {
    const [x, y, z] = cp.pos;
    assert.ok(nav.closest({ x, y, z }, DEFAULT_MOTOR.radius), cp.id);
    assert.ok(nav.findPath({ x, y, z }, view(cp.room)), cp.id);
  }
});

test('the platform has one continuous boarding gap aligned with the open door of Car B', () => {
  const room = level.source.rooms.find(r => r.id === 'K01')!;
  const train = room.props!.find(p => p.kit === 'transit_train_shell')!;
  const [x, y, z] = train.pos;
  const platform = view(room.id);
  const crossing = (at: number) => clearWalk(nav.world, { x, y, z: at }, { x: platform.x, y, z: at }, DEFAULT_MOTOR.radius);
  assert.ok(crossing(z));
  assert.ok(nav.findPath({ x, y, z }, platform));
  // Include the exposed track beyond the end of the car, where the car wall cannot protect the player.
  for (const [cx, cz] of room.layout!.cells) {
    if (cx !== 0) continue;
    for (let dz = -1.5; dz <= 1.5; dz += 0.5) {
      const at = cz * 4 + dz;
      if (Math.abs(at - z) > 1.05) assert.ok(!crossing(at), 'open track at ' + at);
    }
  }
});
