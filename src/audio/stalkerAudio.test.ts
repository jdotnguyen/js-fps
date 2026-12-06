import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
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
  assert.equal(totalFiles, 60, `expected 60 Stalker MP3 files, got ${totalFiles}`);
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

// The claw scrape layer was removed after playtest (ep02-breach-hide-polish D6): its claws are never seen touching the floor.
// ep02-stalker-sharp-steps D5: the retired prowl clip began with high-pitched hiss (-24 dB above 1.5 kHz in its first
// 40 ms); the sources measure -32 to -43 dB. `creatures-generate.ts --derive` fails on the same ceiling; this keeps a
// replaced file from slipping past it. Needs ffmpeg, which the derive pass needs too.