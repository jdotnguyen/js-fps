/**
 * The play session's core module never takes back what has moved to an episode session module (episode-session-contract
 * D7, content-layout "Episode session behaviour in episode session modules"). Each port adds what it moved; the list
 * names only ported things, so code not yet ported never fails here.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { test } from 'node:test';

interface Ported {
  /** The episode session folder the code lives in now. */
  readonly folder: string;
  /** Import paths (from `src/`) the session may not reach. */
  readonly imports: readonly string[];
  /** Names the session may not use, in code or strings. */
  readonly names: readonly RegExp[];
}

const PORTED: readonly Ported[] = [
  {
    folder: 'src/app/episodes/ep04/',
    imports: ['data/episodes/ep04/'],
    names: [/upperDeck|ud_armfight|ud_visit|storyVisit|upperVisit|armfight:|ud_split|U14/],
  },
  {
    folder: 'src/app/episodes/ep01/',
    imports: ['data/episodes/ep01/'],
    names: [/commonsSounds|syncCommons|commonsDepartures|GrowHall|tagDesks|intercomGrilles|overheardJson/i],
  },
  {
    folder: 'src/app/episodes/ep03/',
    imports: ['data/episodes/ep03/'],
    names: [/stairwell|conservatory|wireSignalsWing|wireRelayClimax|signals:restore|pressureLock|woundScene/i],
  },
  {
    // Phase 1: Freight Storage, the synthesis hide and Episode 2's debug jumps.
    folder: 'src/app/episodes/ep02/',
    imports: ['world/setpieces/freight/', 'data/episodes/ep02/'],
    names: [/freight/i, /\bFREIGHT_JUMPS\b/, /\bWING_JUMPS\b/, /\bSTORY_JUMPS\b/, /\bcoverView\b/],
  },
];

/** Modules are reached only through `#episode-world`: the session never imports an episode session folder. */
const EPISODE_FOLDERS = 'app/episodes/';

/** The source without its comments (strings are kept: an event name or a path is code). */
function stripComments(source: string): string {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const c = source[i]!;
    const next = source[i + 1];
    if (c === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i++;
    } else if (c === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end < 0 ? source.length : end + 2;
      out += source.slice(i, stop).replace(/[^\n]/g, ' ');
      i = stop;
    } else if (c === '\'' || c === '"' || c === '`') {
      let j = i + 1;
      while (j < source.length && source[j] !== c) j += source[j] === '\\' ? 2 : 1;
      out += source.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** Every ported thing `source` (a file in `src/app/`) names or imports, with where it belongs now. */
function portedReferences(source: string): string[] {
  const code = stripComments(source);
  const lines = code.split('\n');
  const found: string[] = [];
  const specifiers = [...code.matchAll(/\bfrom\s+['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm)]
    .map((m) => m[1] ?? m[2] ?? m[3] ?? '')
    .filter((s) => s.startsWith('.'))
    .map((s) => posix.join('app', s));
  for (const spec of specifiers) {
    if (spec.startsWith(EPISODE_FOLDERS)) {
      found.push(`imports ${spec}: episode session modules are reached through #episode-world (src/world/episodes/epNN.ts sessionModules), never imported`);
    }
    for (const ported of PORTED) {
      if (ported.imports.some((prefix) => spec.startsWith(prefix))) found.push(`imports ${spec}: it belongs in ${ported.folder}`);
    }
  }
  for (const ported of PORTED) {
    for (const name of ported.names) {
      lines.forEach((line, i) => {
        const hit = line.match(name);
        if (hit) found.push(`line ${i + 1} names '${hit[0]}': it belongs in ${ported.folder}`);
      });
    }
  }
  return found;
}

test('session.ts names and imports nothing already moved to an episode session module', () => {
  const source = readFileSync(new URL('./session.ts', import.meta.url), 'utf8');
  const found = portedReferences(source);
  assert.deepEqual(found, [], `src/app/session.ts:\n  ${found.join('\n  ')}`);
});

test('the guard catches a ported name or import put back, and ignores comments', () => {
  assert.deepEqual(portedReferences('// the freight Stalker (stalker-motion-and-kills D8)\n/* FREIGHT_JUMPS */\nconst a = 1;\n'), []);
  const back = portedReferences([
    "import { freightOwnsPa } from '../world/setpieces/freight/freightCue.ts';",
    "import { EP02_JUMPS } from './episodes/ep02/jumps.ts';",
    'const solo = level.rooms.some((r) => r.id === \'freight_hall\');',
    'if (coverView) {}',
  ].join('\n'));
  assert.ok(back.some((f) => f.includes('world/setpieces/freight/freightCue.ts') && f.includes('src/app/episodes/ep02/')), back.join('\n'));
  assert.ok(back.some((f) => f.includes('app/episodes/ep02/jumps.ts') && f.includes('#episode-world')), back.join('\n'));
  assert.ok(back.some((f) => f.startsWith('line 3') && f.includes('src/app/episodes/ep02/')), back.join('\n'));
  assert.ok(back.some((f) => f.startsWith('line 4') && f.includes('coverView')), back.join('\n'));
});
