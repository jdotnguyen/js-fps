/**
 * Attribution (episode-content-folders D5, content-layout spec "Credits authored per episode"): every row of CREDITS.md's
 * 3D model and animation tables appears in at least one episode's credits. The roll sums up textures and audio in a few
 * lines, so those tables are not matched row by row.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { validate } from '../core/validate.ts';
import { episodeDir, episodeIds } from './contentFolders.ts';
import { validateCredits, type EpisodeCredits } from './types/credits.ts';

/**
 * Rows no roll credits, by asset. Each needs a reason; remove a row once an episode credits it. An episode's roll lists
 * only what it loads (src/data/creditsUsage.test.ts), so a row no episode loads stays here.
 */
const NOT_IN_ROLL = new Set([
  // Retained for future use. Episodes now show JUST's pump in hand and on the rack (restore-pump-shotgun).
  'FPS Benelli M4 Animations',
  'Shotgun Benelli M4',
  // The walkable lab sandbox: only `?level=lab` loads it, never an episode (ep02-ending-and-credits 6.3, 2026-12-05).
  'Location underground laboratory',
  // No clip in the mocap core or any character pack is baked from it (ep02-ending-and-credits 6.3, 2026-12-05).
  '100STYLE',
  // Still registered imported props. The research spine no longer places either cart,
  // and the Conservatory uses sanctuary_bench in place of the imported park bench.
  'area 9 golf cart',
  'Commercial Cart',
  'Classic Park Bench (Low Poly)',
  // The original imports remain in the catalogue. Both Signals desks use procedural equipment.
  'Office Phone',
  'Desk Lamp Arm 01, Office Notepads, Stationery Supplies',
]);

interface Row {
  table: string;
  asset: string;
  author: string;
}

/** The asset and author of each row in CREDITS.md's 3D model and animation tables. */
function attributionRows(md: string): Row[] {
  const rows: Row[] = [];
  let table = '';
  for (const line of md.split(/\r?\n/)) {
    if (line.startsWith('## ')) table = line.slice(3).trim();
    if (table !== '3D models' && table !== 'Animations') continue;
    if (!line.startsWith('| ') || line.startsWith('| Asset') || line.startsWith('|---')) continue;
    const [asset, author] = line.split('|').slice(1, 3).map((s) => s.trim());
    rows.push({ table, asset: asset!, author: author! });
  }
  return rows;
}

/** The rows no episode credits: a row counts when its asset, or its author's first word, appears in a roll. */
function uncredited(rows: readonly Row[], credits: readonly EpisodeCredits[]): Row[] {
  const text = credits
    .flatMap((c) => c.sections.flatMap((s) => ('models' in s ? s.models.map((m) => `${m.asset} ${m.author}`) : s.entries.map((e) => `${e.role} ${e.name}`))))
    .join('\n');
  return rows.filter((r) => !text.includes(r.asset) && !text.includes(r.author.split(/[ ,(]/)[0]!));
}

const md = readFileSync(new URL('../../CREDITS.md', import.meta.url), 'utf8');
const episodes = episodeIds().filter((id) => existsSync(new URL('credits.json', episodeDir(id)))).map((id) =>
  validate(validateCredits, JSON.parse(readFileSync(new URL('credits.json', episodeDir(id)), 'utf8')), `data/episodes/${id}/credits.json`),
);

test("attribution: every CREDITS.md model and animation is in an episode's credits", () => {
  const rows = attributionRows(md);
  assert.ok(rows.length >= 30, 'CREDITS.md tables parsed');
  assert.deepEqual(uncredited(rows, episodes).map((r) => r.asset).filter((a) => !NOT_IN_ROLL.has(a)), []);
  for (const asset of NOT_IN_ROLL) assert.ok(rows.some((r) => r.asset === asset), `allow-listed "${asset}" is still in CREDITS.md`);
});

test('attribution: a row dropped from the roll fails, naming the asset', () => {
  const dropped = episodes.map((c) => ({
    ...c,
    sections: c.sections.map((s) => ('models' in s ? { ...s, models: s.models.filter((m) => m.asset !== 'Oni Mask') } : s)),
  }));
  assert.deepEqual(uncredited(attributionRows(md), dropped).map((r) => r.asset).filter((a) => !NOT_IN_ROLL.has(a)), ['Oni Mask']);
});
