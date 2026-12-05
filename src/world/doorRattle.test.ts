import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RATTLE_AMPLITUDE, rattleOffset } from './doorRattle.ts';
import { loadLevel } from './headlessSlice.ts';

// level-kit "A scene can rattle a door" (openspec ep02-breach-hide-polish D3): the Stalker leaning on the lab's glass door.

test('a rattle shakes a few millimetres, both ways, and dies away to nothing', () => {
  const xs = Array.from({ length: 72 }, (_, i) => rattleOffset(i / 60, 1.2));
  assert.ok(Math.max(...xs) > RATTLE_AMPLITUDE * 0.3 && Math.min(...xs) < -RATTLE_AMPLITUDE * 0.3, 'both ways');
  assert.ok(xs.every((x) => Math.abs(x) <= RATTLE_AMPLITUDE), 'never more than its amplitude');
  assert.equal(rattleOffset(0), 0);
  assert.equal(rattleOffset(1.2, 1.2), 0);
  assert.ok(Math.abs(rattleOffset(1.15, 1.2)) < RATTLE_AMPLITUDE * 0.01, 'dies away');
});

test("the lab's shut glass door rattles in its frame and comes back to rest; a restart stops it", () => {
  const { level, events } = loadLevel('research_wing');
  const door = (level as unknown as { doors: Array<{ data: { id: string; kit: string }; visual: { leaves: THREE.Object3D } }> }).doors.find((d) => d.data.id === 'D_W2_W3')!;
  assert.equal(door.data.kit, 'glass_slide');
  const doorLeaves = door.visual.leaves;
  const eye = new THREE.Vector3(94, 1.62, 76);
  const rest = doorLeaves.position.clone();
  events.emit('door:rattle', { id: 'D_W2_W3', s: 1 });
  let moved = 0;
  for (let i = 0; i < 30; i++) {
    level.update(i / 60, 1 / 60, eye, false);
    const d = doorLeaves.position.distanceTo(rest);
    assert.ok(d <= 0.0075, 'millimetres');
    moved = Math.max(moved, d);
    assert.ok(Math.abs(doorLeaves.position.y - rest.y) < 1e-9, 'across its plane, not up');
  }
  assert.ok(moved > 0.002, `it shook (${(moved * 1000).toFixed(1)} mm)`);
  for (let i = 30; i < 80; i++) level.update(i / 60, 1 / 60, eye, false);
  assert.ok(doorLeaves.position.distanceTo(rest) < 1e-9, 'back at rest');
  events.emit('door:rattle', { id: 'D_W2_W3' });
  level.update(2, 0.1, eye, false);
  events.emit('level:reset', {} as never);
  assert.ok(doorLeaves.position.distanceTo(rest) < 1e-9, 'a restart puts it back');
  assert.equal(level.rattleDoor('no_such_door'), false);
});
