import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { stepWaterMotion } from './waterMotion.ts';

test('only submerged debris responds to the current and displacement distinguishes sinking from floating', () => {
  const current = new Vector3(1, 0, 0);
  function drop(buoyancy: number) {
    const p = new Vector3(0, 1, 0), v = new Vector3();
    const step = () => stepWaterMotion(p, v, current, 0, 1 / 60, 0.05, buoyancy, 5);
    step();
    assert.equal(v.x, 0);
    assert.ok(v.y < 0);
    for (let i = 0; i < 300; i++) step();
    assert.ok(Math.abs(v.x - current.x) < 0.01);
    return p.y;
  }
  assert.ok(Math.abs(drop(1.4)) < 0.05);
  assert.ok(drop(0.4) < -1);
});
