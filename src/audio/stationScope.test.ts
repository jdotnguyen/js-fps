import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { contentFiles } from '../data/contentFolders.ts';
import { SAMPLE_URLS, STATION_WIDE_SOUNDS } from './sounds.ts';

// audio-mix: a station-wide sound is always heard at the player; content never gives one a position
// (openspec ep02-freight-followups D4).

test('every station-wide sound is a registered sound', () => {
  assert.ok(STATION_WIDE_SOUNDS.size >= 5);
  for (const id of STATION_WIDE_SOUNDS) assert.ok(id in SAMPLE_URLS, `${id} is a registered sample`);
  for (const id of ['powerDown', 'stationShutdownSlam', 'freightBackupOn', 'trainPowerDown', 'lockdownAlarm']) assert.ok(STATION_WIDE_SOUNDS.has(id), id);
});

/** Every object in a parsed JSON value. */
function* objects(v: unknown): Generator<Record<string, unknown>> {
  if (Array.isArray(v)) for (const x of v) yield* objects(x);
  else if (v && typeof v === 'object') {
    yield v as Record<string, unknown>;
    for (const x of Object.values(v)) yield* objects(x);
  }
}

test('no sequence plays a station-wide sound at a position', () => {
  const bad: string[] = [];
  for (const f of [...contentFiles('sequences'), ...contentFiles('cinematic')]) {
    for (const o of objects(JSON.parse(readFileSync(f.path, 'utf8')))) {
      if (o['do'] === 'sfx' && typeof o['id'] === 'string' && STATION_WIDE_SOUNDS.has(o['id']) && (o['at'] !== undefined || o['position'] !== undefined)) bad.push(`${f.key}: ${o['id']} at ${String(o['at'] ?? o['position'])}`);
    }
  }
  assert.deepEqual(bad, [], 'give a station-wide sound no position');
});

function* sources(dir: URL): Generator<string> {
  for (const name of readdirSync(dir)) {
    const url = new URL(name + (statSync(new URL(name, dir)).isDirectory() ? '/' : ''), dir);
    if (statSync(url).isDirectory()) yield* sources(url);
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) yield fileURLToPath(url);
  }
}

test('no set-piece cue table or cue player call gives a station-wide sound a place', () => {
  const bad: string[] = [];
  const names = [...STATION_WIDE_SOUNDS].join('|');
  // A cue object `{ sound: 'powerDown', ... at: ... }` or `{ t, sound: ..., at }` within one object literal.
  const cue = new RegExp(`\{[^{}]*\bsound:\s*'(${names})'[^{}]*\}`, 'g');
  for (const file of sources(new URL('../world/setpieces/', import.meta.url))) {
    for (const m of readFileSync(file, 'utf8').matchAll(cue)) if (/\bat\s*:|\bposition\s*:/.test(m[0])) bad.push(`${file}: ${m[0].replace(/\s+/g, ' ')}`);
  }
  assert.deepEqual(bad, [], 'give a station-wide cue no `at`');
});
