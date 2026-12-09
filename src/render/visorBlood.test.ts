import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { VisorBlood, VISOR_CLEAR_RADIUS } from './visorBlood.ts';

test('only heavy frontal events inside reach create peripheral flecks, held on pause', () => {
  const visor = new VisorBlood();
  const camera = new PerspectiveCamera();
  const p = new Vector3();
  const splash = (z: number, intensity: number, sever = false) => visor.splash(camera, p.set(0, 0, z), intensity, 1.6, sever);
  assert.equal(splash(1, 1), 0);
  assert.equal(splash(-2.2, 1), 0);
  assert.equal(splash(-1, 0.64), 0);
  assert.ok(splash(-1, 0.5, true) > 0);
  for (let i = 0; i < 7; i++) splash(-1, 1);
  assert.equal(visor.slots.length, 4);
  assert.ok(visor.slots.every(s => Math.hypot(s.x, s.y) > VISOR_CLEAR_RADIUS));
  visor.update(0);
  assert.ok(visor.slots.every(s => s.z === 0 && s.w > 0));
  visor.update(4.5);
  assert.ok(visor.slots.every(s => s.w === 0));
  splash(-1, 1);
  visor.clear();
  assert.ok(visor.slots.every(s => s.w === 0));
});
