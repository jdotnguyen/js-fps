import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { EventMap } from '../core/events.ts';
import { labBKill } from './labBKillTestKit.ts';

/**
 * Voss's staged run on the real Lab B (headless slice01): a kill restored from a checkpoint leaves her where the
 * played kill does (infection-kills "Restored in place"). How the run and collapse look is judged in the browser.
 */
const across = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);

test('each blow reports both posed wrists on its sound frame, separate from the flurry cue', async () => {
  const g = await labBKill({ creature: true, fps: 30 });
  g.start();
  g.run(1.5);
  g.ask();
  let next = 0;
  let flurries = 0;
  let start = -1;
  const hits: number[] = [];
  const plane = g.anchor('labb_glass').z + 0.06;
  g.run(33, () => {
    for (; next < g.emitted.length; next++) {
      const event = g.emitted[next]!;
      if (event.name === 'creature:pound') {
        if (flurries) assert.ok(hits.at(-1)! > start);
        start = event.at;
        flurries++;
        // Like Heins speaking from beside the glass, this would twist the chest off-axis.
        g.creature()!.talkLook = () => new THREE.Vector3(5, 1.6, 20);
      }
      if (event.name !== 'creature:glassHit') continue;
      assert.ok(flurries > 0 && event.at > start, 'no splash on windup');
      const { npc, glass, left, right } = event.payload as EventMap['creature:glassHit'];
      assert.equal(npc, 'researcher_b_creature');
      assert.equal(glass, 'anchor:labb_glass');
      assert.notEqual(left.x, right.x);
      hits.push(event.at);
      for (const side of ['L', 'R'] as const) {
        const body = g.creature()!.body;
        const wrist = body.bladePoint(side, 0);
        const tip = body.bladePoint(side, 1);
        const contact = side === 'L' ? left : right;
        assert.ok(Math.abs(wrist.z - plane) <= 0.1, `${side} wrist at ${wrist.z}, pane at ${plane}`);
        assert.ok(tip.y > wrist.y && tip.z >= plane - 0.05, 'blade upright and contained');
        assert.equal(contact.z, plane);
        assert.ok(Math.hypot(wrist.x - contact.x, wrist.y - contact.y) < 1e-4);
      }
    }
  });
  assert.ok(flurries >= 2 && hits.length > flurries);
  assert.deepEqual(hits, g.sounds.filter((s) => s.ids[0] === 'creature_glass_hit').map((s) => s.at));
});

test('infection-kills "Restored in place": a kill restored from a checkpoint leaves her where the played kill does, her hips within 5 cm', async () => {
  const played = await labBKill({ creature: true });
  played.start();
  played.run(1.5);
  played.ask();
  played.run(15.1);
  const rest = played.voss.body.jointWorld('pelvis', new THREE.Vector3());

  const g = await labBKill({});
  g.start(true);
  g.run(0.2);
  const hips = g.voss.body.jointWorld('pelvis', new THREE.Vector3());
  assert.equal(g.voss.body.alive, false);
  assert.ok(hips.distanceTo(rest) <= 0.05, `${(hips.distanceTo(rest) * 100).toFixed(1)} cm from where she falls`);
  assert.ok(across(g.voss.position, g.anchor('voss_rest')) < 1e-6, 'on her rest mark');
});
