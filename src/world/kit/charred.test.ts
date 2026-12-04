import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import { createMaterials, disposeMaterials } from '../../render/materials.ts';
import { KitRegistry } from '../registry.ts';
import { CharredMaterials, charPiece } from './charred.ts';

// level-kit "A charred prop" (openspec ep02-lobby-fire-redo D9).

// A headless canvas for the console's screens.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k in t ? t[k] : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 256, height: 128, getContext: () => ctx, style: {} }) };

const mats = createMaterials(8, 4);
const reg = new KitRegistry({ glb: {} });
const build = (kit: string, params: Record<string, string | number | boolean> = {}) => reg.create(kit, params, new Rng(3), mats);

const materialsOf = (o: THREE.Object3D): THREE.Material[] => {
  const out: THREE.Material[] = [];
  o.traverse((c) => {
    if (!c.visible) return;
    if (c instanceof THREE.Mesh || c instanceof THREE.Line || c instanceof THREE.Points) {
      out.push(...(Array.isArray(c.material) ? c.material : [c.material]));
    }
  });
  return out;
};
const visibleMeshes = (o: THREE.Object3D): number => {
  let n = 0;
  o.traverse((c) => {
    let shown = true;
    for (let p: THREE.Object3D | null = c; p; p = p.parent) if (!p.visible) shown = false;
    if (shown && c instanceof THREE.Mesh) n++;
  });
  return n;
};

test('a charred sofa keeps its shape and colliders, every surface charred black and matte', () => {
  const charred = new CharredMaterials();
  const plain = build('sofa');
  const burnt = build('sofa');
  charPiece(burnt, charred);
  assert.deepEqual(burnt.colliders, plain.colliders, 'same collision');
  assert.equal(visibleMeshes(burnt.object), visibleMeshes(plain.object), 'same shape');
  const list = materialsOf(burnt.object);
  assert.ok(list.length > 0);
  for (const m of list) {
    assert.equal(m.userData['charred'], true, `${m.name} is charred`);
    const s = m as THREE.MeshStandardMaterial;
    if (s.color) assert.ok(s.color.r < 0.12 && s.color.g < 0.12 && s.color.b < 0.12, `${m.name} near black`);
    if (s.roughness !== undefined && m.name !== 'charred:dead-glass') assert.ok(s.roughness >= 0.6, `${m.name} dull, never glossy`);
    if (s.metalness !== undefined) assert.equal(s.metalness, 0, `${m.name} not metal`);
    if (s.emissive) assert.equal(s.emissive.getHex(), 0, `${m.name} no glow`);
  }
  charred.dispose();
});

test('a charred console shows dead screens: no glowing, canvas or shader material, no display tick', () => {
  const charred = new CharredMaterials();
  const plain = build('console_bank', { width: 2.5, mode: 'security' });
  const glowedBefore = materialsOf(plain.object).some((m) => m instanceof THREE.ShaderMaterial || (m as THREE.MeshStandardMaterial).emissiveMap || ((m as THREE.MeshStandardMaterial).emissive?.getHex() ?? 0) !== 0 || (m as THREE.MeshBasicMaterial).map instanceof THREE.CanvasTexture || m instanceof THREE.MeshBasicMaterial);
  assert.ok(glowedBefore, 'the plain console has lit screens');
  const burnt = build('console_bank', { width: 2.5, mode: 'security' });
  charPiece(burnt, charred);
  for (const m of materialsOf(burnt.object)) {
    assert.ok(!(m instanceof THREE.ShaderMaterial), 'no shader display');
    assert.ok(!(m instanceof THREE.MeshBasicMaterial), 'no unlit face');
    const s = m as THREE.MeshStandardMaterial;
    assert.ok(!s.emissiveMap && (s.emissive?.getHex() ?? 0) === 0, `${m.name} not emissive`);
    assert.ok(!(s.map instanceof THREE.CanvasTexture), `${m.name} shows no text`);
  }
  assert.equal(burnt.tick, undefined, 'its displays no longer tick');
  assert.deepEqual(burnt.colliders, plain.colliders);
  charred.dispose();
});

test('charring never touches the source materials, so the same prop unburnt is drawn as before', () => {
  const charred = new CharredMaterials();
  const plain = build('sofa');
  const before = materialsOf(plain.object).map((m) => ({ m, json: JSON.stringify((m as THREE.MeshStandardMaterial).color?.getHex()), rough: (m as THREE.MeshStandardMaterial).roughness }));
  const burnt = build('sofa');
  charPiece(burnt, charred);
  const after = build('sofa');
  for (const { m, json, rough } of before) {
    assert.equal(m.userData['charred'], undefined);
    assert.equal(JSON.stringify((m as THREE.MeshStandardMaterial).color?.getHex()), json);
    assert.equal((m as THREE.MeshStandardMaterial).roughness, rough);
  }
  assert.ok(materialsOf(after.object).every((m) => m.userData['charred'] === undefined), 'an unflagged sofa built after is not charred');
  // Cached per source: two charred sofas share their charred materials.
  const again = build('sofa');
  charPiece(again, charred);
  assert.deepEqual(new Set(materialsOf(again.object)), new Set(materialsOf(burnt.object)));
  charred.dispose();
});

test.after(() => {
  reg.dispose();
  disposeMaterials(mats);
});
