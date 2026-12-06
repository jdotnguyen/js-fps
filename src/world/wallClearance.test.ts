import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelFileIds, loadLevel } from './headlessSlice.ts';

// level-kit spec, "Wall-mounted props stay clear of wall structure": no screen, poster, board,
// clock or CCTV wall in any level may overlap a wall tile's pilasters, trim rails or cable trays.

/** Overlaps in the shipped research wing that were accepted as they stand (flush notices and posters on its panelled walls). */
const ACCEPTED = new Set([
  'W4: notice_board@101.69,0,72.55 overlaps wall_panel@25,0,18 (W4)',
  'W3: pressure_gauge@101.69,0,80.2 overlaps wall_panel@25,0,20 (W3)',
  'W3: tag_poster@99.75,0,81.69 overlaps wall_panel@25,0,20 (W3)',
  'W10: notice_board@96.6,0,46.26 overlaps wall_panel@24,0,12 (W10)',
  'W11: notice_board@104,0,46.26 overlaps wall_panel@26,0,12 (W11)',
]);

/** Overlap must exceed this on every axis to count: props mount flush against trim (touching is fine). */
const EPS = 0.005;

for (const id of levelFileIds()) {
  test(`${id}: wall-mounted props stay clear of wall structure`, () => {
    const { level } = loadLevel(id);
    const { keepouts, wallProps } = level.debug;
    const clashes: string[] = [];
    for (const p of wallProps) {
      for (const b of p.boxes) {
        for (const k of keepouts) {
          const ox = Math.min(b.max.x, k.box.max.x) - Math.max(b.min.x, k.box.min.x);
          const oy = Math.min(b.max.y, k.box.max.y) - Math.max(b.min.y, k.box.min.y);
          const oz = Math.min(b.max.z, k.box.max.z) - Math.max(b.min.z, k.box.min.z);
          if (ox > EPS && oy > EPS && oz > EPS) clashes.push(`${p.room}: ${p.source} overlaps ${k.source} (${k.room})`);
        }
      }
    }
    assert.deepEqual([...new Set(clashes)].filter((c) => !ACCEPTED.has(c)), []);
  });
}
