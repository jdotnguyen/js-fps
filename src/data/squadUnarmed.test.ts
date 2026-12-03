import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contentFiles } from './contentFolders.ts';

/**
 * Okafor is unarmed (squad-gun-discipline D1): no sequence may name him in a scripted volley or pose him with a pistol. The
 * squad's pose gate would catch it in game; this keeps the data saying what happens.
 */

const OKAFOR = new Set(['okafor', 'medic']);
const PISTOL = /(^|_)pistol(_|$)/;

/** Every place in a sequence file that arms Okafor, as messages. */
function armsOkafor(file: string, json: unknown): string[] {
  const out: string[] = [];
  const visit = (node: unknown, path: string): void => {
    if (Array.isArray(node)) {
      node.forEach((n, i) => visit(n, `${path}[${i}]`));
      return;
    }
    if (typeof node !== 'object' || node === null) return;
    const step = node as Record<string, unknown>;
    if (step['event'] === 'squad:scripted_fire') {
      const payload = (step['payload'] ?? {}) as Record<string, unknown>;
      const raw = payload['ids'];
      const ids = typeof raw === 'string' ? raw.split(',').map((s) => s.trim()) : Array.isArray(raw) ? raw.map(String) : null;
      // No ids means both mates (Squad.scriptedFire); a stop (`bursts: 0`) fires nothing.
      const fires = payload['bursts'] !== 0;
      if (fires && (ids === null || ids.some((id) => OKAFOR.has(id.toLowerCase())))) out.push(`${file} ${path}: squad:scripted_fire names Okafor`);
    }
    if (step['do'] === 'npcAnim' && typeof step['npc'] === 'string' && OKAFOR.has(step['npc'].toLowerCase()) && typeof step['anim'] === 'string' && PISTOL.test(step['anim'])) {
      out.push(`${file} ${path}: npcAnim gives Okafor ${step['anim']}`);
    }
    for (const [k, v] of Object.entries(step)) visit(v, `${path}.${k}`);
  };
  visit(json, '');
  return out;
}

test('no sequence arms Okafor: not in a scripted volley, not in a pistol pose', () => {
  const problems = contentFiles('sequences').flatMap((f) => armsOkafor(f.key, JSON.parse(readFileSync(f.url, 'utf8'))));
  assert.deepEqual(problems, []);
});

test('the check catches a bad sequence', () => {
  const bad = {
    id: 'bad',
    steps: [
      { do: 'emit', event: 'squad:scripted_fire', payload: { ids: 'giles,okafor', target: 'anchor:x', bursts: 3 } },
      { do: 'emit', event: 'squad:scripted_fire', payload: { target: 'anchor:x', bursts: 3 } },
      { do: 'emit', event: 'squad:scripted_fire', payload: { ids: 'okafor', bursts: 0 } },
      { do: 'parallel', steps: [{ do: 'npcAnim', npc: 'okafor', anim: 'aim_pistol' }] },
      { do: 'npcAnim', npc: 'giles', anim: 'aim_pistol' },
    ],
  };
  const found = armsOkafor('bad.json', bad);
  assert.equal(found.length, 3, found.join('\n'));
});
