import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { BladeMotion, type BladeMotionInput, type LegGeometry } from './motion.ts';
import { JOINTS, type JointName } from '../skeleton.ts';
import bladePoses from '../../data/creatures/blade/poses.json' with { type: 'json' };

/**
 * The blade creature's motion without the hunting style, pinned (openspec blade-creature-aggression task 1.1, design D9).
 * The trace below was recorded from `motion.ts` before the hunting style existed: prowl, charge at 3.2 and 7.2 m/s, a stop,
 * a 90-degree turn on the spot, windups and slashes on both sides, a grab, a scream tremor and a locked pry, at the
 * `lab_creature` and `flood_elite` scales. Every frame's outputs and a checksum of every joint's added angles must match
 * to 1e-9, and every 20th frame the angles themselves. `BLADE_GOLDEN=record` rewrites the fixture (only when the default
 * motion is meant to change, which the R09/R10 sign-off forbids).
 */

const FIXTURE = new URL('./motionGolden.fixture.json', import.meta.url);
const DT = 1 / 60;
/** A leg like the creature's at the reference height (m). */
const LEG: LegGeometry = { hipY: 0.93, thigh: 0.445, shin: 0.44, ankle: 0.172 };
const STANCE = (bladePoses as { poses: Record<string, { pelvis: number[]; joints: Partial<Record<JointName, number[]>> }> }).poses['blade_stance']!;

interface Segment {
  frames: number;
  speed?: number;
  turnRate?: number;
  gaitRate?: number;
  charge?: number;
  windupSide?: 'L' | 'R' | null;
  grabbing?: boolean;
  tremor?: number;
  locked?: boolean;
  /** Fire a slash on this side at the segment's first frame. */
  slash?: 'L' | 'R';
}

const TRACE: Segment[] = [
  { frames: 60 },
  { frames: 150, speed: 1.35 },
  { frames: 120, speed: 3.2, charge: 0.3 },
  { frames: 120, speed: 7.2, charge: 1 },
  { frames: 60 },
  { frames: 60, turnRate: Math.PI / 2 },
  { frames: 30 },
  { frames: 30, charge: 1, windupSide: 'L' },
  { frames: 25, charge: 1, slash: 'L' },
  { frames: 30, charge: 1, windupSide: 'R' },
  { frames: 25, charge: 1, slash: 'R' },
  { frames: 60, charge: 1, grabbing: true },
  { frames: 30 },
  { frames: 90, tremor: 1 },
  { frames: 90, locked: true },
  { frames: 60, speed: 1.1, gaitRate: 0.6 },
  { frames: 40 },
];

interface Recorded {
  /** Per frame: contacts L, R, footfall (0/1), bob, bobX, bobZ, jaw, flare, joint checksum. */
  frames: number[][];
  /** Every 20th frame: each joint's summed XYZ addition. */
  joints: Record<string, Record<string, [number, number, number]>>;
}

const WEIGHT = new Map(JOINTS.map((j, i) => [j.name, i + 1]));

function runTrace(scale: number): Recorded {
  const motion = new BladeMotion('golden-creature', LEG, scale);
  const sums = new Map<JointName, [number, number, number]>();
  const add = (j: JointName, x: number, y: number, z: number): void => {
    const s = sums.get(j) ?? [0, 0, 0];
    s[0] += x;
    s[1] += y;
    s[2] += z;
    sums.set(j, s);
  };
  const baseX = (j: JointName): number => STANCE.joints[j]?.[0] ?? 0;
  const out: Recorded = { frames: [], joints: {} };
  let time = 0;
  let frame = 0;
  for (const seg of TRACE) {
    for (let i = 0; i < seg.frames; i++) {
      if (i === 0 && seg.slash) motion.triggerSlash(seg.slash);
      sums.clear();
      const speed = seg.speed ?? 0;
      const turn = seg.turnRate ?? 0;
      const input: BladeMotionInput = {
        dt: DT,
        time,
        speed,
        gaitRate: seg.gaitRate ?? 1,
        baseX,
        pelvisY: STANCE.pelvis[1]!,
        turnRate: turn,
        moved: { x: 0, z: -speed * DT, yaw: turn * DT },
        locked: seg.locked ?? false,
        charge: seg.charge ?? 0,
        windupSide: seg.windupSide ?? null,
        grabbing: seg.grabbing ?? false,
        tremor: seg.tremor ?? 0,
      };
      const o = motion.update(add, input);
      let check = 0;
      for (const [j, [x, y, z]] of sums) {
        const w = WEIGHT.get(j)!;
        check += w * x + w * 1.37 * y + w * 2.11 * z;
      }
      out.frames.push([o.contacts[0], o.contacts[1], o.footfall ? 1 : 0, o.bob, o.bobX, o.bobZ, o.jaw, o.flare, check]);
      if (frame % 20 === 0) {
        const dump: Record<string, [number, number, number]> = {};
        for (const [j, v] of [...sums].sort((a, b) => a[0].localeCompare(b[0]))) dump[j] = [v[0], v[1], v[2]];
        out.joints[String(frame)] = dump;
      }
      time += DT;
      frame++;
    }
  }
  return out;
}

const SCALES = { lab_creature: 1.85 / 1.78, flood_elite: 2.15 / 1.78 } as const;

if (process.env['BLADE_GOLDEN'] === 'record') {
  const rec: Record<string, Recorded> = {};
  for (const [k, s] of Object.entries(SCALES)) rec[k] = runTrace(s);
  writeFileSync(FIXTURE, `${JSON.stringify(rec)}\n`);
}

const GOLDEN = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Record<keyof typeof SCALES, Recorded>;

for (const [look, scale] of Object.entries(SCALES) as Array<[keyof typeof SCALES, number]>) {
  test(`${look}: the blade motion without the hunting style matches the recorded trace to 1e-9`, () => {
    const now = runTrace(scale);
    const want = GOLDEN[look];
    assert.equal(now.frames.length, want.frames.length);
    for (let f = 0; f < want.frames.length; f++) {
      const a = now.frames[f]!;
      const b = want.frames[f]!;
      for (let k = 0; k < b.length; k++) assert.ok(Math.abs(a[k]! - b[k]!) <= 1e-9, `frame ${f} value ${k}: ${a[k]} vs ${b[k]}`);
    }
    assert.deepEqual(Object.keys(now.joints), Object.keys(want.joints));
    for (const [f, joints] of Object.entries(want.joints)) {
      assert.deepEqual(Object.keys(now.joints[f]!), Object.keys(joints), `frame ${f}: the same joints move`);
      for (const [j, v] of Object.entries(joints)) {
        const n = now.joints[f]![j]!;
        for (let k = 0; k < 3; k++) assert.ok(Math.abs(n[k]! - v[k]!) <= 1e-9, `frame ${f} ${j}[${k}]: ${n[k]} vs ${v[k]}`);
      }
    }
  });
}
