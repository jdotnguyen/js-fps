import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import '../../../headlessSlice.ts';
import { readLevel } from '../../../../data/levels/readLevel.ts';
import type { RoomData } from '../../../../data/types/level.ts';
import { Rng } from '../../../../core/rng.ts';
import type { Materials } from '../../../../render/materials.ts';
import { at } from '../../geom.ts';
import { CELL, transformBox } from '../../types.ts';
import { KitRegistry } from '../../../registry.ts';

const { rooms } = readLevel('research_wing') as { rooms: RoomData[] };
const registry = new KitRegistry({ glb: {} });
const mats = new Proxy({} as Record<string, THREE.MeshStandardMaterial>, {
  get: (m, k: string) => (m[k] ??= new THREE.MeshStandardMaterial()),
}) as unknown as Materials;

const room = (id: string) => rooms.find(r => r.id === id)!;
function obstacles(section: RoomData[], jay = false) {
  return section.flatMap(r => (r.props ?? []).flatMap(prop => {
    if (prop.shownWhen && (!jay || prop.shownWhen !== 'act_jay')) return [];
    if (prop.hiddenWhen === 'act_jay' && jay) return [];
    const piece = registry.create(prop.kit, { area: r.palette ?? r.area ?? 'transit', ...prop.params }, new Rng(prop.kit), mats);
    const matrix = at(...prop.pos, 0, THREE.MathUtils.degToRad(prop.rot ?? 0));
    return piece.colliders.map(c => ({ kit: prop.kit, ...transformBox(c, matrix) }));
  }));
}

function clearance(section: RoomData[], jay = false) {
  const solids = obstacles(section, jay);
  return function clear(p: THREE.Vector3, actor: string) {
    for (const { min, max, kit } of solids) {
      if (min[1] >= p.y + 1.75 || max[1] <= p.y) continue;
      const dx = Math.max(0, min[0] - p.x, p.x - max[0]);
      const dz = Math.max(0, min[2] - p.z, p.z - max[2]);
      assert.ok(Math.hypot(dx, dz) >= 0.35, actor + ' intersects ' + kit + ' at ' + p.toArray());
    }
  };
}

// Nav nodes can route around new clutter. Scripted actors cannot. Check the
// actual capsule along every segment, including the turn into the lock.
test('the scripted comms exit and rail worker starts clear static furniture', () => {
  const post = room('W7');
  const lock = room('W7a');
  const shop = room('W13');
  const clear = clearance([post, lock, shop]);
  const anchor = (id: string) => [post, lock].flatMap(r => r.anchors ?? []).find(a => a.id === id)!.pos;
  const path = [anchor('heins_comms'), ...post.walks!.find(w => w.id === 'heins_out')!.points,
    anchor('heins_past'), anchor('heins_exit')].map(p =>
      new THREE.Vector3(...(typeof p === 'string' ? anchor(p.replace(/^anchor:/, '')) : p)));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!;
    const steps = Math.max(1, Math.ceil(a.distanceTo(b) / 0.05));
    for (let j = 0; j <= steps; j++) clear(a.clone().lerp(b, j / steps), 'Heins');
  }
  for (const s of shop.spawns ?? []) clear(new THREE.Vector3(...s.pos), s.id);
});

test('the prep entrance, walk-in store, and jammed keeper gate have capsule clearance', () => {
  const clear = clearance([room('W10'), room('W11')], true);
  const walk = (x: number, z: number, u: number, v: number) => {
    const a = new THREE.Vector3(x, 0, z), b = new THREE.Vector3(u, 0, v);
    const n = Math.ceil(a.distanceTo(b) / 0.05);
    for (let i = 0; i <= n; i++) clear(a.clone().lerp(b, i / n), 'Jay');
  };
  walk(100, 54, 100, 48);
  walk(100, 48, 108.6, 48.36);
  walk(108.6, 48.36, 108.6, 52);
  walk(108.6, 52, 104, 52);
});

test('the platform dead end cannot cover the playable track or block the Keeper approach', () => {
  const dock = room('R16a'), tunnel = room('W12');
  const clear = clearance([room('W10'), tunnel, room('W13'), dock], true);
  for (let x = 91; x >= 88; x -= 0.05) clear(new THREE.Vector3(x, x > 89 ? 0 : -0.6, 48), 'Keeper approach');
  for (let z = 48; z >= 44; z -= 0.05) clear(new THREE.Vector3(88, -0.6, z), 'Track Override');
  const start = Math.min(...tunnel.layout!.cells.map(c => c[1] * CELL - CELL / 2));
  for (const p of dock.props ?? []) {
    if (p.kit === 'track_bed') assert.ok(p.pos[2] + Number(p.params?.length) / 2 <= start, 'apron overlaps tunnel floor');
    if (p.kit === 'transit_dark_bore') assert.ok(p.pos[2] + Number(p.params?.length) <= start, 'fog covers terminal');
  }
  for (const p of dock.pieces) {
    if (p.kit === 'ceiling' && p.cell) assert.ok(p.cell[2] * CELL < start, 'doubled tunnel ceiling');
  }
});

test('the whole north edge of the sunken track has a full-height barrier', () => {
  const track = room('W12');
  const [cx, cz] = track.layout!.cells.reduce((a, b) => a[1] < b[1] ? a : b);
  const z = cz * CELL - CELL / 2;
  const bars = obstacles([track], true).filter(({ min, max }) =>
    min[2] <= z && max[2] >= z && min[1] <= track.floorY! && max[1] >= track.height!);
  assert.ok(bars.some(({ min, max }) => min[0] <= cx * CELL - CELL / 2 && max[0] >= cx * CELL + CELL / 2));
});

test('room and story jumps place the player clear of the assembled rail equipment', () => {
  for (const id of ['W7', 'W10', 'W11', 'W12', 'W13']) {
    const r = room(id);
    for (const a of r.anchors ?? []) {
      if (!a.id.endsWith('_jump')) continue;
      const clear = clearance([r], a.id.startsWith('jay_'));
      clear(new THREE.Vector3(...a.pos), a.id);
    }
  }
});

test('pressure door hardware clears a restored opening and tracks reversals without a second solid', () => {
  const id = 'D_maint_R16a';
  const output = registry.create('rail_door_panels', { id, label: 'B' }, new Rng(5), mats);
  const leaf = output.object.getObjectByName('rail-leaf-' + id)!;
  output.object.applyMatrix4(at(84, 0, 42, 0, Math.PI));
  const placement = new THREE.Group();
  for (const child of [...output.object.children]) if (child.userData.dynamic) placement.attach(child);
  const send = (name: string, payload: object) => {
    for (const item of output.listeners!) if (item.event === name) item.fn(payload);
  };
  assert.equal(output.colliders.length, 0);
  send('door:state', { id: 'D_W7_perim', state: 'open' });
  assert.equal(leaf.visible, true);
  send('door:move', { id, dir: 'open', progress: 0 });
  output.tick!(0.45, 0.45);
  assert.ok(Math.abs(leaf.position.x + 0.99) < 0.001);
  send('door:move', { id, dir: 'close', progress: 0.5 });
  output.tick!(0.9, 0.45);
  assert.equal(leaf.position.x, -0.5);
  send('door:state', { id, state: 'open' });
  assert.equal(leaf.visible, false);
  send('level:reset', {});
  assert.equal(leaf.visible, true);
  assert.equal(leaf.getWorldPosition(new THREE.Vector3()).x, 84.5);
});
