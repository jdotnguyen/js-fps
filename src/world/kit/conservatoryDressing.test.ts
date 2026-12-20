import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { castSpec } from '../../actors/castLooks.ts';
import { loadMainCast, makeLib } from '../../actors/castModelTestKit.ts';
import { Humanoid } from '../../actors/humanoid.ts';
import { DEFAULT_MOTOR } from '../../actors/motor.ts';
import { ctx } from '../../ai/enemyTestKit.ts';
import { Rng } from '../../core/rng.ts';
import { validate } from '../../core/validate.ts';
import { readLevel } from '../../data/levels/readLevel.ts';
import { levelValidator } from '../../data/types/level.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';
import { seatSlats } from './conservatoryDressing.ts';
import { shedTools } from './conservatoryShed.ts';
import { IMPORTED_PROPS } from './importedProps.ts';
import { toWorld } from './conservatoryLayout.ts';

const kit = new KitRegistry({ glb: {} });
const generate = (id: string, jacket = false) => kit.create(id, { jacket }, new Rng('bench'), {} as Materials);
const obstacles = (id: string) => generate(id).colliders.map((box) =>
  new THREE.Box3(new THREE.Vector3(...box.min), new THREE.Vector3(...box.max)));

test('imported tools sit on the worktop and turn with their contact shadows', () => {
  const level = validate(levelValidator(kit.ids()), readLevel('stairwell'), 'stairwell');
  const room = level.rooms.find(r => r.id === 'C01_conservatory')!;
  const dome = generate('conservatory_dome');
  const shade = dome.object.getObjectByName('shed_contacts:shed_worktop_shade');
  assert.ok(shade instanceof THREE.Mesh && !shade.castShadow && !shade.material.depthWrite);
  const surface = new THREE.Box3().setFromObject(shade);
  const top = dome.colliders.find(c => c.min[0] <= surface.min.x + 1e-4 && c.max[0] >= surface.max.x - 1e-4 &&
    c.min[2] <= surface.min.z + 1e-4 && c.max[2] >= surface.max.z - 1e-4 && Math.abs(c.max[1] - surface.min.y) < 0.002);
  assert.ok(top, 'the shade sits on the solid bench');
  for (const [id, { x, z, yaw }] of Object.entries(shedTools)) {
    const prop = room.props!.find(p => p.kit === id);
    assert.ok(prop, id);
    const expected = new THREE.Vector3(...toWorld([x, top.max[1], z]));
    assert.ok(expected.distanceTo(new THREE.Vector3(...prop.pos)) < 1e-4, id + ' base matches the contact print');
    assert.equal(prop.rot, yaw, id + ' faces the same way as its shadow');
    assert.equal(prop.params?.['solid'], false, 'the worktop supplies the obstacle');
    const [width, , length] = IMPORTED_PROPS[id]!.size;
    const angle = THREE.MathUtils.degToRad(yaw);
    const grip = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle);
    assert.ok(grip.x > 0, id + ' grip points towards the aisle');
    const footprint = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(width, 0, length))
      .applyMatrix4(new THREE.Matrix4().makeRotationY(angle).setPosition(x, surface.min.y, z));
    assert.ok(surface.containsBox(footprint), id + ' clears the edge');
  }
});

test('both seat variants keep the park bench footprint and the draped coat inside its envelope', () => {
  const box = obstacles('park_bench')[0]!;
  const plain = generate('sanctuary_bench');
  const envelope = new THREE.Box3();
  for (const part of obstacles('sanctuary_bench')) envelope.union(part);
  assert.ok(box.min.distanceTo(envelope.min) < 1e-5 && box.max.distanceTo(envelope.max) < 1e-5);
  box.expandByScalar(1e-5);
  for (const jacket of [false, true]) {
    const seat = generate('sanctuary_bench', jacket);
    assert.deepEqual(seat.colliders, plain.colliders);
    for (const child of seat.object.children) {
      assert.ok(!child.userData.dynamic, 'the level can batch all clothing and castings');
      if (child instanceof THREE.Mesh && child.material.name === 'bench_contact') {
        assert.ok(child.material.transparent && !child.material.depthWrite, 'the floor shade must not cast or occlude');
        continue;
      }
      assert.ok(box.containsBox(new THREE.Box3().setFromObject(child, true)));
    }
  }
});

test('Giles settles onto a free seat facing out, with both soles on the paving', async () => {
  const level = validate(levelValidator(kit.ids()), readLevel('stairwell'), 'stairwell');
  const room = level.rooms.find(r => r.id === 'C01_conservatory')!;
  const mark = room.anchors!.find(a => a.id === 'cons_bench')!;
  const benches = room.props!.filter(p => p.kit === 'sanctuary_bench');
  const distance = (p: typeof benches[number]) => Math.hypot(mark.pos[0] - p.pos[0], mark.pos[2] - p.pos[2]);
  const bench = benches.sort((a, b) => distance(a) - distance(b))[0]!;
  assert.ok(!bench.params?.['jacket']);
  const yaw = THREE.MathUtils.degToRad(bench.rot ?? 0);
  const toBench = new THREE.Matrix4().makeRotationY(yaw).setPosition(...bench.pos).invert();
  const body = new Humanoid({ ...castSpec('giles', 'giles'), role: 'npc', pose: 'idle' },
    { ...ctx(), bodyModels: makeLib({ mechanic: await loadMainCast('mechanic') }) });
  try {
    body.group.position.fromArray(mark.pos);
    body.setHeading(THREE.MathUtils.degToRad(mark.yaw ?? 0));
    assert.ok(Math.cos(yaw - body.heading) < -0.999, 'body -Z faces bench +Z');
    const eye = body.group.position.clone().add(new THREE.Vector3(2, 1.65, -1));
    for (let i = 0; i < 60; i++) body.update(1 / 30, eye);
    body.setPose('sit_giles_bench', 0.75);
    const v = new THREE.Vector3();
    for (let frame = 0; frame < 40; frame++) {
      body.update(1 / 30, eye);
      if (frame % 3) continue;
      body.group.updateMatrixWorld(true);
      let left = Infinity, right = Infinity, seat = Infinity;
      const mid = body.group.position.clone().applyMatrix4(toBench).x;
      body.group.traverseVisible(o => {
        if (!(o instanceof THREE.SkinnedMesh)) return;
        const matrix = toBench.clone().multiply(o.matrixWorld);
        for (let i = 0; i < o.geometry.attributes.position.count; i++) {
          o.getVertexPosition(i, v).applyMatrix4(matrix);
          if (v.x < mid) left = Math.min(left, v.y);
          else right = Math.min(right, v.y);
          if (frame >= 30 && Math.abs(v.x) < 0.7 && v.z > -0.14 && v.z < 0.25) {
            for (const slat of seatSlats) {
              if (Math.abs(slat.z - v.z) < 0.036) seat = Math.min(seat, v.y - slat.y - 0.017);
            }
          }
        }
      });
      assert.ok(Math.min(left, right) > -0.025, 'boots stay above the paving while sitting down');
      if (frame >= 30) {
        assert.ok(Math.max(Math.abs(left), Math.abs(right)) < 0.01, 'both boots planted');
        assert.ok(Math.abs(seat) < 0.015, 'coveralls meet the slats');
      }
    }
  } finally {
    body.dispose();
  }
});

test('seats leave room to join Giles from the lobby walk', () => {
  const level = validate(levelValidator(kit.ids()), readLevel('stairwell'), 'stairwell');
  const room = level.rooms.find((r) => r.id === 'C01_conservatory')!;
  const mark = (id: string) => new THREE.Vector3(...room.anchors!.find((a) => a.id === id)!.pos).setY(30.8);
  const approach = mark('cons_bench_player');
  for (const prop of room.props ?? []) {
    if (prop.kit !== 'park_bench' && prop.kit !== 'sanctuary_bench') continue;
    const matrix = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(prop.rot ?? 0));
    matrix.setPosition(...prop.pos);
    const boxes = obstacles(prop.kit).map((box) => box.applyMatrix4(matrix));
    for (const anchor of ['cons_bench', 'cons_bench_player', 'cons_clearing']) {
      const to = mark(anchor);
      for (let i = 0; i <= 20; i++) {
        const at = approach.clone().lerp(to, i / 20);
        assert.ok(boxes.every((box) => box.distanceToPoint(at) > DEFAULT_MOTOR.radius), 'clear approach to ' + anchor);
      }
    }
  }
});
