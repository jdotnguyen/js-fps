import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Interactions } from '../actors/interaction.ts';
import { EventBus } from '../core/events.ts';
import { registerFixture } from '../world/kit/upperResidentialParts.ts';
import { PieceBuilder } from '../world/kit/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { wireStorage } from './upperStorage.ts';

test('key, ammo and restricted supplies survive a return without duplicating a pickup', () => {
  const interactions = new Interactions();
  const flags: UpperSession['game']['flags'] = {};
  const group = new THREE.Group();
  const key = new THREE.Group();
  key.name = 'ud_maintenance_key';
  group.add(key);
  for (const [i, id] of ['maintenance_locker', 'bunk_a_locker', 'security_locker'].entries()) {
    const node = new THREE.Group();
    node.position.x = i;
    group.add(node);
    registerFixture(new PieceBuilder(), id, 'locker', node, 0, () => {});
  }
  let ammo = 0;
  let finds = 0;
  const session = {
    game: { flags }, interactions, events: new EventBus(), sound() {},
    giveAmmo(n: number) { ammo += n; },
    level: { currentRoomId: () => 'U08', roomGroup: (id: string) => id === 'U08' ? group : new THREE.Group() },
  } as unknown as UpperSession;
  const wire = () => wireStorage(session, true, () => {}, () => finds++);
  const focus = (x: number) => interactions.pick({ x, y: 0, z: 1 }, { x: 0, y: 0, z: -1 })?.item;
  let storage = wire();
  storage.start();
  function use(x: number) {
    interactions.update(0.1, { x, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }, true, false, true);
    storage.update(1);
  }
  use(1);
  assert.ok(!flags.ud_bunk_a_locker);
  use(0);
  assert.ok(key.visible);
  use(0);
  assert.ok(flags.ud_key && !key.visible);
  assert.equal(focus(0)?.prompt, 'Close locker');
  use(1);
  use(1);
  assert.ok(ammo > 0);
  assert.equal(focus(1)?.prompt, 'Close locker');
  const reward = ammo;
  storage.dispose();
  assert.equal(interactions.pick({ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 }), null);
  storage = wire();
  storage.start();
  assert.equal(key.visible, false);
  assert.equal(focus(0)?.id, 'ud_maintenance_locker');
  for (const x of [0, 0, 0, 1, 1, 1, 2, 2]) use(x);
  assert.equal(finds, 1);
  assert.equal(ammo, reward);
  flags.ud_card = true;
  use(2);
  use(2);
  assert.ok(ammo > reward);
  storage.dispose();
});
