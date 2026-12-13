import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { readLevel } from '../../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../../data/types/level.ts';
import type { Materials } from '../../../../render/materials.ts';
import { at } from '../../geom.ts';
import { withVertexColors } from '../../merge.ts';
import { transformBox, type Vec3 } from '../../types.ts';
import { pieces } from './campaign.ts';
import { TRAIN_RIDE_HEIGHT } from '../../transitCommon.ts';

test('the platform coach fittings follow Car B and leave the door opening clear', () => {
  const room = (readLevel('research_wing') as LevelData).rooms.find(r => r.id === 'R16a')!;
  const shell = room.props!.find(p => p.params?.['carId'] === 'r16a_train')!;
  const trim = room.props!.find(p => p.kit === 'ep02_car_b_fairing')!;
  assert.deepEqual(trim.pos, shell.pos);
  assert.equal(trim.rot, shell.rot);
  const out = pieces.find(def => def.id === trim.kit)!.generate({}, new Rng(3), {} as Materials);
  const group = out.object.children.find(c => c.userData.dynamic)!;
  const world = new THREE.Group(), car = new THREE.Group();
  car.userData.propId = shell.params!['carId'];
  car.position.set(...shell.pos);
  car.rotation.y = THREE.MathUtils.degToRad(shell.rot!);
  world.add(car, group);
  out.tick!(0, 0);
  assert.equal(group.parent, car);
  car.position.z -= 2;
  out.tick!(0.1, 0.1);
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

test('the terminal stays dark through Josh restore until the track switchboard comes back for Jay', () => {
  const mats = new Proxy({} as Materials, { get: () => new THREE.MeshStandardMaterial() });
  for (const def of pieces) {
    const out = def.generate({}, new Rng(2), mats);
    const lamps = new Map<THREE.MeshStandardMaterial, number>();
    out.object.traverse(obj => {
      if (!(obj instanceof THREE.Mesh) || !(obj.material instanceof THREE.MeshStandardMaterial)) return;
      const mat = obj.material;
      if (!mat.emissive.getHex()) return;
      const merged = withVertexColors(mat);
      if (merged instanceof THREE.MeshStandardMaterial) lamps.set(merged, mat.emissiveIntensity);
    });
    for (const [event, payload, lit] of [
      ['wing:no_light', {}, false],
      ['wing:jay_state', {}, false],
      ['switchboard:state', { id: 'w12_track_terminal', state: 'ready' }, def.id !== 'ep02_car_b_fairing'],
      ['transit:train_aux_lights', { carId: 'r16a_train', on: true }, true],
      ['transit:train_aux_lights', { carId: 'r16a_train', on: false }, true],
      ['wing:no_light', {}, false],
      ['switchboard:state', { id: 'w12_track_terminal', state: 'solved' }, true],
      ['wing:no_light', {}, false],
      ['level:reset', {}, true],
    ] as const) {
      for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
      for (const [mat, on] of lamps) assert.equal(mat.emissiveIntensity, lit ? on : 0, def.id);
    }
  }
});

test('restoring the hall circuit cannot relight the shared finishes in Dispatch', () => {
  const mats = new Proxy({} as Materials, { get: () => new THREE.MeshStandardMaterial() });
  const rooms = ['ep02_south_arcade', 'ep02_signal_office'].map(id => {
    const out = pieces.find(p => p.id === id)!.generate({}, new Rng(2), mats);
    const lamps = new Set<THREE.MeshStandardMaterial>();
    out.object.traverse(obj => {
      if (!(obj instanceof THREE.Mesh) || !(obj.material instanceof THREE.MeshStandardMaterial)) return;
      if (!obj.material.emissive.getHex() || !obj.material.emissiveIntensity) return;
      lamps.add(obj.material);
      const merged = withVertexColors(obj.material);
      if (merged instanceof THREE.MeshStandardMaterial) lamps.add(merged);
    });
    assert.ok(lamps.size);
    return { lamps, out };
  });
  for (const event of ['wing:no_light', 'wing:arrivals_open', 'level:reset']) {
    for (const { out } of rooms) for (const l of out.listeners ?? []) if (l.event === event) l.fn({});
    for (const [i, { lamps }] of rooms.entries()) {
      for (const mat of lamps) assert.equal(mat.emissiveIntensity > 0, event === 'level:reset' || (i === 0 && event === 'wing:arrivals_open'), event);
    }
  }
});

test('the dock light ids address the correct cabin, platform and beacon fixtures', async () => {
  await import('../../../headlessSlice.ts');
  const { KitRegistry } = await import('../../../registry.ts');
  const registry = new KitRegistry({ glb: {} });
  const room = (readLevel('research_wing') as LevelData).rooms.find(r => r.id === 'R16a')!;
  const mats = new Proxy({} as Materials, { get: () => new THREE.MeshStandardMaterial() });
  const rng = new Rng(3);
  const slots = room.pieces.flatMap(p => (p.cells ?? (p.cell ? [p.cell] : [])).flatMap(() =>
    registry.create(p.kit, p.params ?? {}, rng, mats).lightSlots.map(s => ({ kit: p.kit, kind: s.kind, z: 0 }))));
  for (const p of room.props ?? []) {
    const matrix = at(...p.pos, 0, THREE.MathUtils.degToRad(p.rot ?? 0));
    for (const s of registry.create(p.kit, p.params ?? {}, rng, mats).lightSlots) {
      slots.push({ kit: p.kit, kind: s.kind, z: new THREE.Vector3(...s.pos).applyMatrix4(matrix).z });
    }
  }
  const claimed = new Set<number>();
  for (const light of room.lights ?? []) {
    assert.equal(typeof light.slot, 'number');
    const index = Number(light.slot);
    assert.ok(!claimed.has(index), light.id);
    claimed.add(index);
    const slot = slots[index];
    assert.ok(slot, light.id);
    const id = light.id ?? '';
    if (id.includes('train_')) {
      assert.equal(slot.kit, 'transit_train_shell', id);
      assert.equal(slot.kind, id.includes('cabin') ? 'ceiling' : 'wall', id);
    } else if (id.includes('beacon')) {
      assert.equal(slot.kit, 'transit_rotating_beacon', id);
      assert.equal(slot.kind, 'emergency', id);
    } else assert.match(slot.kit, /^ceiling/, id);
    if (id.endsWith('_n')) assert.ok(slot.z < 35, id);
    if (id.endsWith('_s')) assert.ok(slot.z > 35, id);
  }
});

test('arrival fittings leave a capsule along the handoff, return and boarding paths', () => {
  const level = readLevel('research_wing') as LevelData;
  const rooms = level.rooms.filter(r => ['R16a', 'R16b', 'R16c'].includes(r.id));
  const mats = new Proxy({} as Materials, { get: () => new THREE.MeshStandardMaterial() });
  const obstacles = rooms.flatMap(r => (r.props ?? []).flatMap(p => {
    const def = pieces.find(d => d.id === p.kit);
    if (!def) return [];
    const out = def.generate(p.params ?? {}, new Rng(1), mats);
    // Inserting a light before a beacon or cabin light shifts the slot numbers.
    assert.equal(out.lightSlots.length, 0, p.kit);
    const matrix = at(...p.pos, 0, THREE.MathUtils.degToRad(p.rot ?? 0));
    return out.colliders.map(b => ({ ...transformBox(b, matrix), id: p.kit }));
  }));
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
