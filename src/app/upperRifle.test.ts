import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { loadWithoutTextures } from '../actors/castModelTestKit.ts';
import type { NpcActor } from '../ai/npcActor.ts';
import type { SetPieceEnemy } from '../world/setpieces/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { upperRifle } from './upperRifle.ts';

test('Katie carries the locker model, assists only while facing a live threat and frees both hands', async () => {
  const model = await loadWithoutTextures(new URL('../../public/assets/models/weapons/rifle.glb', import.meta.url));
  const rifle = upperRifle(model);
  assert.ok(rifle, 'the rifle surfaces must still be available separately from the first-person arms');
  const mount = new THREE.Group();
  mount.name = 'ud_rifle_mount';
  rifle.mount(mount);
  const stock = mount.children[0]!;
  rifle.locker(false, 0.5);
  assert.ok(stock.visible);
  rifle.locker(true, 0);
  assert.equal(stock.visible, false);
  rifle.locker(false, 0);
  assert.ok(stock.visible, 'a pre-issue restore returns the weapons to the locker');
  const group = new THREE.Group();
  const chest = new THREE.Bone();
  group.add(chest);
  const hands = { L: null, R: null };
  const actor = {
    body: { group, bones: { chest }, heading: Math.PI, speed: 0, handTargets: hands, setHeldItem() {} },
    position: group.position, turnTo() {}, resetPose() {},
  } as unknown as NpcActor;
  const enemy = { id: 'crew', alive: true, feet: () => ({ x: 0, y: 0, z: -5 }) };
  const hits: string[] = [];
  const player = { body: new THREE.Vector3(0, 0, -2) };
  const session = { player, assistGuard: (id: string) => hits.push(id), sound() {} } as unknown as UpperSession;
  const tick = (target: typeof enemy | null) => rifle.update(actor, target as SetPieceEnemy | null, 1, session);
  tick(null);
  assert.equal(rifle.prop.parent, chest);
  tick(enemy);
  assert.deepEqual(hits, []);
  assert.ok(hands.R && hands.L);
  actor.body.heading = 0;
  tick(enemy);
  assert.deepEqual(hits, [], 'Jay is in the way');
  player.body.x = 1;
  tick(enemy);
  assert.deepEqual(hits, ['crew']);
  enemy.alive = false;
  tick(enemy);
  assert.deepEqual(hits, ['crew']);
  assert.deepEqual(hands, { L: null, R: null });
  assert.equal(rifle.prop.parent, chest);
  rifle.dispose();
  assert.equal(mount.children.length, 0);
  assert.equal(rifle.prop.parent, null);
});
