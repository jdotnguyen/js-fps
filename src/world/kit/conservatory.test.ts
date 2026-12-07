import assert from 'node:assert/strict';
import test from 'node:test';
import { CollisionWorld } from '../collision.ts';
import { conservatoryDomeCollision, conservatoryDomeWaypoints } from './conservatory.ts';

test('conservatory circular perimeter walkway and forest pathways clear a player capsule', () => {
  const world = new CollisionWorld();
  for (const c of conservatoryDomeCollision()) {
    world.add({ min: c.min, max: c.max }, c.tag, c.surface);
  }
  const r = 0.35;
  const h = 1.75;
  const waypoints = conservatoryDomeWaypoints();
  for (const wp of waypoints) {
    const [x, y, z] = wp.pos;
    // Standing floor support exists beneath every waypoint
    const floor = world.find(x - 0.1, z - 0.1, x + 0.1, z + 0.1).some((c) => c.maxY >= y - 0.05 && c.maxY <= y + 0.15);
    assert.ok(floor, `missing floor support at ${wp.id}`);
    // Player capsule above ground has zero side/overhead wall clips
    const clips = world
      .find(x - r, z - r, x + r, z + r)
      .filter((c) => c.maxY > y + 0.05 && c.minY < y + h);
    assert.equal(clips.length, 0, `waypoint ${wp.id} clipped ${clips.map((c) => c.tag).join(',')}`);
  }
});
