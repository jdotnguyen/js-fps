import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import '../../../world/headlessSlice.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../data/types/level.ts';
import { Rng } from '../../../core/rng.ts';
import { DEFAULT_MOTOR } from '../../../actors/motor.ts';
import type { Materials } from '../../../render/materials.ts';
import { at } from '../../../world/kit/geom.ts';
import { PieceBuilder, transformBox, type PieceOutput } from '../../../world/kit/types.ts';
import { KitRegistry } from '../../../world/registry.ts';
import { stockRack } from '../../../world/kit/ep02/freight/cargo.ts';
import { pieces } from '../../../world/kit/ep02/freight/campaign.ts';

const { FREIGHT_PROPS } = await import('../../../world/kit/freight.ts');
const materials = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => t[k] ??= new THREE.MeshStandardMaterial(),
}) as unknown as Materials;
const { rooms } = readLevel('research_wing') as LevelData;
const hall = rooms.find(r => r.id === 'freight_hall')!;

test('the freight approach and the turn through the service jamb fit a standing player', () => {
  const reg = new KitRegistry({ glb: {} });
  const r = DEFAULT_MOTOR.radius;
  const route = (x0: number, z0: number, x1: number, z1: number) =>
    new THREE.Box3(new THREE.Vector3(x0 - r, 0.02, z0 - r), new THREE.Vector3(x1 + r, DEFAULT_MOTOR.height, z1 + r));
  for (const room of rooms.filter(r => r.id === 'freight_entry_hall' || r.id === 'freight_exit_vestibule')) {
    const paths = room.id === 'freight_entry_hall' ? [route(70, 72, 82, 72)] : [route(70, 64, 72, 64), route(72, 62, 72, 64)];
    for (const prop of room.props!) {
      const out = reg.create(prop.kit, prop.params ?? {}, new Rng('clearance'), materials);
      const matrix = at(...prop.pos, 0, THREE.MathUtils.degToRad(prop.rot ?? 0));
      const check = (box: THREE.Box3) => assert.ok(paths.every(p => !p.intersectsBox(box)), prop.kit + ' obstructs the connector');
      for (const c of out.colliders) {
        const b = transformBox(c, matrix);
        check(new THREE.Box3(new THREE.Vector3(...b.min), new THREE.Vector3(...b.max)));
      }
      if (prop.kit === 'ep02_freight_transfer') {
        for (const mesh of out.object.children) check(new THREE.Box3().setFromObject(mesh, true).applyMatrix4(matrix));
      }
    }
  }
});

test('replacement loads fit between the posts, below the next shelf and outside the light path', () => {
  const racks = hall.props!.filter(p => p.kit === 'ep02_freight_rack');
  assert.ok(racks.length);
  for (const prop of racks) {
    const pb = new PieceBuilder();
    const beam = Number(prop.params?.['beamBay'] ?? -1);
    assert.ok(!prop.params?.['knockId'], 'falling cargo depends on the live rack’s seeded kit ID');
    stockRack(pb, 7, 1.6, Number(prop.params?.['variant']), beam);
    for (const mesh of pb.object.children) {
      const { min, max } = new THREE.Box3().setFromObject(mesh, true);
      assert.ok(min.y >= 0.229 && max.y <= 4.78 && min.z > -0.65 && max.z < 0.65);
      const bay = Math.round((min.x + max.x) / 2 / (6.76 / 3));
      const center = bay * (6.76 / 3);
      assert.ok(Math.abs(bay) <= 1 && min.x > center - 1.05 && max.x < center + 1.05);
      assert.ok([0.16, 1.38, 2.6, 3.82].some(y => min.y >= y + 0.069 && max.y < y + 1.21));
      if (min.y < 1.38) assert.notEqual(bay + 1, beam);
    }
  }
});

function emit(out: PieceOutput, event: string, payload: unknown) {
  for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
}

test('painted racks keep every seeded cargo collider, launch impulse and reset pose', () => {
  const rack = FREIGHT_PROPS.find(p => p.id === 'freight_rack')!;
  const run = (painted: boolean, id: string, fall: string) => {
    const rng = new Rng(id);
    const piece = rack.generate({ knockId: id, fall, painted }, rng, materials);
    const launches: number[][] = [];
    const bodies = piece.latchedProps!.map(({ id, object, mass, sound, localColliders, bind }) => {
      const basePos = object.position.clone();
      bind({
        basePos, baseQuat: object.quaternion.clone(), floorY: 0, baseYaw: 0,
        release(impulse, spin) { launches.push([...impulse, ...spin]); return true; },
        latchAtObject() {}, placeAtObject() {},
      });
      return { id, basePos, mass, sound, localColliders };
    });
    emit(piece, 'freight:rack_knock', { id, knocked: true });
    assert.equal(launches.length, bodies.length);
    emit(piece, 'level:reset', {});
    return { bodies, launches, reset: piece.latchedProps!.map(p => p.object.position.toArray()), next: rng.next() };
  };
  for (const prop of hall.props!.filter(p => p.params?.['knockId'])) {
    const id = String(prop.params!['knockId']), fall = String(prop.params!['fall'] ?? 'north');
    assert.deepEqual(run(true, id, fall), run(false, id, fall));
  }
});

test('dressing preserves live blockers, shelf physics and gate clearance throughout cage and hoist travel', () => {
  for (const prop of hall.props!) {
    const def = FREIGHT_PROPS.find(d => d.id === prop.kit.replace(/^ep02_/, ''));
    if (!def || !['freight_rack', 'freight_lane_cage', 'freight_hoist_container', 'freight_grille'].includes(def.id)) continue;
    const base = def.generate(prop.params ?? {}, new Rng('test'), materials);
    const fitted = prop.kit === def.id ? def : pieces.find(p => p.id === prop.kit)!;
    const study = fitted.generate(prop.params ?? {}, new Rng('test'), materials);
    assert.deepEqual(study.colliders, base.colliders);
    assert.equal(study.latchedProps?.length, base.latchedProps?.length);
    if (prop.params?.['knockId']) assert.ok(study.latchedProps?.length, 'falling cargo must use the live rack');
    if (def.id === 'freight_rack') continue;
    const event = def.id === 'freight_lane_cage' ? 'freight:lane_cage' :
      def.id === 'freight_grille' ? 'freight:grille' : 'freight:hoist';
    const blockers = [base, study].map(out => {
      const refs = out.colliders.map(() => ({ enabled: true }));
      refs.forEach((ref, i) => out.bindCollider?.(i, ref));
      emit(out, event, { smashed: true, pose: 'parked', open: true });
      return refs;
    });
    for (let i = 1; i <= 180; i++) {
      for (const out of [base, study]) out.tick?.(i / 60, 1 / 60);
      assert.deepEqual(blockers[1], blockers[0]);
      if (event === 'freight:hoist') {
        const load = study.object.getObjectByName('latches')!.parent!;
        study.object.updateMatrixWorld(true);
        const { min, max } = new THREE.Box3().setFromObject(load, true);
        assert.ok(min.y > 0 && max.y < 7.2);
        assert.ok(min.z >= -3.11 && max.z <= 3.11);
        if (!blockers[1]![0]!.enabled) assert.ok(min.y > 1.75);
      }
    }
    assert.ok(blockers[1]!.every(b => !b.enabled));
  }
});
