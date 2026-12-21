import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { flashingState } from '../../render/flashing.ts';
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

test('the sealed booth starts its residual water after the struggle or on a direct restore', () => {
  const pane = new KitRegistry({ glb: {} }).create('relay_booth_partition', {}, new Rng(1), mats);
  const active = pane.soundLoops![0]!.active!;
  const send = (event: string, state?: string) => {
    for (const l of pane.listeners ?? []) if (l.event === event) l.fn({ state });
  };
  assert.ok(!active());
  send('relay:state', 'flooding');
  assert.ok(!active());
  send('relay:state', 'relay_ready');
  assert.ok(active());
  send('level:reset');
  assert.ok(!active());
  send('relay:state', 'relay_ready');
  assert.ok(active());
  send('relay:state', 'complete');
  assert.ok(!active());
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
  const partition = reg.create('relay_booth_partition', {}, new Rng(1), mats);
  const wall = partition.interactions?.find(i => i.id === 'relay_wall_switch');
  assert.ok(wall && !wall.enabled?.());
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
  send(partition, 'relay:console_state', { status: 'ready' });
  assert.ok(wall.enabled?.());
  wall.use((e, p) => emitted.push([e, p]));
  assert.deepEqual(emitted[1], emitted[0]);
  send(partition, 'relay:console_state', { status: 'flushed' });
  assert.equal(wall.enabled?.(), false);
  send(partition, 'relay:console_state', { status: 'ready' });
  send(partition, 'level:reset');
  assert.equal(wall.enabled?.(), false);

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
  send(buoyOut, 'relay:clear');
  assert.equal(buoyNode.position.y, startY, 'restoring mid-launch puts the buoy back');
  send(buoyOut, 'relay:buoy_launch', { instant: true });
  send(buoyOut, 'level:reset');
  assert.equal(buoyNode.position.y, startY, 'buoy resets to cradle');
});

test('the Shepherd brushes the fracture point without crossing the pane', () => {
  const reg = new KitRegistry({ glb: {} });
  const pane = reg.create('relay_ocean_pane', {}, new Rng(1), mats);
  const animal = pane.object.getObjectByName('relay:passing')!;
  const front = animal.getObjectByName('leg0')!.getObjectByName('fan')!;
  // As in the level loader, place the crack and exterior as independent roots.
  const origin = new THREE.Vector3(8, 32, -105.77);
  for (const child of pane.object.children) child.position.add(origin);
  const impact = pane.object.getObjectByName('relay:impact')!.position.clone().setZ(origin.z - 0.02);
  const point = new THREE.Vector3();
  // Sample the whole arc. The fan crosses the strike point on the fracture
  // tick and must keep moving through it, even between sparse renders.
  const centre = new THREE.Vector3();
  let previousX = Infinity;
  for (let frame = -27; frame <= 22; frame++) {
    const offset = frame / 20;
    for (const l of pane.listeners ?? []) {
      if (l.event === 'relay:pass') l.fn({ time: 3 + offset, contact: 3 });
    }
    pane.object.updateMatrixWorld(true);
    assert.ok(new THREE.Box3().setFromObject(animal, true).max.z <= impact.z, 'the animal stays outside');
    if (Math.abs(frame) > 2) continue;
    front.getWorldPosition(centre);
    assert.ok(centre.x < previousX, 'the fan sweeps past the crack without reversing');
    previousX = centre.x;
    if (frame !== 0) continue;
    let nearest = Infinity;
    front.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return;
      const positions = part.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(part.matrixWorld);
        nearest = Math.min(nearest, point.distanceTo(impact));
      }
    });
    assert.ok(nearest < 0.01, 'a toe reaches the break on the fracture tick');
  }
});

test('the exterior pass and inspection light reset with their pane', () => {
  const reg = new KitRegistry({ glb: {} });
  const pane = reg.create('relay_ocean_pane', {}, new Rng(1), mats);
  const joint = pane.object.getObjectByName('relay:passing')!;
  const lamp = pane.object.getObjectByName('relay:inspection')!;
  const send = (event: string, payload: Record<string, unknown>) => {
    for (const l of pane.listeners ?? []) if (l.event === event) l.fn(payload);
  };
  assert.equal(joint.visible, false);
  send('relay:pass', { time: 3, contact: 3 });
  assert.ok(joint.visible);
  send('relay:clear', {});
  assert.ok(!joint.visible && lamp.rotation.z === 0);
  send('relay:pass', { time: 3, contact: 3 });
  send('glass:set', { id: 'h02_ocean_window', state: 'breached' });
  assert.ok(!joint.visible && lamp.rotation.z !== 0);
  send('level:reset', {});
  assert.ok(!joint.visible && lamp.rotation.z === 0);
});

test('the flood settles on an unseen or restored booth and clears on either reset path', () => {
  const reg = new KitRegistry({ glb: {} });
  const desk = reg.create('relay_intercom_station', {}, new Rng(1), mats);
  const seal = reg.create('relay_booth_partition', {}, new Rng(1), mats);
  const send = (event: string, payload = {}) => {
    for (const piece of [desk, seal]) for (const l of piece.listeners ?? []) if (l.event === event) l.fn(payload);
  };
  const badge = desk.object.getObjectByName('relay:badge')!;
  const start = badge.position.clone();
  const sheet = desk.object.getObjectByName('relay:sheet')!;
  const air = desk.object.getObjectByName('relay:air')!;
  const seep = seal.object.getObjectByName('relay:seepage')!;
  const display = desk.object.getObjectByName('relay:departure') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  const powered = display.material.color.clone();
  for (const reset of ['level:reset', 'relay:clear']) {
    send('relay:state', { state: 'flooding' });
    assert.ok(!seep.visible && !air.visible && start.equals(badge.position));
    // No visible kit ticks while the player is on the bridge.
    send('relay:state', { state: 'relay_ready' });
    const settled = sheet.position.clone();
    const failed = display.material.color.clone();
    assert.ok(seep.visible && badge.position.y > start.y && !failed.equals(powered));
    desk.tick?.(1, 1);
    assert.ok(!settled.equals(sheet.position), 'drift continues after release');
    send(reset);
    assert.ok(start.equals(badge.position) && !air.visible && !seep.visible && powered.equals(display.material.color));
    send('relay:state', { state: 'relay_ready', silent: true });
    assert.ok(seep.visible && settled.equals(sheet.position) && failed.equals(display.material.color));
    send(reset);
  }
});

test('reduced flashing prevents any upward power excursion during the flood', () => {
  const desk = new KitRegistry({ glb: {} }).create('relay_intercom_station', {}, new Rng(1), mats);
  const display = desk.object.getObjectByName('relay:departure') as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  const saved = flashingState.reduced;
  try {
    flashingState.reduced = true;
    for (const l of desk.listeners ?? []) if (l.event === 'relay:state') l.fn({ state: 'flooding' });
    const last = display.material.color.clone();
    for (let i = 0; i < 300; i++) {
      desk.tick?.(i / 60, 1 / 60);
      const c = display.material.color;
      assert.ok(c.r <= last.r && c.g <= last.g && c.b <= last.b);
      last.copy(c);
    }
  } finally {
    flashingState.reduced = saved;
  }
});

test('watch tally follows only its own feed and resets without a feed event', () => {
  const watch = new KitRegistry({ glb: {} }).create('relay_watch', { id: 'local' }, new Rng(1), mats);
  const light = watch.object.getObjectByName('relay:watch') as THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  const idle = light.material.color.clone();
  const send = (event: string, id?: string) => {
    for (const l of watch.listeners ?? []) if (l.event === event) l.fn({ id, state: 'live' });
  };
  send('camera:feed', 'other');
  assert.ok(light.material.color.equals(idle));
  send('camera:feed', 'local');
  assert.ok(!light.material.color.equals(idle));
  send('relay:clear');
  assert.ok(light.material.color.equals(idle));
});
