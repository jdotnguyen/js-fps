import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BladeSteps, BLADE_STRIDE } from './bladeSteps.ts';

const elements = new Array<number>(16).fill(0);
const body = { alive: true, performancePlaying: false, group: { visible: true, parent: null, type: 'Scene', matrixWorld: { elements } } };
const ear = { x: 0, y: 0, z: 0 };

test('a walking blade creature steps once per stride; standing or being placed is silent', () => {
  let n = 0;
  const steps = new BladeSteps(() => n++);
  for (let i = 0; i <= 40; i++) {
    elements[12] = i * 0.1; // 4 m walked
    steps.update(1 / 30, [body], ear);
  }
  assert.ok(Math.abs(n - 4 / BLADE_STRIDE) <= 1, `${n} steps`);
  const walked = n;
  steps.update(1 / 30, [body], ear);
  elements[12] = 20;
  steps.update(1 / 30, [body], ear);
  assert.equal(n, walked);
});
