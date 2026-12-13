import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { readLevel } from '../../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../../data/types/level.ts';
import type { Materials } from '../../../../render/materials.ts';
import { lampLitOnly } from '../../../../render/fx/lampLit.ts';
import { at } from '../../geom.ts';
import { CELL, DOOR_H, DOOR_W, transformBox } from '../../types.ts';
import { pieces } from './campaign.ts';

const wing = readLevel('research_wing') as LevelData;
const materials = new Proxy({} as Record<string, THREE.MeshStandardMaterial>, {
  get: (target, key: string) => (target[key] ??= new THREE.MeshStandardMaterial()),
}) as unknown as Materials;

function colliders(room: string) {
  return wing.rooms.find(r => r.id === room)!.props!.flatMap(prop => {
    const piece = pieces.find(p => p.id === prop.kit);
    if (!piece) return [];
    const transform = at(...prop.pos, 0, THREE.MathUtils.degToRad(prop.rot ?? 0));
    const built = piece.generate(prop.params ?? {}, new Rng(8), materials);
    return built.colliders.map(box => transformBox(box, transform));
  });
}

test('the lamp in the sealed vault goes dark with its controller after room isolation', () => {
  const room = wing.rooms.find(r => r.id === 'W5b')!;
  const light = room.lights!.find(l => l.id === 'w5b_light')!;
  const sources = room.props!.flatMap(prop => {
    const piece = pieces.find(p => p.id === prop.kit);
    if (!piece) return [];
    const built = piece.generate(prop.params ?? {}, new Rng(8), materials);
    return built.lightSlots.filter(s => s.kind === light.slot).map(slot => ({ slot, built }));
  });
  const { slot, built } = sources[0]!;
  assert.ok(slot.emissive);
  const lens = built.object.children.find(o => o instanceof THREE.Mesh && o.material === slot.emissive);
  assert.ok(lens instanceof THREE.Mesh);
  lampLitOnly(built.object, new THREE.Box3(), true);
  assert.notEqual(lens.material, slot.emissive);
  for (const strength of [0, 1]) {
    slot.emissive.emissiveIntensity = strength;
    built.tick?.(0, 1 / 60);
    assert.equal(lens.material.emissiveIntensity, strength);
  }
});

test('only the fractured pane scatters office light into the pen and reset clears it', () => {
  const room = wing.rooms.find(r => r.id === 'W5b')!;
  const glass = room.props!.find(prop => prop.kit === 'glass_cracks')!;
  const pools = room.props!.flatMap(prop => {
    const piece = pieces.find(p => p.id === prop.kit);
    if (!piece) return [];
    const built = piece.generate(prop.params ?? {}, new Rng(3), materials);
    return built.lightSlots.flatMap(s => s.gate ? [{ gate: s.gate, listeners: built.listeners }] : []);
  });
  assert.ok(pools.length);
  for (const spill of pools) {
    const send = (event: string, data?: unknown) => spill.listeners?.filter(l => l.event === event).forEach(l => l.fn(data));
    assert.equal(spill.gate.on, false);
    send('glass:set', { id: 'different_window', state: 'cracked' });
    assert.equal(spill.gate.on, false);
    send('glass:set', { id: glass.params?.id, state: 'cracked' });
    assert.equal(spill.gate.on, true);
    send('level:reset');
    assert.equal(spill.gate.on, false);
  }
});

test('stress lines follow the impact state, stay on the glass and disappear on reset', () => {
  const props = wing.rooms.find(r => r.id === 'W5b')!.props!;
  const glass = props.find(prop => prop.kit === 'glass_cracks')!;
  const detail = props.find(prop => prop.kit === 'vault_crazing')!;
  const built = pieces.find(p => p.id === detail.kit)!.generate(detail.params!, new Rng(4), materials);
  const lines = built.object.children.find(c => c instanceof THREE.LineSegments);
  assert.ok(lines instanceof THREE.LineSegments);
  const send = (event: string, data?: unknown) => built.listeners!.filter(l => l.event === event).forEach(l => l.fn(data));
  assert.equal(lines.visible, false);
  send('glass:set', { id: 'other', state: 'cracked' });
  assert.equal(lines.visible, false);
  const id = glass.params!.id;
  send('glass:set', { id, state: 'cracked' });
  assert.equal(lines.visible, true);
  const bounds = new THREE.Box3().setFromObject(lines).translate(new THREE.Vector3(...detail.pos));
  const x = glass.pos[0];
  assert.ok(bounds.min.x > x - 1.768 && bounds.max.x < x + 1.768);
  assert.ok(bounds.min.y > 1.025 && bounds.max.y < 2.509);
  send('glass:set', { id, state: 'intact' });
  assert.equal(lines.visible, false);
  send('glass:set', { id, state: 'cracked' });
  send('level:reset');
  assert.equal(lines.visible, false);
});

test('a standing player can see the seated specimen and lamp together past both window returns', () => {
  const office = wing.rooms.find(r => r.id === 'W5c')!;
  const vault = wing.rooms.find(r => r.id === 'W5b')!;
  const structures = [...office.props!, ...vault.props!].flatMap(prop => {
    const def = pieces.find(p => p.id === prop.kit);
    if (!def || prop.kit === 'vault_bell' || prop.kit === 'vault_crazing') return [];
    const { object } = def.generate(prop.params ?? {}, new Rng(5), materials);
    object.applyMatrix4(at(...prop.pos, 0, THREE.MathUtils.degToRad(prop.rot ?? 0)));
    object.updateMatrixWorld(true);
    return [object];
  });
  const seat = vault.anchors!.find(a => a.id === vault.pacers![0]!.route[0])!;
  const shoulder = new THREE.Vector3(...seat.pos).setY(2.65);
  const lamp = vault.props!.find(p => p.kit === 'vault_bell')!;
  const lens = new THREE.Vector3(...lamp.pos).setY(Number(lamp.params!.y) - 0.06);
  // Seeing the anchor is insufficient if the lone lamp is behind it. The
  // sitter faces +Z at zero yaw. Its chest must lie in the lit half-space.
  const facing = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0),
    THREE.MathUtils.degToRad(seat.yaw ?? 0));
  assert.ok(lens.clone().sub(shoulder).dot(facing) > 0, 'lamp behind the seated creature');
  const slot = pieces.find(p => p.id === lamp.kit)!.generate(lamp.params!, new Rng(5), materials)
    .lightSlots.find(s => s.kind === 'pendant')!;
  const aim = new THREE.Vector3(...slot.aim!).applyAxisAngle(new THREE.Vector3(0, 1, 0),
    THREE.MathUtils.degToRad(lamp.rot ?? 0));
  assert.ok(aim.angleTo(shoulder.clone().sub(lens)) < THREE.MathUtils.degToRad(slot.cone!),
    'shoulders outside the pendant cone');
  const obstacles = colliders('W5c');
  // Sample the standing strip between the seats and the writing surfaces.
  for (let x = 90.7; x < 97.3; x += 0.1) {
    const eye = new THREE.Vector3(x, 1.7, 52.36);
    if (obstacles.some(({ min, max }) => Math.hypot(Math.max(min[0] - x, 0, x - max[0]),
      Math.max(min[2] - eye.z, 0, eye.z - max[2])) < 0.35)) continue;
    if ([shoulder, lens].every(target => {
      const ray = new THREE.Raycaster(eye, target.clone().sub(eye).normalize(), 0, eye.distanceTo(target));
      return ray.intersectObjects(structures, true).length === 0;
    })) return;
  }
  assert.fail('no clear sightline through the two castings');
});

test('physical records rest on a writing surface at the height of their interaction', () => {
  const tops = colliders('W5c');
  for (const prop of wing.rooms.find(r => r.id === 'W5c')!.props!) {
    if (prop.kit !== 'document' || prop.params?.look === 'screen') continue;
    const [x, y, z] = prop.pos;
    assert.ok(tops.some(({ min, max }) => min[0] < x && max[0] > x && min[2] < z && max[2] > z
      && Math.abs(max[1] - y) <= 0.005), String(prop.params?.doc));
  }
});

test('static equipment clears the full door bore from both sides', () => {
  for (const room of wing.rooms) {
    if (!room.props?.some(prop => pieces.some(p => p.id === prop.kit))) continue;
    const obstacles = colliders(room.id);
    for (const door of wing.doors) {
      if (!door.between.includes(room.id)) continue;
      const [i, , j] = door.cell;
      const socket = at(i * CELL, 0, j * CELL, 0, THREE.MathUtils.degToRad(door.rot));
      const bore = transformBox({
        min: [-DOOR_W / 2, 0, -CELL / 2 - 0.6],
        max: [DOOR_W / 2, DOOR_H, -CELL / 2 + 0.6],
      }, socket);
      for (const { min, max } of obstacles) {
        assert.ok(min.some((lo, axis) => lo >= bore.max[axis]! || max[axis]! <= bore.min[axis]!),
          room.id + ' blocks ' + door.id);
      }
    }
  }
});

test('pressure returns clear the whole patrol, including the turn at the door', () => {
  const room = wing.rooms.find(r => r.id === 'W5a')!;
  const obstacles = colliders(room.id);
  const route = room.pacers!.find(p => p.creature === 'stalker')!.route.map(point =>
    typeof point === 'string' ? room.anchors!.find(a => a.id === point)!.pos : point);
  for (const [index, start] of route.entries()) {
    const end = route[(index + 1) % route.length]!;
    for (let j = 0; j <= 100; j++) {
      const x = THREE.MathUtils.lerp(start[0], end[0], j / 100);
      const z = THREE.MathUtils.lerp(start[2], end[2], j / 100);
      for (const { min, max } of obstacles) {
        const dx = Math.max(min[0] - x, 0, x - max[0]);
        const dz = Math.max(min[2] - z, 0, z - max[2]);
        assert.ok(Math.hypot(dx, dz) >= 1.5, 'stalker clips pressure return at ' + [x, z]);
      }
    }
  }
});

test('containment fittings leave the guard crossing wide enough for a player and a guard', () => {
  const observation = wing.rooms.find(r => r.id === 'W5c')!;
  const keeper = wing.rooms.find(r => r.id === 'W10')!;
  const start = observation.anchors!.find(a => a.id === 'guard_w5c')!.pos;
  const end = keeper.anchors!.find(a => a.id === 'guard_keeper')!.pos;
  const obstacles = [...colliders(observation.id), ...colliders(keeper.id)];
  for (let i = 0; i <= 50; i++) {
    const x = THREE.MathUtils.lerp(start[0], end[0], i / 50);
    const z = THREE.MathUtils.lerp(start[2], end[2], i / 50);
    for (const { min, max } of obstacles) {
      const dx = Math.max(min[0] - x, 0, x - max[0]);
      const dz = Math.max(min[2] - z, 0, z - max[2]);
      assert.ok(Math.hypot(dx, dz) >= 0.7, 'blocked guard crossing at ' + [x, z]);
    }
  }
});
