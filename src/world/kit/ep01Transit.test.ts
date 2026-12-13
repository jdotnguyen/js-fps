import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadWithoutTextures } from '../../actors/castModelTestKit.ts';
import { Juggernaut, JUGGERNAUT_URL } from '../../render/fx/juggernaut.ts';
import { Rng } from '../../core/rng.ts';
import { readLevel } from '../../data/levels/readLevel.ts';
import type { LevelData } from '../../data/types/level.ts';
import type { Materials } from '../../render/materials.ts';
import { TRANSIT_PROPS } from './transit.ts';
import { STATION_PROPS } from './ep01Transit.ts';
import { tunnel } from './ep01TransitRail.ts';
import { withVertexColors } from './merge.ts';
import type { PieceParams } from './types.ts';

const materials = new Proxy({} as Record<string, THREE.MeshStandardMaterial>, {
  get: (m, k: string) => (m[k] ??= new THREE.MeshStandardMaterial({ name: k })),
}) as unknown as Materials;

function make(id: string, params: PieceParams = {}) {
  return [tunnel, ...STATION_PROPS, ...TRANSIT_PROPS].find(def => def.id === id)!.generate({ area: 'transit', ...params }, new Rng(1), materials);
}

test('the staged through coach keeps wheels and track glow below the passenger floor', () => {
  const coach = make('transit_train_shell', { id: 'stage', through: true, rideHeight: -0.08 });
  const glow = coach.object.getObjectByName('train_underglow')!;
  assert.ok(glow.getWorldPosition(new THREE.Vector3()).y < 0);
  coach.object.traverse(child => {
    if (child instanceof THREE.Mesh && child.material.name === 'bogie-wheel') {
      assert.ok(new THREE.Box3().setFromObject(child).max.y < 0);
    }
  });
});

test('the trim travels with the car and the tunnel, including a scroll reset', () => {
  const coach = make('transit_train_shell', { id: 'test_car', length: 9 });
  const car = coach.object.getObjectByName('prop:test_car');
  assert.ok(car?.userData.dynamic);
  assert.ok(car?.getObjectByName('line-01-livery'));
  const rig = make('ep01_crossing', { autoScroll: true });
  const crosshead = rig.object.getObjectByName('rail-crosshead');
  assert.ok(crosshead);
  const start = crosshead.getWorldPosition(new THREE.Vector3());
  rig.tick!(1, 0.25);
  assert.notDeepEqual(crosshead.getWorldPosition(new THREE.Vector3()), start);
  for (const listener of rig.listeners ?? []) if (listener.event === 'level:reset') listener.fn({});
  assert.deepEqual(crosshead.getWorldPosition(new THREE.Vector3()), start);
});

test('terminal lenses, screens and wet surfaces obey blackout and restore after static merging', () => {
  for (const kit of ['ep01_platform', 'ep01_vault', 'ep01_dispatch']) {
    const out = make(kit, { arrival: true });
    const lenses = new Set(out.lightSlots.map(slot => slot.emissive));
    const paints = new Set<THREE.MeshStandardMaterial>();
    assert.ok(lenses.size > 0 && !lenses.has(undefined));
    for (const child of out.object.children) {
      child.traverse(mesh => {
        if (!(mesh instanceof THREE.Mesh) || mesh.material.emissive?.getHex() === 0) return;
        if (child.userData.dynamic) {
          assert.ok(out.lightSlots.some(slot => slot.emissive === mesh.material));
          lenses.delete(mesh.material);
        } else {
          assert.ok(!mesh.material.userData.glow, 'glow batching would bypass blackout');
          paints.add(mesh.material);
          paints.add(withVertexColors(mesh.material) as THREE.MeshStandardMaterial);
        }
      });
    }
    assert.equal(lenses.size, 0);
    assert.ok(paints.size);
    const light = out.lightSlots.map(s => s.emissive!);
    const colors = light.map(l => l.emissive.clone());
    const draw = (mat: THREE.MeshStandardMaterial) => Reflect.apply(mat.onBeforeRender, mat, []);
    for (const on of [false, true]) {
      light.forEach((l, i) => on ? l.emissive.copy(colors[i]!) : l.emissive.set(0));
      for (const mat of paints) {
        draw(mat);
        assert.equal(mat.emissiveIntensity > 0, on, kit + ' ' + mat.name);
      }
    }
  }
});

const rooms = (readLevel('slice01') as LevelData).rooms.filter(r => /^R1[56]/.test(r.id));

test('the three Episode 1 coaches keep worn station finishes off both sides of the car', () => {
  for (const id of ['R15a', 'R15b', 'R16a']) {
    const car = rooms.find(r => r.id === id)?.props?.find(p => p.kit === 'transit_train_shell');
    assert.ok(car, id);
    const out = make(car.kit, car.params);
    out.object.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      for (const mat of Array.isArray(child.material) ? child.material : [child.material]) {
        assert.doesNotMatch(mat.name, /rust|paintTeal|paintDark|paintBone/i, id + ' ' + mat.name);
      }
    });
  }
});

test('each ride stage leaves the sliding door clear and powers the pendants from a cabin slot', () => {
  for (const room of rooms) {
    const car = room.props?.find(p => p.kit === 'transit_train_shell');
    if (!car) continue;
    const out = make(car.kit, car.params);
    const lamp = out.lightSlots[0]?.emissive;
    assert.ok(lamp);
    const trim = out.object.getObjectByName('line-01-livery')!;
    assert.ok(trim.children.some(child => child instanceof THREE.Mesh && child.material === lamp));
    trim.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return;
      const p = child.geometry.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        if (p.getX(i) < 1.25 || p.getY(i) > 2.27) continue;
        assert.ok(Math.abs(p.getZ(i)) > 1.05, room.id + ' door opening');
      }
    });
  }
});

test('the terminal leaves both surveillance views and the creature reveal clear', () => {
  const anchors = rooms.flatMap(r => r.anchors ?? []);
  const pos = (id: string) => new THREE.Vector3(...anchors.find(a => a.id === 'r16_' + id)!.pos);
  const art = rooms.flatMap(r => (r.props ?? []).filter(p => ['ep01_platform', 'ep01_vault'].includes(p.kit)).map(p => {
    const root = make(p.kit, p.params).object;
    root.position.set(...p.pos);
    root.updateMatrixWorld(true);
    return root;
  }));
  function sightline(from: string, to: string, height = 0) {
    const target = pos(to);
    target.y += height;
    const delta = target.sub(pos(from));
    const ray = new THREE.Raycaster(pos(from), delta.clone().normalize(), 0, delta.length());
    const hit = ray.intersectObjects(art)[0];
    assert.ok(!hit, from + ' to ' + to + ' blocked at ' + hit?.point.toArray());
  }
  sightline('cam09_pos', 'cam09_look');
  sightline('cam09_pos', 'squad_giles_advance', 1.6);
  sightline('cam09_pos', 'squad_okafor_advance', 1.6);
  sightline('cam10_pos', 'cam10_look');
  sightline('cam10_pos', 'monster_face_aim');
  sightline('cam10_pos', 'squad_giles_advance', 1.6);
  sightline('cam10_pos', 'squad_okafor_advance', 1.6);
  sightline('window_stand', 'concourse_look');
});

test('the full roar clears the concourse piers and ticket windows throughout the arm sweep', async () => {
  const hall = rooms.find(r => r.id === 'R16b')!;
  const vault = hall.props!.find(p => p.kit === 'ep01_vault')!;
  const origin = new THREE.Vector3(...vault.pos);
  const obstacles = make(vault.kit, vault.params).colliders.map(box =>
    new THREE.Box3(new THREE.Vector3(...box.min), new THREE.Vector3(...box.max)).translate(origin));
  assert.ok(obstacles.length);
  const anchor = (id: string) => ({
    pos: new THREE.Vector3(...hall.anchors!.find(a => a.id === id)!.pos), yaw: 0,
  });
  const creature = new Juggernaut(await loadWithoutTextures(new URL('../../../public/' + JUGGERNAUT_URL, import.meta.url)));
  const skins: THREE.SkinnedMesh[] = [];
  creature.root.traverse(mesh => { if (mesh instanceof THREE.SkinnedMesh) skins.push(mesh); });
  assert.ok(skins.length);
  creature.reveal(anchor('r16_monster_hide'), anchor('r16_monster_reveal'));
  for (let i = 0; i < 600 && !creature.gait.standing; i++) creature.update(1 / 60);
  assert.ok(creature.gait.standing);
  creature.act('roar_full');
  const vertex = new THREE.Vector3();
  for (let t = 0; t < creature.acts.duration('roar_full'); t += 1 / 24) {
    creature.update(1 / 24);
    creature.root.updateMatrixWorld(true);
    for (const mesh of skins) {
      mesh.skeleton.update();
      for (let i = 0; i < mesh.geometry.getAttribute('position').count; i++) {
        mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
        for (const box of obstacles) {
          if (box.containsPoint(vertex)) assert.fail(`roar at ${t}s intersects the hall at ${vertex.toArray()}`);
        }
      }
    }
  }
  creature.dispose();
});

for (const level of ['slice01', 'research_wing']) test(level + ' arrival controls address their own fixtures', async () => {
  const { FixtureSources } = await import('../stationDetail.ts');
  const sources = new FixtureSources();
  await import('../headlessSlice.ts');
  const { KitRegistry } = await import('../registry.ts');
  const registry = new KitRegistry({ glb: {} });
  const rng = new Rng(3);
  const room = (readLevel(level) as LevelData).rooms.find(r => r.id === 'R16a')!;
  const fittings: Array<{ kit: string; kind: string; z: number }> = [];
  for (const p of room.pieces) for (const [x, , z] of p.cells ?? (p.cell ? [p.cell] : [])) {
    const start = fittings.length;
    for (const s of registry.create(p.kit, p.params ?? {}, rng, materials).lightSlots) {
      fittings.push({ kit: p.kit, kind: s.kind, z: 4 * z });
    }
    sources.add(p.kit + '@' + x + ',' + z + '/' + (p.rot ?? 0), start, fittings.length);
  }
  for (const p of room.props ?? []) {
    const start = fittings.length;
    const turn = THREE.MathUtils.degToRad(p.rot ?? 0);
    for (const slot of registry.create(p.kit, p.params ?? {}, rng, materials).lightSlots) {
      const z = p.pos[2] + slot.pos[2] * Math.cos(turn) - slot.pos[0] * Math.sin(turn);
      fittings.push({ kit: p.kit, kind: slot.kind, z });
    }
    sources.add(p.member!, start, fittings.length);
  }
  const claimed = new Set<number>();
  for (const { id, mount } of room.lights ?? []) {
    assert.ok(mount);
    const index = sources.resolve(mount, fittings, claimed);
    assert.ok(!claimed.has(index), id);
    claimed.add(index);
    const fixture = fittings[index];
    assert.ok(fixture, id);
    if (!id) assert.equal(fixture.kit, 'ep01_platform');
    else if (id.includes('train_')) {
      assert.equal(fixture.kit, 'transit_train_shell', id);
      assert.equal(fixture.kind, id.includes('cabin') ? 'ceiling' : 'wall', id);
    } else if (id.includes('beacon')) assert.equal(fixture.kind, 'emergency', id);
    else assert.match(fixture.kit, /^ceiling/, id);
    if (id?.endsWith('_n')) assert.ok(fixture.z < 35, id);
    if (id?.endsWith('_s')) assert.ok(fixture.z > 35, id);
  }
});
