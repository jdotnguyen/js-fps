import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';
import type { PropSoundEvent } from './types.ts';

// The ceiling vent the Lab B creature escapes through and drops out of (trim-lab-wing-encounters design D5).

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;
const reg = new KitRegistry({ glb: {} });

function vent(params: Record<string, unknown> = {}) {
  const out = reg.create('ceiling_vent', { id: 'v', ceiling: 4, ...params }, new Rng(1), mats);
  const sounds: PropSoundEvent[] = [];
  out.onSound?.((e) => sounds.push(e));
  const grate = out.object.getObjectByName('vent-grate')!;
  const send = (event: string, payload: unknown): void => {
    for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
  };
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 1 / 60) out.tick?.(t, 1 / 60);
  };
  return { out, grate, sounds, send, run };
}

test('closed: the grate sits flush under the ceiling; the vent has no colliders', () => {
  const { out, grate } = vent();
  assert.ok(Math.abs(grate.position.y - 3.988) < 1e-6, `grate at ${grate.position.y}`);
  assert.equal(grate.rotation.z, 0);
  assert.equal(out.colliders.length, 0, 'nothing to bump into, open, closed or fallen');
  assert.ok(grate.userData.dynamic, 'the grate moves, so it is not merged into the room');
});

test('open swings the grate down on its hinge and leaves it hanging; other ids are ignored', () => {
  const { grate, send, run } = vent();
  send('ventGrate:set', { id: 'other', state: 'open' });
  run(1);
  assert.equal(grate.rotation.z, 0, 'another vent');
  send('ventGrate:set', { id: 'v', state: 'open' });
  run(4);
  assert.ok(grate.rotation.z < -1.4, `hangs down (${grate.rotation.z.toFixed(2)} rad)`);
  assert.ok(grate.position.y > 3.9, 'still on its hinge at the ceiling');
});

test('instant restore and reset keep both grille styles inside the same local collision envelope', () => {
  for (const louvres of [true, false]) {
    const { out, grate, send } = vent({ louvres });
    const shape = out.latchedProps![0]!.localColliders[0]!;
    const bounds = new THREE.Box3(new THREE.Vector3(...shape.min), new THREE.Vector3(...shape.max)).expandByScalar(1e-5);
    const check = () => {
      // The hinge can move in world space, but the grille always fits its body in hinge space.
      const box = new THREE.Box3().setFromObject(grate.children[0]!.clone());
      assert.ok(!box.isEmpty() && bounds.containsBox(box));
    };
    check();
    for (const state of ['open', 'fallen', 'closed']) {
      send('ventGrate:set', { id: 'v', state, instant: true });
      check();
    }
    send('level:reset', undefined);
    check();
  }
});

test('fallen drops the grate to the floor, bounces once, clatters once and lies flat', () => {
  const { grate, sounds, send, run } = vent();
  send('ventGrate:set', { id: 'v', state: 'fallen' });
  run(0.3);
  assert.ok(grate.position.y < 3.988 && grate.position.y > 0.5, `falling (${grate.position.y.toFixed(2)})`);
  run(3);
  assert.ok(Math.abs(grate.position.y - 0.012) < 1e-6, `on the floor (${grate.position.y})`);
  assert.equal(grate.rotation.z, 0, 'flat');
  assert.deepEqual(sounds.map((s) => s.sound), ['grateClatter']);
  assert.ok(sounds[0]!.pos[1] < 0.2, 'heard at the floor');
});

test('instant snaps to the state (restores and skips), and a level reset closes it', () => {
  const { grate, sounds, send } = vent();
  send('ventGrate:set', { id: 'v', state: 'fallen', instant: true });
  assert.ok(Math.abs(grate.position.y - 0.012) < 1e-6);
  assert.equal(sounds.length, 0, 'no clatter on a restore');
  send('ventGrate:set', { id: 'v', state: 'open', instant: true });
  assert.ok(grate.rotation.z < -1.4);
  send('level:reset', undefined);
  assert.equal(grate.rotation.z, 0);
  assert.ok(Math.abs(grate.position.y - 3.988) < 1e-6);
});

function wallVent(params: Record<string, unknown> = {}) {
  const out = reg.create('wall_vent_panel', { id: 'wv', width: 0.85, height: 0.95, depth: 0.35, ...params }, new Rng(1), mats);
  const sounds: PropSoundEvent[] = [];
  out.onSound?.((e) => sounds.push(e));
  const panel = out.object.getObjectByName('vent-grate')!;
  const send = (event: string, payload: unknown): void => {
    for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
  };
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 1 / 60) out.tick?.(t, 1 / 60);
  };
  return { out, panel, sounds, send, run };
}

test('wall_vent: recessed frame with zero colliders, blasts outward on fallen, snaps silently on instant, resets cleanly', () => {
  const { out, panel, sounds, send, run } = wallVent();
  assert.equal(out.colliders.length, 0, 'no CollisionWorld colliders');
  assert.equal(out.latchedProps?.length, 1, 'exposes one latched physics panel');
  assert.ok(panel.userData.dynamic, 'panel stays unmerged');
  const startZ = panel.position.z;
  const startY = panel.position.y;
  assert.ok(startZ < -0.3, `panel seated in recessed front flange (z=${startZ.toFixed(3)})`);

  send('ventGrate:set', { id: 'wv', state: 'fallen' });
  run(2.5);
  assert.ok(panel.position.z < startZ - 0.5, `panel launched into room (z=${panel.position.z.toFixed(2)})`);
  assert.ok(Math.abs(panel.position.y - 0.014) < 1e-3, `panel settled flat on floor (y=${panel.position.y.toFixed(3)})`);
  assert.deepEqual(sounds.map((s) => s.sound), ['grateClatter']);

  sounds.length = 0;
  send('level:reset', undefined);
  assert.ok(Math.abs(panel.position.z - startZ) < 1e-6);
  assert.ok(Math.abs(panel.position.y - startY) < 1e-6);

  send('ventGrate:set', { id: 'wv', state: 'fallen', instant: true });
  assert.ok(Math.abs(panel.position.y - 0.014) < 1e-3);
  assert.equal(sounds.length, 0, 'instant restore makes no sound');
});

test('ceiling_vent and wall_vent_panel yield ballistic fallback when physics release succeeds', () => {
  for (const kit of ['ceiling_vent', 'wall_vent_panel'] as const) {
    const out = reg.create(kit, { id: 'p', ceiling: 4 }, new Rng(1), mats);
    const sounds: PropSoundEvent[] = [];
    out.onSound?.((e) => sounds.push(e));
    let released = 0;
    const lp = out.latchedProps![0]!;
    lp.bind({
      basePos: lp.object.position.clone(),
      baseQuat: lp.object.quaternion.clone(),
      baseYaw: 0,
      floorY: 0,
      release: () => {
        released++;
        return true;
      },
      placeAtObject: () => undefined,
      latchAtObject: () => undefined,
    });
    const startPos = lp.object.position.clone();
    for (const l of out.listeners ?? []) if (l.event === 'ventGrate:set') l.fn({ id: 'p', state: 'fallen' });
    for (let t = 0; t < 2; t += 1 / 60) out.tick?.(t, 1 / 60);
    assert.equal(released, 1, `${kit} called physics release`);
    assert.ok(lp.object.position.distanceTo(startPos) < 1e-6, `${kit} did not run ballistic fallback while physics owned it`);
    assert.equal(sounds.length, 0, `${kit} did not emit fallback grateClatter while physics owned it`);
  }
});
