import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simulateFight, type FightFigures } from './bladeTestKit.ts';

/**
 * The R06 and R11 fights against the blade creature, simulated at fixed seeds (openspec rig-necromorph, tasks 1.2, 6.1, 6.2).
 * `fightBaseline.json` holds the figures from before the creature's hit shapes changed; task 6.2 compares against it.
 * Print the current figures with BLADE_FIGHTS=print.
 */

const SEEDS = ['a', 'b', 'c'] as const;
const BASELINE = JSON.parse(readFileSync(new URL('./fightBaseline.json', import.meta.url), 'utf8')) as Record<'r06' | 'r11', Record<string, FightFigures>>;

for (const fight of ['r06', 'r11'] as const) {
  test(`${fight} fight: the same seed gives the same figures twice`, async () => {
    const a = await simulateFight(fight, 'a');
    const b = await simulateFight(fight, 'a');
    assert.deepEqual(a, b);
  });

  test(`${fight} fight: resolves on every seed and meets its pre-profile duration limits`, async () => {
    const now: Record<string, FightFigures> = {};
    for (const seed of SEEDS) now[seed] = await simulateFight(fight, seed);
    if (process.env['BLADE_FIGHTS'] === 'print') console.log(`[blade] ${fight}`, JSON.stringify(now));
    for (const seed of SEEDS) {
      assert.ok(BASELINE[fight][seed], `baseline for ${fight} ${seed}`);
      assert.equal(now[seed]!.resolved, true, `${fight} seed ${seed} must resolve`);
      assert.ok(now[seed]!.shotsToSever !== null, `${fight} seed ${seed} severs a limb`);
    }
    const avg = (r: Record<string, FightFigures>): number => SEEDS.reduce((s, k) => s + r[k]!.seconds, 0) / SEEDS.length;
    const baseMean = avg(BASELINE[fight]);
    const nowMean = avg(now);
    const ratio = nowMean / baseMean;
    assert.ok(ratio <= 1.25, `${fight} mean duration ${nowMean.toFixed(2)} s exceeds 125% of baseline ${baseMean.toFixed(2)} s`);
    // R06 can resolve faster now that Jay's pistol deals full chest damage. R11 retains its armor.
    if (fight === 'r11') {
      assert.ok(ratio >= 0.75, `${fight} mean duration ${nowMean.toFixed(2)} s fell below 75% of baseline ${baseMean.toFixed(2)} s`);
    }
  });
}
