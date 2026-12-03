import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import type { DifficultyTable } from '../data/types/difficulty.ts';
import type { PickupData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { Supplies, type SuppliesDeps } from './supplies.ts';

/** The R07a shotgun pickup: a weapon pickup on the armory rack, beside the rack's own Benellis. */
const SHOTGUN: PickupData = { id: 'S_shotgun_pickup', room: 'R07a', kind: 'weapon_shotgun', pos: [9.51, 1.15, 40.6], rot: 90 } as PickupData;

/** A 1 m upright gun with its pivot at its foot, like the imported `benelli_m4` prop. */
function gun(): THREE.Object3D {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.19));
  body.position.y = 0.5;
  body.name = 'benelli';
  g.add(body);
  return g;
}

function supplies(propModel?: SuppliesDeps['propModel']): { s: Supplies; flags: Record<string, boolean>; feet: { x: number; y: number; z: number }; pickup: () => THREE.Object3D | null } {
  const feet = { x: 0, y: 0, z: 0 };
  const scene = new THREE.Scene();
  const mat = new THREE.MeshStandardMaterial();
  const flags: Record<string, boolean> = {};
  const s = new Supplies({
    scene,
    materials: { paintDark: mat, paintBone: mat } as unknown as Materials,
    events: new EventBus(),
    placed: [SHOTGUN],
    difficulties: {} as DifficultyTable,
    preset: () => ({}) as never,
    flags: () => flags,
    feet: () => feet,
    hp: () => 100,
    heal: () => false,
    ammo: () => ({}),
    addAmmo: () => {},
    giveWeapon: () => true,
    ...(propModel ? { propModel } : {}),
  });
  return { s, flags, feet, pickup: () => scene.getObjectByName('supply:S_shotgun_pickup') ?? null };
}

const names = (o: THREE.Object3D): string[] => {
  const out: string[] = [];
  o.traverse((c) => void (c instanceof THREE.Mesh && out.push(c.name)));
  return out;
};

test('the shotgun pickup shows the Benelli prop, stood on end with its middle at the pickup point', () => {
  const asked: string[] = [];
  const { pickup } = supplies((id) => (asked.push(id), gun()));
  const mesh = pickup()!;
  assert.deepEqual(asked, ['benelli_m4'], 'the same model as the rack guns');
  assert.deepEqual(names(mesh), ['benelli'], 'the gun alone: no box parts and no amber stripe');
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  assert.ok(Math.abs(box.min.y - 0.65) < 1e-6 && Math.abs(box.max.y - 1.65) < 1e-6, `foot on the rack's lower stop at 0.65 m: ${box.min.y.toFixed(3)}`);
  assert.ok(Math.abs(mesh.rotation.y - Math.PI / 2) < 1e-9, 'turned like the rack guns');
});

test('until the model is loaded the pickup is the box Breacher, then it swaps once', () => {
  let ready = false;
  let asks = 0;
  const { s, pickup } = supplies(() => (asks++, ready ? gun() : null));
  const mesh = pickup()!;
  assert.ok(names(mesh).length >= 5, 'the box stand-in');
  ready = true;
  s.update(0.016);
  assert.deepEqual(names(mesh), ['benelli']);
  const before = asks;
  s.update(0.016);
  assert.equal(asks, before, 'no more asks once it has its model');
});

test('without a model source (node tools) the pickup keeps the box Breacher and still gives the gun', () => {
  const { s, flags, feet, pickup } = supplies();
  assert.ok(names(pickup()!).length >= 5);
  Object.assign(feet, { x: 9.51, z: 40.6 });
  s.update(0.016);
  assert.equal(flags['pickup:S_shotgun_pickup'], true);
  assert.equal(pickup(), null);
});
