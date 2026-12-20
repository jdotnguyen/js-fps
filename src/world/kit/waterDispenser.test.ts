import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { KitRegistry } from '../registry.ts';

const registry = new KitRegistry({ glb: {} });

test('the shared dispenser preserves the old cooler collision and builds without a model or canvas', () => {
  const build = (id: string, solid = true) => registry.create(id, { solid }, new Rng(0), undefined as never);
  const unit = build('station_water_cooler');
  const original = build('water_cooler');
  assert.equal(unit.colliders.length, original.colliders.length);
  for (const corner of ['min', 'max'] as const) {
    const point = (piece: typeof unit) => new THREE.Vector3(...piece.colliders[0]![corner]);
    assert.ok(point(unit).distanceTo(point(original)) < 1e-6);
  }
  assert.equal(build('station_water_cooler', false).colliders.length, 0);
  const bounds = new THREE.Box3().setFromObject(unit.object, true);
  const height = unit.colliders[0]!.max[1];
  assert.ok(Math.abs(bounds.min.y) < 0.001 && Math.abs(bounds.max.y - height) < 0.001);
  assert.ok(bounds.min.x >= -0.16 && bounds.max.x <= 0.16 && bounds.min.z >= -0.165 && bounds.max.z <= 0.165,
    'the housing and projecting taps must stay inside the South Line footprint');
});
