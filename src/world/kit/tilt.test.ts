import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';

// spec level-kit "Monitors tilt back" and "Office chair backs recline" (openspec ep02-playtest-fixes D1).
// The user stands on the -Z side of a console, so "back" is +Z in the prop's local space. A chair's back is on +Z.

// A stub 2D canvas: screens draw nothing, geometry is real.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= class { moveTo = noop; lineTo = noop; closePath = noop; arc = noop; rect = noop; bezierCurveTo = noop; quadraticCurveTo = noop; addPath = noop; };
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;
const reg = new KitRegistry({ glb: {} });
const build = (type: string, params: Record<string, string | number | boolean> = {}) => reg.create(type, params, new Rng(1), mats);

/** World-space z of the top edge and the bottom edge of the first plane mesh (the screen). */
function screenEdges(root: THREE.Object3D): { top: number; bottom: number } {
  root.updateMatrixWorld(true);
  let found: { top: number; bottom: number } | null = null;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (found || !m.isMesh || !(m.geometry instanceof THREE.PlaneGeometry)) return;
    const pos = m.geometry.getAttribute('position');
    let top = { y: -Infinity, z: 0 };
    let bottom = { y: Infinity, z: 0 };
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m.matrixWorld);
      if (v.y > top.y) top = { y: v.y, z: v.z };
      if (v.y < bottom.y) bottom = { y: v.y, z: v.z };
    }
    found = { top: top.z, bottom: bottom.z };
  });
  assert.ok(found, 'a screen plane');
  return found;
}

test('a console monitor leans back, its top further from the user than its bottom', () => {
  const { top, bottom } = screenEdges(build('console').object);
  assert.ok(top > bottom + 0.1, `top z ${top.toFixed(3)}, bottom z ${bottom.toFixed(3)}`);
});

test('a power terminal screen leans back, its top further from the user than its bottom', () => {
  const { top, bottom } = screenEdges(build('power_terminal').object);
  assert.ok(top > bottom + 0.1, `top z ${top.toFixed(3)}, bottom z ${bottom.toFixed(3)}`);
});

/**
 * The backrest is the 0.46 m wide, 0.5 m tall plate. Return the mean horizontal distance from the seat centre
 * (the chair origin) of its upper quarter and of its lower quarter, in the chair's own plane.
 */
function backLean(root: THREE.Object3D, up: THREE.Vector3): { top: number; base: number } {
  root.updateMatrixWorld(true);
  const pts: THREE.Vector3[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m.matrixWorld);
      // Backrest vertices: along the chair's up axis between 0.55 and 1.1 m, within 0.4 m of the chair's axis.
      const h = v.dot(up);
      if (h > 0.6 && h < 1.1 && Math.hypot(v.x, v.z) < 0.4 && Math.hypot(v.x, v.z) > 0.12) pts.push(v);
    }
  });
  assert.ok(pts.length > 20, 'backrest vertices');
  const hs = pts.map((v) => v.dot(up));
  const lo = Math.min(...hs);
  const hi = Math.max(...hs);
  const mean = (sel: (h: number) => boolean) => {
    const s = pts.filter((v) => sel(v.dot(up)));
    return s.reduce((a, v) => a + v.z, 0) / s.length;
  };
  return { top: mean((h) => h > hi - (hi - lo) * 0.25), base: mean((h) => h < lo + (hi - lo) * 0.25) };
}

for (const [name, params] of [
  ['static', { fixed: true }],
  ['pushable', { id: 'test_chair' }],
] as const) {
  test(`a ${name} chair's backrest top is further back (+Z) than its base`, () => {
    const { top, base } = backLean(build('chair', params).object, new THREE.Vector3(0, 1, 0));
    assert.ok(top > base + 0.02, `top z ${top.toFixed(3)}, base z ${base.toFixed(3)}`);
  });
}

test('a tipped chair keeps its backrest leaning away from the seat', () => {
  const root = build('chair', { fixed: true, tipped: true }).object;
  // Tipped onto its back about X by 90 degrees: the chair's up axis is now +Z, its +Z (back) is down (-Y).
  // The backrest base is at the seat (y 0.5 -> z), the top is further out along the lean direction.
  root.updateMatrixWorld(true);
  const pts: THREE.Vector3[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pts.push(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m.matrixWorld));
  });
  // The plate is 0.06 thick: back vertices are those with the greatest extent along world Z beyond the seat (z > 0.9).
  const back = pts.filter((v) => v.z > 0.6 && v.y < 0.3);
  assert.ok(back.length > 20, 'backrest vertices');
  const zs = back.map((v) => v.z);
  const lo = Math.min(...zs);
  const hi = Math.max(...zs);
  const meanY = (sel: (z: number) => boolean) => {
    const s = back.filter((v) => sel(v.z));
    return s.reduce((a, v) => a + v.y, 0) / s.length;
  };
  const top = meanY((z) => z > hi - (hi - lo) * 0.25);
  const base = meanY((z) => z < lo + (hi - lo) * 0.25);
  // Reclined back: the far end of the plate sits lower (further along the chair's back direction, which is -Y here).
  assert.ok(top < base - 0.02, `top y ${top.toFixed(3)}, base y ${base.toFixed(3)}`);
});
