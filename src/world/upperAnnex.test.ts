import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { DEFAULT_MOTOR, moveBody } from '../actors/motor.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import { powerState } from '../game/upperPower.ts';
import { motorState } from '../game/upperMotor.ts';
import { annexPosts } from '../app/upperAnnex.ts';
import { buildHeadlessLevel } from './headlessSlice.ts';

function buildAnnex() {
  const source = readLevel('upper_deck') as LevelData;
  const local = (id: string) => ['U13', 'U21', 'U22', 'U23', 'U15'].includes(id);
  const start = source.checkpoints.find(cp => cp.id === 'cp_ud_annex')!;
  return buildHeadlessLevel(source.id, {
    id: source.id, seed: source.seed, areas: source.areas,
    playerStart: { room: start.room, pos: start.pos, yaw: start.yaw },
    rooms: source.rooms.filter(r => local(r.id)),
    doors: source.doors.filter(d => d.between.every(local)),
    checkpoints: source.checkpoints.filter(cp => local(cp.room)),
    pickups: source.pickups?.filter(p => local(p.room)),
  });
}

test('drive hall crossings, control approaches and motor return survive sump shedding and reset', () => {
  const { level, events } = buildAnnex();
  try {
    const at = (x: number, z: number, y = 4) => ({ x, y, z, vy: 0, grounded: true });
    const start = at(55.7, -24);
    const walk = (body: ReturnType<typeof at>, x: number, z: number, blocked = false) => {
      const steps = Math.ceil(Math.hypot(x - body.x, z - body.z) * 16);
      const dx = (x - body.x) / steps;
      const dz = (z - body.z) / steps;
      for (let i = 0; i < steps; i++) moveBody(body, dx, dz, 1 / 60, DEFAULT_MOTOR, level.collision.forPlayer);
      assert.equal(Math.hypot(body.x - x, body.z - z) > 0.05, blocked, JSON.stringify({ body, x, z }));
    };
    const open = (door: string) => {
      assert.ok(level.setDoor(door, 'open'), door);
      level.pryDoor(door, 1, 0);
    };
    open('D_U13_U21');
    open('D_U21_U22');
    const nav = level.navGraph();
    function crossing(lower: boolean) {
      const path = nav.findPath(start, at(84, -24));
      assert.ok(path?.length, 'a route exists in both directions');
      assert.equal(path.some(p => p.z < -28), !lower, 'guidance uses the shorter crossing only while drained');
      assert.equal(nav.direct(at(84, -24), start, 0.36), lower, 'AI can walk the reverse route when drained');
    }
    crossing(false);
    for (const id of [...annexPosts, 'ud_motor_reader', 'ud_sump_reader']) {
      const anchor = level.anchor(id);
      assert.ok(anchor, id);
      assert.ok(nav.findPath(start, anchor.pos)?.length, id);
    }
    for (const point of [...level.source.checkpoints, ...level.source.pickups ?? []]) {
      if (point.room !== 'U21' && point.room !== 'U22') continue;
      const [x, y, z] = point.pos;
      const body = at(x, z, y);
      assert.ok(nav.findPath(start, body)?.length, point.id);
      moveBody(body, 0, 0, 1 / 60, DEFAULT_MOTOR, level.collision.forPlayer);
      assert.ok(Math.hypot(body.x - x, body.z - z, body.y - y) < 0.05, point.id);
    }
    function span(reverse: boolean) {
      const body = at(reverse ? 87 : 56, -30);
      walk(body, 72, -30);
      assert.ok(body.y > 5, 'over the sump');
      walk(body, reverse ? 56 : 87, -30);
      assert.ok(body.grounded && body.y < 4.05);
    }
    const pump = level.soundLoops().find(s => s.room === 'U22' && s.sound === 'fertigationPump');
    const motor = level.soundLoops().find(s => s.room === 'U21' && s.sound === 'freightHoistMotor');
    function checkButtons() {
      for (const [room, mesh, anchor] of [
        ['U22', 'ud_sump_button', 'ud_drain_start'],
        ['U21', 'ud_motor_button', 'ud_motor_start'],
        ['U21', 'ud_jog_left', 'ud_jog_left'],
        ['U21', 'ud_jog_right', 'ud_jog_right'],
      ] as const) {
        const button = level.roomGroup(room)!.getObjectByName(mesh)!;
        const world = button.getWorldPosition(new Vector3());
        assert.ok(world.distanceTo(level.anchor(anchor)!.pos) < 0.4, mesh + ' left its interaction box');
      }
    }
    checkButtons();
    assert.ok(pump?.active && motor?.active);
    assert.equal(pump.active(), false);
    assert.equal(motor.active(), false);
    span(false);
    const trip = at(52, -24);
    walk(trip, 56, -24);
    walk(trip, 56, -36);
    walk(trip, 55, -36);
    walk(trip, 55, -39);
    walk(trip, 59, -39);
    walk(at(56, -24), 84, -24, true);
    walk(at(84, -24), 56, -24, true);
    events.emit('upper:power', powerState({ ud_sump: true }));
    assert.equal(pump.active(), true);
    crossing(true);
    walk(at(56, -24), 84, -24);
    events.emit('upper:power', powerState({ ud_sump: false }));
    crossing(false);
    events.emit('upper:power', powerState({ ud_sump: true }));
    crossing(true);
    walk(at(64, -20), 61, -20, true);
    events.emit('upper:drive', motorState({ ud_motor: true }));
    checkButtons();
    assert.equal(motor.active(), true);
    open('D_U21_U23');
    open('D_U23_U15');
    assert.ok(nav.findPath(at(84, -24), at(56, -12))?.length, 'Cable Return with ring shortcut sealed');
    const exit = at(84, -24);
    walk(exit, 84, -20);
    walk(exit, 64, -20);
    walk(exit, 64, -16);
    walk(exit, 56, -16);
    walk(exit, 56, -12);
    events.emit('upper:power', powerState({ ud_sump: false }));
    assert.equal(pump.active(), false);
    assert.equal(motor.active(), true);
    walk(at(84, -24), 56, -24, true);
    span(true);
    walk(at(64, -20), 84, -20);
    events.emit('level:reset', {});
    checkButtons();
    assert.equal(motor.active(), false);
    walk(at(64, -20), 61, -20, true);
    crossing(false);
  } finally {
    level.dispose();
  }
});

test('a saved open sump applied before async nav preparation still closes and reopens', async () => {
  const { level, events } = buildAnnex();
  try {
    const from = level.anchor('ud_motor_reader')!.pos;
    const to = { x: 56, y: 4, z: -24 };
    const drained = powerState({ ud_sump: true });
    events.emit('upper:power', drained);
    const nav = await level.buildNavAsync();
    for (const state of [drained, powerState({}), drained]) {
      events.emit('upper:power', state);
      const path = nav.findPath(from, to);
      assert.ok(path?.length);
      assert.equal(path.some(p => p.z < -28), !state.sump);
    }
    assert.equal(level.navGraph(), nav);
  } finally {
    level.dispose();
  }
});
