import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { contentFiles } from './contentFolders.ts';
import { levelFileIds, readLevel } from './levels/readLevel.ts';

// level-kit spec, "A door a scene locks declares who may unlock it" (openspec ep02-breach-hide-polish D2): a door with no
// `unlockBy` falls back to the player, so a scene that locks one would offer "Unlock door" to the player it shut in.

interface DoorData {
  id: string;
  unlockBy?: string;
}

/** The episode a content key (`episodes/ep02/...`) belongs to, or undefined for the shared folders. */
const episodeOf = (key: string): string | undefined => /^episodes\/([^/]+)\//.exec(key)?.[1];

/** Whether level `id` lives in `episode`'s folder. */
const inEpisode = (id: string, episode: string): boolean =>
  existsSync(new URL(`./episodes/${episode}/levels/${id}/`, import.meta.url)) || existsSync(new URL(`./episodes/${episode}/levels/${id}.json`, import.meta.url));

/**
 * Every door by id, with the levels that define it. An episode's sequences only run in its own levels, so they are
 * checked against those (Episode 2 reuses Episode 1's door ids in its own copy of `R16c`); shared ones against all.
 */
function doorsById(episode: string | undefined): Map<string, Array<{ level: string; door: DoorData }>> {
  const out = new Map<string, Array<{ level: string; door: DoorData }>>();
  for (const level of levelFileIds().filter((id) => episode === undefined || inEpisode(id, episode))) {
    const data = readLevel(level) as { doors?: DoorData[] };
    for (const door of data.doors ?? []) {
      const list = out.get(door.id) ?? [];
      list.push({ level, door });
      out.set(door.id, list);
    }
  }
  return out;
}

/** The ids of the doors a sequence's steps set `locked`, wherever they nest (`then`, `else`, `steps`, `parallel`). */
export function lockedDoorIds(node: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(node)) {
    for (const n of node) lockedDoorIds(n, out);
  } else if (node && typeof node === 'object') {
    const o = node as Record<string, unknown>;
    if (o['do'] === 'doorState' && o['state'] === 'locked' && typeof o['id'] === 'string') out.add(o['id']);
    for (const v of Object.values(o)) if (v && typeof v === 'object') lockedDoorIds(v, out);
  }
  return out;
}

test('the walker finds a lock nested in a branch, and nothing else', () => {
  const steps = [
    { do: 'doorState', id: 'A', state: 'closed' },
    { do: 'if', flag: 'f', then: [{ parallel: [{ do: 'loop', steps: [{ do: 'doorState', id: 'B', state: 'locked' }] }] }] },
  ];
  assert.deepEqual([...lockedDoorIds(steps)], ['B']);
});

test('every door a sequence locks declares who may unlock it', () => {
  const violations: string[] = [];
  const byEpisode = new Map<string, ReturnType<typeof doorsById>>();
  let checked = 0;
  for (const file of contentFiles('sequences')) {
    const episode = episodeOf(file.key) ?? '';
    if (!byEpisode.has(episode)) byEpisode.set(episode, doorsById(episode || undefined));
    const doors = byEpisode.get(episode)!;
    // A file holds one sequence or a list of them.
    const data = JSON.parse(readFileSync(file.url, 'utf8')) as unknown;
    const seqs = (Array.isArray(data) ? data : [data]) as Array<{ id: string; steps?: unknown; debugSetup?: unknown }>;
    for (const seq of seqs) {
      for (const id of lockedDoorIds(seq.steps)) {
        for (const { level, door } of doors.get(id) ?? []) {
          checked++;
          if (door.unlockBy === undefined) violations.push(`${id} (level ${level}) is locked by sequence ${seq.id} (${file.key}) but declares no unlockBy`);
        }
      }
    }
  }
  assert.ok(checked > 10, `only ${checked} locked doors found; the walker is not reading the sequences`);
  assert.deepEqual(violations, []);
});

test("the hide scene's two doors are the scene's to unlock", () => {
  const level = readLevel('research_wing') as { doors: DoorData[] };
  for (const id of ['D_W2_W3', 'D_W2_W4']) assert.equal(level.doors.find((d) => d.id === id)?.unlockBy, 'script', id);
});
