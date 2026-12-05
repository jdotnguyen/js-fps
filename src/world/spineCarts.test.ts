import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData, PropData } from '../data/types/level.ts';
import { IMPORTED_PROPS } from './kit/importedProps.ts';
import * as THREE from 'three';

// research-wing spec, "Carts parked in the spine": the golf cart sits at the window into the dock decontamination room
// and the commercial carts stand against the spine walls, none of them across a door.

const level = readLevel('research_wing') as LevelData;
const spine = level.rooms.find((r) => r.id === 'W2')!;

// The spine spans x 82..90 and z 50..86; its walls are 0.25 m thick, inward.
const WALL = { x0: 82.25, x1: 89.75, z0: 50.25, z1: 85.75 };
const DOOR_OPENING = 2;

/** Footprint of an imported prop placed on the floor: its size turned by the placement's yaw, as an axis box. */
function footprint(p: PropData): { x0: number; x1: number; z0: number; z1: number } {
  const [w, , d] = IMPORTED_PROPS[p.kit]!.size;
  const yaw = ((p.rot ?? 0) * Math.PI) / 180;
  const hx = (Math.abs(Math.cos(yaw)) * w + Math.abs(Math.sin(yaw)) * d) / 2;
  const hz = (Math.abs(Math.sin(yaw)) * w + Math.abs(Math.cos(yaw)) * d) / 2;
  return { x0: p.pos[0] - hx, x1: p.pos[0] + hx, z0: p.pos[2] - hz, z1: p.pos[2] + hz };
}

const carts = (kit: string): PropData[] => (spine.props ?? []).filter((p) => p.kit === kit);

test('the golf cart is parked along the south window, clear of the dock decontamination door', () => {
  const [cart] = carts('golf_cart');
  assert.equal(carts('golf_cart').length, 1);
  const f = footprint(cart!);
  // The pane is the south wall's x 86..90 (cell 22); the door beside it is x 82..86.
  assert.ok(f.x0 >= 86 && f.x1 <= WALL.x1, `in front of the pane, x ${f.x0.toFixed(2)}..${f.x1.toFixed(2)}`);
  assert.ok(f.z1 <= WALL.z1 && f.z1 > WALL.z1 - 0.5, 'close to the glass without touching it');
});

test('the commercial carts stand inside the walls, off the aisle and clear of every door and each other', () => {
  const list = carts('commercial_cart');
  assert.ok(list.length >= 3, 'a few carts');
  const boxes = list.map(footprint);
  for (const f of boxes) {
    assert.ok(f.x0 >= WALL.x0 && f.x1 <= WALL.x1 && f.z0 >= WALL.z0 && f.z1 <= WALL.z1, 'inside the spine');
    assert.ok(f.x1 < 84.5 || f.x0 > 87.5, 'a 3 m aisle stays open down the middle');
    // Doors on the same wall: the opening plus 0.5 m each side.
    const west = f.x1 < 86;
    for (const door of level.doors) {
      if (!door.between.includes('W2') || door.rot % 180 === 0) continue;
      const other = level.rooms.find((r) => r.id === door.between.find((id) => id !== 'W2'))!;
      const doorWest = (other.layout?.cells?.[0]?.[0] ?? 0) < 21;
      if (doorWest !== west) continue;
      const c = door.cell[2] * 4;
      const gap = DOOR_OPENING / 2 + 0.5;
      assert.ok(f.z1 < c - gap || f.z0 > c + gap, `a cart at z ${f.z0.toFixed(2)}..${f.z1.toFixed(2)} leaves ${door.id} clear`);
    }
  }
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
    const apart = a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0;
    assert.ok(apart, 'no two carts overlap');
  }));
});

// research-wing "Hallway equipment is overturned during the breach" (openspec ep02-breach-hide-polish D4): where the breach
// leaves the carts it throws (their `after` poses, where a load and Jay's act find them) keeps the doors, the main aisle
// and Neil's blood trail clear.
test('the thrown carts come to rest inside the spine, off the aisle, clear of every door and of Neil\'s trail', () => {
  const thrown = (spine.props ?? []).filter((p) => p.kit === 'commercial_cart' && p.after);
  assert.deepEqual(thrown.map((p) => p.params?.['id']).sort(), ['spine_cart_a', 'spine_cart_b']);
  const neil = (spine.props ?? []).filter((p) => p.kit === 'blood_decal' && String(p.params?.['seed'] ?? '').startsWith('wing_neil'));
  assert.ok(neil.length >= 3);
  for (const p of thrown) {
    // The model's box at its resting pose, as an axis box.
    const [w, h, d] = IMPORTED_PROPS['commercial_cart']!.size;
    const q = p.after!.quat as [number, number, number, number];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p.after!.pos), new THREE.Quaternion(...q), new THREE.Vector3(1, 1, 1));
    const f = new THREE.Box3(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, h, d / 2)).applyMatrix4(m);
    const id = String(p.params?.['id']);
    assert.ok(f.min.x >= WALL.x0 && f.max.x <= WALL.x1 && f.min.z >= WALL.z0 && f.max.z <= WALL.z1, `${id} inside the spine`);
    assert.ok(Math.abs(f.min.y) < 0.02, `${id} on the floor, y ${f.min.y.toFixed(3)}`);
    assert.ok(f.max.x < 84.5 || f.min.x > 87.5, `${id} leaves a 3 m aisle open, x ${f.min.x.toFixed(2)}..${f.max.x.toFixed(2)}`);
    const west = f.max.x < 86;
    for (const door of level.doors) {
      if (!door.between.includes('W2') || door.rot % 180 === 0) continue;
      const other = level.rooms.find((r) => r.id === door.between.find((rid) => rid !== 'W2'))!;
      if (((other.layout?.cells?.[0]?.[0] ?? 0) < 21) !== west) continue;
      const c = door.cell[2] * 4;
      assert.ok(f.max.z < c - DOOR_OPENING / 2 - 0.5 || f.min.z > c + DOOR_OPENING / 2 + 0.5, `${id} at z ${f.min.z.toFixed(2)}..${f.max.z.toFixed(2)} leaves ${door.id} clear`);
    }
    for (const b of neil) {
      const r = Math.max(Number(b.params?.['spreadW'] ?? 1), Number(b.params?.['width'] ?? 0.3)) / 2;
      const clear = b.pos[0] + r < f.min.x || b.pos[0] - r > f.max.x || b.pos[2] + r < f.min.z || b.pos[2] - r > f.max.z;
      assert.ok(clear, `${id} lies clear of Neil's trail at (${b.pos[0]}, ${b.pos[2]})`);
    }
  }
});
