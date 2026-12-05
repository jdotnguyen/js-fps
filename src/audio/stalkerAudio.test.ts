import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { samples as creatureSamples } from './sounds/creatures.ts';
import {
  STALKER_ALERT_SOUND,
  STALKER_IDLE_SOUND,
  stalkerCoverSound,
  stalkerCueSound,
  stalkerTouchdownSound,
  type StalkerCover,
  type StalkerSoundId,
  type StalkerSurface,
} from './stalkerAudio.ts';
import type { HybridMode, StalkerCue } from '../actors/creature/hybridGait.ts';

// openspec stalker-audio: surface-aware lookup and disk presence of all 15 Stalker ElevenLabs sound IDs (the alert shriek
// from stalker-weight-and-clearance D9).

const PUBLIC = fileURLToPath(new URL('../../public', import.meta.url));

test('every Stalker floor, cover, cue, and idle lookup maps to a registered sample with files on disk', () => {
  const seen = new Set<StalkerSoundId>([STALKER_IDLE_SOUND, STALKER_ALERT_SOUND]);
  const surfaces: StalkerSurface[] = ['plate', 'grate', 'concrete'];
  const modes: HybridMode[] = ['prowl', 'bound', 'coil', 'settling'];
  for (const s of surfaces) {
    for (const m of modes) {
      seen.add(stalkerTouchdownSound(m, 'foot', s));
      seen.add(stalkerTouchdownSound(m, 'hand', s));
    }
  }
  const covers: StalkerCover[] = ['metalRack', 'metalScrape', 'woodCrate'];
  for (const c of covers) seen.add(stalkerCoverSound(c));
  const cues: StalkerCue[] = ['coil', 'bound', 'sweep', 'armSwing'];
  for (const cue of cues) seen.add(stalkerCueSound(cue));

  assert.equal(seen.size, 15, `expected all 15 Stalker sound IDs, got ${seen.size}`);

  let totalFiles = 0;
  for (const id of seen) {
    const entry = (creatureSamples as Record<string, string | readonly string[]>)[id];
    assert.ok(entry, `missing registered sample for ${id}`);
    const list = typeof entry === 'string' ? [entry] : [...entry];
    assert.ok(list.length >= 1, `no files for ${id}`);
    for (const rel of list) {
      const full = join(PUBLIC, rel);
      assert.ok(existsSync(full), `missing generated MP3 on disk: ${rel}`);
      assert.ok(statSync(full).size > 1000, `suspiciously small MP3: ${rel}`);
      totalFiles++;
    }
  }
  assert.equal(totalFiles, 48, `expected 48 Stalker MP3 files, got ${totalFiles}`);
});

test('surface routing distinguishes prowl vs bound, metal vs concrete vs grate, and hand slams', () => {
  assert.equal(stalkerTouchdownSound('prowl', 'foot', 'plate'), 'stalkerStepProwlMetal');
  assert.equal(stalkerTouchdownSound('bound', 'foot', 'plate'), 'stalkerStepBoundMetal');
  assert.equal(stalkerTouchdownSound('prowl', 'foot', 'grate'), 'stalkerStepGrate');
  assert.equal(stalkerTouchdownSound('bound', 'foot', 'grate'), 'stalkerStepGrate');
  assert.equal(stalkerTouchdownSound('prowl', 'foot', 'concrete'), 'stalkerStepProwlConcrete');
  assert.equal(stalkerTouchdownSound('bound', 'foot', 'concrete'), 'stalkerStepBoundConcrete');
  assert.equal(stalkerTouchdownSound('coil', 'hand', 'plate'), 'stalkerHandSlamMetal');
  assert.equal(stalkerTouchdownSound('bound', 'hand', 'grate'), 'stalkerHandSlamMetal');
  assert.equal(stalkerTouchdownSound('coil', 'hand', 'concrete'), 'stalkerHandSlamConcrete');
});

test("the Stalker's steps, alert shriek and swings sit no more than 9 dB below its distraction roar", () => {
  // openspec stalker-weight-and-clearance task 6.4 (D9): the loudness the generator measured (`npm run creatures:generate --
  // --loudness`), so the mix cannot quietly sink again. A sound's level is the power average of its takes' mean levels.
  const loudness = JSON.parse(readFileSync(new URL('./creatureLoudness.json', import.meta.url), 'utf8')) as Record<string, { mean: number; peak: number }>;
  const level = (id: StalkerSoundId, headroom = false): number => {
    const entry = (creatureSamples as Record<string, string | readonly string[]>)[id]!;
    const files = (typeof entry === 'string' ? [entry] : [...entry]).map((rel) => rel.split('/').pop()!);
    const power = files.map((f) => {
      const l = loudness[f];
      assert.ok(l, `${f} is in the loudness manifest`);
      if (headroom) assert.ok(l.peak <= -0.5, `${f} is limited below full scale (peak ${l.peak} dB)`);
      return 10 ** (l.mean / 10);
    });
    return 10 * Math.log10(power.reduce((a, b) => a + b, 0) / power.length);
  };
  const roar = level('stalkerDistractRoar');
  for (const id of ['stalkerStepProwlConcrete', 'stalkerStepBoundConcrete', 'stalkerAlertShriek', 'stalkerArmSwing'] as const) {
    const l = level(id, true);
    assert.ok(l >= roar - 9, `${id} at ${l.toFixed(1)} dB, the roar at ${roar.toFixed(1)} dB`);
  }
});
