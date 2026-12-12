import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PICK_TOLERANCE, pickOffsets, pickWithTolerance } from './pick.ts';

// openspec examine-objects task 5.4 follow-up: a small screen-space tolerance around the centre ray.

const ASPECT = 16 / 9;
/** A disc target at `(cx, cy)` in screen-height fractions from the centre (y up), radius `r`, ahead of whatever `behind` is. */
const disc = (part: string, cx: number, cy: number, r: number) => (x: number, y: number): string | null => {
  const dx = (x * ASPECT) / 2 - cx;
  const dy = y / 2 - cy;
  return Math.hypot(dx, dy) <= r ? part : null;
};
const first = (...casts: Array<(x: number, y: number) => string | null>) => (x: number, y: number): string | null => {
  for (const c of casts) {
    const p = c(x, y);
    if (p !== null) return p;
  }
  return null;
};
const any = (): boolean => true;

test('a part under the exact centre that can act is the target, however many are near', () => {
  const cast = first(disc('stud', 0, 0, 0.004), disc('dial', 0.01, 0, 0.01));
  assert.equal(pickWithTolerance({ cast, actable: any, aspect: ASPECT }), 'stud');
});

test('an actable part just off the centre is picked, in any direction, when nothing at the centre can act', () => {
  for (const [cx, cy] of [[0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02], [0.015, 0.015]] as const) {
    const cast = first(disc('stud', cx, cy, 0.006), disc('body', 0, 0, 0.2));
    assert.equal(pickWithTolerance({ cast, actable: (p) => p === 'stud', aspect: ASPECT }), 'stud', `at ${cx},${cy}`);
  }
});

test('a part farther than the tolerance is not picked, and the centre hit stands', () => {
  const far = PICK_TOLERANCE * 2;
  const cast = first(disc('stud', far, 0, 0.004), disc('body', 0, 0, 0.2));
  assert.equal(pickWithTolerance({ cast, actable: (p) => p === 'stud', aspect: ASPECT }), 'body');
  assert.equal(pickWithTolerance({ cast: disc('stud', far, 0, 0.004), actable: any, aspect: ASPECT }), null);
});

test('the nearer of two actable parts wins', () => {
  const cast = first(disc('near', 0.011, 0, 0.004), disc('far', -0.027, 0, 0.004));
  assert.equal(pickWithTolerance({ cast, actable: any, aspect: ASPECT }), 'near');
});

test('a part that cannot act is never picked by the tolerance, and is still what the centre hit', () => {
  const cast = first(disc('shackle', 0, 0, 0.004), disc('dial', 0.02, 0, 0.006));
  assert.equal(pickWithTolerance({ cast, actable: (p) => p === 'dial', aspect: ASPECT }), 'dial');
  assert.equal(pickWithTolerance({ cast: disc('shackle', 0, 0, 0.004), actable: () => false, aspect: ASPECT }), 'shackle');
});

test('the offsets reach the tolerance and no further, measured in screen heights whatever the aspect', () => {
  for (const aspect of [1, 16 / 9, 21 / 9]) {
    const ds = pickOffsets(aspect).map((o) => Math.hypot((o.x * aspect) / 2, o.y / 2));
    assert.ok(Math.max(...ds) <= PICK_TOLERANCE + 1e-9);
    assert.ok(Math.max(...ds) > PICK_TOLERANCE - 1e-9);
    assert.deepEqual(pickOffsets(aspect).map((o) => o.distance), [...pickOffsets(aspect).map((o) => o.distance)].sort((a, b) => a - b), 'nearest ring first');
  }
});
