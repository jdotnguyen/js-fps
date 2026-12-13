import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../../core/events.ts';
import { physicsDebris } from '../../physics/debris.ts';
import { createRapierEngine } from '../../physics/rapierAdapter.ts';
import { PhysicsWorld } from '../../physics/world.ts';
import type { Materials } from '../../render/materials.ts';
import { CollisionWorld } from '../collision.ts';
import { spineDebris } from './spineDebris.ts';

test('spine fragments cross the lane, strike the floor and relinquish their bodies, including on reset', async () => {
  const room = new THREE.Group();
  const events = new EventBus();
  const piece = spineDebris.attach({ id: 'research_wing', roomGroup: () => room, events, materials: {} as Materials })!;
  const collision = new CollisionWorld();
  collision.add({ min: [70, -0.3, 30], max: [120, 0, 120] }, 'floor', 'metal');
  const world = await PhysicsWorld.create(createRapierEngine, collision);
  const hits: THREE.Vector3[] = [];
  piece.setDebris!(physicsDebris(world, hit => hits.push(hit.point)));
  const step = () => {
    world.step(1 / 60);
    piece.update!(1 / 60);
  };
  try {
    step();
    const base = world.engine.liveCounts();
    for (const burst of ['spine', 'lobby'] as const) {
      hits.length = 0;
      events.emit('fx:fragments', { burst });
      assert.ok(world.engine.liveCounts().bodies > base.bodies);
      for (let i = 0; i < 400; i++) step();
      assert.ok(hits.some(p => Math.abs(p.y) < 0.06 && (burst === 'spine' ? p.z > 70 : p.x > 83)), burst);
      assert.deepEqual(world.engine.liveCounts(), base);
      assert.ok(room.getObjectByName('fragments-' + burst), 'scenery survives after physics retires');
    }
    events.emit('fx:fragments', { burst: 'vault' });
    piece.reset!();
    assert.deepEqual(world.engine.liveCounts(), base);
    events.emit('fx:fragments', { burst: 'lobby', instant: true });
    step();
    assert.deepEqual(world.engine.liveCounts(), base);
    assert.ok(room.getObjectByName('fragments-lobby'));
  } finally {
    piece.dispose();
    world.destroy();
  }
  events.emit('fx:fragments', { burst: 'spine' });
  assert.equal(room.children.length, 0);
});
