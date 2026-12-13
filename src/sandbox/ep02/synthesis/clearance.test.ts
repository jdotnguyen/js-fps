import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import '../../../world/headlessSlice.ts';
import { DEFAULT_MOTOR } from '../../../actors/motor.ts';
import { HIDE_DURATION, hideView } from '../../../world/setpieces/synthesisHide.ts';
import { Rng } from '../../../core/rng.ts';
import { readLevel } from '../../../data/levels/readLevel.ts';
import type { LevelData, PropData } from '../../../data/types/level.ts';
import type { Materials } from '../../../render/materials.ts';
import { transformBox, type BoxSpec } from '../../../world/kit/types.ts';

const { lab, neil, entrance } = await import('../../../data/episodes/ep02/studies/synthesis/room.ts');
const { KitRegistry } = await import('../../../world/registry.ts');
const { buildDoor } = await import('../../../world/kit/doors.ts');
const { at } = await import('../../../world/kit/geom.ts');

const wing = readLevel('research_wing') as LevelData;
const campaign = wing.rooms.find(room => room.id === 'W3')!;

test('the lab study keeps the live machine and its story gates', () => {
  const synth = lab.find(p => p.kit === 'chem_synthesizer')!;
  const original = campaign.props!.find(p => p.kit === synth.kit)!;
  assert.deepEqual(synth.pos, original.pos);
  assert.equal(synth.rot, original.rot);
  for (const field of ['id', 'readyFlag', 'doneFlag']) assert.equal(synth.params![field], original.params![field]);
});

test('the lab study keeps the sealed window and both swept paths clear', () => {
  checkRoutes(lab, neil, true);
});

test('the connected lab leaves Neil a return path and the player a clear approach to BS-03', () => {
  function point(id: string): [number, number] {
    const [x, , z] = campaign.anchors!.find(a => a.id === id)!.pos;
    return [x, z];
  }
  checkRoutes(campaign.props!, {
    bench: point('w3_scientist'), greet: point('neil_greet'), machine: point('neil_synth'),
  }, false);
});

type Stops = Record<keyof typeof neil, readonly [number, number]>;

function checkRoutes(props: PropData[], stops: Stops, study: boolean) {
  const registry = new KitRegistry({ glb: {} });
  const m = new Proxy({} as Record<string, THREE.MeshStandardMaterial>, {
    get: (t, k: string) => t[k] ??= new THREE.MeshStandardMaterial({ map: new THREE.Texture() }),
  }) as unknown as Materials;
  const rng = new Rng('synthesis');
  const solids: BoxSpec[] = [];
  const workSpots: THREE.Vector3[] = [];
  for (const { kit, params, pos, rot } of [...props, entrance]) {
    const part = kit === entrance.kit ? buildDoor('glass_slide', 3.6, () => 'open', rng, m).frame
      : registry.create(kit, params ?? {}, rng, m);
    const transform = at(...pos, 0, THREE.MathUtils.degToRad(rot ?? 0));
    for (const box of part.colliders) solids.push(transformBox(box, transform));
    for (const spot of part.spots ?? []) {
      if (spot.kind === 'work_bench') workSpots.push(new THREE.Vector3(...spot.pos).applyMatrix4(transform));
    }
  }
  // The meeting's return walk uses the anchor, but his initial working pose
  // snaps to a kit spot. They must agree when changing bench depth or layout.
  assert.ok(workSpots.some(p => Math.hypot(p.x - stops.bench[0], p.z - stops.bench[1]) < 0.01),
    'Neil returns to a different place from his work pose');
  // In the campaign the sealed pane belongs to the room layout.
  if (study) assert.equal(solids.filter(b => b.acoustic === 'sealed').length, 1);
  function sweep(path: readonly (readonly [number, number])[], radius: number) {
    for (let j = 1; j < path.length; j++) {
      const [x, z] = path[j - 1]!;
      const [u, v] = path[j]!;
      const steps = Math.ceil(Math.hypot(u - x, v - z) / 0.02);
      for (let i = 0; i <= steps; i++) {
        const px = x + (u - x) * i / steps, pz = z + (v - z) * i / steps;
        const hit = solids.find(({ min, max }) => max[1] > 0.14 && min[1] < 1.8 &&
          px > min[0] - radius && px < max[0] + radius && pz > min[2] - radius && pz < max[2] + radius);
        assert.ok(!hit, 'Blocked at ' + [px, pz] + ' by ' + JSON.stringify(hit));
      }
    }
  }
  sweep([stops.bench, stops.greet, stops.machine, stops.bench], DEFAULT_MOTOR.radius);
  const [x, , z] = campaign.anchors!.find(a => a.id === 'josh_synth')!.pos;
  const aisle: [number, number][] = study ? [[93, 77.6]] : [[93, 76.7], [97, 76.7]];
  sweep([[88, 76], [91, 76], ...aisle, [x, z]], 0.6);
  if (!study) {
    const [startX, , startZ] = campaign.anchors!.find(a => a.id === 'josh_lab_jump')!.pos;
    sweep([[startX, startZ], ...aisle, [x, z]], 0.6);
    const [cx, , cz] = campaign.anchors!.find(a => a.id === 'wing_tank_cover')!.pos;
    sweep([[startX, startZ], [92, cz], [cx, cz]], DEFAULT_MOTOR.radius);
    sweep(Array.from({ length: Math.ceil(HIDE_DURATION * 25) + 1 }, (_, i) => {
      const { at } = hideView(i / 25);
      return [at.x, at.z] as const;
    }), DEFAULT_MOTOR.radius);
  }
}
