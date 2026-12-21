import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { DEFAULT_MOTOR, moveBody } from '../actors/motor.ts';
import { loadLevel } from './headlessSlice.ts';
import { ROAD } from './kit/ep04/road.ts';
import type { Vec3 } from './kit/types.ts';

test('the apartment, balcony and street are accessible without jumping once the doors are released', () => {
  const { level, events } = loadLevel('josh_evening');
  try {
    const [x, y, z] = level.source.playerStart.pos;
    const feet = { x, y, z, vy: 0, grounded: true };
    const eye = new Vector3();
    const walk = (...path: Vec3[]) => {
      for (const [tx, ty, tz] of path) {
        for (let step = 0; step < 360; step++) {
          const dx = tx - feet.x,
            dz = tz - feet.z;
          const distance = Math.hypot(dx, dz);
          if (distance < 0.03) break;
          moveBody(feet, (0.05 * dx) / distance, (0.05 * dz) / distance, 1 / 60, DEFAULT_MOTOR, level.collision);
        }
        assert.ok(Math.hypot(tx - feet.x, ty - feet.y, tz - feet.z) < 0.08, JSON.stringify({ feet, target: [tx, ty, tz] }));
      }
    };
    const gate = (z: number) =>
      level.collision
        .query(-0.1, z - 0.04, 0.1, z + 0.04, [])
        .some((box) => box.min[1] < 1.2 && box.max[1] > 1.2 && box.min[2] < z && box.max[2] > z);
    assert.ok(gate(6));
    events.emit('road:state', { flags: { road_door: true, road_balcony: true }, time: 1 });
    assert.ok(!gate(6));
    walk(
      [-2, 0, -0.51],
      [-5, 0, -0.51],
      ROAD.tape,
      [-7.6, 0, -4.1],
      ROAD.tape,
      [-5.43, 0, 1.75],
      ROAD.seat,
      [-4.68, 0, 3.23],
      [-4, 0, 4],
      [0, 0, 4],
      [3.4, 0, 4],
      [4, 0, 2],
      [4, 0, 0],
      [4, 0, 2],
      [3.4, 0, 4],
      [0, 0, 4],
      [0, 0, 7],
      [0, -4, 15],
      [0, -8, 23],
      [0, -12, 31],
    );
    level.update(0, 0.3, eye.set(0, -10.38, 31), false);
    walk([0, -12, 35.42], ROAD.carStep, [0, -12, 35.42]);
    // Until Nick drives away, turning back on any flight must still work.
    walk([0, -12, 31], [0, -8, 23], [0, -4, 15], [0, 0, 7], [0, 0, 4]);
    events.emit('road:state', { flags: {}, time: 2 });
    assert.ok(gate(6));
  } finally {
    level.dispose();
  }
});
