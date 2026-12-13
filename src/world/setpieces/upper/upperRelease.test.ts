import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Interactions } from '../../../actors/interaction.ts';
import type { NpcActor } from '../../../ai/npcActor.ts';
import type { Player } from '../../../actors/player.ts';
import { buildRelease } from './upperRelease.ts';

const hands = () => ({
  handTargets: { L: null, R: null },
  handTargetNormals: { L: null, R: null },
  handTargetWeights: { L: 1, R: 1 },
});

test('the release uses the live interaction ray, changes sides and needs both bodies in reach', () => {
  const room = new THREE.Group();
  const uses = new Interactions();
  const jay = { body: new THREE.Vector3(21.46, 4, -0.96) };
  const body = hands();
  const other = { body: hands(), position: new THREE.Vector3(20, 4, 0), moving: false };
  let enabled = true;
  const r = buildRelease(
    room,
    uses,
    jay as unknown as Player,
    () => body,
    () => other as unknown as NpcActor,
    () => enabled,
  );
  const tick = (press: boolean, down: boolean, seconds: number) => {
    const origin = jay.body.clone().add(new THREE.Vector3(0, 1.7, 0));
    const dir = new THREE.Vector3(0, -0.54, -0.58).normalize();
    uses.update(seconds, origin, dir, press, down, true);
    return r.update(seconds);
  };
  assert.ok(r.mark().x < 20);
  assert.equal(tick(true, true, 2), false);
  assert.ok(body.handTargets.R);
  other.position.copy(r.mark());
  assert.equal(tick(false, true, 0.4), false);
  assert.ok(other.body.handTargets.R);
  assert.equal(tick(false, false, 0.7), false);
  assert.equal(body.handTargets.R, null);
  assert.equal(tick(true, true, 0.5), false);
  other.moving = true;
  assert.equal(tick(false, true, 0.7), false);
  other.moving = false;
  jay.body.x = 18.54;
  assert.ok(r.mark().x > 20);
  assert.equal(tick(true, true, 2), false);
  other.position.copy(r.mark());
  assert.ok(tick(false, true, 1));
  enabled = false;
  r.reset(true);
  assert.equal(body.handTargets.R, null);
  assert.equal(other.body.handTargets.R, null);
  tick(false, false, 0);
  assert.equal(uses.focus, null);
  r.dispose();
  assert.equal(room.children.length, 0);
});
