import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import type { Materials } from '../../../../render/materials.ts';
import { pieces } from './campaign.ts';
import { finishes } from './finish.ts';
import { portal } from './portals.ts';
import { DOOR_JAMB_SCREEN } from '../../doors.ts';

const materials = new Proxy({} as Materials, { get: () => new THREE.MeshStandardMaterial() });

test('cast returns leave the status text clear when approaching either handed jamb', () => {
  const screen = DOOR_JAMB_SCREEN;
  const from = new THREE.Vector3(0, 1.7, 1.28);
  for (const side of [-1, 1]) {
    const frame = portal(finishes(materials), 'SECTOR COMMS', side);
    frame.updateMatrixWorld(true);
    for (const u of [-0.45, 0, 0.45]) for (const v of [-0.45, 0, 0.45]) {
      const target = new THREE.Vector3(side * (screen.x + screen.width * u), screen.y + screen.height * v, screen.offset);
      const dir = target.sub(from);
      const ray = new THREE.Raycaster(from, dir.clone().normalize(), 0, dir.length());
      assert.equal(ray.intersectObject(frame).length, 0, 'casting obstructs pressure display');
    }
  }
});

test('the deck loses the cabinet alarm reflection on silence and on reset', () => {
  const local = Object.create(materials) as Materials;
  const deck = finishes(local).deck;
  const light = deck.emissiveMap = new THREE.Texture();
  const run = pieces[0]!.generate({}, new Rng('W6'), local);
  function emit(event: string, on?: boolean) {
    for (const entry of run.listeners!) if (entry.event === event) entry.fn({ on });
  }
  const off = light.offset.x;
  emit('wing:sirens', true);
  assert.notEqual(light.offset.x, off);
  emit('wing:sirens', false);
  assert.equal(light.offset.x, off);
  emit('wing:sirens', true);
  emit('level:reset');
  assert.equal(light.offset.x, off);
});

test('Comms spill follows its door, loses mains and resets without carrying across loads', () => {
  const run = pieces[0]!.generate({}, new Rng('W6'), materials);
  const pool = run.object.getObjectByName('comms-threshold')!;
  const lining = run.object.getObjectByName('W6-comms-lining')!;
  function emit(event: string, payload: unknown) {
    for (const entry of run.listeners!) if (entry.event === event) entry.fn(payload);
    run.tick!(1, 1);
    assert.equal(lining.visible, pool.visible);
  }
  assert.equal(pool.visible, false);
  emit('door:state', { id: 'D_W0_W6', state: 'open' });
  assert.equal(pool.visible, false);
  emit('door:state', { id: 'D_W6_W7', state: 'open' });
  assert.equal(pool.visible, true);
  emit('door:state', { id: 'D_W6_W7', state: 'closed' });
  assert.equal(pool.visible, false);
  emit('power:changed', { state: 'backup' });
  emit('door:state', { id: 'D_W6_W7', state: 'open' });
  assert.equal(pool.visible, false);
  emit('level:reset', {});
  assert.equal(pool.visible, false);
  emit('door:state', { id: 'D_W6_W7', state: 'open' });
  assert.equal(pool.visible, true);
});

test('the casing keeps the central bore, Comms passage and low fire sightlines clear', () => {
  const run = pieces[0]!.generate({}, new Rng('W6'), materials);
  run.object.updateMatrixWorld(true);
  const surround = run.object.getObjectByName('W6-lobby-reveal')!;
  const boxes = run.colliders.map(({ min, max }) => new THREE.Box3(
    new THREE.Vector3(...min), new THREE.Vector3(...max)));
  // Plant is relative to the middle cell. Keep 2.4 m clear under the
  // pipework and both sides of the west opening free of new solids.
  for (const box of boxes) {
    if (box.min.y >= 2.4) continue;
    assert.ok(box.min.x >= 1.2 - 1e-6 || box.max.x <= -1.2, JSON.stringify(box));
    if (box.min.x < 0) assert.ok(box.min.z >= -3 || box.max.z <= -5);
  }
  for (const y of [0.55, 1.67, 2.12]) {
    for (const z of [-4.84, -4, -3.16]) {
      const from = new THREE.Vector3(-1.66, 1.7, -4);
      const delta = new THREE.Vector3(2, y, z).sub(from);
      const ray = new THREE.Raycaster(from, delta.clone().normalize(), 0, delta.length());
      assert.equal(ray.intersectObject(surround).length, 0, 'blocked view to lobby');
      assert.equal(boxes.some(box => ray.ray.intersectsBox(box)), false, 'solid across fire sightline');
    }
  }
});

test('Comms and Freight facing tracks restore independently and reverse without a jump', () => {
  const run = pieces[0]!.generate({}, new Rng('W6'), materials);
  const post = run.object.getObjectByName('W6-pocket-D_W6_W7')!.children[0]!;
  const freight = run.object.getObjectByName('W6-pocket-D_W6_freight')!.children[0]!;
  function emit(event: string, payload: unknown) {
    for (const entry of run.listeners!) if (entry.event === event) entry.fn(payload);
  }
  emit('door:state', { id: 'D_W6_W7', state: 'open' });
  emit('door:state', { id: 'D_W6_freight', state: 'locked' });
  assert.equal(post.visible, false);
  assert.equal(freight.visible, true);
  emit('door:move', { id: 'D_W6_W7', dir: 'close', progress: 1 });
  run.tick!(0.45, 0.45);
  assert.equal(post.position.x, -0.99);
  emit('door:move', { id: 'D_W6_W7', dir: 'open', progress: 0.5 });
  run.tick!(0.46, 0.01);
  assert.ok(post.position.x < -0.99 && post.position.x > -1.02);
  assert.equal(freight.position.x, -0.5);
  emit('level:reset', {});
  assert.equal(post.position.x, -0.5);
  assert.equal(freight.position.x, -0.5);
});

test('the refurbished shell preserves the grid, metal footfalls and fixture order', () => {
  const tile = (id: string, fixture = true) => pieces.find(p => p.id === id)!.generate(
    { height: 3.4, fixture }, new Rng('shell'), materials);
  const floor = tile('floor_service_resin');
  assert.deepEqual(floor.navNodes, [{ pos: [0, 0, 0] }]);
  assert.deepEqual(floor.surfaces, [{ box: { min: [-2, -0.2, -2], max: [2, 0, 2] }, material: 'metal' }]);
  const wall = tile('wall_service_cast');
  assert.deepEqual(wall.colliders, [{ min: [-2, 0, -2], max: [2, 3.4, -1.75] }]);
  assert.equal(tile('ceiling_service_web', false).lightSlots.length, 0);
  assert.equal(tile('ceiling_service_web').lightSlots[0]!.kind, 'ceiling');
});

test('north door facings settle on restore and travel with the pressure leaves', () => {
  const run = pieces[0]!.generate({}, new Rng('W6'), materials);
  const leaf = run.object.getObjectByName('W6-pressure-facing')!;
  function door(event: string, data: object) {
    for (const entry of run.listeners!) if (entry.event === event) entry.fn({ id: 'D_W0_W6', ...data });
  }
  assert.equal(leaf.position.x, -0.5);
  door('door:state', { state: 'open' });
  assert.equal(leaf.visible, false);
  door('door:move', { dir: 'open', progress: 0 });
  run.tick!(1, 0.45);
  assert.equal(leaf.position.x, -0.99);
  run.tick!(1.5, 0.5);
  assert.equal(leaf.visible, false);
  door('level:reset', {});
  assert.equal(leaf.position.x, -0.5);
  assert.equal(leaf.visible, true);
});
