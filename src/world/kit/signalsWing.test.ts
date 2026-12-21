import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { CALL_LINES } from '../setpieces/signalsWing/steps.ts';
import { SIGNALS_WING_PIECES } from './signalsWing.ts';
import type { PieceOutput } from './types.ts';

const piece = (id: string) => SIGNALS_WING_PIECES.find((p) => p.id === id)!.generate({ counter: id === 'signals_receiver' }, new Rng(id), {} as Materials);

function send(p: PieceOutput, event: string, payload: unknown = {}): void {
  for (const listener of p.listeners ?? []) if (listener.event === event) listener.fn(payload);
  p.tick?.(1, 0.05);
}

test('reel transport follows local power, room occupancy and treatment across a restore', () => {
  const bank = piece('signals_reels');
  const active = bank.soundLoops![0]!.active!;
  send(bank, 'room:entered', { id: 'E02_signals_exchange' });
  assert.ok(active());
  for (const dark of [true, true, false, false]) {
    send(bank, 'signals:dark', { dark, silent: true });
    assert.equal(active(), !dark);
  }
  send(bank, 'signals:step', { step: 'stitching' });
  assert.ok(!active());
  send(bank, 'level:reset');
  assert.ok(active());
  send(bank, 'room:entered', { id: 'E01_signals_hall' });
  assert.ok(!active());
});

function glow(p: PieceOutput): string[] {
  const names: string[] = [];
  p.object.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material;
    if (m instanceof THREE.MeshStandardMaterial && m.emissive.getHex() && m.emissiveIntensity > 0) names.push(m.name);
    if (m instanceof THREE.MeshBasicMaterial && m.blending === THREE.AdditiveBlending) names.push('spill');
  });
  return names.sort();
}

test('each live jack selects its own call, including on a nonsequential restore, and only one end of each patch lead is shown', () => {
  const board = piece('signals_board');
  const patched = [5, 2];
  const lit = [1, 3, 4, 6];
  send(board, 'signals:board', { lit, patched, playing: 2 });
  for (const n of CALL_LINES) {
    const jack = board.interactions!.find((i) => i.id === 'signals_line_' + n)!;
    assert.equal(jack.enabled!(), lit.includes(n));
    const calls: unknown[] = [];
    jack.use((event, payload) => calls.push({ event, payload }));
    assert.deepEqual(calls, [{ event: 'signals:use', payload: { what: 'line', id: n } }]);
    const lead = (suffix: string) => board.object.getObjectByName('signals-cord-' + n + '-' + suffix)!.visible;
    assert.equal(lead('patched'), patched.includes(n));
    assert.equal(lead('parked'), !patched.includes(n));
    assert.equal(glow(board).includes('signals-line-ring-' + n), jack.enabled!());
    assert.equal(glow(board).includes('signals-line-lamp-' + n), patched.includes(n));
  }
  send(board, 'level:reset');
  assert.ok(board.interactions!.every((i) => !i.enabled!()));
  assert.ok(glow(board).every((key) => !key.startsWith('signals-line-')));
});

test('attaching the transfer to a rotated wall keeps the pull in the vertical plane of its hinge', () => {
  const p = piece('signals_breaker');
  const grip = p.object.getObjectByName('signals-transfer-grip')!;
  p.object.rotation.y = Math.PI / 2;
  const room = new THREE.Group();
  room.add(p.object);
  for (const child of [...p.object.children]) if (child.userData.dynamic) room.attach(child);
  const point = () => p.object.worldToLocal(grip.getWorldPosition(new THREE.Vector3()));
  const up = point();
  send(p, 'signals:breaker', { id: 'hall', thrown: true, instant: true });
  const down = point();
  assert.ok(down.y < up.y);
  assert.ok(Math.abs(down.x - up.x) < 1e-6);
});

test('the blackout and silent restore reach the powered dressing, including simulated light through the blinds', () => {
  for (const id of ['signals_desk', 'signals_reels', 'signals_receiver', 'signals_inspection', 'signals_blind', 'signals_glass_lamp', 'signals_board', 'signals_phone']) {
    const p = piece(id);
    send(p, 'signals:board', { lit: [], patched: CALL_LINES, playing: null });
    const normal = glow(p);
    assert.ok(normal.length, id);
    send(p, 'signals:dark', { dark: true, silent: false });
    assert.deepEqual(glow(p), [], id);
    send(p, 'signals:dark', { dark: false, silent: true });
    assert.deepEqual(glow(p), normal, id);
    send(p, 'signals:dark', { dark: true, silent: true });
    send(p, 'level:reset');
    assert.deepEqual(glow(p), normal.filter((key) => !key.startsWith('signals-line-')), id);
  }
});

test('the receiver remains movable after the level lifts out dynamic roots and merges the room', () => {
  const phone = piece('signals_phone');
  phone.object.rotation.y = Math.PI;
  const room = new THREE.Group();
  for (const child of [...phone.object.children]) if (child.userData.dynamic) room.attach(child);
  const receiver = room.getObjectByName('signals-handset');
  assert.ok(receiver);
  const up = receiver.getWorldPosition(new THREE.Vector3());
  send(phone, 'signals:phone_pose', { time: 10 });
  assert.ok(receiver.getWorldPosition(new THREE.Vector3()).y < up.y);
  send(phone, 'signals:phone_pose', { time: -1 });
  assert.ok(receiver.getWorldPosition(new THREE.Vector3()).distanceTo(up) < 1e-5);
});

test('the bridge vent deflects into the room and restores without losing the wall transform', () => {
  const vent = piece('signals_vent');
  vent.object.rotation.y = Math.PI;
  const room = new THREE.Group();
  const hinge = vent.object.children.find(child => child.userData.dynamic)!;
  room.attach(hinge);
  const placement = hinge.quaternion.clone();
  const bounds = () => new THREE.Box3().setFromObject(hinge);
  const closed = bounds().max.z;
  send(vent, 'signals:vent', { open: true });
  const bent = bounds().max.z;
  assert.ok(bent > closed);
  send(vent, 'signals:duct_at', { at: { x: 4, y: 36, z: -95 } });
  assert.ok(bounds().max.z > bent);
  send(vent, 'signals:duct_at', { at: null });
  assert.equal(bounds().max.z, bent);
  assert.ok(placement.angleTo(hinge.quaternion) < 1e-5);
});
