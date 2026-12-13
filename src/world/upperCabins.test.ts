import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { at } from './kit/geom.ts';
import { CELL, DECK_H, DOOR_H, DOOR_W, transformBox } from './kit/types.ts';
import { UPPER_RESIDENTIAL_PIECES, residentialFixtures } from './kit/upperResidential.ts';

test('residential furniture clears both jambs and the first stride inside every cabin and washroom door', () => {
  const level = readLevel('upper_deck') as LevelData;
  // Generate only local prop geometry, without textures, the level renderer or a navmesh.
  const plain = new THREE.MeshStandardMaterial();
  const materials = new Proxy({} as Materials, { get: () => plain });
  for (const id of ['U07', 'U08', 'U09', 'U20']) {
    const room = level.rooms.find((r) => r.id === id)!;
    const approaches = level.doors.filter((d) => d.between.includes(id)).map((door) => {
      const [x, y, z] = door.cell;
      const frame = at(x * CELL, y * DECK_H, z * CELL, 0, THREE.MathUtils.degToRad(door.rot));
      frame.multiply(at(0, 0, -CELL / 2));
      return { id: door.id, inverse: frame.invert() };
    });
    assert.ok(approaches.length, id);
    for (const prop of room.props ?? []) {
      const piece = UPPER_RESIDENTIAL_PIECES.find((p) => p.id === prop.kit);
      if (!piece) continue;
      const built = piece.generate(prop.params ?? {}, new Rng(prop.kit), materials);
      const pose = at(...prop.pos, 0, THREE.MathUtils.degToRad(prop.rot ?? 0));
      const checkClear = () => {
        built.object.updateMatrixWorld(true);
        for (const door of approaches) {
          const matrix = door.inverse.clone().multiply(pose);
          const check = ({ min, max }: THREE.Box3) => {
            if (max.y <= 0.1 || min.y >= DOOR_H || min.z >= 1.2 || max.z <= -1.2) return;
            assert.ok(
              max.x <= -DOOR_W / 2 || min.x >= DOOR_W / 2,
              `${prop.kit} blocks ${door.id} at ${min.toArray()} to ${max.toArray()}`,
            );
          };
          for (const box of built.colliders) {
            const { min, max } = transformBox(box, matrix);
            check(new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)));
          }
          // Non-solid decoration must also clear the opening. Test each mesh separately
          // so the gap between the jambs is not counted as part of the surround.
          built.object.traverse((child) => {
            if (!(child instanceof THREE.Mesh)) return;
            const geometry = child.geometry as THREE.BufferGeometry;
            geometry.computeBoundingBox();
            if (geometry.boundingBox) check(geometry.boundingBox.clone().applyMatrix4(matrix.clone().multiply(child.matrixWorld)));
          });
        }
      };
      checkClear();
      // The controller snaps moving targets when restoring a checkpoint.
      for (const fixture of residentialFixtures(built.object)) {
        const start = fixture.node.position.clone();
        for (const value of [0, 0.5, 1]) {
          fixture.apply(value, true);
          checkClear();
        }
        fixture.apply(fixture.initial, true);
        assert.ok(fixture.node.position.distanceTo(start) < 1e-6, fixture.id);
        assert.equal(fixture.value(), fixture.initial, fixture.id);
      }
    }
  }
});
