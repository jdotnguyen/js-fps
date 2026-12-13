import * as THREE from 'three';
import { Rng } from '../../../core/rng.ts';
import wing from '../../../data/episodes/ep02/levels/research_wing/research_wing.level.ts';
import { resolveDoorSign } from '../../../data/doorSigns.ts';
import type { DoorState } from '../../../data/types/level.ts';
import type { Materials } from '../../../render/materials.ts';
import { variedSurface } from '../../../render/surfaceVariation.ts';
import { CollisionWorld } from '../../../world/collision.ts';
import { KitRegistry } from '../../../world/registry.ts';
import { at } from '../../../world/kit/geom.ts';
import { buildDoor } from '../../../world/kit/doors.ts';
import { colliderAo } from '../../../world/kit/colliderAo.ts';
import { AoMergeBuilder } from '../../../world/kit/merge.ts';
import { transformBox, type BoxSpec, type PieceOutput, type Vec3 } from '../../../world/kit/types.ts';
import { switchgearBounds } from '../../../world/kit/ep02/service/cupboards.ts';
import { dressing } from '../../../world/kit/ep02/service/dressing.ts';
import { lighting } from './lighting.ts';

export type Phase = 'normal' | 'service' | 'release' | 'jay';

const room = (id: string) => wing.rooms.find(r => r.id === id)!;
const post = room('W7');
export const heins = post.anchors!.find(a => a.id === 'heins_comms')!;
const pivot = ([x, y, z]: Vec3, degrees = 0) => at(x * 4, y * 4, z * 4, 0, THREE.MathUtils.degToRad(degrees));

export function assemble(scene: THREE.Scene, m: Materials) {
  const registry = new KitRegistry({ glb: {} });
  const solids = new CollisionWorld();
  const blocks: BoxSpec[] = [];
  const ticks: NonNullable<PieceOutput['tick']>[] = [];
  const merge = new AoMergeBuilder();
  const fire = new THREE.Group();
  scene.add(fire);
  function block(box: BoxSpec) {
    blocks.push(box);
    solids.add(box, 'study');
  }
  function add(object: THREE.Object3D) {
    object.traverseVisible(child => {
      if (child instanceof THREE.Mesh) merge.addMesh(child);
    });
  }
  function place(piece: PieceOutput, matrix: THREE.Matrix4, burning = false) {
    const { object, tick } = piece;
    object.applyMatrix4(matrix);
    for (const b of piece.colliders) block(transformBox(b, matrix));
    if (tick) ticks.push(tick);
    if (burning) fire.add(object);
    else if (tick || piece.listeners) scene.add(object);
    else add(object);
  }

  // Use the actual neighbouring layouts and kit, including W1's single sealed partition.
  for (const r of [post, room('W0'), room('W1'), room('freight_exit_vestibule')]) {
    const area = r.palette ?? 'dock';
    for (const piece of r.pieces) {
      for (const cell of piece.cells ?? (piece.cell ? [piece.cell] : [])) {
        place(registry.create(piece.kit, { area, height: r.height ?? 3.2, ...piece.params },
          new Rng(r.id + piece.kit + cell.join()), m), pivot(cell, piece.rot));
      }
    }
    for (const p of r.props ?? []) {
      if (p.shownWhen === 'act_jay' || p.kit === 'invisible_wall' || p.kit === 'blood_decal') continue;
      if (p.shownWhen && p.shownWhen !== 'wing_fire') continue;
      const params = { area, ceiling: (r.height ?? 3.2) - p.pos[1], ...p.params };
      if (p.kit === 'door_sign') Object.assign(params, resolveDoorSign(wing, r.id, p.params?.door));
      place(registry.create(p.kit, params, new Rng(p.kit + p.pos.join()), m),
        at(...p.pos, 0, THREE.MathUtils.degToRad(p.rot ?? 0)), p.shownWhen === 'wing_fire');
    }
  }
  add(dressing(m));
  block({ min: [70, 0, 54], max: [70.43, 3.2, 62] });
  block(switchgearBounds);
  block({ min: [73.75, 0, 54], max: [74, 3.2, 62] });
  const panel = registry.create('service_panel', { area: 'dock', warped: false }, new Rng('W6 panel'), m);
  place(panel, at(70.37, 0, 55.2, 0, -Math.PI / 2));
  const sign = room('W6').props!.find(p => p.kit === 'door_sign' && p.params?.door === 'D_W6_freight')!;
  place(registry.create(sign.kit, { ...sign.params, ...resolveDoorSign(wing, 'W6', sign.params?.door) },
    new Rng('W6 return'), m), at(...sign.pos, 0, THREE.MathUtils.degToRad(sign.rot ?? 0)));

  const doors = new Map<string, ReturnType<typeof door>>();
  function door(id: string) {
    const data = wing.doors.find(d => d.id === id)!;
    let state: DoorState = 'locked';
    const h = Math.max(...data.between.map(name => room(name).height ?? 3.2));
    const visual = buildDoor(data.kit, h, () => state, new Rng(id), m, { front: 'dock', back: 'dock' });
    const matrix = pivot(data.cell, data.rot);
    const closed = transformBox(visual.closedBox, matrix);
    const frame = visual.frame.object;
    frame.applyMatrix4(matrix);
    add(frame);
    for (const b of visual.frame.colliders) block(transformBox(b, matrix));
    visual.leaves.applyMatrix4(matrix);
    scene.add(visual.leaves);
    let fraction = 0;
    return {
      closed,
      get open() { return fraction; },
      set(next: DoorState, dt: number) {
        state = next;
        const target = state === 'open' ? 1 : state === 'jammed' ? 0.7 : 0;
        fraction = THREE.MathUtils.clamp(target, fraction - dt / visual.travelTime, fraction + dt / visual.travelTime);
        visual.setOpen(fraction);
      },
      tick: visual.tick,
    };
  }
  for (const id of ['D_W0_W6', 'D_W6_freight', 'D_W6_W7', 'D_W7_perim', 'D_W0_W1', 'D_W1_W2', 'D_R16c_W0']) {
    doors.set(id, door(id));
  }
  const comms = doors.get('D_W6_W7')!;
  const decon = doors.get('D_W0_W6')!;
  const shadow = colliderAo(solids);
  const shell = merge.build('Service', (p, n) => 0.22 + 0.78 * shadow(p, n));
  shell.traverse(child => {
    if (!(child instanceof THREE.Mesh) || child.material.transparent) return;
    child.castShadow = child.receiveShadow = true;
    const mat = child.material;
    if (mat instanceof THREE.MeshStandardMaterial && mat.map?.wrapS === THREE.RepeatWrapping && mat.normalMap) {
      child.material = variedSurface(mat);
    }
  });
  scene.add(shell);

  const lamps = lighting(scene, m, registry);
  let away = 0;
  let opened = false;
  function update(phase: Phase, eye: THREE.Vector3, t: number, dt: number, reset: boolean) {
    const normal = phase === 'normal';
    const jay = phase === 'jay';
    const distance = Math.hypot(eye.x - 70, eye.z - 52);
    if (reset) { opened = false; away = 0; }
    if (distance < 2.6) opened = true;
    away = distance > 3.6 && comms.open === 1 ? away + dt : 0;
    if (away > 5) opened = false;
    const step = reset ? 2 : dt;
    comms.set(opened || normal || jay ? 'open' : 'closed', step);
    decon.set(phase === 'service' ? 'locked' : 'open', step);
    doors.get('D_W6_freight')!.set(normal ? 'open' : 'locked', step);
    doors.get('D_R16c_W0')!.set(normal ? 'open' : 'jammed', step);
    doors.get('D_W0_W1')!.set(normal || jay ? 'open' : 'sealed', step);
    fire.visible = !normal && !jay;
    const now = performance.now() / 1000;
    for (const d of doors.values()) d.tick(now);
    for (const tick of ticks) tick(now, dt, eye);
    lamps(phase, t, comms.open);
  }

  function clear(x: number, z: number, radius: number) {
    // End caps are beyond the two review thresholds. No campaign travel or save state here.
    if (x < 63 || x > 73.55 || z < 46.65 || z > 61.42) return false;
    const hit = ({ min, max }: BoxSpec) => max[1] > 0.15 && min[1] < 1.8 &&
      x > min[0] - radius && x < max[0] + radius && z > min[2] - radius && z < max[2] + radius;
    if (x < 70 && z < 50) return false;
    return !(comms.open < 0.93 && hit(comms.closed)) && !(decon.open < 0.93 && hit(decon.closed)) && !blocks.some(hit);
  }
  return { solids, update, clear, doors };
}
