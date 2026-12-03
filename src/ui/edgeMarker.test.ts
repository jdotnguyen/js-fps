import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeArrow, EDGE_INSETS, pointOnScreen, stackIndices, tetherVisible } from './edgeMarker.ts';

test('a point inside the limits and in front is on screen; behind or outside is not', () => {
  assert.equal(pointOnScreen({ x: 0.2, y: -0.3, z: 0.5 }), true);
  assert.equal(pointOnScreen({ x: 0.99, y: 0, z: 0.5 }), false);
  assert.equal(pointOnScreen({ x: 0, y: 0, z: 1.4 }), false);
  assert.equal(tetherVisible(true, true), true);
  assert.equal(tetherVisible(true, false), false);
  assert.equal(tetherVisible(false, true), false);
});

test('off to the right: right edge, pointing right, level with the target', () => {
  const a = edgeArrow({ x: 1.6, y: 0, z: 0.5 }, false);
  assert.equal(a.edge, 'right');
  assert.ok(Math.abs(a.angle) < 1e-9);
  assert.ok(Math.abs(a.left - (1 - EDGE_INSETS.right)) < 1e-9);
  assert.ok(Math.abs(a.top - 0.5) < 1e-9);
});

test('off to the left: left edge, pointing left', () => {
  const a = edgeArrow({ x: -2, y: 0.2, z: 0.5 }, false);
  assert.equal(a.edge, 'left');
  assert.ok(Math.abs(a.angle) > Math.PI / 2);
  assert.ok(Math.abs(a.left - EDGE_INSETS.left) < 1e-9);
});

test('far above clamps to the top edge below the compass inset', () => {
  const a = edgeArrow({ x: 0, y: 3, z: 0.5 }, false);
  assert.equal(a.edge, 'top');
  assert.ok(Math.abs(a.top - EDGE_INSETS.top) < 1e-9);
});

test('straight behind goes to the bottom edge, on the side given', () => {
  const r = edgeArrow({ x: 0, y: 0, z: 1.2 }, true, 1);
  const l = edgeArrow({ x: 0, y: 0, z: 1.2 }, true, -1);
  assert.equal(r.edge, 'bottom');
  assert.equal(l.edge, 'bottom');
  assert.ok(r.left > 0.5 && l.left < 0.5);
  assert.ok(Math.abs(r.top - (1 - EDGE_INSETS.bottom)) < 1e-9);
});

test('behind and to the left: mirrored projection is un-mirrored, so the arrow is on the left half', () => {
  // A point behind-left projects with a positive x (mirrored); negating puts it back on the left.
  const a = edgeArrow({ x: 0.8, y: 0, z: 1.2 }, true, -1);
  assert.ok(a.left < 0.5);
  assert.equal(a.edge, 'bottom');
});

test('arrows within 12 degrees on one edge stack; others do not', () => {
  const d = (n: number): number => (n * Math.PI) / 180;
  assert.deepEqual(
    stackIndices([
      { edge: 'right', angle: d(0) },
      { edge: 'right', angle: d(8) },
      { edge: 'right', angle: d(40) },
      { edge: 'left', angle: d(2) },
      { edge: 'right', angle: d(4) },
    ]),
    [0, 1, 0, 0, 2],
  );
});
