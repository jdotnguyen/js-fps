import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ctx } from '../ai/enemyTestKit.ts';
import type { Animator } from './animator.ts';
import { Humanoid, type HumanoidSpec } from './humanoid.ts';

/**
 * The gendered crew defaults (per-character-motion task 6.9, character-motion "Generic crew use a gendered default profile"):
 * crew on female bodies play the feminine default and male bodies the masculine one, each body walking and running one of its
 * default's three takes, picked by its seed; two crew on the same default idle out of phase and at different tempos, and each
 * one's variation is the same every run.
 */

const anim = (h: Humanoid): Animator => h['animator'];
const crew = (seed: string, gender: 'm' | 'f'): Humanoid => new Humanoid({ seed, outfit: 'crew', role: 'npc', gender } as HumanoidSpec, ctx());
const SEEDS = Array.from({ length: 24 }, (_, i) => `crew:mess:${i}`);

test('a mixed room of crew: female bodies play the feminine default, male bodies the masculine one', () => {
  for (const [i, seed] of SEEDS.slice(0, 8).entries()) {
    const g = i % 2 ? 'f' : 'm';
    const h = crew(seed, g);
    const m = anim(h).motion;
    assert.equal(m.profile, g === 'f' ? 'crew_f' : 'crew_m', seed);
    assert.ok(m.isDefault, `${seed} varies as crew`);
    assert.match(m.clips.walk, new RegExp(`^crew_${g}_walk_[abc]$`), `${seed} walks a ${g} take`);
    assert.match(m.clips.jog, new RegExp(`^crew_${g}_jog_[abc]$`), `${seed} runs a ${g} take`);
    h.dispose();
  }
});

test('crew spread over all three takes of each default: a room of crew does not walk alike', () => {
  for (const g of ['m', 'f'] as const) {
    const walks = new Set<string>();
    const jogs = new Set<string>();
    for (const seed of SEEDS) {
      const h = crew(seed, g);
      walks.add(anim(h).motion.clips.walk);
      jogs.add(anim(h).motion.clips.jog);
      h.dispose();
    }
    assert.equal(walks.size, 3, `${g}: ${[...walks].join(', ')}`);
    assert.equal(jogs.size, 3, `${g}: ${[...jogs].join(', ')}`);
  }
});

test('two crew on the same default idle out of phase and at different tempos, the same every run', () => {
  const sample = (seed: string) => {
    const h = crew(seed, 'm');
    for (let i = 0; i < 30; i++) h.update(1 / 30);
    const a = anim(h);
    const out = { phase: a['idlePhase'] as number, tempo: a.tempo, posture: a.posture, walk: a.motion.clips.walk };
    h.dispose();
    return out;
  };
  const a = sample('crew:mess:a');
  const b = sample('crew:mess:b');
  // Out of phase (either way round the loop): seeded start phases, then their own tempos.
  const gap = Math.abs(a.phase - b.phase);
  assert.ok(Math.min(gap, 1 - gap) > 0.03, `idle phases ${a.phase.toFixed(2)} and ${b.phase.toFixed(2)}`);
  assert.notEqual(a.tempo.toFixed(3), b.tempo.toFixed(3), 'different tempos');
  for (const t of [a.tempo, b.tempo]) assert.ok(t > 0.9 && t < 1.1, `tempo within the seeded ±8% (${t.toFixed(3)})`);
  // Seeded by id: the same body built again moves exactly the same way.
  assert.deepEqual(sample('crew:mess:a'), a);
});

test('named characters ignore the crew pools', () => {
  for (const seed of SEEDS.slice(0, 6)) {
    const h = new Humanoid({ seed, outfit: 'crew', role: 'npc', profile: 'okafor' } as HumanoidSpec, ctx());
    assert.equal(anim(h).motion.clips.walk, 'okafor_walk');
    h.dispose();
  }
});
