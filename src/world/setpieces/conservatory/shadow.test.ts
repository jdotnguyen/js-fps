import assert from 'node:assert/strict';
import test from 'node:test';
import type { P3 } from '../../../ai/nav.ts';
import { SHADOW, ShadowPlanner, chooseShadowSpot, outsideBand, type ShadowEnv } from './shadow.ts';

// ep03-conservatory-overhaul D10, spec conservatory "Giles keeps his distance": the spot Giles picks lies in the 8-14 m
// band whenever one he can reach does, and he re-plans (at most every 1.5 s) once he or his spot has left it.

const p = (x: number, z: number): P3 => ({ x, y: 30.8, z });
const flat = (a: P3, b: P3): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Open ground: routes are straight lines, nothing blocks. */
const open: ShadowEnv = { pathLength: (a, b) => flat(a, b), blocked: () => false };

test('the chosen spot lies in the band whenever a reachable one does, even when a spot outside it is far closer', () => {
  const spots = [p(1, 0), p(5, 0), p(0, 11), p(30, 0), p(-9, -9), p(0, -20)];
  const giles = p(2, 0);
  // Stalkers all round: wherever one spot is in the band, the pick is in the band.
  for (let x = -20; x <= 20; x += 2.5) {
    for (let z = -20; z <= 20; z += 2.5) {
      const stalker = p(x, z);
      const inBand = spots.filter((s) => outsideBand(flat(s, stalker)) === 0);
      const pick = chooseShadowSpot(spots, giles, stalker, open);
      assert.ok(pick >= 0);
      if (inBand.length > 0) assert.equal(outsideBand(flat(spots[pick]!, stalker)), 0, `stalker at ${x},${z}: picked ${JSON.stringify(spots[pick])}`);
      else {
        const least = Math.min(...spots.map((s) => outsideBand(flat(s, stalker))));
        assert.equal(outsideBand(flat(spots[pick]!, stalker)), least, 'none in the band: the one nearest it');
      }
    }
  }
});

test('an unreachable spot is never picked, and a trunk between him and the Stalker wins between equal spots', () => {
  const stalker = p(0, 0);
  const a = p(11, 0);
  const b = p(-11, 0);
  const blockedB: ShadowEnv = { pathLength: (from, to) => flat(from, to), blocked: (s) => s.x < 0 };
  assert.equal(chooseShadowSpot([a, b], p(0, 11), stalker, blockedB), 1, 'the spot behind the trunk');
  const noRouteB: ShadowEnv = { pathLength: (from, to) => (to.x < 0 ? null : flat(from, to)), blocked: (s) => s.x < 0 };
  assert.equal(chooseShadowSpot([a, b], p(0, 11), stalker, noRouteB), 0, 'never one he has no route to');
  assert.equal(chooseShadowSpot([b], p(0, 11), stalker, noRouteB), -1);
});

test('he re-plans when he leaves the band, at most every 1.5 s, and holds while he is in it', () => {
  const spots = [p(10, 0), p(-10, 0), p(10, 10), p(22, 0), p(0, -30)];
  const planner = new ShadowPlanner(spots);
  let stalker = p(0, 0);
  let giles = p(0, 1);
  const first = planner.update(0.1, giles, stalker, open);
  assert.ok(first && outsideBand(flat(first, stalker)) === 0, 'the first plan runs at once and lands in the band');
  giles = { ...first };

  // In the band, nothing to do however long it is.
  for (let i = 0; i < 50; i++) assert.equal(planner.update(0.1, giles, stalker, open), null);
  const plans = planner.plans;

  // The Stalker walks up to him: he is out of the band, and re-plans within 1.5 s, then not again for 1.5 s.
  stalker = { x: giles.x + 2, y: giles.y, z: giles.z };
  let moved: P3 | null = null;
  let t = 0;
  for (; t < SHADOW.replanEvery + 0.05 && !moved; t += 0.1) moved = planner.update(0.1, giles, stalker, open);
  assert.ok(moved, 'a new spot once he left the band');
  assert.ok(t <= SHADOW.replanEvery + 0.1);
  assert.equal(outsideBand(flat(moved, stalker)), 0, 'and it is back in the band');
  assert.notDeepEqual(moved, first);
  const at = planner.plans;
  assert.ok(at > plans);
  // Still out of the band while he walks there: no plan sooner than 1.5 s after the last.
  for (let s = 0; s < SHADOW.replanEvery - 0.15; s += 0.1) planner.update(0.1, giles, stalker, open);
  assert.equal(planner.plans, at, 'never more often than every 1.5 s');
});
