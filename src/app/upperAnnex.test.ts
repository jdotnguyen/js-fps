import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Interactions } from '../actors/interaction.ts';
import { EventBus } from '../core/events.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Flags } from '../game/upperDeck.ts';
import type { SetPieceEnemies } from '../world/setpieces/types.ts';
import type { UpperSession } from './episodes/ep04/upperDeck.ts';
import { annexPosts, wireUpperAnnex } from './upperAnnex.ts';

const source = readLevel('upper_deck') as LevelData;
const anchors = new Map(source.rooms.flatMap(r => r.anchors ?? []).map(a => [a.id, new THREE.Vector3(...a.pos)]));

function setup(flags: Flags) {
  const events = new EventBus();
  const interactions = new Interactions();
  const body = new THREE.Vector3();
  const alive = new Set<string>();
  const woke: string[] = [];
  const enemies: SetPieceEnemies = {
    spawn(_variant, pos, _yaw, options) {
      const id = options!.id!;
      assert.ok(!alive.has(id), id);
      alive.add(id);
      return {
        id, get alive() { return alive.has(id); },
        feet: () => pos, head: () => pos,
        hunt() { woke.push(id); },
        errand() {}, attacking: () => false,
        remove() { alive.delete(id); },
      };
    },
  };
  const annex = wireUpperAnnex({
    level: {
      setLight() {}, setDoor() {}, currentRoomId: () => 'U21',
      anchor: (id: string) => ({ pos: anchors.get(id), yaw: 0 }),
    },
    enemies, events, interactions, player: { body }, game: { flags },
  } as unknown as UpperSession, () => {}, () => {});
  const kill = (id: string) => {
    alive.delete(id);
    events.emit('enemy:died', { id, variant: 'shambler', group: null, x: 0, y: 0, z: 0, by: null });
  };
  annex.restore();
  return { annex, woke, alive, body, events, kill, interactions };
}

test('the drive panel follows the service card and releases its interaction on disposal', () => {
  const flags = { ud_card: true, ud_driven: false };
  const s = setup(flags);
  const at = anchors.get('ud_motor_reader')!.clone().add(new THREE.Vector3(0, 1.6, 0));
  const dir = anchors.get('ud_motor_start')!.clone().sub(at).normalize();
  const target = () => s.interactions.pick(at, dir)?.item.id;
  assert.equal(target(), undefined);
  flags.ud_driven = true;
  flags.ud_card = false;
  s.annex.restore();
  assert.equal(target(), undefined);
  flags.ud_card = true;
  assert.equal(target(), 'ud_motor');
  s.annex.dispose();
  assert.equal(target(), undefined);
});

test('a drained run can evade the bridge pack, with radio protection unless Jay attacks', () => {
  const flags = { ud_card: true, ud_driven: true, ud_patch: false, ud_sump: true };
  const s = setup(flags);
  const bridge = 'ud_span_mechanic';
  const at = anchors.get(bridge)!;
  s.body.set(at.x, 4, -24);
  s.annex.update(1, 'U21');
  assert.deepEqual([...s.alive].sort(), [...annexPosts].sort());
  assert.deepEqual(s.woke, []);
  s.body.copy(at).add(new THREE.Vector3(-4, 0, 0));
  s.annex.update(1, 'U21');
  assert.equal(s.woke.length, 0);
  s.events.emit('enemy:hit', { id: bridge, region: 'torso', amount: 1, severed: null, killed: false, weakSpot: false, by: 'player' });
  assert.deepEqual(s.woke, [bridge]);
  s.kill(bridge);
  flags.ud_patch = true;
  s.annex.update(1, 'U21');
  assert.ok(!s.alive.has(bridge));
  s.annex.dispose();
  assert.equal(s.alive.size, 0);
  const resumed = setup({ ...flags });
  resumed.body.set(at.x, 4, -24);
  resumed.annex.update(1, 'U21');
  assert.ok(!resumed.alive.has(bridge));
  assert.equal(resumed.alive.size, annexPosts.length - 1);
  assert.deepEqual(resumed.woke, []);
  resumed.annex.dispose();
});

test('looking for supplies against the gallery wall does not wake the crew on the other side', () => {
  const s = setup({ ud_card: true, ud_driven: true, ud_patch: true });
  const at = anchors.get('ud_span_mechanic')!;
  s.body.set(at.x, 4, -36);
  s.annex.update(1, 'U22');
  assert.ok(!s.woke.includes('ud_span_mechanic'));
  s.body.copy(at);
  s.annex.update(1, 'U21');
  assert.ok(s.woke.includes('ud_span_mechanic'));
  s.annex.dispose();
});

test('a legacy lock visit does not add a fight on the way back', () => {
  const s = setup({ ud_card: true, ud_driven: true, ud_motor: true, ud_lock: true });
  s.annex.update(1, 'U21');
  s.annex.update(1, 'U22');
  assert.equal(s.alive.size, 0);
  s.annex.dispose();
});
