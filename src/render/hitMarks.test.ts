/** Which claw mark a hit leaves, where, and for how long (player-hit-feedback D4). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HitInfo, HitKind, HitSide } from '../actors/hit.ts';
import { Rng } from '../core/rng.ts';
import { CLEAR_RADIUS, HitMarks, MARK_REACH, MARK_SLOTS, markRect, type Mark } from './hitMarks.ts';

const hit = (kind: HitKind, side: HitSide | null = null, severity = 0.6): HitInfo => ({ kind, side, severity, dir: { x: 0, y: 0 } });
const ASPECTS = [4 / 3, 16 / 10, 16 / 9, 21 / 9];

const seeded = (seed: string): HitMarks => {
  const rng = new Rng(seed);
  return new HitMarks(() => rng.range(0, 1));
};

/** How near the mark's art comes to the crosshair, in screen heights. */
function clearance(m: Mark, aspect: number): number {
  const x = (m.x - 0.5) * aspect;
  const y = m.y - 0.5;
  if (m.kind !== 'slam') return Math.hypot(x, y) - MARK_REACH[m.kind] * m.size;
  // The slam is a wide band, turned a little: the crosshair's distance from its upper edge.
  const above = -x * Math.sin(m.turn) - y * Math.cos(m.turn);
  return above - MARK_REACH.slam * m.size;
}

test('the crosshair stays clear at every shape of screen', () => {
  for (const aspect of ASPECTS) {
    const marks = seeded(`clear ${aspect}`);
    for (let i = 0; i < 300; i++) {
      const kind = (['swipe', 'bite', 'slam'] as const)[i % 3]!;
      const m = marks.add(hit(kind, i % 2 ? 'L' : 'R', 1), aspect)!;
      assert.ok(clearance(m, aspect) >= CLEAR_RADIUS - 1e-9, `${kind} at ${aspect}: ${clearance(m, aspect)}`);
    }
  }
});

test('at most three marks show, a new one replacing the oldest', () => {
  const marks = seeded('slots');
  const added: Mark[] = [];
  for (let i = 0; i < 5; i++) {
    added.push(marks.add(hit('swipe', 'R'), 16 / 9)!);
    marks.update(0.1);
    assert.ok(marks.slots.filter(Boolean).length <= MARK_SLOTS);
  }
  assert.deepEqual(new Set(marks.slots), new Set(added.slice(2)));
});

test('consecutive marks of a kind are never identical', () => {
  for (const kind of ['swipe', 'bite', 'slam'] as const) {
    const marks = new HitMarks(() => 0.5); // even with the dice stuck
    let last = marks.add(hit(kind, 'L'), 16 / 9)!;
    for (let i = 0; i < 12; i++) {
      const next = marks.add(hit(kind, 'L'), 16 / 9)!;
      assert.notDeepEqual(markRect(next), markRect(last), kind);
      last = next;
    }
  }
});

test('clearing empties every slot', () => {
  const marks = seeded('clear');
  for (let i = 0; i < 3; i++) marks.add(hit('swipe', 'L'), 16 / 9);
  marks.clear();
  assert.deepEqual(marks.slots, [null, null, null]);
});
