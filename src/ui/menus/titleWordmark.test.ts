import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutWord } from '../../render/logo.ts';
import { planFault, REDUCED_TEAR_DX } from './titleWordmark.ts';

/** Deterministic pseudo-random source for repeatable fault plans. */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

test('layoutWord rejects letters with no glyph', () => {
  assert.throws(() => layoutWord('TAX'), /no glyph for 'X'/);
});

test('reduced flashing never plans a signal loss and keeps tears small and rare', () => {
  const rand = seeded(11);
  let now = 0;
  for (let i = 0; i < 500; i++) {
    const { fault, next } = planFault(now, true, rand);
    assert.notEqual(fault.kind, 'loss');
    assert.ok(fault.bands.length <= 1);
    for (const b of fault.bands) assert.ok(Math.abs(b.dx) <= REDUCED_TEAR_DX);
    assert.ok(next - fault.end >= 5000, 'at least 5 s between faults');
    now = next;
  }
});
