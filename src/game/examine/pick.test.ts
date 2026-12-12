import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PICK_REACH, pickNearest, screenDistance, type PickHit, type PickPoint } from './pick.ts';

// openspec examine-objects D4: targeting magnetism toward the nearest actable part in view within PICK_REACH.

const ASPECT = 16 / 9;
/** Screen-height fractions from the centre (y up) to NDC. */
const ndc = (cx: number, cy: number): { x: number; y: number } => ({ x: (cx * 2) / ASPECT, y: cy * 2 });

interface Disc {
  part: string;
  cx: number;
  cy: number;
  r: number;
  facing?: boolean;
}
/** Discs drawn nearest first: a ray meets the first disc it falls in. */
const scene = (...discs: Disc[]) => (x: number, y: number): PickHit | null => {
  for (const d of discs) {
    if (Math.hypot((x * ASPECT) / 2 - d.cx, y / 2 - d.cy) <= d.r) return { part: d.part, facing: d.facing ?? true };
  }
  return null;
};
const at = (part: string, cx: number, cy: number): PickPoint => ({ part, ...ndc(cx, cy) });
const any = (): boolean => true;
const only = (part: string) => (p: string): boolean => p === part;

test('a part under the exact centre that can act is the target, however many are near', () => {
  const cast = scene({ part: 'stud', cx: 0, cy: 0, r: 0.004 }, { part: 'dial', cx: 0.01, cy: 0, r: 0.01 });
  assert.equal(pickNearest({ cast, points: [at('dial', 0.01, 0)], actable: any, aspect: ASPECT }), 'stud');
});

test('an actable part in view at 14% of the screen height is picked; at 16% it is not, and the centre hit stands', () => {
  for (const [cx, cy] of [[0.14, 0], [-0.14, 0], [0, 0.14], [0, -0.14], [0.099, 0.099]] as const) {
    const cast = scene({ part: 'stud', cx, cy, r: 0.006 }, { part: 'body', cx: 0, cy: 0, r: 0.3 });
    assert.equal(pickNearest({ cast, points: [at('stud', cx, cy)], actable: only('stud'), aspect: ASPECT }), 'stud', `at ${cx},${cy}`);
  }
  const cast = scene({ part: 'stud', cx: 0.16, cy: 0, r: 0.006 }, { part: 'body', cx: 0, cy: 0, r: 0.3 });
  assert.equal(pickNearest({ cast, points: [at('stud', 0.16, 0)], actable: only('stud'), aspect: ASPECT }), 'body');
  assert.equal(pickNearest({ cast: scene({ part: 'stud', cx: 0.16, cy: 0, r: 0.006 }), points: [at('stud', 0.16, 0)], actable: any, aspect: ASPECT }), null);
});

test('a part hidden behind the object is not picked', () => {
  // The stud is on the far side: a ray toward it meets the body first.
  const cast = scene({ part: 'body', cx: 0, cy: 0, r: 0.3 }, { part: 'stud', cx: 0.05, cy: 0, r: 0.006 });
  assert.equal(pickNearest({ cast, points: [at('stud', 0.05, 0)], actable: only('stud'), aspect: ASPECT }), 'body');
});

test('a part struck on a face turned away from the eye is not picked', () => {
  const cast = scene({ part: 'stud', cx: 0.05, cy: 0, r: 0.006, facing: false }, { part: 'body', cx: 0, cy: 0, r: 0.3 });
  assert.equal(pickNearest({ cast, points: [at('stud', 0.05, 0)], actable: only('stud'), aspect: ASPECT }), 'body');
});

test('the nearest of several actable parts wins, by its nearest point', () => {
  const cast = scene({ part: 'near', cx: 0.06, cy: 0, r: 0.02 }, { part: 'far', cx: -0.09, cy: 0, r: 0.004 });
  const points = [at('far', -0.09, 0), at('near', 0.08, 0), at('near', 0.045, 0)];
  assert.equal(pickNearest({ cast, points, actable: any, aspect: ASPECT }), 'near');
});

test('a part that cannot act is never picked by the reach, and is still what the centre hit', () => {
  const cast = scene({ part: 'shackle', cx: 0, cy: 0, r: 0.004 }, { part: 'dial', cx: 0.05, cy: 0, r: 0.006 });
  const points = [at('shackle', 0, 0), at('dial', 0.05, 0)];
  assert.equal(pickNearest({ cast, points, actable: only('dial'), aspect: ASPECT }), 'dial');
  assert.equal(pickNearest({ cast, points, actable: () => false, aspect: ASPECT }), 'shackle');
});

test('the reach is measured in screen heights whatever the aspect', () => {
  for (const aspect of [1, 16 / 9, 21 / 9]) {
    assert.ok(Math.abs(screenDistance((PICK_REACH * 2) / aspect, 0, aspect) - PICK_REACH) < 1e-12);
    assert.ok(Math.abs(screenDistance(0, PICK_REACH * 2, aspect) - PICK_REACH) < 1e-12);
  }
});
