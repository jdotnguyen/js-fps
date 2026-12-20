import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';

// level-kit spec (overhaul-flooded-tunnel): the pressure door with a porthole.

// Headless canvas for the jamb status screen.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { buildDoor, PORTHOLE } = await import('./doors.ts');

const mats = new Proxy({} as Record<string, THREE.Material>, {
  get: (t, k: string) => (t[k] ??= k === 'glass' ? new THREE.MeshPhysicalMaterial({ transparent: true, side: THREE.DoubleSide, name: k }) : Object.assign(new THREE.MeshStandardMaterial(), { name: k })),
}) as unknown as Materials;

const build = (porthole: boolean, kit: 'pressure_slide' | 'bulkhead' = 'pressure_slide') => buildDoor(kit, 3.2, () => 'closed', new Rng(1), mats, undefined, { porthole });

/** World-space hit of a ray through the door's -Z plane at the porthole centre, shot from the +Z side. */
function hitsAtPorthole(leaves: THREE.Group, x: number): THREE.Intersection[] {
  leaves.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(x, PORTHOLE.y, 0), new THREE.Vector3(0, 0, -1), 0, 4);
  return ray.intersectObject(leaves, true);
}

test('a porthole door shows the room beyond when shut, and a plain one does not', () => {
  assert.equal(build(true).porthole, true);
  assert.equal(build(false).porthole, false);
  assert.equal(build(true).seeThrough, false, 'a porthole is not a glass door: sound is blocked as by any door');
});

test('paired observation ports admit sight through both leaves and keep the pressure seal', () => {
  const door = buildDoor('pressure_slide', 4, () => 'locked', new Rng(1), mats, undefined, { porthole: 'twin', split: true });
  assert.ok(door.porthole);
  assert.equal(door.seeThrough, false);
  for (const x of [-0.5, 0.5]) {
    const hits = hitsAtPorthole(door.leaves, x);
    assert.ok(hits.length && hits.every(h => h.object.name === 'door-porthole-glass'));
  }
  door.setOpen(1);
  for (const x of [-0.5, 0.5]) assert.equal(hitsAtPorthole(door.leaves, x).length, 0);
});

test('the porthole is a real hole with glass in it, seen through from both sides', () => {
  const door = build(true);
  door.setOpen(0);
  // The +X leaf is closed at x = 0.5; its porthole is at the leaf centre.
  const hits = hitsAtPorthole(door.leaves, 0.5);
  assert.ok(hits.length > 0, 'something at the porthole');
  const first = hits[0]!.object as THREE.Mesh;
  assert.equal(first.name, 'door-porthole-glass', `first hit is the glass, not the leaf (got "${first.name}")`);
  assert.equal((first.material as THREE.Material).side, (mats.glass as THREE.Material).side);
  // From the far side too.
  const back = new THREE.Raycaster(new THREE.Vector3(0.5, PORTHOLE.y, -4), new THREE.Vector3(0, 0, 1), 0, 4).intersectObject(door.leaves, true);
  assert.equal(back[0]?.object.name, 'door-porthole-glass');
});

test('a plain pressure door is solid where the porthole would be', () => {
  const hits = hitsAtPorthole(build(false).leaves, 0.5);
  assert.notEqual(hits[0]?.object.name, 'door-porthole-glass');
  assert.ok(hits.length > 0);
});

test('the jamb status screens stay on the jamb while the leaves slide', () => {
  const door = build(false);
  const screens = door.leaves.children.filter((c) => c instanceof THREE.Mesh);
  assert.equal(screens.length, 2);
  for (const f of [0, 0.5, 1]) {
    door.setOpen(f);
    for (const s of screens) assert.equal(s.position.x, 1.16);
  }
});

test('porthole is ignored on kits other than the pressure door', () => {
  assert.equal(build(true, 'bulkhead').porthole, false);
});

test('the reader stays accessible from either side and the slide hardware clears the open passage', () => {
  for (const kit of ['pressure_slide', 'glass_slide'] as const) {
    const door = buildDoor(kit, 3.6, () => 'locked', new Rng(1), mats, { front: 'gallery', back: 'admin' });
    const frame = door.frame.object;
    frame.updateMatrixWorld(true);
    for (const fraction of [0, 0.42, 1, 0]) {
      door.setOpen(fraction);
      door.leaves.updateMatrixWorld(true);
      for (const child of door.leaves.children) {
        if (child instanceof THREE.Mesh) {
          const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(child.quaternion);
          for (const dx of [-0.088, 0, 0.088]) {
            const origin: THREE.Vector3 = child.position.clone().add(normal);
            origin.x += dx;
            const ray: THREE.Raycaster = new THREE.Raycaster(origin, normal.clone().negate(), 0, 1.1);
            assert.equal(ray.intersectObjects([frame, door.leaves], true)[0]?.object, child, kit + ' reader is unobstructed');
          }
        } else {
          const box = new THREE.Box3().setFromObject(child);
          assert.ok(box.min.z >= door.closedBox.min[2] && box.max.z <= door.closedBox.max[2], kit + ' hardware fits in the pocket');
          if (fraction === 1) assert.ok(box.max.x < -0.96 || box.min.x > 0.96, kit + ' clears the passage');
        }
      }
    }
  }
});

/** The material name of the first leaf face a ray hits through the closed +X leaf, from the front (+Z) or the back. */
function leafFaceFrom(door: ReturnType<typeof buildDoor>, front: boolean): string | undefined {
  door.setOpen(0);
  door.leaves.updateMatrixWorld(true);
  const z = front ? 2 : -6;
  const [hit] = new THREE.Raycaster(new THREE.Vector3(0.5, 1, z), new THREE.Vector3(0, 0, front ? -1 : 1), 0, 8).intersectObject(door.leaves, true);
  const mat = (hit?.object as THREE.Mesh | undefined)?.material;
  return (Array.isArray(mat) ? mat[hit!.face!.materialIndex] : mat)?.name;
}

// research-wing spec "A sterile white wing": the decontamination room's doors are white inside and dock steel outside.
test('a split door paints each face from its own room, where the white palette otherwise paints both', () => {
  const areas = { front: 'research', back: 'dock' };
  const split = buildDoor('pressure_slide', 4, () => 'closed', new Rng(1), mats, areas, { split: true });
  assert.equal(leafFaceFrom(split, true), 'sterileWhite');
  assert.equal(leafFaceFrom(split, false), 'steelDark');
  const both = buildDoor('pressure_slide', 4, () => 'closed', new Rng(1), mats, areas, {});
  assert.equal(leafFaceFrom(both, true), 'sterileWhite');
  assert.equal(leafFaceFrom(both, false), 'sterileWhite');
});

// level-kit spec "Bulkhead with a wire-glass window" (openspec ep02-wing-breach D8).
test('a windowed bulkhead is drawn through when shut, with glass and wire in a real hole, and blocks sound', async () => {
  const { BULKHEAD_WINDOW } = await import('./doors.ts');
  const door = buildDoor('bulkhead', 3.6, () => 'sealed', new Rng(1), mats, undefined, { window: true });
  assert.equal(door.porthole, true);
  assert.equal(door.seeThrough, false);
  door.setOpen(0);
  door.leaves.updateMatrixWorld(true);
  for (const [from, dir] of [[0.5, -1], [-4.5, 1]] as const) {
    const hits = new THREE.Raycaster(new THREE.Vector3(0, BULKHEAD_WINDOW.y, from), new THREE.Vector3(0, 0, dir), 0, 6).intersectObject(door.leaves, true);
    const names = hits.map((h) => h.object.name);
    assert.ok(names.includes('door-window-glass'), `glass seen (${names.join(', ')})`);
    assert.ok(names[0]!.startsWith('door-window-'), `the window is the first thing hit, no leaf in the way (${names.join(', ')})`);
  }
  // A plain bulkhead is solid there.
  const plain = buildDoor('bulkhead', 3.6, () => 'closed', new Rng(1), mats, undefined, {});
  assert.equal(plain.porthole, false);
  plain.leaves.updateMatrixWorld(true);
  const hits = new THREE.Raycaster(new THREE.Vector3(0, BULKHEAD_WINDOW.y, 0.5), new THREE.Vector3(0, 0, -1), 0, 6).intersectObject(plain.leaves, true);
  assert.ok(hits.length > 0 && !hits.some((h) => h.object.name === 'door-window-glass'));
});

// level-kit "A glass door can carry blood" (openspec ep02-w4-story-archives D1).
test('a glass door built with a blood seed carries one hidden smear on each leaf, and moves with it', () => {
  const door = buildDoor('glass_slide', 3.2, () => 'closed', new Rng(1), mats, undefined, { bloodSeed: 11 });
  assert.equal(door.blood.length, 2);
  for (const smear of door.blood) {
    assert.equal(smear.visible, false, 'hidden until the flag shows it');
    assert.ok(smear.parent && smear.parent !== door.leaves, 'a child of its leaf, so it slides with it');
  }
  const uvs = door.blood.map((s) => (s.geometry.getAttribute('uv') as THREE.BufferAttribute).getX(0));
  assert.notEqual(uvs[0], uvs[1], 'the two leaves do not mirror');
  door.setOpen(0);
  door.leaves.updateMatrixWorld(true);
  const closed = door.blood.map((s) => s.getWorldPosition(new THREE.Vector3()).x);
  door.setOpen(1);
  door.leaves.updateMatrixWorld(true);
  const open = door.blood.map((s) => s.getWorldPosition(new THREE.Vector3()).x);
  assert.ok(Math.abs(open[0]!) > Math.abs(closed[0]!) + 0.9 && Math.abs(open[1]!) > Math.abs(closed[1]!) + 0.9, `closed ${closed} open ${open}`);
  assert.ok(open[0]! < 0 && open[1]! > 0, 'each into its own side of the wall');
});

test('a door without a blood seed, or of another kit, has no smears', () => {
  assert.equal(buildDoor('glass_slide', 3.2, () => 'closed', new Rng(1), mats).blood.length, 0);
  assert.equal(buildDoor('pressure_slide', 3.2, () => 'closed', new Rng(1), mats, undefined, { bloodSeed: 11 }).blood.length, 0);
});
