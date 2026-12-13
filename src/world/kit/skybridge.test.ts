import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { CollisionWorld } from '../collision.ts';
import { KitRegistry } from '../registry.ts';
import { SKYBRIDGE_PROPS, skybridgeTubeCollision, skybridgeTubeWaypoints } from './skybridge.ts';

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

test('skybridge_tube collision clears a player capsule along every spine waypoint', () => {
  const world = new CollisionWorld();
  for (const c of skybridgeTubeCollision()) {
    world.add({ min: c.min, max: c.max }, c.tag, c.surface);
  }
  const r = 0.35;
  const h = 1.75;
  for (const wp of skybridgeTubeWaypoints()) {
    const [x, y, z] = wp.pos;
    const floor = world.find(x - 0.1, z - 0.1, x + 0.1, z + 0.1).some((c) => c.maxY >= y - 0.05 && c.maxY <= y + 0.15);
    assert.ok(floor, `missing floor support at ${wp.id}`);
    const clips = world
      .find(x - r, z - r, x + r, z + r)
      .filter((c) => c.maxY > y + 0.05 && c.minY < y + h);
    assert.equal(clips.length, 0, `waypoint ${wp.id} clipped ${clips.map((c) => c.tag).join(',')}`);
  }
});

test('the vault clears the bridge deck across the full walking width', () => {
  const reg = new KitRegistry({ glb: {} });
  const tube = reg.create('skybridge_tube', {}, new Rng(1), mats);
  const glass = tube.object.getObjectByName('skybridge:bridge_glass');
  assert.ok(glass);
  glass.updateWorldMatrix(true, false);
  for (const x of [-1.5, 0, 1.5]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 0, 0), new THREE.Vector3(0, 1, 0));
    const hit = ray.intersectObject(glass)[0];
    assert.ok(hit && hit.distance > 2.4, `glass vault clears a standing player at x=${x}`);
  }
});

test('the impact is local to the failing pane and clears on a breach, restore or reset', () => {
  const reg = new KitRegistry({ glb: {} });
  const pane = reg.create('relay_ocean_pane', {}, new Rng(1), mats);
  const star = pane.object.getObjectByName('relay:impact');
  assert.ok(star && !star.visible);
  const send = (state: string, id = 'h02_ocean_window'): void => {
    for (const l of pane.listeners ?? []) if (l.event === 'glass:set') l.fn({ state, id });
  };
  send('critical', 'h02_ocean_window_e');
  assert.ok(!star.visible);
  let radius = 0;
  for (const state of ['hairline', 'cracked', 'critical']) {
    send(state);
    assert.ok(star.visible && star.scale.x > radius);
    radius = star.scale.x;
  }
  send('breached');
  assert.ok(!star.visible);
  send('cracked');
  send('intact');
  assert.ok(!star.visible);
  send('critical');
  for (const l of pane.listeners ?? []) if (l.event === 'level:reset') l.fn(undefined);
  assert.ok(!star.visible);
});

test('all skybridge & relay kit pieces register cleanly and enforce console lock gating + buoy launch reset', () => {
  const reg = new KitRegistry({ glb: {} });
  for (const def of SKYBRIDGE_PROPS) {
    const out = reg.create(def.id, {}, new Rng(1), mats);
    assert.ok(out.object, `built ${def.id}`);
  }

  const consoleOut = reg.create('relay_signal_console', {}, new Rng(1), mats);
  const interact = consoleOut.interactions?.[0];
  assert.ok(interact, 'relay_signal_console exposes an interaction');
  assert.equal(interact.enabled?.(), false, 'locked before booth flood interlock trips');

  const send = (out: ReturnType<KitRegistry['create']>, event: string, payload?: unknown): void => {
    for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
  };

  send(consoleOut, 'relay:console_state', { status: 'ready' });
  assert.equal(interact.enabled?.(), true, 'unlocked after flood interlock trips');
  const emitted: Array<[string, unknown]> = [];
  interact.use((e, p) => emitted.push([e, p]));
  assert.deepEqual(emitted, [['signal:open', { id: 'relay_signal_console', lockId: 'relay_tokyo_hold' }]]);

  send(consoleOut, 'relay:console_state', { status: 'flushed' });
  assert.equal(interact.enabled?.(), false, 'disabled after 7/7 flush');
  send(consoleOut, 'level:reset');
  assert.equal(interact.enabled?.(), false, 're-locked on reset');

  const buoyOut = reg.create('relay_buoy_rig', {}, new Rng(1), mats);
  const buoyNode = buoyOut.object.getObjectByName('relay_distress_buoy');
  assert.ok(buoyNode, 'buoy mesh present');
  const startY = buoyNode.position.y;
  send(buoyOut, 'relay:buoy_launch', { instant: false });
  buoyOut.tick?.(5, 5);
  assert.ok(buoyNode.position.y > startY + 2, 'buoy ascends after launch');
  send(buoyOut, 'level:reset');
  assert.equal(buoyNode.position.y, startY, 'buoy resets to cradle');
});
