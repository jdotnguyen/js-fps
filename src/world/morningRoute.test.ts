import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { DEFAULT_MOTOR, moveBody } from '../actors/motor.ts';
import { loadLevel } from './headlessSlice.ts';
import { liftArrival } from './kit/conservatory.ts';

type Feet = readonly [number, number, number];

test('the player clears both stacked stair thresholds, both flights and the working lift with no jump', () => {
  const { level, doors } = loadLevel('mina_morning');
  try {
    const walk = (from: Feet, path: Feet[]) => {
      const [x, y, z] = from;
      const s = { x, y, z, vy: 0, grounded: true };
      for (const [tx, ty, tz] of path) {
        for (let step = 0; step < 300; step++) {
          const dx = tx - s.x, dz = tz - s.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.03) break;
          moveBody(s, 0.05 * dx / d, 0.05 * dz / d, 1 / 60, DEFAULT_MOTOR, level.collision);
        }
        assert.ok(Math.hypot(tx - s.x, ty - s.y, tz - s.z) < 0.08, JSON.stringify({ s, target: [tx, ty, tz] }));
      }
    };
    for (const id of ['D_R14b_MSTAFF', 'D_MSTAFF_U06', 'D_MCAR']) {
      const door = doors.find(d => d.data.id === id)!;
      assert.equal(door.collider.enabled, true, id);
      door.collider.enabled = false;
    }
    const lower: Feet = [48, 0, 8], upper: Feet = [44, 4, 12];
    const stair: Feet[] = [[48, 0, 11], [48.9, 0, 12], [48.9, 2, 19.3], [47.1, 2, 19.3], [47.1, 4, 12]];
    walk(level.source.playerStart.pos, [
      [37.33, 0, 12.48], [35.5, 0, 12.48], [35.5, 0, 8], [39, 0, 8], [39, 0, 5.5], [48, 0, 5.5], lower,
    ]);
    walk(lower, [...stair, upper]);
    walk(upper, [...stair.reverse(), lower]);
    walk(upper, [[44, 4, 0], [56, 4, 0], [56, 4, 12], [60, 4, 12]]);
    walk([80, 4, 45], [[80, 4, 52]]);
    // Both passengers can enter side by side without the landing bench
    // covering the left half of the open door.
    for (const x of [79.58, 80.42]) walk([x, 4, 48], [[x, 4, 52]]);
    walk(level.source.checkpoints.find(c => c.id === 'cp_mina_garden')!.pos, [[-4, 32, -12.4], [-4, 30.8, -18.6]]);
    walk([4, 32, -67], [[4, 32, -72], [-8, 32, -72]]);
    const doorway = () => level.collision.query(-4.1, -11.25, -3.9, -11.05, [])
      .some(box => box.min[1] < 33 && box.max[1] > 33);
    const eye = new Vector3(-4, 33.6, -12);
    level.update(0, 0.1, eye, false);
    assert.equal(doorway(), false, 'the car stays open until the passengers clear the ramp');
    eye.set(-4, 32.5, -19);
    const car = liftArrival(level.group)!;
    car.passenger = new Vector3(-4, 32, -10);
    level.update(.1, .1, eye, false);
    assert.equal(doorway(), false, 'the second passenger has not cleared the sill');
    car.passenger.set(-4, 32, -14);
    for (let i = 2; i <= 13; i++) level.update(i / 10, 0.1, eye, false);
    assert.equal(car.closed, true);
    assert.equal(doorway(), true, 'the bag is no longer accessible');
    level.resetToData();
    assert.equal(car.closed, false);
    assert.equal(car.passenger, null);
    assert.equal(doorway(), false, 'restoring the garden checkpoint allows another exit');
  } finally {
    level.dispose();
  }
});
