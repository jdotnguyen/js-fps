import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import type { Materials } from '../../../render/materials.ts';
import { CELL, WALL_T } from '../../../world/kit/types.ts';
import { cupboards, switchgearBounds } from '../../../world/kit/ep02/service/cupboards.ts';

test('the switchgear fits its collision box clear of the service route and lobby pane', () => {
  const wing = readLevel('research_wing') as LevelData;
  const glass = wing.rooms.find(r => r.id === 'W1')!.pieces.find(p => p.kit === 'wall_glass_partition')!;
  const [gx, , gz] = glass.cells?.[0] ?? glass.cell!;
  const freight = wing.doors.find(d => d.id === 'D_W6_freight')!;
  const cabinet = cupboards(new Proxy({} as Materials, {
    get: () => new THREE.MeshStandardMaterial(),
  }));
  const bounds = new THREE.Box3().setFromObject(cabinet);
  const { min, max } = switchgearBounds;
  const solid = new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));
  assert.ok(solid.expandByScalar(0.0001).containsBox(bounds), JSON.stringify(bounds));
  assert.ok(min[2] >= (gz + 0.5) * CELL, 'obscures the sightline to the fire');
  assert.ok(max[0] <= (gx - 0.5) * CELL - WALL_T, 'inside the wall');
  assert.ok(max[2] <= (freight.cell[2] + 0.5) * CELL - WALL_T, 'inside the pressure door frame');
  assert.ok(min[0] >= freight.cell[0] * CELL + 1.2, 'inside the central 2.4 m clear lane');
});
