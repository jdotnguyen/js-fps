import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Humanoid } from '../actors/humanoid.ts';
import { castSpec } from '../actors/castLooks.ts';
import { CHASE_REACH, NpcActor } from './npcActor.ts';
import { ctx } from './enemyTestKit.ts';

// ep02-audit-fixes D5: a chasing move (`npcMoveTo { chase }`) goes to where its target is now, not where it was when the
// move began (Kerrigan stopping Josh in the spine), and ends short of it.

test('a chasing move follows a moving target and stops short of where it ends up', async () => {
  const body = new Humanoid({ ...castSpec('engineer', 'giles'), role: 'npc', pose: 'idle' }, ctx());
  const a = new NpcActor('kerrigan', body);
  a.ambient = false;
  a.place({ x: 0, y: 0, z: 0 }, 0);
  const player = new THREE.Vector3(0, 0, -6);
  const env = { nav: null, colliders: null, playerHead: player.clone().setY(1.6), playerFeet: player, camera: null };
  const stop = 1.2;
  let arrived = false;
  void a.moveTo({ x: 0, y: 0, z: -4.8 }, { speed: 2, chase: { get: () => player, stop } }).then(() => void (arrived = true));
  // The player walks off sideways at 1 m/s for 3 s while the NPC comes after him.
  for (let i = 0; i < 60 * 12 && !arrived; i++) {
    if (i < 180) player.x += 1 / 60;
    a.update(1 / 60, env);
    await Promise.resolve();
  }
  assert.ok(arrived, 'it reaches him');
  const p = a.position;
  const d = Math.hypot(player.x - p.x, player.z - p.z);
  assert.ok(player.x > 2.9, 'the player moved');
  assert.ok(d <= stop + CHASE_REACH + 0.05, `ends ${d.toFixed(2)} m from him`);
  assert.ok(d >= stop - 0.6, `and does not walk into him (${d.toFixed(2)} m)`);
});
