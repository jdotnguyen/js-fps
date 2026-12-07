import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';
import { crackLayout, markCorners, paneFractureLayout, VISIBLE_CRACK_STATES, type CrackState } from './glassCracks.ts';

// spec level-kit "Cracked glass stays on its pane" (openspec ep02-playtest-fixes D3, ep03-skybridge-and-relay D2).
// A stub 2D canvas: the crack textures draw nothing here, while the fracture layout, bounds, and geometry are real.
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

const PANES: Array<[number, number]> = [[3.9, 2.25], [3.9, 3.4], [5.8, 3.2], [2, 1.2], [1, 0.6], [0.8, 2]];

test('every pane fracture hub, stroke vertex, and crack mark lies inside the pane for all seeds, sizes, and stages', () => {
  for (const state of VISIBLE_CRACK_STATES) {
    for (const [w, h] of PANES) {
      for (let seed = 0; seed < 25; seed++) {
        const plan = paneFractureLayout(seed, state, w, h);
        assert.ok(plan.hubs.length > 0 && plan.strokes.length > 0, `${state} ${w}x${h} seed ${seed} produces fractures`);
        for (const hub of plan.hubs) {
          assert.ok(Math.abs(hub.x) + hub.radius <= w / 2 + 1e-9, `hub x ${hub.x} +/- ${hub.radius} off ${w}`);
          assert.ok(Math.abs(hub.y) + hub.radius <= h / 2 + 1e-9, `hub y ${hub.y} +/- ${hub.radius} off ${h}`);
        }
        for (const stroke of plan.strokes) {
          for (const [x, y] of stroke.points) {
            assert.ok(Math.abs(x) <= w / 2 + 1e-9 && Math.abs(y) <= h / 2 + 1e-9, `${state} ${w}x${h} seed ${seed}: vertex ${x.toFixed(3)},${y.toFixed(3)} is off the pane`);
          }
        }
        for (const m of crackLayout(seed, state, w, h)) {
          for (const [x, y] of markCorners(m)) {
            assert.ok(Math.abs(x) <= w / 2 + 1e-9 && Math.abs(y) <= h / 2 + 1e-9, `${state} ${w}x${h} seed ${seed}: corner ${x.toFixed(3)},${y.toFixed(3)} is off the pane`);
          }
        }
      }
    }
  }
  assert.deepEqual(paneFractureLayout(1, 'intact', 3.9, 2.25).strokes, []);
  assert.deepEqual(paneFractureLayout(1, 'breached', 3.9, 2.25).strokes, []);
});

test('pane fracture layouts are deterministic per seed and escalate across progressive stages', () => {
  for (let seed = 0; seed < 15; seed++) {
    const hairline = paneFractureLayout(seed, 'hairline', 3.9, 2.25);
    const cracked = paneFractureLayout(seed, 'cracked', 3.9, 2.25);
    const critical = paneFractureLayout(seed, 'critical', 3.9, 2.25);
    const shattered = paneFractureLayout(seed, 'shattered', 3.9, 2.25);
    assert.deepEqual(paneFractureLayout(seed, 'cracked', 3.9, 2.25), cracked);
    assert.ok(hairline.hubs.length < cracked.hubs.length && cracked.hubs.length < critical.hubs.length && critical.hubs.length < shattered.hubs.length);
  }
  assert.notDeepEqual(paneFractureLayout(1, 'cracked', 3.9, 2.25), paneFractureLayout(2, 'cracked', 3.9, 2.25));
});

test('the piece transitions cleanly across progressive glass:set stages and hides on breached or reset', () => {
  const out = reg.create('glass_cracks', { id: 'g', seed: 7 }, new Rng(1), mats);
  const visibleGroups = (): string[] => {
    const names: string[] = [];
    for (const child of out.object.children) {
      if (child.type === 'Group' && child.visible) names.push(child.name);
    }
    return names;
  };
  const send = (event: string, payload: unknown): void => {
    for (const l of out.listeners ?? []) if (l.event === event) l.fn(payload);
  };
  assert.deepEqual(visibleGroups(), [], 'intact');
  send('glass:set', { id: 'other', state: 'cracked' });
  assert.deepEqual(visibleGroups(), [], 'another pane');
  for (const state of VISIBLE_CRACK_STATES) {
    send('glass:set', { id: 'g', state });
    assert.deepEqual(visibleGroups(), [`glass-cracks-${state}`], state);
  }
  send('glass:set', { id: 'g', state: 'breached' as CrackState });
  assert.deepEqual(visibleGroups(), [], 'breached hides intact overlay');
  send('glass:set', { id: 'g', state: 'critical' });
  assert.deepEqual(visibleGroups(), ['glass-cracks-critical'], 're-shown before reset');
  send('level:reset', undefined);
  assert.deepEqual(visibleGroups(), [], 'reset restores intact');
});

test('the built pane-wide fracture meshes stay strictly within the pane rectangle in the piece frame', () => {
  const out = reg.create('glass_cracks', { id: 'g', seed: 3 }, new Rng(1), mats);
  out.object.updateMatrixWorld(true);
  let n = 0;
  out.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.parent === null) return;
    n++;
    const box = new THREE.Box3().setFromObject(m);
    // The pane is 3.9 x 2.25, centred at y 1.475; the near/far laminated layers sit within 2 cm of the pane plane.
    assert.ok(box.min.x >= -1.95 - 0.02 && box.max.x <= 1.95 + 0.02, `x ${box.min.x}..${box.max.x}`);
    assert.ok(box.min.y >= 0.35 - 0.02 && box.max.y <= 2.6 + 0.02, `y ${box.min.y}..${box.max.y}`);
    assert.ok(Math.abs(box.min.z) <= 0.025 && Math.abs(box.max.z) <= 0.025, `z ${box.min.z}..${box.max.z}`);
  });
  assert.ok(n >= VISIBLE_CRACK_STATES.length * 2, 'near + far laminated mesh per visible stage');
});
