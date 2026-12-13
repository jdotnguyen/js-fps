import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import '../headlessSlice.ts';
import { Rng } from '../../core/rng.ts';
import { frictionOf } from '../../physics/world.ts';
import { CollisionWorld } from '../collision.ts';
import { transformBox } from './types.ts';
import type { Materials } from '../../render/materials.ts';
import type { PieceParams } from './types.ts';

const { frontage, spine, office, officeOrigin } = await import('../../data/episodes/ep02/researchStudy.ts');
const { telemetry, telemetryOrigin, officeState } = await import('../../data/episodes/ep02/telemetryStudy.ts');
const { at } = await import('./geom.ts');
const { AoMergeBuilder } = await import('./merge.ts');
const { KitRegistry } = await import('../registry.ts');
const { departmentFace, departmentLayout, signTextWidth } = await import('./signage.ts');
const registry = new KitRegistry({ glb: {} });
const mats = new Proxy({} as Record<string, THREE.MeshStandardMaterial>, {
  get: (m, k: string) => (m[k] ??= new THREE.MeshStandardMaterial({ map: new THREE.Texture() })),
}) as unknown as Materials;

function make(name: string, params: PieceParams = {}) {
  return registry.create('corridor_' + name, params, new Rng(8), mats);
}

test('overhead services leave the ceiling collider to the room when a slab already exists', () => {
  const standalone = registry.create('bay_services', {}, new Rng(8), mats);
  const suspended = registry.create('bay_services', { slab: false }, new Rng(8), mats);
  assert.equal(standalone.colliders.length, 1);
  assert.equal(suspended.colliders.length, 0);
});

test('the shared pane seals both rooms and only the glazed opening has glass acoustics', () => {
  const wall = registry.create(frontage.kit, frontage.params ?? {}, new Rng(8), mats);
  const { window } = spine;
  const world = at(...frontage.pos, 0, THREE.MathUtils.degToRad(frontage.rot ?? 0));
  const boxes = wall.colliders.map(c => transformBox(c, world));
  const [x, y, z] = window.at;
  assert.deepEqual(office.window.at.map((v, i) => v + officeOrigin[i]!), [x, y, z]);
  assert.deepEqual(telemetry.window.at.map((v, i) => v + telemetryOrigin[i]!), [x, y, z]);
  const panes = boxes.filter(c => c.acoustic === 'glass');
  assert.equal(panes.length, 1);
  const pane = panes[0]!;
  assert.ok(pane.min[0] < x && pane.max[0] > x);
  assert.equal(pane.min[1], y);
  assert.equal(pane.max[1], y + window.height);
  assert.equal(pane.min[2], z - window.width / 2);
  assert.equal(pane.max[2], z + window.width / 2);
  for (const h of [y, y + window.height]) {
    assert.ok(boxes.some(b => !b.acoustic && (b.min[1] === h || b.max[1] === h) && b.min[2] <= pane.min[2] && b.max[2] >= pane.max[2]));
  }
});

test('closed corridor cells have no gaps between the panels and bulkheads', async () => {
  const { buildDoor } = await import('./doors.ts');
  const boxes = [];
  for (const { pos, rot } of spine.doors) {
    const door = buildDoor('bulkhead', 3.6, () => 'closed', new Rng(3), mats);
    const matrix = at(...pos, 0, THREE.MathUtils.degToRad(rot));
    for (const box of [...door.frame.colliders, door.closedBox]) boxes.push(transformBox(box, matrix));
  }
  for (const { kit, pos, params, rot } of [...spine.pieces, frontage]) {
    if (kit !== 'bay_wall') continue;
    const matrix = at(...pos, 0, THREE.MathUtils.degToRad(rot ?? 0));
    for (const box of registry.create(kit, params ?? {}, new Rng(3), mats).colliders) boxes.push(transformBox(box, matrix));
  }
  const cells = spine.pieces.filter(p => p.kit === 'corridor_deck');
  const walls = boxes.filter(b => b.min[1] < 1.5 && b.max[1] > 1.5);
  for (const { pos: [x, , z] } of cells) {
    for (const [dx, dz] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      if (cells.some(c => c.pos[0] === x + dx * 4 && c.pos[2] === z + dz * 4)) continue;
      for (let i = -19; i <= 19; i++) {
        const px = x + dx * 2 + dz * i / 10;
        const pz = z + dz * 2 + dx * i / 10;
        assert.ok(walls.some(b => b.min[0] <= px && px <= b.max[0] && b.min[2] <= pz && pz <= b.max[2]), 'gap at ' + px + ', ' + pz);
      }
    }
  }
});

test('changing office state keeps the desk equipment registered to its base and clears vacated seats', () => {
  const base = telemetry.pieces.find(p => p.kit === 'telemetry_pod')!;
  for (const breach of [false, true]) {
    const state = officeState(breach);
    const top = state.pieces.find(p => p.kit === 'telemetry_work')!;
    assert.deepEqual(top.pos, base.pos);
    assert.equal(top.rot, base.rot);
    const seated = state.people.filter(person => person.pose.startsWith('sit_'));
    const seats = state.pieces.filter(p => p.params?.seat);
    assert.equal(seats.length, seated.length);
    for (const person of seated) {
      assert.ok(seats.some(s => s.rot === person.rot && s.pos.every((v, i) => v === person.pos[i])));
    }
  }
});

test('each office desk state batches repeated parts and keeps its lamp bindings', () => {
  for (const breach of [false, true]) for (const sideDesk of [false, true]) {
    const work = registry.create('telemetry_work', { breach, sideDesk }, new Rng(8), mats);
    const materials = work.object.children.map(child => (child as THREE.Mesh).material);
    assert.equal(new Set(materials).size, materials.length);
    for (const slot of work.lightSlots) assert.ok(slot.emissive && materials.includes(slot.emissive));
  }
});

test('inactive office lights leave no live slots in the alternate state', () => {
  const slots = (kit: string, params: PieceParams) => registry.create(kit, params, new Rng(8), mats).lightSlots;
  assert.equal(slots('bay_strip', { off: true }).length, 0);
  const before = slots('telemetry_work', { breach: false });
  const after = slots('telemetry_work', { breach: true });
  assert.ok(after.length > 0 && after.length < before.length);
  for (const active of after) {
    assert.ok(active.embedded && active.emissive);
    assert.ok(before.some(slot => slot.pos.every((v, i) => v === active.pos[i])));
  }
});

test('built-in lights dim independently even across copies of a bay', () => {
  for (const kit of ['bay_strip', 'bay_pendant', 'telemetry_station']) {
    const create = () => registry.create(kit, {}, new Rng(8), mats).lightSlots[0];
    const slot = create();
    assert.ok(slot?.embedded && slot.emissive);
    assert.notEqual(slot.emissive, create()?.emissive);
  }
});

test('telemetry displays keep full panel UVs after room translation and static batching', () => {
  for (const kit of ['telemetry_station', 'telemetry_archive']) {
    const part = registry.create(kit, {}, new Rng(8), mats);
    part.object.position.set(4, 0, -4);
    const batch = new AoMergeBuilder();
    part.object.traverse(child => {
      if (child instanceof THREE.Mesh && child.material.emissiveMap) batch.addMesh(child);
    });
    const result = batch.build(kit, null);
    assert.ok(result.children.length);
    for (const mesh of result.children) {
      assert.ok(mesh instanceof THREE.Mesh);
      const uv = mesh.geometry.getAttribute('uv');
      for (const axis of ['getX', 'getY'] as const) {
        const values = Array.from({ length: uv.count }, (_, i) => uv[axis](i));
        assert.equal(Math.min(...values), 0);
        assert.equal(Math.max(...values), 1);
      }
    }
  }
});

test('a named paint run keeps one continuous UV span and wear cache per route', () => {
  const lane = (run: string, length = 20) => {
    const output = make('lane', { run, length });
    const mesh = output.object.children[0]!;
    assert.ok(mesh instanceof THREE.Mesh);
    assert.equal(output.object.children.length, 1);
    const uv = mesh.geometry.getAttribute('uv');
    assert.equal(new Set(Array.from({ length: uv.count }, (_, i) => uv.getY(i))).size, 2);
    return mesh.material.map;
  };
  assert.equal(lane('west'), lane('west'));
  assert.notEqual(lane('east'), lane('west'));
  assert.notEqual(lane('west', 8), lane('west'));
});

test('wear on a department sign is isolated from its reverse and the source artwork', () => {
  function faces(weathered: boolean) {
    return make('fascia', { weathered }).object.children
      .filter((m): m is THREE.Mesh => m instanceof THREE.Mesh && m.geometry instanceof THREE.PlaneGeometry)
      .map(m => {
        assert.ok(m.material instanceof THREE.MeshStandardMaterial && m.material.map);
        return m.material.map;
      });
  }
  const original = faces(false);
  const worn = faces(true);
  assert.equal(worn.length, 2);
  assert.notEqual(worn[0], worn[1]);
  for (const face of worn) assert.ok(!original.includes(face));
  assert.equal(original[0], faces(false)[0]);
});

test('a rotated rib spans its own bay, with only the legs solid, and trim runs along the same axis', () => {
  for (const [span, height, rot, axis] of [[7.14, 4.48, 0, 'x'], [3.5, 3.6, 90, 'z']] as const) {
    const rib = make('rib', { span, height });
    const trim = make('trim', { length: span - 0.5 });
    for (const piece of [rib, trim]) {
      piece.object.rotation.y = THREE.MathUtils.degToRad(rot);
      const size = new THREE.Box3().setFromObject(piece.object).getSize(new THREE.Vector3());
      assert.ok(Math.abs(size[axis] - (piece === rib ? span : span - 0.5)) < 0.005);
      if (piece === rib) assert.ok(Math.abs(size.y - height) < 0.005);
      assert.equal(piece.lightSlots.length, 0);
    }
    assert.equal(rib.colliders.length, 2);
    for (const c of rib.colliders) assert.ok(c.max[0] <= -1.5 || c.min[0] >= 1.5);
  }
});

test('decorations leave collision, prompts, navigation, sounds and existing fixture slots to the shell', () => {
  for (const piece of [make('lane'), make('plate'), make('trim'), make('fascia'), make('surround'),
    make('surround', { grille: false, width: 2.8 }), make('fixture', { kind: 'ceiling' })]) {
    for (const list of [piece.colliders, piece.surfaces, piece.navNodes, piece.interactions, piece.lightSlots]) {
      assert.equal(list?.length ?? 0, 0);
    }
  }
  assert.deepEqual(make('fixture').lightSlots.map((s) => s.kind), ['wall']);
  const deck = make('deck', { material: 'concretePainted' });
  assert.equal(deck.surfaces[0]?.material, 'concrete');
  assert.equal(deck.colliders[0]?.max[1], 0);
  const world = new CollisionWorld();
  const box = transformBox(deck.colliders[0]!, new THREE.Matrix4().makeTranslation(4, 0, 0));
  const collider = world.add(box, 'deck', deck.surfaces[0]!.material);
  assert.equal(world.surfaceAt(4, 0, 0), 'concrete');
  assert.equal(frictionOf(collider), frictionOf({ surface: 'metal' }));
  assert.ok(frictionOf({ surface: 'concrete' }) > frictionOf(collider));
  const strip = new THREE.Box3().setFromObject(make('lane', { length: 9 }).object);
  assert.ok(strip.min.y > 0 && strip.max.y < 0.008);
  assert.ok(Math.abs(strip.max.z - strip.min.z - 9) < 1e-5);
});

test('an inset window adds only a solid plinth below eye height and an optional slot', () => {
  const bay = make('surround', { reveal: 0.6, light: true });
  assert.equal(bay.colliders.length, 1);
  const base = bay.colliders[0]!;
  assert.ok(base.max[1] < 1 && base.min[2] < -0.6 && base.max[2] === 0);
  assert.equal(base.acoustic, undefined);
  assert.deepEqual(bay.lightSlots.map((s) => s.kind), ['ceiling']);
  assert.equal(make('surround', { reveal: 0.6 }).lightSlots.length, 0);
});

test('a fixed fascia reserves the logo bay and fits long labels at uniform scale', () => {
  for (const title of ['LAB', 'Marine Ecology and Specimen Storage']) {
    const layout = departmentLayout(title, 3, 0.61);
    const line = layout.lines[0]!;
    assert.ok(line.cap > 0 && line.cap < 0.61);
    assert.ok(signTextWidth(line.text, line.cap, line.gap) < layout.width && layout.width < 3);
  }
});

test('department faces isolate lettering and finish in either creation order', () => {
  for (const reversed of [false, true]) {
    const labels = ['Marine Survey', 'Transit'];
    const finishes = ['#253c47', '#543827'];
    const span = reversed ? 4 : 5;
    if (reversed) { labels.reverse(); finishes.reverse(); }
    const faces = labels.flatMap((text) => finishes.map((color) => departmentFace(text, color, span, 0.61)));
    assert.equal(new Set(faces.map((m) => m.map)).size, 4);
    assert.equal(departmentFace(labels[0]!, finishes[0]!, span, 0.61), faces[0]);
  }
});
