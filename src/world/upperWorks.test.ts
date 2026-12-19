import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearWalk, type P3 } from '../ai/nav.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { buildHeadlessLevel } from './headlessSlice.ts';
import { PLANT_DOORS, WASHROOM } from './setpieces/priyaArmFight.ts';
import { plantPosts } from '../app/upperPlant.ts';

// Only the three service rooms need to be meshed. Their shells already have the external door openings.
function serviceRooms() {
  const source = readLevel('upper_deck') as LevelData;
  const local = (id: string) => ['U13', 'U14', 'U15'].includes(id);
  const doors = source.doors.filter(d => d.between.every(local));
  const start = source.checkpoints.find(cp => cp.id === 'cp_ud_plant')!;
  return buildHeadlessLevel(source.id, {
    id: source.id, seed: source.seed, areas: source.areas,
    playerStart: { room: start.room, pos: start.pos, yaw: start.yaw },
    rooms: source.rooms.filter(r => local(r.id)).map(r => ({
      ...r, props: r.props?.filter(p => p.kit !== 'door_sign' || doors.some(d => d.id === p.params?.['door'])),
    })),
    doors,
    checkpoints: source.checkpoints.filter(cp => local(cp.room)),
    pickups: source.pickups?.filter(p => local(p.room)),
  });
}

test('service approach marks, individual plant entrances, supplies and checkpoints remain reachable', () => {
  const { level: built, events } = serviceRooms();
  try {
    const nav = built.navGraph();
    const clear = ({ x, y, z }: P3, id: string) => {
      const r = 0.36;
      for (const c of built.collision.find(x - r, z - r, x + r, z + r, [], true)) {
        if (c.maxY <= y + 0.04 || c.minY >= y + 1.75) continue;
        const dx = Math.max(c.minX - x, 0, x - c.maxX);
        const dz = Math.max(c.minZ - z, 0, z - c.maxZ);
        assert.ok(Math.hypot(dx, dz) >= r, id + ' obstructed by ' + c.tag);
      }
    };
    const set = (id: string, open: boolean) => {
      assert.ok(built.setDoor(id, open ? 'open' : 'locked'), id);
      built.pryDoor(id, open ? 1 : 0, 0);
    };
    for (const door of PLANT_DOORS) set(door.id, false);
    for (const d of [...PLANT_DOORS, WASHROOM]) {
      clear(d.outside, d.id);
      for (const to of PLANT_DOORS) {
        if (d !== to) assert.ok(nav.findPath(d.outside, to.outside)?.length, d.id + ' to ' + to.id);
      }
    }
    for (const d of PLANT_DOORS) {
      assert.equal(nav.findPath(d.outside, d.inside), null, 'sealed hall ' + d.id);
      set(d.id, true);
      clear(d.inside, d.id);
      assert.ok(clearWalk(built.collision, d.outside, d.inside, 0.36), d.id + ' threshold');
      for (const to of PLANT_DOORS) {
        assert.ok(nav.findPath(d.outside, to.inside)?.length, d.id + ' into hall toward ' + to.id);
      }
      set(d.id, false);
    }

    const checkpoint = (id: string) => {
      const cp = built.source.checkpoints.find(c => c.id === id);
      assert.ok(cp, id);
      const [x, y, z] = cp.pos;
      clear({ x, y, z }, id);
      return { x, y, z };
    };
    const plant = checkpoint('cp_ud_plant');
    const ring = checkpoint('cp_ud_ring');
    const lock = checkpoint('cp_ud_lock');
    const isolation = built.anchor('ud_steam_reader');
    assert.ok(isolation);
    clear(isolation.pos, 'steam isolation');
    assert.ok(nav.findPath(plant, isolation.pos)?.length, 'reach the shutoff without crossing Plant');
    set('D_U13_U15', true);
    for (const start of [checkpoint('cp_ud_isolated'), checkpoint('cp_ud_outlet')]) {
      assert.ok(nav.findPath(start, lock)?.length, 'a perimeter restart never forces the fight');
    }
    for (const id of [...plantPosts, 'ud_plant_outlet']) {
      const mark = built.anchor(id);
      assert.ok(mark, id);
      clear(mark.pos, id);
      assert.ok(nav.findPath(ring, mark.pos)?.length, id);
    }
    const jet = built.soundLoops().find(loop => loop.room === 'U14' && loop.sound === 'ductHiss');
    assert.ok(jet?.active);
    events.emit('upper:steam', { isolated: true });
    assert.equal(jet.active(), false, 'no hiss while the line is isolated');
    events.emit('level:reset', {});
    assert.equal(jet.active(), true, 'fresh visit starts with a live steam line');
    events.emit('upper:steam', { isolated: true });
    assert.equal(jet.active(), false, 'loading an isolated checkpoint silences the leak again');
    set('D_U13_U14_W', true);
    assert.ok(nav.findPath(plant, ring)?.length, 'west entrance to hall checkpoint');
    set('D_U13_U14_W', false);
    set('D_U13_U14_N', true);
    set('D_U13_U15', true);
    assert.ok(nav.findPath(ring, lock)?.length, 'north exit to Operations Lock');
    for (const pickup of built.source.pickups ?? []) {
      const [x, y, z] = pickup.pos;
      const from = pickup.room === 'U15' ? lock : pickup.room === 'U14' ? ring : plant;
      clear({ x, y, z }, pickup.id);
      assert.ok(nav.findPath(from, { x, y, z })?.length, pickup.id);
    }
    for (const id of ['ud_ring_nw', 'ud_ring_ne', 'ud_ring_se', 'ud_ring_sw', 'ud_plant_centre', 'ud_breaker_panel', 'ud_lock_centre']) {
      const mark = built.anchor(id);
      assert.ok(mark, id);
      clear(mark.pos, id);
      assert.ok(nav.findPath(plant, mark.pos)?.length, id);
    }
  } finally {
    built.dispose();
  }
});
