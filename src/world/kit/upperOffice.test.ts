import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { DOOR_JAMB_SCREEN } from './doors.ts';
import { SLICE_PROPS } from './slice.ts';
import { DOOR_H, DOOR_W } from './types.ts';
import { UPPER_OFFICE_PIECES } from './upperOffice.ts';

const materials = new Proxy({} as Record<string, THREE.Material>, {
  get: (target, key: string) => (target[key] ??= new THREE.MeshStandardMaterial()),
}) as unknown as Materials;

function make(id: string, params: Record<string, string | boolean | number> = {}) {
  const def = UPPER_OFFICE_PIECES.find((piece) => piece.id === id);
  assert.ok(def, id);
  return def.generate(params, new Rng(7), materials);
}

test('watch office fittings leave the pressure slide opening and controls unobstructed on both faces', () => {
  const opening = new THREE.Box3(new THREE.Vector3(-DOOR_W / 2, 0, 0), new THREE.Vector3(DOOR_W / 2, DOOR_H - 0.001, 1));
  for (const reverse of [false, true]) {
    const out = make('ud_office_surround', { reverse });
    assert.equal(out.colliders.length, 0);
    const { x, y, offset, width, height } = DOOR_JAMB_SCREEN;
    const screen = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(reverse ? -x : x, y, offset + 0.5), new THREE.Vector3(width, height, 1));
    for (const piece of out.object.children) {
      const bounds = new THREE.Box3().setFromObject(piece);
      assert.ok(!bounds.intersectsBox(opening), 'trim in door opening');
      assert.ok(!bounds.intersectsBox(screen), 'trim obscures status panel');
    }
  }
});

test('watch furniture preserves the shared collision proxies and addressable feed surfaces', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const labels: string[] = [];
  const ctx = new Proxy({ fillText: (s: string) => labels.push(s) }, {
    get: (obj, key) => Reflect.get(obj, key) ?? (() => undefined),
  });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ getContext: () => ctx }) } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'document', previous);
    else Reflect.deleteProperty(globalThis, 'document');
  });
  for (const [kit, base, prefix] of [['ud_office_desk', 'security_monitor', 'feed'], ['ud_office_bank', 'cctv_wall', 'cctv']] as const) {
    const params = { id: kit, camera: 'TEST CHANNEL', feed: 'static' };
    const original = SLICE_PROPS.find((d) => d.id === base)!.generate(params, new Rng(7), materials);
    const out = make(kit, params);
    assert.deepEqual(out.colliders, original.colliders);
    const glass = out.object.getObjectByName(`${prefix}:${kit}`);
    assert.ok(glass?.userData.dynamic, 'glass must survive room merging');
    for (const id of ['other', kit]) {
      labels.length = 0;
      for (const { event, fn } of out.listeners ?? []) if (event === 'camera:feed') fn({ id, state: 'live' });
      out.tick!(id === kit ? 2 : 1, 1);
      assert.equal(labels.includes(params.camera), id === kit);
    }
  }
});
