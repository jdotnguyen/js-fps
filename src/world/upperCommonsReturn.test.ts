import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DEFAULT_MOTOR } from '../actors/motor.ts';
import { PLAYER_TUNING } from '../actors/player.ts';
import { Rng } from '../core/rng.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { windowBooth, windowBoothPaper } from './kit/commonsBreakfast.ts';
import { COMMONS_WINDOW } from './kit/commonsWindow.ts';
import { CELL, DECK_H, DOOR_H, PieceBuilder, WALL_T, type PieceParams, type Vec3 } from './kit/types.ts';
import { sharedPendant, UPPER_COMMONS_PIECES } from './kit/upperCommons.ts';
import { UPPER_INDUSTRY_PIECES } from './kit/upperIndustry.ts';

const plain = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
const materials = new Proxy({} as Materials, { get: () => plain });

test('the safe stair is climbable and the full width of the lower flight stays gated', () => {
  const stair = UPPER_COMMONS_PIECES.find((d) => d.id === 'upper_commons_stair')!;
  const { colliders } = stair.generate({}, new Rng(1), materials);
  const half = CELL / 2;
  const { radius, stepHeight, jumpReach } = DEFAULT_MOTOR;
  // Sweep back from the landing along the centre of the usable flight.
  let height = 0;
  for (let z = half - 0.01; z > -half; z -= 0.05) {
    const floor = colliders.filter(({ min, max }) =>
      min[0] <= -half / 2 - radius && max[0] >= -half / 2 + radius && min[2] <= z && max[2] >= z);
    const next = Math.max(...floor.map((b) => b.max[1]));
    assert.ok(Number.isFinite(next) && Math.abs(next - height) <= stepHeight, `unsafe tread at ${z}`);
    height = next;
  }
  const room = (readLevel('upper_deck') as LevelData).rooms.find((r) => r.id === 'U10')!;
  assert.ok(Math.abs(height + (room.floorY ?? 0)) <= stepHeight, 'top landing cannot reach the deck');
  for (let x = radius; x < half - WALL_T; x += radius / 2) {
    assert.ok(colliders.some(({ min, max, enabled }) =>
      enabled !== false && min[0] <= x && max[0] >= x && max[2] >= half - radius &&
      min[1] <= 0 && max[1] > jumpReach), `open well at ${x}`);
  }
});

test('the seated figure and opposite place are visible through both window frames from the scripted eye', () => {
  const { rooms } = readLevel('upper_deck') as LevelData;
  const anchors = rooms.flatMap((r) => r.anchors ?? []);
  const point = (name: string, height = 0) => {
    const anchor = anchors.find((a) => a.id === name);
    assert.ok(anchor, name);
    return new THREE.Vector3(...anchor.pos).addScaledVector(new THREE.Vector3(0, 1, 0), height);
  };

  // Build only the two reveals and the fittings over the sightline. A centre-line check against
  // the nominal aperture misses obstructions at the far edge of the deep recess.
  const parts = [COMMONS_WINDOW, sharedPendant, ...UPPER_COMMONS_PIECES];
  const scene = new THREE.Group();
  const place = (kit: string, pos: Vec3, rot = 0, params: PieceParams = {}) => {
    const def = parts.find((p) => p.id === kit);
    assert.ok(def, kit);
    const { object } = def.generate(params, new Rng(1), materials);
    object.position.set(...pos);
    object.rotation.y = THREE.MathUtils.degToRad(rot);
    object.name = kit;
    scene.add(object);
  };
  for (const room of rooms.filter((r) => r.id === 'U10' || r.id === 'U10C')) {
    for (const piece of room.pieces) {
      if (piece.kit !== 'wall_landing_window' && piece.kit !== COMMONS_WINDOW.id) continue;
      for (const [x, deck, z] of piece.cells ?? (piece.cell ? [piece.cell] : [])) {
        const offset = room.floorY ?? 0;
        place(piece.kit, [x * CELL, deck * DECK_H + offset, z * CELL], piece.rot, {
          ...piece.params, height: (room.height ?? 3.2) - offset,
        });
      }
    }
    for (const prop of room.props ?? []) {
      if (prop.kit === 'commons_booth' || prop.kit === 'commons_booth_paper') {
        const booth = new PieceBuilder();
        if (prop.kit === 'commons_booth') windowBooth(booth, materials);
        else windowBoothPaper(booth, materials);
        const { object } = booth.build();
        object.name = prop.kit;
        object.position.set(...prop.pos);
        object.rotation.y = THREE.MathUtils.degToRad(prop.rot ?? 0);
        scene.add(object);
      }
      if (['upper_landing_trim', 'upper_closed_pass', 'commons_pendant_lamp'].includes(prop.kit)) {
        place(prop.kit, prop.pos, prop.rot, prop.params);
      }
    }
  }
  scene.updateMatrixWorld(true);
  const eye = point('ud_window_view', PLAYER_TUNING.eyeHeight);
  // The head can clear the tall seat back while the shoulder disappears behind its aisle corner.
  const shoulder = point('ud_window_priya', 1.01);
  const yaw = THREE.MathUtils.degToRad(anchors.find((a) => a.id === 'ud_window_priya')!.yaw ?? 0);
  shoulder.addScaledVector(new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), 0.18);
  for (const [name, target] of [
    ['head', point('ud_window_priya', 1.2)], ['near shoulder', shoulder],
    ['opposite cushion', point('ud_window_seat_empty', 0.5)], ['focus', point('ud_window_focus')],
  ] as const) {
    const ray = new THREE.Raycaster(eye, target.clone().sub(eye).normalize(), 0, eye.distanceTo(target));
    const hits = ray.intersectObject(scene).map((hit) => hit.object.name || hit.object.parent?.name);
    assert.deepEqual([...new Set(hits)], ['landing_window_grime', 'commons_high_window_glass'], name);
  }
});

test('passage fittings preserve the minimum corridor width and both door openings', () => {
  const level = readLevel('upper_deck') as LevelData;
  const passage = level.rooms.find((r) => r.id === 'U11')!;
  const def = UPPER_INDUSTRY_PIECES.find((d) => d.id === 'upper_service_passage')!;
  const prop = passage.props!.find((p) => p.kit === def.id)!;
  const { object, colliders } = def.generate(prop.params ?? {}, new Rng(1), materials);
  const doors = level.doors.filter((d) => d.between.includes(passage.id));
  assert.equal(doors.length, 2);
  // Both doors face north. Include their travel, and the 2.4 m minimum between the two jambs.
  const clear = new THREE.Box3();
  for (const { cell: [x, deck, z] } of doors) {
    clear.expandByPoint(new THREE.Vector3(x * CELL, deck * DECK_H, z * CELL - CELL / 2));
  }
  clear.min.x -= 1.2;
  clear.max.x += 1.2;
  clear.min.y += 0.04;
  clear.max.y += DOOR_H;
  object.position.set(...prop.pos);
  object.rotation.y = THREE.MathUtils.degToRad(prop.rot ?? 0);
  object.updateMatrixWorld(true);
  for (const box of colliders) {
    const bounds = new THREE.Box3(new THREE.Vector3(...box.min), new THREE.Vector3(...box.max));
    assert.ok(!clear.intersectsBox(bounds.applyMatrix4(object.matrixWorld)), 'collider blocks the passage');
  }
  // Decorative fittings can intrude even if their collider is clear.
  object.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      assert.ok(!clear.intersectsBox(new THREE.Box3().setFromObject(node)), node.geometry.type);
    }
  });
});
