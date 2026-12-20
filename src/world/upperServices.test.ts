import test from 'node:test';
import assert from 'node:assert/strict';
import { Interactions } from '../actors/interaction.ts';
import type { UpperSession } from '../app/episodes/ep04/upperDeck.ts';
import { wireUpperServices } from '../app/upperServices.ts';
import { clearWalk, type P3 } from '../ai/nav.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { buildHeadlessLevel } from './headlessSlice.ts';

test('both services routes have squad clearance, a working interlock and an extractor that resets on load', () => {
  const source = readLevel('upper_deck') as LevelData;
  const local = (id: string) => ['U24', 'U25', 'U26'].includes(id);
  const start = source.checkpoints.find(cp => cp.id === 'cp_ud_services')!;
  const { level, events } = buildHeadlessLevel(source.id, {
    id: source.id, seed: source.seed, areas: source.areas,
    playerStart: { room: start.room, pos: start.pos, yaw: start.yaw },
    rooms: source.rooms.filter(room => local(room.id)).map(room => ({
      ...room, visibleFrom: room.visibleFrom?.filter(local) ?? [],
    })),
    doors: source.doors.filter(door => door.between.every(local)),
    checkpoints: source.checkpoints.filter(cp => local(cp.room)),
    pickups: source.pickups?.filter(p => local(p.room)),
  });
  try {
    const radius = 0.36;
    const nav = level.navGraph();
    const entrance = { x: start.pos[0], y: start.pos[1], z: start.pos[2] };
    const reach = (to: P3, label: string) => {
      assert.ok(nav.findPath(entrance, to, { radius })?.length, label);
      const { x, y, z } = to;
      for (const c of level.collision.find(x - radius, z - radius, x + radius, z + radius, [], true)) {
        if (c.maxY <= y + 0.04 || c.minY >= y + 1.75) continue;
        const dx = Math.max(c.minX - x, 0, x - c.maxX);
        const dz = Math.max(c.minZ - z, 0, z - c.maxZ);
        assert.ok(Math.hypot(dx, dz) >= radius, label + ' blocked by ' + c.tag);
      }
    };
    const cold = { x: 8.7, y: 4, z: 8 };
    const shop = { x: 11.3, y: 4, z: 8 };
    reach(cold, 'manual release');
    assert.equal(nav.findPath(cold, shop, { radius }), null);
    // A generic locked-door prompt must never intercept the manual release.
    const interactions = new Interactions();
    const unregister = level.registerInteractions(interactions);
    const services = wireUpperServices({
      events, interactions, game: { flags: { ud_key: true } }, sound() {},
      level: {
        currentRoomId: () => 'U25',
        anchor: level.anchor.bind(level),
        setDoor: level.setDoor.bind(level),
        setLight: (id: string, state: 'off' | 'steady') => assert.ok(level.setLight(id, state), id),
      },
    } as unknown as UpperSession);
    const key = interactions.update(1 / 60, { ...cold, y: 5.68 }, { x: 1, y: 0, z: 0 }, true, true, true);
    assert.equal(key?.id, 'ud_workshop_bypass');
    services.dispose();
    unregister();
    level.pryDoor('D_U25_U26', 1, 0);
    assert.ok(clearWalk(level.collision, cold, shop, radius), 'workshop threshold');
    for (const id of ['u24_cook', 'u24_katie', 'u25_loader', 'u25_stockman', 'u25_katie', 'u26_katie', 'u26_fitter', 'u26_wireman']) {
      reach(level.anchor(id)!.pos, id);
    }
    for (const id of ['u24_extractor', 'u26_override']) {
      const { pos, yaw } = level.anchor(id)!;
      reach({ x: pos.x + Math.sin(yaw), y: 4, z: pos.z + Math.cos(yaw) }, id);
    }
    for (const { id, pos } of [...level.source.checkpoints, ...level.source.pickups ?? []]) {
      reach({ x: pos[0], y: pos[1], z: pos[2] }, id);
    }
    reach({ x: 28, y: 4, z: 3.1 }, 'return to court');
    const fan = level.soundLoops().find(loop => loop.room === 'U24' && loop.sound === 'freightFanLoop');
    assert.ok(fan?.active);
    assert.equal(fan.active(), true);
    events.emit('upper:services', { off: true, override: false });
    assert.equal(fan.active(), false);
    events.emit('level:reset', {});
    assert.equal(fan.active(), true);
  } finally {
    level.dispose();
  }
});
