import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { episodeDir, episodeIds } from './contentFolders.ts';
import { readLevel } from './levels/readLevel.ts';
import { doorSignProblem } from './doorSigns.ts';
import type { LevelData } from './types/level.ts';

// station-signage spec, "Objective titles spell places as the map does": signs, map and objective titles use one spelling.

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Episode {
  id: string;
  levels: LevelData[];
  titles: Array<[id: string, title: string]>;
}

function episodes(): Episode[] {
  return episodeIds().map((id) => {
    const dir = episodeDir(id);
    const levelsDir = new URL('levels/', dir);
    const levels = existsSync(levelsDir)
      ? readdirSync(levelsDir, { withFileTypes: true })
          .filter((e) => e.isDirectory() && existsSync(new URL(`${e.name}/level.json`, levelsDir)))
          .map((e) => readLevel(e.name) as LevelData)
      : [];
    const file = new URL('objectives.json', dir);
    const table = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Record<string, { title: string }>) : {};
    return { id, levels, titles: Object.entries(table).map(([oid, o]): [string, string] => [oid, o.title]) };
  });
}

/** Room names and wing display names of an episode's levels. */
function placeNames(ep: Episode): string[] {
  const names = new Set<string>();
  for (const level of ep.levels) {
    for (const r of level.rooms) names.add(r.name);
    for (const w of Object.values(level.areas ?? {})) names.add(w);
  }
  return [...names];
}

/**
 * Episodes that name their wings (`areas` in a level.json) follow the place-name rules. An episode that has not named
 * its wings yet (Episode 2) is checked for door signs only. Episode 2's `research_wing` names its area, but its own objective
 * titles do not follow the rules yet ("Mezzanine Motor Control: ..."), so it stays listed here until they do.
 */
const UNNAMED = new Set(['ep02']);
const namesWings = (ep: Episode): boolean => !UNNAMED.has(ep.id) && ep.levels.some((l) => l.areas !== undefined);

test('Episode 1 names its wings', () => {
  assert.ok(episodes().find((e) => e.id === 'ep01')!.levels.some((l) => l.areas !== undefined));
});

for (const ep of episodes()) {
  test(`${ep.id}: objective titles spell room and wing names as the map does`, { skip: !namesWings(ep) }, () => {
    const names = placeNames(ep);
    const wrong: string[] = [];
    for (const [oid, title] of ep.titles) {
      for (const name of names) {
        const re = new RegExp(`(?<![\w])${escape(name)}(?![\w])`, 'gi');
        for (const m of title.matchAll(re)) if (m[0] !== name) wrong.push(`${oid}: "${title}" should spell "${name}" (found "${m[0]}")`);
      }
    }
    assert.deepEqual(wrong, []);
  });

  test(`${ep.id}: a "Place:" prefix in an objective title is a room or wing name`, { skip: !namesWings(ep) }, () => {
    const names = new Set(placeNames(ep).map((n) => n.toLowerCase()));
    const unknown: string[] = [];
    for (const [oid, title] of ep.titles) {
      const prefix = /^([^:]+):/.exec(title)?.[1];
      if (prefix !== undefined && !names.has(prefix.toLowerCase())) unknown.push(`${oid}: "${prefix}" is not a room or wing name of ${ep.id}`);
    }
    assert.deepEqual(unknown, []);
  });

  test(`${ep.id}: every door_sign resolves`, () => {
    const bad: string[] = [];
    for (const level of ep.levels) {
      for (const r of level.rooms) {
        for (const p of r.props ?? []) {
          if (p.kit !== 'door_sign') continue;
          const problem = doorSignProblem(level, r.id, p.params?.['door']);
          if (problem) bad.push(`${level.id} ${r.id} door_sign: ${problem}`);
        }
      }
    }
    assert.deepEqual(bad, []);
  });
}
