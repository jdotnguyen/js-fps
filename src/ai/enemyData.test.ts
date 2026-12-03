import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate } from '../core/validate.ts';
import { validateEnemyTable } from './enemyData.ts';

const raw = (): Record<string, unknown> => JSON.parse(readFileSync(new URL('../data/enemies.json', import.meta.url), 'utf8')) as Record<string, unknown>;

// blade-creature-aggression task 1.2 (design D9): the rows the R06 hunter must not touch, as they were before it.
const PINNED = {
  shambler: {
    baseHp: 45,
    walk: 0.8,
    lurch: [1.5, 0.65, 5, 8.5],
    attack: { range: 1.4, windup: 0.8, recover: 0.7, cooldown: 1.1, damage: 15, biteDamage: 10, grabChance: 0.35, grabDps: 8 },
    stagger: 0.9,
    alertDelay: [0.5, 1.2],
    wanderRadius: 4,
  },
  hero: {
    baseHp: 180,
    walk: 0.8,
    lurch: [1, 0, 99, 99],
    attack: { range: 2.2, windup: 0.8, recover: 1.0, cooldown: 2.6, damage: 45, biteDamage: 20, grabChance: 0, grabDps: 0 },
    stagger: 0.5,
    alertDelay: [0.8, 1.4],
    wanderRadius: 2,
    knockback: 4.5,
  },
  playDead: {
    baseHp: 45,
    walk: 0.8,
    lurch: [1.5, 0.65, 5, 8.5],
    attack: { range: 1.4, windup: 0.8, recover: 0.7, cooldown: 1.1, damage: 15, biteDamage: 10, grabChance: 0.35, grabDps: 8 },
    stagger: 0.9,
    alertDelay: [0.1, 0.2],
    wanderRadius: 0,
    wakeRadius: 3,
    wakeBehind: 6,
    getUp: 1.2,
  },
  rusher: {
    baseHp: 80,
    walk: 1.6,
    lurch: [1.85, 0.9, 2.2, 4.0],
    attack: { range: 1.65, windup: 0.48, recover: 0.45, cooldown: 0.75, damage: 22, biteDamage: 12, grabChance: 0.15, grabDps: 10 },
    stagger: 0.55,
    alertDelay: [0.15, 0.3],
    wanderRadius: 4,
  },
};

test('the shambler, hero, play-dead and rusher rows are unchanged, as written and as validated', () => {
  const json = raw();
  const table = validate(validateEnemyTable, json, 'enemies.json') as unknown as Record<string, unknown>;
  for (const [id, row] of Object.entries(PINNED)) {
    assert.deepEqual(json[id], row, `${id} as written`);
    assert.deepEqual(table[id], row, `${id} as validated`);
  }
});

// blade-creature-aggression task 2.1: the hunter's row and its optional blocks.
test('the bladeHunter row validates with its hunt and body blocks; the other rows have neither', () => {
  const table = validate(validateEnemyTable, raw(), 'enemies.json');
  const h = table.bladeHunter;
  assert.ok(h.hunt, 'it hunts');
  assert.ok(h.body, 'it has its own damage profile');
  assert.ok(h.attack.windup >= 0.45, 'a readable windup');
  assert.ok(h.hunt.lunge.coil >= 0.35, 'a readable coil');
  assert.ok(h.hunt.burst.speed[0] >= 3.5 && h.hunt.burst.speed[1] <= 4.5);
  for (const id of ['shambler', 'hero', 'playDead', 'rusher'] as const) {
    assert.equal(table[id].hunt, undefined, `${id} does not hunt`);
    assert.equal(table[id].body, undefined, `${id} keeps the default body`);
  }
});

test('a hunt block with a range whose min is above its max, or a hunter windup under 0.45 s, is rejected', () => {
  const bad = (edit: (row: Record<string, any>) => void): void => {
    const json = raw() as Record<string, any>;
    edit(json['bladeHunter']);
    assert.throws(() => validate(validateEnemyTable, json, 'enemies.json'));
  };
  bad((r) => (r['hunt'].burst.speed = [4.5, 3.5]));
  bad((r) => (r['hunt'].freeze.seconds = [0.6, 0.3]));
  bad((r) => ((r['hunt'].lunge.minDist = 3), (r['hunt'].lunge.maxDist = 2)));
  bad((r) => (r['attack'].windup = 0.3));
  bad((r) => (r['hunt'].lunge.coil = 0.2));
  bad((r) => (r['body'].partHp = { tail: 1 }));
});
