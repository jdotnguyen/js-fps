import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  beamProbe,
  DIM_TAU,
  FlashlightRange,
  MAX_STEP,
  NEAR_GAIN,
  NEAR_HALF,
  NEAR_MIN,
  NEAR_REF,
  nearScale,
  PROBE_INTERVAL,
  rayBodies,
} from './flashlightRange.ts';

// player-flashlight "The beam dims on close surfaces" (ep01-playthrough-audit D17).

test('near light is capped: the centre surface never gets more light than at NEAR_REF, and the scale never rises as it nears', () => {
  const cap = 1 / (NEAR_REF * NEAR_REF);
  let prev = Infinity;
  for (let d = 24; d >= NEAR_MIN - 1e-9; d -= 0.01) {
    const s = nearScale(d);
    assert.ok(s / (d * d) <= cap * (1 + 1e-9), `d ${d.toFixed(2)}: ${s / (d * d)} > ${cap}`);
    assert.ok(s <= prev + 1e-12, `d ${d.toFixed(2)}: scale rose to ${s}`);
    prev = s;
  }
  assert.ok(nearScale(0.1) <= nearScale(NEAR_MIN), 'inside NEAR_MIN the scale does not rise either');
});

test('up close the beam is half as strong again, easing back to the cap by NEAR_REF', () => {
  const k = (d: number): number => (Math.max(d, NEAR_MIN) / NEAR_REF) ** 2;
  for (const d of [NEAR_MIN, 0.9, NEAR_HALF]) assert.ok(Math.abs(nearScale(d) - k(d) * NEAR_GAIN) < 1e-12, `d ${d}`);
  assert.ok(Math.abs(nearScale(NEAR_REF - 1e-9) - 1) < 1e-6, 'continuous at NEAR_REF');
  const mid = (NEAR_HALF + NEAR_REF) / 2;
  assert.ok(nearScale(mid) > k(mid) * NEAR_GAIN && nearScale(mid) < k(mid), 'eased between');
});

test('far surfaces get the full beam', () => {
  for (const d of [NEAR_REF, NEAR_REF + 0.01, 5, 24, Infinity]) assert.equal(nearScale(d), 1, `d ${d}`);
});

test('with no hit the scale is 1', () => {
  const range = new FlashlightRange(() => null);
  for (let i = 0; i < 30; i++) range.update(1 / 60);
  assert.equal(range.scale, 1);
});

test('it probes at most once per interval', () => {
  let calls = 0;
  const range = new FlashlightRange(() => {
    calls++;
    return 1;
  });
  const frames = 600;
  for (let i = 0; i < frames; i++) range.update(1 / 144);
  const span = frames / 144;
  assert.ok(calls <= Math.ceil(span / PROBE_INTERVAL) + 1, `${calls} probes in ${span.toFixed(2)} s`);
  assert.ok(calls >= Math.floor(span / PROBE_INTERVAL) - 1, `still probes about every ${PROBE_INTERVAL} s (got ${calls})`);
});

test('no frame changes the scale by more than the smoothing allows (sweeping past a doorframe)', () => {
  // Far wall, then a doorframe at 0.5 m, then the far wall again, at 60 and 30 fps and through a hitch.
  let d: number | null = 8;
  const range = new FlashlightRange(() => d);
  range.update(1 / 60); // settles on the first lit frame
  const bound = (dt: number): number => 1 - Math.exp(-Math.min(dt, MAX_STEP) / DIM_TAU);
  let prev = range.scale;
  const run = (dt: number, frames: number): void => {
    for (let i = 0; i < frames; i++) {
      range.update(dt);
      assert.ok(Math.abs(range.scale - prev) <= bound(dt) + 1e-12, `jump ${Math.abs(range.scale - prev)} at dt ${dt}`);
      prev = range.scale;
    }
  };
  run(1 / 60, 30);
  d = 0.5;
  run(1 / 60, 30);
  assert.ok(range.scale < nearScale(0.5) + 0.02, 'it eases down to the near level');
  d = 8;
  run(1 / 30, 3);
  run(0.25, 1);
  run(1 / 60, 60);
  assert.ok(range.scale > 0.98, 'and back up to full');
  assert.ok(bound(1 / 60) < 0.25, 'a single 60 fps frame moves less than a quarter of the way');
});

test('after going dark it settles at once on the next lit frame', () => {
  let d = 0.6;
  const other = new FlashlightRange(() => d);
  other.update(1 / 60);
  assert.equal(other.scale, nearScale(0.6), 'the first lit frame is already dimmed');
  d = 4;
  other.idle();
  other.update(1 / 60);
  assert.equal(other.scale, 1);
});

test('rayBodies hits a body cylinder only between its floor and 2 m above it', () => {
  const bodies = [{ x: 0, z: -2, r: 0.3 }];
  assert.ok(Math.abs(rayBodies(0, 1.6, 0, 0, 0, -1, bodies, 0, 24)! - 1.7) < 1e-9);
  assert.equal(rayBodies(0, 2.4, 0, 0, 0, -1, bodies, 0, 24), null, 'over his head');
  assert.equal(rayBodies(0, 1.6, 0, 0, 0, 1, bodies, 0, 24), null, 'behind');
  assert.equal(rayBodies(0, 1.6, 0, 0, 0, -1, bodies, 0, 1), null, 'out of range');
  assert.equal(rayBodies(0, 1.6, -2, 0, 0, -1, bodies, 0, 24), null, 'origin inside is skipped');
});

test('beamProbe takes the nearest of walls and bodies, and looks through glass', () => {
  const beam = { position: new THREE.Vector3(0, 1.6, 0), target: { position: new THREE.Vector3(0, 1.6, -6) } };
  const wall = { minX: -5, minY: 0, minZ: -6.2, maxX: 5, maxY: 3, maxZ: -6 };
  const glass = { minX: -5, minY: 0, minZ: -1.05, maxX: 5, maxY: 3, maxZ: -1, acoustic: 'glass' };
  const boxes = [wall, glass];
  const raycast = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number) => {
    let best: { distance: number; collider: (typeof boxes)[number] } | null = null;
    for (const c of boxes) {
      // -z rays only, for this scene
      if (dz >= 0 || oz < c.maxZ) continue;
      const t = (oz - c.maxZ) / -dz;
      if (t <= max && (!best || t < best.distance)) best = { distance: t, collider: c };
    }
    void ox;
    void oy;
    void dx;
    void dy;
    return best;
  };
  let bodies: { x: number; z: number; r: number }[] = [];
  const probe = beamProbe(beam, { raycast, bodies: () => bodies, floorY: () => 0 }, 24);
  assert.ok(Math.abs(probe()! - 6) < 0.02, `through the glass to the wall (got ${probe()})`);
  bodies = [{ x: 0, z: -3, r: 0.3 }];
  assert.ok(Math.abs(probe()! - 2.7) < 1e-6, `the body is nearer (got ${probe()})`);
  beam.target.position.set(0, 1.6, 6);
  assert.equal(probe(), null, 'nothing behind');
});
