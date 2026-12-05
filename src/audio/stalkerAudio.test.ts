import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { samples as creatureSamples } from './sounds/creatures.ts';
import {
  SCRAPE_CHANCE,
  SCRAPE_MIN_INTERVAL,
  STALKER_ALERT_SOUND,
  STALKER_IDLE_BED_GAIN,
  STALKER_IDLE_SOUND,
  STALKER_STEP_GAIN,
  StalkerScrapePicker,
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
  const seen = new Set<StalkerSoundId>([STALKER_IDLE_SOUND, STALKER_ALERT_SOUND, 'stalkerClawScrape']);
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

  assert.equal(seen.size, 16, `expected all 16 Stalker sound IDs, got ${seen.size}`);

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
  assert.equal(totalFiles, 51, `expected 51 Stalker MP3 files, got ${totalFiles}`);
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

// ep02-freight-followups D7: every Stalker sound of the creatures area is held to the roar, or is named here with the reason it is not.
const sampleFiles = (id: string): string[] => {
  const entry = (creatureSamples as Record<string, string | readonly string[]>)[id]!;
  return (typeof entry === 'string' ? [entry] : [...entry]).map((rel) => rel.split('/').pop()!);
};
const loudness = JSON.parse(readFileSync(new URL('./creatureLoudness.json', import.meta.url), 'utf8')) as Record<string, { mean: number; peak: number }>;
const meanOf = (id: string): number => {
  const power = sampleFiles(id).map((f) => {
    assert.ok(loudness[f], `${f} is in the loudness manifest`);
    return 10 ** (loudness[f]!.mean / 10);
  });
  return 10 * Math.log10(power.reduce((a, b) => a + b, 0) / power.length);
};
const peakOf = (id: string): number => Math.max(...sampleFiles(id).map((f) => loudness[f]!.peak));

/** Loops sit under the thud by design and are held to the steps instead; impact sets are levelled where each hit plays. */
const LOOPS = ['stalkerIdleBed', 'stalkerIdlePurr'];
const NOT_HELD_TO_ROAR: Record<string, string> = {
  stalkerStepProwlMetal: 'the metal and grate sets play only in the creature sandbox, and are regenerated if a playtest finds them pattering',
  stalkerStepBoundMetal: 'as stalkerStepProwlMetal',
  stalkerHandSlamMetal: 'as stalkerStepProwlMetal',
  stalkerStepGrate: 'as stalkerStepProwlMetal',
  stalkerHitMetalRack: 'a cover impact, whose gain is set per hit by speed (freightImpactCues)',
  stalkerScrapeMetal: 'a cover impact, as stalkerHitMetalRack',
  stalkerHitWoodCrate: 'a cover impact, as stalkerHitMetalRack',
};

test('every Stalker sound is within 9 dB of the distraction roar with peak at most -0.5 dB, or named as an exception', () => {
  const ids = Object.keys(creatureSamples).filter((id) => id.startsWith('stalker') && id !== 'stalkerDistractRoar');
  assert.ok(ids.length >= 15);
  const roar = meanOf('stalkerDistractRoar');
  for (const id of ids) {
    if (LOOPS.includes(id) || id in NOT_HELD_TO_ROAR) continue;
    assert.ok(meanOf(id) >= roar - 9, `${id} at ${meanOf(id).toFixed(1)} dB, the roar at ${roar.toFixed(1)} dB`);
    assert.ok(peakOf(id) <= -0.5, `${id} is limited below full scale (peak ${peakOf(id)} dB)`);
  }
  for (const id of Object.keys(NOT_HELD_TO_ROAR)) assert.ok(id in creatureSamples, `${id} is a Stalker sound`);
});

test('the idle bed sits at least 6 dB under the steps at the gains they play at, and neither loop spikes', () => {
  const db = (gain: number): number => 20 * Math.log10(gain);
  const bed = meanOf('stalkerIdleBed') + db(STALKER_IDLE_BED_GAIN);
  const steps = Math.min(meanOf('stalkerStepProwlConcrete') + db(STALKER_STEP_GAIN.prowl), meanOf('stalkerStepBoundConcrete') + db(STALKER_STEP_GAIN.bound));
  assert.ok(bed <= steps - 6, `the bed at ${bed.toFixed(1)} dB, the quieter steps at ${steps.toFixed(1)} dB`);
  for (const id of LOOPS) assert.ok(peakOf(id) <= -3, `${id} is peak-limited to -3 dB (${peakOf(id)} dB)`);
});

test('the hand slam takes are levelled within 3 dB of each other', () => {
  const means = sampleFiles('stalkerHandSlamConcrete').map((f) => loudness[f]!.mean);
  assert.ok(Math.max(...means) - Math.min(...means) <= 3, `takes at ${means.join(', ')} dB`);
});

test('the claw scrape plays on some touchdowns, never twice within 1.2 s, and about 1 in 4 prowl and 1 in 3 bound steps', () => {
  // A deterministic stream of rolls: the picker takes the step when the roll is under the gait's chance.
  const rolls = [0.1, 0.1, 0.9, 0.2, 0.5, 0.3];
  let i = 0;
  const picker = new StalkerScrapePicker(() => rolls[i++ % rolls.length]!);
  assert.equal(picker.shouldScrape('prowl', 0), true, 'a roll under 1/4 scrapes');
  assert.equal(picker.shouldScrape('prowl', 0.5), false, 'a second one inside the interval is skipped, without spending its roll on a scrape');
  assert.equal(picker.shouldScrape('bound', SCRAPE_MIN_INTERVAL + 0.01), true, 'after the interval it may scrape again');
  assert.equal(picker.shouldScrape('prowl', 10), false, 'a roll of 0.9 does not');
  assert.equal(picker.shouldScrape('prowl', 11), true, '0.2 is under 1/4');
  assert.equal(picker.shouldScrape('bound', 20), false, '0.5 is over 1/3');
  assert.ok(SCRAPE_CHANCE.prowl === 0.25 && Math.abs(SCRAPE_CHANCE.bound - 1 / 3) < 1e-9);
  // Over many steps every 0.4 s the rate stays under the chance, and is never a run.
  let seed = 7;
  const rand = (): number => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const p2 = new StalkerScrapePicker(rand);
  let last = -10;
  let n = 0;
  for (let k = 0; k < 2000; k++) {
    const now = k * 0.4;
    if (p2.shouldScrape('prowl', now)) {
      assert.ok(now - last >= SCRAPE_MIN_INTERVAL, 'at most once per interval');
      last = now;
      n++;
    }
  }
  assert.ok(n > 100 && n < 2000 * 0.25, `${n} scrapes in 2000 steps`);
});
