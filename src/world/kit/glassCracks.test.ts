import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';
import { crackLayout, markCorners, type CrackState } from './glassCracks.ts';

// spec level-kit "Cracked glass stays on its pane" (openspec ep02-playtest-fixes D3). A stub 2D canvas: the crack
// textures draw nothing here, the layout and the geometry are real.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;
const reg = new KitRegistry({ glb: {} });

const PANES: Array<[number, number]> = [[3.9, 2.25], [3.9, 3.4], [2, 1.2], [1, 0.6], [0.8, 2]];

test('every crack mark lies inside the pane, for many seeds and pane sizes', () => {
  for (const state of ['cracked', 'shattered'] as CrackState[]) {
    for (const [w, h] of PANES) {
      for (let seed = 0; seed < 40; seed++) {
        for (const m of crackLayout(seed, state, w, h)) {
          for (const [x, y] of markCorners(m)) {
            assert.ok(Math.abs(x) <= w / 2 + 1e-9 && Math.abs(y) <= h / 2 + 1e-9, `${state} ${w}x${h} seed ${seed}: corner ${x.toFixed(3)},${y.toFixed(3)} is off the pane`);
          }
        }
      }
    }
  }
});

test('a crack is 3-6 marks of 0.5-0.9 m on the default pane, and the same every time for one seed', () => {
  for (let seed = 0; seed < 40; seed++) {
    const marks = crackLayout(seed, 'cracked', 3.9, 2.25);
    assert.ok(marks.length >= 3 && marks.length <= 6, `${marks.length} marks`);
    for (const m of marks) assert.ok(m.size >= 0.5 && m.size <= 0.9, `size ${m.size}`);
    assert.deepEqual(crackLayout(seed, 'cracked', 3.9, 2.25), marks);
  }
  assert.notDeepEqual(crackLayout(1, 'cracked', 3.9, 2.25), crackLayout(2, 'cracked', 3.9, 2.25));
});

test('the piece is hidden until glass:set cracks it, shows its marks, and hides again on reset', () => {
  const out = reg.create('glass_cracks', { id: 'g', seed: 7 }, new Rng(1), mats);
  const shown = (): number => {
    let n = 0;
    out.object.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).parent && o.parent !== out.object) {
        let v = true;
        for (let p: THREE.Object3D | null = o; p && p !== out.object.parent; p = p.parent) v &&= p.visible;
        if (v && o.parent!.type === 'Group') n++;
      }
    });
    return n;
  };
  const send = (event: string, payload: unknown): void => {
    for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
  };
  assert.equal(shown(), 0, 'intact');
  send('glass:set', { id: 'other', state: 'cracked' });
  assert.equal(shown(), 0, 'another pane');
  send('glass:set', { id: 'g', state: 'cracked' });
  assert.equal(shown(), crackLayout(7, 'cracked', 3.9, 2.25).length, 'cracked');
  send('glass:set', { id: 'g', state: 'shattered' });
  assert.equal(shown(), crackLayout(7, 'shattered', 3.9, 2.25).length, 'shattered');
  send('level:reset', undefined);
  assert.equal(shown(), 0, 'reset');
});

test('the built marks stay within the pane rectangle in the piece frame', () => {
  const out = reg.create('glass_cracks', { id: 'g', seed: 3 }, new Rng(1), mats);
  out.object.updateMatrixWorld(true);
  let n = 0;
  out.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.parent === null || m.parent.type !== 'Group') return;
    n++;
    const box = new THREE.Box3().setFromObject(m);
    // The pane is 3.9 x 2.25, centred at y 1.475; the near mark's plane is 4 mm in front of the pane plane.
    assert.ok(box.min.x >= -1.95 - 0.02 && box.max.x <= 1.95 + 0.02, `x ${box.min.x}..${box.max.x}`);
    assert.ok(box.min.y >= 0.35 - 0.02 && box.max.y <= 2.6 + 0.02, `y ${box.min.y}..${box.max.y}`);
    assert.ok(Math.abs(box.min.z) <= 0.02 && Math.abs(box.max.z) <= 0.02, `z ${box.min.z}..${box.max.z}`);
  });
  assert.ok(n > 0);
});
