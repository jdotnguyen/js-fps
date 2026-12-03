import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { JOINTS } from '../skeleton.ts';
import { creatureBody, stepBody } from './bladeTestKit.ts';

/**
 * The R09/R10 creature's whole body, pinned (openspec blade-creature-aggression design D9): a `flood_elite` body, built as
 * the NPC director builds it, stands, prowls, charges, stops and pries, and every 10th frame its joints' rotations and its
 * feet must match what was recorded before the hunting style existed (within 1e-6 rad). This covers the animator's creature
 * path as well as `BladeMotion`. `BLADE_GOLDEN=record` rewrites the fixture.
 */

const FIXTURE = new URL('./bodyGolden.fixture.json', import.meta.url);

async function trace(): Promise<number[][]> {
  const h = await creatureBody('flood_elite');
  const bones = JOINTS.map((j) => h.group.getObjectByName(j.name)!);
  const out: number[][] = [];
  let frame = 0;
  const record = (): void => {
    if (frame++ % 10 !== 0) return;
    const row: number[] = [];
    for (const b of bones) row.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    row.push(h.group.position.x, h.group.position.z);
    out.push(row);
  };
  stepBody(h, 60, { near: true, each: record });
  stepBody(h, 120, { speed: 1.35, near: true, each: record });
  stepBody(h, 120, { speed: 3.2, near: true, each: record });
  stepBody(h, 90, { near: true, each: record });
  h.setPose('pry_reach', 0.3);
  stepBody(h, 60, { near: true, each: record });
  h.setPose('pry_wrench', 0.3);
  stepBody(h, 60, { near: true, each: record });
  h.dispose();
  return out;
}

if (process.env['BLADE_GOLDEN'] === 'record') writeFileSync(FIXTURE, `${JSON.stringify(await trace())}\n`);
const GOLDEN = JSON.parse(readFileSync(FIXTURE, 'utf8')) as number[][];

test('flood_elite body: stance, prowl, charge, stop and pry match the recorded trace', async () => {
  const now = await trace();
  assert.equal(now.length, GOLDEN.length);
  for (let f = 0; f < GOLDEN.length; f++) {
    for (let k = 0; k < GOLDEN[f]!.length; k++) {
      assert.ok(Math.abs(now[f]![k]! - GOLDEN[f]![k]!) <= 1e-6, `sample ${f} value ${k} (${JOINTS[Math.floor(k / 4)]?.name ?? 'position'}): ${now[f]![k]} vs ${GOLDEN[f]![k]}`);
    }
  }
});
