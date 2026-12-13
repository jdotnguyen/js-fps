import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { readLevel } from '../../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../../data/types/level.ts';
import type { Materials } from '../../../../render/materials.ts';
import { at } from '../../geom.ts';
import { STATION_PROPS } from '../../ep01Transit.ts';
import { transformBox, type Vec3 } from '../../types.ts';
import { TRANSIT_PROPS } from '../../transit.ts';
import { TRAIN_RIDE_HEIGHT } from '../../transitCommon.ts';

test('the platform coach fittings follow Car B and leave the door opening clear', () => {
  const room = (readLevel('research_wing') as LevelData).rooms.find(r => r.id === 'R16a')!;
  const shell = room.props!.find(p => p.params?.['carId'] === 'r16a_train')!;
  const materials = new Proxy({} as Materials, { get: () => new THREE.MeshStandardMaterial() });
  const out = TRANSIT_PROPS.find(def => def.id === shell.kit)!.generate(shell.params!, new Rng(3), materials);
  const car = out.object.getObjectByName('prop:r16a_train')!;
  const group = out.object.getObjectByName('line-01-livery')!;
  car.position.set(...shell.pos);
  car.rotation.y = THREE.MathUtils.degToRad(shell.rot!);
  assert.equal(group.parent, car);
  car.position.z -= 2;
  const mounted = group.getWorldPosition(new THREE.Vector3());
  assert.ok(mounted.distanceTo(car.position.clone().add(new THREE.Vector3(0, TRAIN_RIDE_HEIGHT, 0))) < 1e-5);
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const pos = child.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getX(i) < 1.25 || pos.getY(i) > 2.27) continue;
      assert.ok(Math.abs(pos.getZ(i)) > 1.05, 'Car B jamb encroaches on the clear opening');
    }
  }
});

test('arrival fittings leave a capsule along the handoff, return and boarding paths', () => {
  const level = readLevel('research_wing') as LevelData;
  const rooms = level.rooms.filter(r => ['R16a', 'R16b', 'R16c'].includes(r.id));
  const mats = new Proxy({} as Materials, { get: () => new THREE.MeshStandardMaterial() });
  const obstacles = rooms.flatMap(r => (r.props ?? []).flatMap(p => {
    const def = STATION_PROPS.find(d => d.id === p.kit);
    if (!def) return [];
    const out = def.generate(p.params ?? {}, new Rng(1), mats);
    const matrix = at(...p.pos, 0, THREE.MathUtils.degToRad(p.rot ?? 0));
    return out.colliders.map(b => ({ ...transformBox(b, matrix), id: p.kit }));
  }));
  assert.ok(obstacles.length, 'shared kit supplied colliders');
  const anchors = rooms.flatMap(r => r.anchors ?? []);
  const anchor = (id: string) => anchors.find(a => a.id === id)!.pos;
  function clear([x, y, z]: Vec3) {
    for (const { min, max, id } of obstacles) {
      if (max[1] <= y || min[1] >= y + 1.75) continue;
      const dx = Math.max(min[0] - x, x - max[0], 0);
      const dz = Math.max(min[2] - z, z - max[2], 0);
      assert.ok(Math.hypot(dx, dz) >= 0.35, id + ' blocks ' + [x, y, z].join(','));
    }
  }
  const paths: Vec3[][] = [
    [anchor('josh_r16c_jump'), anchor('jay_act_start'), [68, 0, 46]],
    [anchor('jay_act_start'), [69, 0, 48], [70, 0, 48]],
    [[84, 0, 42], [84, -0.6, 40], anchor('jay_ending_jump')],
    [anchor('heins_r16a_train'), anchor('heins_r16a_board')],
    ...rooms.flatMap(r => (r.walks ?? []).map(w => w.points.map(p => typeof p === 'string' ? anchor(p) : p))),
  ];
  for (const path of paths) {
    for (let i = 1; i < path.length; i++) {
      const a = new THREE.Vector3(...path[i - 1]!);
      const b = new THREE.Vector3(...path[i]!);
      const steps = Math.max(1, Math.ceil(a.distanceTo(b) / 0.05));
      for (let j = 0; j <= steps; j++) clear(a.clone().lerp(b, j / steps).toArray());
    }
  }
  for (const a of anchors) if (a.pos[1] <= 0) clear(a.pos);
  for (const p of rooms.flatMap(r => r.props ?? [])) if (p.kit === 'document') clear(p.pos);
});
