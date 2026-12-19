import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { canWalk } from './kesslerWalk.ts';

function walk(mess: boolean, from: [number, number], to: [number, number]) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const steps = Math.ceil(20 * Math.hypot(dx, dz));
  for (let i = 0; i <= steps; i++) {
    const x = from[0] + dx * i / steps;
    const z = from[1] + dz * i / steps;
    assert.ok(canWalk(mess, x, z), `blocked at ${x}, ${z}`);
  }
}

test('Car B opens onto a continuous route to the register and exit', () => {
  walk(false, [-3.55, 3.5], [0, 3.5]);
  walk(false, [0, 3.5], [0, -9.2]);
  walk(false, [0, -4.58], [1.27, -4.58]);
});

test('the track edge is closed on both sides of the train doorway', () => {
  for (const z of [-8, 0, 2.7, 4.3, 8]) assert.equal(canWalk(false, -2, z), false);
  assert.equal(canWalk(false, -5, 3.5), false);
});

test('the mess hall aisle connects the entrance, cake, tape and serving hatch', () => {
  walk(true, [-0.52, 5.25], [0, 3.63]);
  walk(true, [0, 3.63], [-1.8, 3.63]);
  walk(true, [0, 3.63], [1.56, 2.52]);
  walk(true, [0, 3.63], [0, -4.9]);
});
