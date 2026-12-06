import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { labBKill } from './labBKillTestKit.ts';

/**
 * Voss's staged run on the real Lab B (headless slice01): a kill restored from a checkpoint leaves her where the
 * played kill does (infection-kills "Restored in place"). How the run and collapse look is judged in the browser.
 */
const across = (a: THREE.Vector3, b: THREE.Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);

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
