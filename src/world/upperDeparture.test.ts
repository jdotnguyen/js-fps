import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DEFAULT_MOTOR } from '../actors/motor.ts';
import { clearWalk } from '../ai/nav.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { buildHeadlessLevel } from './headlessSlice.ts';

test('Departure is walkable from both starts to the scanner, and only the authorised crossing reaches Access', () => {
  // Only build the two sides of the seam. Keep their actual shell, props, collision and reader.
  const data = readLevel('upper_deck') as LevelData;
  const rooms = new Set(['UR15a', 'U01']);
  const { level } = buildHeadlessLevel(data.id, {
    ...data,
    rooms: data.rooms.filter(r => rooms.has(r.id)).map(r => ({ ...r, visibleFrom: [] })),
    doors: data.doors.filter(d => d.between.every(id => rooms.has(id))),
    checkpoints: data.checkpoints.filter(cp => rooms.has(cp.room)),
    pickups: [],
  });
  try {
    const nav = level.navGraph();
    const radius = DEFAULT_MOTOR.radius;
    const at = (id: string) => {
      const mark = level.anchor('ud_departure_' + id);
      assert.ok(mark, id);
      return mark.pos;
    };
    const platform = at('platform');
    const corner = at('crossing');
    const reader = at('reader');
    for (const from of [new THREE.Vector3(...data.playerStart.pos), at('katie')]) {
      assert.ok(clearWalk(level.collision, from, platform, radius), 'both bodies clear the open boarding gap');
      assert.ok(nav.findPath(from, reader, { radius })?.length, 'accessible route over the track');
    }
    assert.ok(clearWalk(level.collision, platform, corner, radius), 'clear platform aisle');
    assert.ok(clearWalk(level.collision, corner, reader, radius), 'clear catwalk');
    const id = 'D_UR15a_U01';
    const device = level.panelDevice(id, reader);
    assert.ok(device && reader.distanceTo(new THREE.Vector3().copy(device.pos).setY(reader.y)) < 1, 'reader in reach');
    const destination = data.checkpoints.find(cp => cp.id === 'cp_ud_start');
    assert.ok(destination);
    const inside = new THREE.Vector3(...destination.pos);
    const outside = new THREE.Vector3(inside.x, reader.y, reader.z);
    assert.equal(nav.direct(outside, inside, radius), false, 'locked leaf blocks the crossing');
    assert.equal(level.unlock(id, 'player'), false, 'Jay cannot bypass Katie');
    assert.ok(level.setDoor(id, 'open'));
    assert.ok(level.pryDoor(id, 1, 0));
    assert.ok(nav.direct(outside, inside, radius), 'no residual wall or false door across the threshold');
    assert.ok(nav.findPath(reader, inside, { radius })?.length, 'Katie can lead through the slide');
  } finally {
    level.dispose();
  }
});
