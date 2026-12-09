import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLOOD, BLOOD_GLSL, BLOOD_HEX, REDUCED, luminance } from './bloodPalette.ts';
import type { BloodName } from './bloodPalette.ts';

// The blood palette (visceral-gore-overhaul D9, spec combat-gore "One blood palette"): bounds, not the chosen values.

const NAMES = Object.keys(BLOOD_HEX) as BloodName[];

test('every blood colour is dark: relative luminance between 0.004 and 0.03', () => {
  for (const n of NAMES) {
    const l = luminance(BLOOD[n]);
    assert.ok(l >= 0.004 && l <= 0.03, `${n} luminance ${l.toFixed(4)}`);
  }
});

test('red is the largest channel and no colour is black, so blood still reads red under a white light', () => {
  for (const n of NAMES) {
    const c = BLOOD[n];
    assert.ok(c.r > c.g && c.r > c.b, `${n} red largest`);
    assert.ok(c.r > 0.01, `${n} is not black`);
  }
});

test('wet blood keeps blue at or above green and at most half of red (crimson, not orange)', () => {
  for (const n of ['FRESH', 'DEEP', 'MEAT', 'MIST'] as const) {
    const c = BLOOD[n];
    assert.ok(c.b >= c.g, `${n} blue >= green`);
    assert.ok(c.b <= c.r / 2, `${n} blue <= half red`);
  }
});

test('dried blood is a brown: blue no longer above green', () => {
  const c = BLOOD.DRIED;
  assert.ok(c.b <= c.g);
  assert.ok(luminance(c) < luminance(BLOOD.FRESH) + 0.01);
});

test('reduced gore greys are red-free', () => {
  for (const c of Object.values(REDUCED)) {
    assert.ok(Math.abs(c.r - c.g) < 1e-6 && Math.abs(c.g - c.b) < 1e-6);
  }
});

test('GLSL literals are the linear colours', () => {
  for (const n of NAMES) {
    const m = /^vec3\(([\d.]+), ([\d.]+), ([\d.]+)\)$/.exec(BLOOD_GLSL[n]);
    assert.ok(m, `${n} literal ${BLOOD_GLSL[n]}`);
    assert.ok(Math.abs(Number(m[1]) - BLOOD[n].r) < 1e-5);
    assert.ok(Math.abs(Number(m[3]) - BLOOD[n].b) < 1e-5);
  }
});

test('no blood vec3 is hand-typed in the files that draw blood', () => {
  // A blood-looking literal: red well above green and blue, in the dark range blood lives in. Fat, bone and skin are not.
  const files = [
    './bodyMaterial.ts',
    './gore.ts',
    './bloodDecals.ts',
    '../render/viewmodel/glbWeapons.ts',
    '../render/post.ts',
  ];
  const lit = /vec3\(\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\s*\)/g;
  for (const f of files) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    for (const m of src.matchAll(lit)) {
      const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const bloody = r > 0.02 && r < 0.5 && g < r * 0.45 && b < r * 0.45;
      assert.ok(!bloody, `${f} has a hand-typed blood colour ${m[0]}`);
    }
  }
});
