// The cutscenes' sounds stay out of play sessions (openspec ep02-sub-descent-cinematic task 9.2; post-credits-two-weeks-before
// D9): the station's own areas never load them, and every file they name is on disk.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { installFakeWebAudio } from './testing/fakeWebAudio.ts';
import { AudioEngine } from './engine.ts';
import { samples } from './sounds/cinematic.ts';
import { CINEMATIC_SAMPLES, type SampleName } from './sounds.ts';

let uninstall: () => void;
before(() => {
  uninstall = installFakeWebAudio();
});
after(() => uninstall());

test('every cinematic sample is listed as played only by the cutscenes', () => {
  assert.deepEqual([...CINEMATIC_SAMPLES].sort(), Object.keys(samples).sort());
});

test('a play session never loads a cinematic sample', async () => {
  const engine = new AudioEngine();
  const asked: SampleName[] = [];
  engine.loadSamples = async (opts = {}) => {
    asked.push(...(opts.names ?? []));
  };
  const { background } = await engine.loadGameplaySamples();
  await background;
  assert.ok(asked.length > 0, 'the session loads its own samples');
  const cinematic = new Set<string>(CINEMATIC_SAMPLES);
  assert.deepEqual(asked.filter((n) => cinematic.has(n)), []);
});

test('the Sub Descent sounds are all registered and on disk', () => {
  const sub = Object.keys(samples).filter((n) => n.startsWith('sub'));
  assert.deepEqual(sub.sort(), [
    'subBallastHiss',
    'subCallDropout',
    'subDeepAmbience',
    'subDockingClamps',
    'subFlickerBuzz',
    'subHullCreak',
    'subHullWater',
    'subMotorHum',
    'subPressureGroan',
    'subShapeMoan',
    'subSonarPing',
    'subSurfacing',
  ]);
  for (const name of sub) {
    const urls: readonly string[] = [samples[name as keyof typeof samples]].flat();
    for (const url of urls) assert.ok(existsSync(new URL(`../../public/${url}`, import.meta.url)), `${name}: ${url}`);
  }
});
