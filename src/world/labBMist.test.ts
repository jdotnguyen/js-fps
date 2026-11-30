import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';

// lab-wing "Lab B floor mist": cold mist from the start, shaped like the medical bay's, inside Lab B, never scripted.
test('lab-wing "Lab B floor mist": R04 holds R08-shaped mist from the start, inside its walls, and no sequence changes it', () => {
  // The level tests validate the file (fields and ranges); this reads only the two mist volumes.
  const { rooms } = readLevel('slice01') as LevelData;
  const room = (id: string) => rooms.find((r) => r.id === id)!;
  const lab = room('R04').fogVolume;
  const bay = room('R08').fogVolume!;
  assert.ok(lab, 'R04 has bounded floor mist');
  assert.deepEqual([lab.density, lab.heightFalloff, lab.ambient], [bay.density, bay.heightFalloff, bay.ambient]);
  assert.deepEqual([lab.min[1], lab.max[1]], [bay.min[1], bay.max[1]], 'the same shin-level height');
  // Cells 1..3 by 6..7; the gallery owns the glass, which stands 0.2 m north of the cells.
  assert.ok(lab.min[0] >= 2 && lab.max[0] <= 14 && lab.min[2] >= 21.8 && lab.max[2] <= 30, 'inside the glass and walls');
  const dir = new URL('../data/sequences/', import.meta.url);
  for (const file of readdirSync(dir)) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    assert.doesNotMatch(text, /"do":\s*"fogVolume",\s*"room":\s*"R04"/, `${file} leaves Lab B's mist alone`);
  }
});
