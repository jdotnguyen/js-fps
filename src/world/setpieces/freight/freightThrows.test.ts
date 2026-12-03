import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Interactions } from '../../../actors/interaction.ts';
import { EventBus } from '../../../core/events.ts';
import { PhysicsProps, type PropImpact, type PropSource } from '../../../physics/interaction.ts';
import { createRapierEngine } from '../../../physics/rapierAdapter.ts';
import { PhysicsWorld } from '../../../physics/world.ts';
import { CollisionWorld } from '../../collision.ts';
import { FreightThrows } from './freightThrows.ts';

async function setup(simulated: boolean) {
  const collision = new CollisionWorld();
  collision.add({ min: [-20, -0.3, -20], max: [20, 0, 20] }, 'floor', 'metal');
  collision.add({ min: [2, 0, -3], max: [2.04, 3, 3] }, 'thin locker');
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 1.62, 0);
  const object = new THREE.Group();
  object.position.set(0, 0.8, -0.8);
  object.updateMatrixWorld(true);
  const id = 'freight_throw_example';
  const source: PropSource = {
    physicsProps: () => [{ id, object, mass: 0.5, loose: true, sound: 'metal', colliders: [],
      localColliders: [{ min: [-0.07, 0, -0.07], max: [0.07, 0.14, 0.07] }] }],
    setPropPose: (_id, pos, q) => {
      object.position.set(pos.x, pos.y, pos.z);
      object.quaternion.set(q.x, q.y, q.z, q.w);
      object.updateMatrixWorld(true);
      return true;
    },
  };
  const events = new EventBus();
  const hits: PropImpact[] = [];
  events.on('freight:throwImpact', (i) => hits.push(i));
  const interactions = new Interactions();
  const world = simulated ? await PhysicsWorld.create(createRapierEngine, collision) : null;
  const bodies = world ? new PhysicsProps(world, source, (hit) => throwing.impact(hit)) : null;
  const throwing = new FreightThrows(source, collision, bodies, events, interactions, camera);
  function pickUp() {
    const at = object.position.clone().add(new THREE.Vector3(0, 0.07, 0));
    camera.lookAt(at);
    const item = interactions.update(1 / 60, camera.position, camera.getWorldDirection(new THREE.Vector3()), true, true, true);
    assert.equal(item?.id, id);
    assert.ok(throwing.blocksWeapon);
  }
  function tick(fire = false) {
    throwing.update(1 / 60, fire, fire);
    world?.step(1 / 60);
    bodies?.sync();
  }
  return { camera, object, events, hits, throwing, world, pickUp, tick };
}

for (const simulated of [false, true]) {
  for (const aim of ['open aisle', 'locker']) {
    test(`aimed spool with physics ${simulated ? 'on' : 'off'} lands once in the ${aim}`, async () => {
      const h = await setup(simulated);
      try {
        h.pickUp();
        h.camera.lookAt(aim === 'open aisle' ? new THREE.Vector3(0, 1.62, -8) : new THREE.Vector3(8, 1.62, 0));
        h.tick(true);
        assert.ok(h.throwing.blocksWeapon, 'the press that throws cannot fire the sidearm');
        assert.equal(h.hits.length, 0, 'release itself is silent');
        for (let i = 0; i < 200; i++) h.tick();
        assert.equal(h.throwing.blocksWeapon, false);
        assert.equal(h.hits.length, 1, 'bounces do not create additional distractions');
        const hit = h.hits[0]!;
        assert.equal(hit.material, 'metal');
        if (aim === 'open aisle') {
          assert.ok(hit.z < -6, `landed down the aisle at ${hit.z}`);
          assert.ok(hit.y < 0.25, 'the falling object reaches the deck');
        } else {
          assert.ok(hit.x > 1.8 && hit.x <= 2.04 && hit.y > 1, `struck the near face at ${hit.x}, ${hit.y}`);
        }
      } finally {
        h.throwing.dispose();
        h.world?.destroy();
      }
    });
  }
}

test('restoring while a spool is airborne cancels its pending distraction', async () => {
  const h = await setup(false);
  h.pickUp();
  h.tick(true);
  h.events.emit('level:reset', {});
  for (let i = 0; i < 200; i++) h.tick();
  assert.deepEqual(h.hits, []);
  h.throwing.dispose();
});
