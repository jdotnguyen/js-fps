import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RenderScale, ResolutionGovernor, scaleFloor, sharpenStrength } from './dynamicResolution.ts';

const TARGET = 1000 / 60;

/** Feed good frames until the scale steps up; returns the ms it took (Infinity if it never did within a minute). */
function untilUp(g: ResolutionGovernor): number {
  const from = g.scale;
  for (let t = 0; t < 60_000; t += TARGET) if (g.frame(TARGET, TARGET, true) && g.scale > from) return t;
  return Infinity;
}

/** Feed `ms` of frames of `frameMs` each; returns how many times the scale changed. */
function run(g: ResolutionGovernor, frameMs: number, ms: number, active = true): number {
  let changes = 0;
  for (let t = 0; t < ms; t += frameMs) if (g.frame(frameMs, TARGET, active)) changes++;
  return changes;
}

test('floors: High at a display ratio of 2 stops at 1.2, Medium (1.25) at 1, a 1x tier at 80%', () => {
  assert.ok(Math.abs(scaleFloor(2) * 2 - 1.2) < 1e-9);
  assert.ok(Math.abs(scaleFloor(1.25) * 1.25 - 1) < 1e-9);
  assert.equal(scaleFloor(1), 0.8);
  assert.equal(scaleFloor(0.5), 0.8);
  assert.ok(scaleFloor(1.1) * 1.1 >= 1 - 1e-9, 'never below a ratio of 1 when the tier is above 1');
});

test('missed frames step the scale down within about a second, and never below the floor', () => {
  const g = new ResolutionGovernor();
  g.setFloor(0.6);
  assert.ok(run(g, 22, 1000) >= 1, 'stepped down within a second');
  assert.ok(g.scale < 1);
  run(g, 22, 60_000);
  assert.equal(g.scale, 0.6);
});

test('a heavy window (median over 1.5x the target) steps down twice', () => {
  const g = new ResolutionGovernor();
  g.setFloor(0.5);
  run(g, 30, 500);
  assert.ok(Math.abs(g.scale - (1 - 2 / 16)) < 1e-9, `scale ${g.scale}`);
});

test('after frames meet the target for a while the scale steps back up, at most to 1', () => {
  const g = new ResolutionGovernor();
  g.setFloor(0.6);
  run(g, 22, 3000);
  run(g, TARGET, 500); // closes the window the slow frames were still in
  const took = untilUp(g);
  assert.ok(took > 1400 && took < 2600, `stepped up after about 2 s of headroom (${took.toFixed(0)} ms)`);
  run(g, TARGET, 600_000);
  assert.equal(g.scale, 1);
});

test('a step up that makes frames miss steps back and doubles the wait before the next try', () => {
  const g = new ResolutionGovernor();
  g.setFloor(0.6);
  run(g, 22, 2000);
  const wait0 = g.upWaitMs;
  assert.ok(untilUp(g) < Infinity, 'one probe up');
  const probed = g.scale;
  run(g, 22, 600); // the probe misses
  assert.ok(g.scale < probed);
  assert.equal(g.upWaitMs, wait0 * 2);
  const took = untilUp(g);
  assert.ok(took >= wait0 * 2 - 100, `the next probe waited ${took.toFixed(0)} ms`);
  run(g, 22, 600);
  for (let i = 0; i < 10; i++) {
    untilUp(g);
    run(g, 22, 600);
  }
  assert.equal(g.upWaitMs, 32000, 'the wait is capped');
});

test('hitches and inactive frames never change the scale', () => {
  const g = new ResolutionGovernor();
  g.setFloor(0.6);
  for (let i = 0; i < 300; i++) g.frame(i % 30 === 0 ? 300 : TARGET, TARGET, true);
  assert.equal(g.scale, 1, 'single 300 ms hitches are ignored');
  assert.equal(run(g, 40, 10_000, false), 0, 'paused or loading frames are ignored');
  assert.equal(g.scale, 1);
});

test('the scale changes at most once per half second of frames', () => {
  const g = new ResolutionGovernor();
  g.setFloor(0.05);
  const changes = run(g, 40, 5000);
  assert.ok(changes <= 10, `${changes} changes in 5 s`);
});

test('sharpening: none at full scale, stronger further below, capped', () => {
  assert.equal(sharpenStrength(1), 0);
  assert.ok(sharpenStrength(0.75) > sharpenStrength(0.9));
  assert.equal(sharpenStrength(0.2), 0.6);
});

test('RenderScale: pixel ratio is the tier times the scale; off or pinned overrides the governor; sharpen follows', () => {
  let ratio = 2;
  let enabled = true;
  const sizes: number[] = [];
  const sharpen: number[] = [];
  const rs = new RenderScale({
    renderer: { setPixelRatio: (r) => void (ratio = r), getPixelRatio: () => ratio },
    post: { setSize: (_w, _h, r) => void sizes.push(r), setSharpen: (s) => void sharpen.push(s) },
    tierRatio: () => 2,
    enabled: () => enabled,
    targetMs: () => TARGET,
    size: () => ({ width: 1512, height: 982 }),
  });
  rs.apply();
  assert.equal(ratio, 2);
  assert.equal(sharpen.at(-1), 0);
  for (let i = 0; i < 200; i++) rs.frame(0.03, true);
  assert.ok(ratio < 2 && ratio >= 1.2 - 1e-9, `ratio ${ratio}`);
  assert.equal(sizes.at(-1), ratio, 'the post chain follows the new ratio');
  assert.ok(sharpen.at(-1)! > 0);
  rs.pin = 0.5;
  rs.apply();
  assert.equal(ratio, 1, 'a pin from the overlay may go below the floor');
  rs.pin = null;
  enabled = false;
  rs.apply();
  assert.equal(ratio, 2, 'turned off: the tier ratio at once');
  assert.equal(sharpen.at(-1), 0);
  for (let i = 0; i < 200; i++) rs.frame(0.03, true);
  assert.equal(ratio, 2, 'off: frames never change it');
});

test('where GPU time is known and well under the target, missed frames do not cost resolution', () => {
  const g = new ResolutionGovernor();
  g.setFloor(0.6);
  for (let t = 0; t < 5000; t += 22) g.frame(22, TARGET, true, 6);
  assert.equal(g.scale, 1, 'held up by the CPU: the scale stays');
  for (let t = 0; t < 1000; t += 22) g.frame(22, TARGET, true, 20);
  assert.ok(g.scale < 1, 'held up by the GPU: the scale steps down');
  for (let t = 0; t < 30_000; t += 22) g.frame(22, TARGET, true, 6);
  assert.equal(g.scale, 1, 'once the GPU has room again, slow frames from elsewhere do not keep the scale down');
});
