/** The camera flinch and aim punch of a hit (player-hit-feedback D2). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HitInfo, HitKind, HitSide } from './hit.ts';
import { HitFlinch } from './hitFlinch.ts';

const DEG = Math.PI / 180;
const DT = 1 / 60;

const hit = (kind: HitKind, severity: number, side: HitSide | null = null): HitInfo => ({ kind, severity, side, dir: { x: 0, y: 0 } });

interface Trace {
  peak: { pitch: number; yaw: number; roll: number; push: number; dip: number; aimYaw: number; aimPitch: number };
  /** Signed values at their furthest. */
  far: { pitch: number; yaw: number; roll: number; push: number; aimYaw: number };
  aim: { yaw: number; pitch: number };
  flinch: HitFlinch;
}

/** Step one hit for `seconds`, moving an aim the way the player does. */
function play(info: HitInfo, opts: { seconds?: number; reduced?: boolean; dt?: number } = {}): Trace {
  const flinch = new HitFlinch();
  const dt = opts.dt ?? DT;
  const out: Trace = {
    peak: { pitch: 0, yaw: 0, roll: 0, push: 0, dip: 0, aimYaw: 0, aimPitch: 0 },
    far: { pitch: 0, yaw: 0, roll: 0, push: 0, aimYaw: 0 },
    aim: { yaw: 0, pitch: 0 },
    flinch,
  };
  flinch.hit(info, opts.reduced ?? false);
  for (let t = 0; t < (opts.seconds ?? 0.4) - 1e-9; t += dt) {
    flinch.update(dt);
    const s = flinch.aimStep();
    out.aim.yaw += s.yaw;
    out.aim.pitch += s.pitch;
    flinch.aimMoved(s.yaw, s.pitch);
    const v = flinch.view;
    for (const k of ['pitch', 'yaw', 'roll', 'push', 'dip'] as const) out.peak[k] = Math.max(out.peak[k], Math.abs(v[k]));
    for (const k of ['pitch', 'yaw', 'roll', 'push'] as const) if (Math.abs(v[k]) > Math.abs(out.far[k])) out.far[k] = v[k];
    if (Math.abs(out.aim.yaw) > Math.abs(out.far.aimYaw)) out.far.aimYaw = out.aim.yaw;
    out.peak.aimYaw = Math.max(out.peak.aimYaw, Math.abs(out.aim.yaw));
    out.peak.aimPitch = Math.max(out.peak.aimPitch, Math.abs(out.aim.pitch));
  }
  return out;
}

test('the view settles within 0.4 s and the aim comes back, at 30 or 144 frames a second', () => {
  for (const dt of [1 / 30, 1 / 144]) {
    for (const kind of ['swipe', 'bite', 'slam', 'grab', 'generic'] as const) {
      const t = play(hit(kind, 1, 'L'), { seconds: 0.4, dt });
      const v = t.flinch.view;
      for (const k of ['pitch', 'yaw', 'roll'] as const) assert.ok(Math.abs(v[k]) < 0.25 * DEG, `${kind} ${k} ${v[k] / DEG}`);
      assert.ok(Math.abs(v.push) < 0.005 && Math.abs(v.dip) < 0.008, kind);
      assert.ok(Math.hypot(t.aim.yaw, t.aim.pitch) < 0.3 * DEG, `${kind} aim ${Math.hypot(t.aim.yaw, t.aim.pitch) / DEG}`);
    }
  }
  const settled = play(hit('swipe', 1, 'R'), { seconds: 2 });
  assert.ok(Math.abs(settled.aim.yaw) < 1e-9 && Math.abs(settled.aim.pitch) < 1e-9, 'nothing is left over');
});

test('aim that was held back is not taken off again', () => {
  const f = new HitFlinch();
  f.hit(hit('generic', 1), false); // up, against a pitch limit that takes none of it
  let moved = 0;
  for (let i = 0; i < 120; i++) {
    f.update(DT);
    const step = f.aimStep();
    const applied = Math.min(0, step.pitch);
    moved += applied;
    f.aimMoved(0, applied);
  }
  assert.ok(Math.abs(moved) < 1e-9, `pushed down by ${moved / DEG} deg`);
});

test('no time passes, nothing moves; reset clears it', () => {
  const { flinch } = play(hit('swipe', 1, 'L'), { seconds: 0.05 });
  const held = { ...flinch.view };
  flinch.update(0);
  assert.deepEqual({ ...flinch.view }, held);
  flinch.reset();
  assert.deepEqual({ ...flinch.view }, { pitch: 0, yaw: 0, roll: 0, push: 0, dip: 0 });
  assert.deepEqual(flinch.aimStep(), { yaw: 0, pitch: 0 });
});

test('a startle jolts the view back and up, never moves the aim, and settles within 0.5 s', () => {
  const run = (reduced: boolean) => {
    const f = new HitFlinch();
    f.startle(reduced);
    let pitch = 0;
    let push = 0;
    let aim = 0;
    for (let t = 0; t < 0.5; t += DT) {
      f.update(DT);
      const s = f.aimStep();
      aim += Math.abs(s.yaw) + Math.abs(s.pitch);
      pitch = Math.max(pitch, f.view.pitch);
      push = Math.min(push, f.view.push);
    }
    return { f, pitch, push, aim };
  };
  const full = run(false);
  assert.ok(full.pitch > 3 * DEG, 'the view pitches up');
  assert.ok(full.push < -0.03, 'and pushes back');
  assert.equal(full.aim, 0, 'the aim never moves');
  assert.ok(Math.abs(full.f.view.pitch) < 0.2 * DEG && Math.abs(full.f.view.push) < 0.005, 'settled within 0.5 s');
  const less = run(true);
  assert.ok(less.pitch <= full.pitch * 0.3 + 1e-6 && less.push >= full.push * 0.3 - 1e-6, 'reduced motion gives the REDUCED share');
});

test('a rumble shakes the view within its size, never moves the aim, dies in its time, and is none with reduced motion', () => {
  const run = (reduced: boolean) => {
    const f = new HitFlinch();
    f.rumble(1 * DEG, 0.45, reduced);
    let peak = 0;
    let aim = 0;
    for (let t = 0; t < 0.5; t += DT) {
      f.update(DT);
      const s = f.aimStep();
      aim += Math.abs(s.yaw) + Math.abs(s.pitch);
      peak = Math.max(peak, Math.abs(f.view.pitch), Math.abs(f.view.yaw), Math.abs(f.view.roll));
    }
    return { f, peak, aim };
  };
  const full = run(false);
  assert.ok(full.peak > 0.2 * DEG && full.peak <= 1 * DEG + 1e-9, `shakes within its size (${full.peak / DEG} deg)`);
  assert.equal(full.aim, 0, 'the aim never moves');
  assert.ok(Math.abs(full.f.view.pitch) + Math.abs(full.f.view.yaw) + Math.abs(full.f.view.roll) < 1e-9, 'gone once its time is up');
  assert.equal(run(true).peak, 0, 'none with reduced motion');
});
