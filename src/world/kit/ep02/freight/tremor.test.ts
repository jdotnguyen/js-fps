import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import '../../../headlessSlice.ts';
import { Rng } from '../../../../core/rng.ts';
import type { Materials } from '../../../../render/materials.ts';
import type { PieceOutput } from '../../types.ts';
import { radio } from './radio.ts';
import { APRON_GRILLE, GATE_REACH, apron } from './study.ts';
import { DustPool, StalkerTremor, TREMOR, footfallFalloff, impactFelt, type TremorImpact } from './tremor.ts';

const DT = 1 / 60;
const materials = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => t[k] ??= new THREE.MeshStandardMaterial(),
}) as unknown as Materials;

/** Feed `frames` poses moving from `from` by `step` (m per frame); returns the impacts reported. */
function drive(tremor: StalkerTremor, from: THREE.Vector3, step: THREE.Vector3, frames: number): TremorImpact[] {
  const hits: TremorImpact[] = [];
  for (let i = 0; i < frames; i++) {
    tremor.push({ active: true, at: { x: from.x, y: from.y, z: from.z } });
    const hit = tremor.step(DT);
    if (hit) hits.push(hit);
    from.add(step);
  }
  return hits;
}

const still = new THREE.Vector3();

test('the floor shakes under its gait, falls off with distance, and is still while it stands listening', () => {
  const tremor = new StalkerTremor();
  const at = new THREE.Vector3(10, 0, 10);
  drive(tremor, at, new THREE.Vector3(2 * DT, 0, 0), 60);
  assert.ok(tremor.active);
  assert.ok(tremor.gait > TREMOR.prowl && tremor.gait < 1, `a walk shakes partly (${tremor.gait.toFixed(2)})`);
  assert.equal(tremor.shakeAtDistance(0), tremor.gait);
  assert.equal(tremor.shakeAtDistance(TREMOR.reach), 0);
  assert.ok(footfallFalloff(TREMOR.near) === 1 && footfallFalloff((TREMOR.near + TREMOR.reach) / 2) < 1);
  drive(tremor, at, still, 60);
  assert.equal(tremor.gait, 0, 'standing still is silent');
  assert.ok(impactFelt(1, 0) === 1 && impactFelt(1, TREMOR.impactReach) === 0);
});

test('a drop off the catwalk lands once', () => {
  const tremor = new StalkerTremor();
  const at = new THREE.Vector3(0, 2.6, 0);
  assert.deepEqual(drive(tremor, at, still, 10), []);
  const hits = drive(tremor, at, new THREE.Vector3(0, -6 * DT, 0), 26);
  at.y = 0;
  hits.push(...drive(tremor, at, still, 60));
  assert.equal(hits.length, 1);
  assert.equal(hits[0]!.kind, 'landing');

  // Climbing down slowly is not a landing.
  const slow = new StalkerTremor();
  const from = new THREE.Vector3(0, 2.6, 0);
  drive(slow, from, still, 5);
  assert.deepEqual(drive(slow, from, new THREE.Vector3(0, -1 * DT, 0), 160), []);
});

test('a charge stopped short reports one hard stop; slowing down gradually does not', () => {
  const tremor = new StalkerTremor();
  const at = new THREE.Vector3();
  assert.deepEqual(drive(tremor, at, new THREE.Vector3(5 * DT, 0, 0), 40), []);
  const hits = drive(tremor, at, still, 90);
  assert.equal(hits.length, 1);
  assert.equal(hits[0]!.kind, 'stop');
  assert.ok(hits[0]!.strength >= 0.35 && hits[0]!.strength <= 1);

  const easy = new StalkerTremor();
  const from = new THREE.Vector3();
  drive(easy, from, new THREE.Vector3(5 * DT, 0, 0), 40);
  const eased: TremorImpact[] = [];
  for (let i = 0; i < 150; i++) eased.push(...drive(easy, from, new THREE.Vector3(Math.max(0, 5 - i * 0.04) * DT, 0, 0), 1));
  assert.deepEqual(eased, []);
});

test('a placement, a pause in the poses and an inactive pose never shake', () => {
  const tremor = new StalkerTremor();
  const at = new THREE.Vector3();
  drive(tremor, at, still, 5);
  at.set(20, 0, 0);
  assert.deepEqual(drive(tremor, at, still, 1), []);
  assert.equal(tremor.groundSpeed, 0, 'a jump is a placement');

  for (let i = 0; i < Math.ceil(TREMOR.silence / DT) + 2; i++) tremor.step(DT);
  assert.equal(tremor.active, false, 'no poses: not out');
  at.set(40, 0, 0);
  drive(tremor, at, still, 1);
  assert.equal(tremor.groundSpeed, 0, 'back out at a new place without a spike');

  tremor.push({ active: false, at: { x: 40, y: 0, z: 0 } });
  tremor.step(DT);
  assert.equal(tremor.active, false);
  tremor.reset();
  assert.equal(tremor.gait, 0);
});

test('a dust pool draws only while any particle lives, and wraps at its capacity', () => {
  const pool = new DustPool(8, 0x777065, 3);
  assert.equal(pool.points.visible, false);
  pool.emit(10, { at: { x: 0, y: 1, z: 0 }, spread: { x: 0.1, y: 0.1, z: 0.1 }, count: 0 });
  assert.equal(pool.points.visible, false, 'nothing thrown');
  pool.emit(10, { at: { x: 0, y: 1, z: 0 }, spread: { x: 0.1, y: 0.1, z: 0.1 }, count: 5, life: [2, 2] });
  assert.equal(pool.points.visible, true);
  assert.equal(pool.alive(10.5), 5);
  pool.emit(10.5, { at: { x: 0, y: 1, z: 0 }, spread: { x: 0, y: 0, z: 0 }, count: 20, life: [2, 2] });
  assert.equal(pool.alive(10.6), 8, 'never more than its capacity');
  pool.update(11);
  assert.equal(pool.points.visible, true);
  pool.update(12.6);
  assert.equal(pool.points.visible, false, 'hidden once the last has died');
  assert.equal(pool.alive(12.6), 0);
  pool.clear();
  assert.equal(pool.alive(10.6), 0);
});

test('a dust pool restarting its clock does not bring back the dead', () => {
  const pool = new DustPool(8, 0x777065, 5);
  pool.emit(0, { at: { x: 0, y: 1, z: 0 }, spread: { x: 0, y: 0, z: 0 }, count: 6, life: [1, 1] });
  pool.update(2);
  pool.emit(50, { at: { x: 0, y: 1, z: 0 }, spread: { x: 0, y: 0, z: 0 }, count: 2, life: [5, 5] });
  assert.equal(pool.alive(50.5), 2);
  const parent = new THREE.Group();
  parent.add(pool.points);
  pool.dispose();
  assert.equal(pool.points.parent, null);
});

test('a slam on the grille swings only the apron fittings hung near it, and keeps its light slots in order', () => {
  const out: PieceOutput = apron.generate({}, new Rng('apron'), materials);
  // The room's lights match the apron's eight fixtures by order: only the two by the bars swing.
  const fixtures = out.lightSlots.slice(0, 8);
  assert.ok(fixtures.every((s) => s.kind === 'wall'));
  assert.deepEqual(fixtures.map((s) => s.swing !== undefined), [false, false, false, false, false, true, true, false]);
  for (const s of fixtures) {
    if (!s.swing) continue;
    assert.ok(Math.hypot(s.swing.pivot[0] - APRON_GRILLE.x, s.swing.pivot[2] - APRON_GRILLE.z) < GATE_REACH);
    assert.equal(s.swing.amp, 0, 'still until struck');
  }
  const pivots: THREE.Object3D[] = [];
  out.object.traverse((o) => { if (o.name === 'freight-apron-fitting') pivots.push(o); });
  assert.equal(pivots.length, 2);
  const fire = (event: string, payload: unknown) => out.listeners?.filter((l) => l.event === event).forEach((l) => l.fn(payload));
  out.tick?.(1, DT);
  assert.ok(pivots.every((p) => p.rotation.x === 0));
  fire('freight:grille_slam', { strength: 1 });
  out.tick?.(1.2, 0.2);
  assert.ok(pivots.every((p) => Math.abs(p.rotation.x) > 1e-3), 'the slam swings them');
  fire('level:reset', null);
  out.tick?.(1.3, 0.1);
  assert.ok(pivots.every((p) => p.rotation.x === 0), 'a reset stills them');
});

test('the dropped radio is dressing only', () => {
  const out = radio.generate({}, new Rng('radio'), materials);
  assert.deepEqual(out.colliders, []);
  assert.deepEqual(out.lightSlots, []);
  assert.equal(out.interactions?.length ?? 0, 0);
  assert.equal(out.listeners?.length ?? 0, 0);
  assert.equal(out.tick, undefined);
  assert.equal(out.latchedProps?.length ?? 0, 0);
});
