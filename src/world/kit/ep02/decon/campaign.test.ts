import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Rng } from '../../../../core/rng.ts';
import { readLevel } from '../../../../data/levels/readLevel.ts';
import type { LevelData } from '../../../../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../../../../render/materials.ts';
import { buildDoor, DOOR_JAMB_SCREEN } from '../../doors.ts';
import { DECON_SPRAY_EVENT } from '../../deconSpray.ts';
import { edgeDir } from '../../grid.ts';
import { CELL, DOOR_W, type PieceOutput } from '../../types.ts';
import { pieces } from './campaign.ts';

function send(output: PieceOutput, event: string, payload: unknown) {
  for (const listener of output.listeners ?? []) if (listener.event === event) listener.fn(payload);
}

test('wash deck keeps a flush contact surface across grilles and the four-metre navigation tile', t => {
  const m = createMaterials(32, 1);
  t.after(() => disposeMaterials(m));
  const deck = pieces.find(p => p.id === 'floor_wing_wash')!;
  for (const dispatch of [false, true]) {
    const part = deck.generate({ dispatch }, new Rng('deck'), m);
    assert.ok(part.sockets.some(s => s.kind === 'floor' && s.name === 'floor_center'));
    assert.ok(part.navNodes.some(n => n.pos.every(v => v === 0)));
    const surface = part.surfaces.find(s => s.material === 'concrete');
    assert.ok(surface);
    assert.equal(surface.box.max[1], 0);
    for (const axis of [0, 2] as const) {
      assert.ok(surface.box.min[axis] <= -2 && surface.box.max[axis] >= 2);
    }
  }
});

test('only dock spray wets the pane and deck, and impacts stop before the wash dries', t => {
  const m = createMaterials(32, 1);
  t.after(() => disposeMaterials(m));
  const fittings = pieces.find(p => p.id === 'wing_wash_fittings')!;
  const dock = fittings.generate({}, new Rng('dock'), m);
  const dispatch = fittings.generate({ dispatch: true }, new Rng('dispatch'), m);
  assert.equal(dispatch.object.getObjectByName('wetPane'), undefined);
  const glass = dock.object.getObjectByName('wetPane');
  assert.ok(glass instanceof THREE.Mesh && glass.material instanceof THREE.ShaderMaterial);
  const film = dock.object.getObjectByName('wash-runoff');
  assert.ok(film instanceof THREE.Mesh && film.material instanceof THREE.ShaderMaterial);
  const pressure = film.material.uniforms.pressure!;
  const wet = glass.material.uniforms.uWet!;
  const spray = (id: string, state: string) => send(dock, DECON_SPRAY_EVENT, { id, state });
  spray('wing_decon', 'on');
  dock.tick!(2, 2);
  assert.equal(wet.value, 0);
  assert.equal(film.visible, false);
  spray('wing_dock_decon', 'on');
  dock.tick!(4, 2);
  assert.ok(wet.value > 0);
  assert.ok(film.visible && pressure.value > 0);
  spray('wing_dock_decon', 'off');
  dock.tick!(5, 1);
  assert.ok(wet.value > 0);
  assert.ok(film.visible && pressure.value === 0);
  dock.tick!(25, 20);
  assert.equal(wet.value, 0);
  assert.equal(film.visible, false);
  spray('wing_dock_decon', 'on');
  dock.tick!(27, 2);
  send(dock, 'level:reset', {});
  assert.equal(wet.value, 0);
  assert.equal(film.visible, false);
  dock.tick!(29, 2);
  assert.equal(wet.value, 0);
});

test('W9 sliding covers align with both authored doorways and the fixed lining leaves them passable', t => {
  const level = readLevel('research_wing') as LevelData;
  const room = level.rooms.find(r => r.id === 'W9')!;
  const mount = room.props!.find(p => p.kit === 'wing_wash_fittings')!;
  const m = createMaterials(32, 1);
  t.after(() => disposeMaterials(m));
  const kit = pieces.find(p => p.id === mount.kit)!;
  const { object } = kit.generate({}, new Rng('lining'), m);
  object.position.set(...mount.pos);
  object.rotation.y = THREE.MathUtils.degToRad(mount.rot ?? 0);
  object.updateMatrixWorld(true);
  for (const door of level.doors.filter(d => d.between.includes(room.id))) {
    const [dx, dz] = edgeDir(door.rot);
    const x = CELL * (door.cell[0] + .5 * dx);
    const z = CELL * (door.cell[2] + .5 * dz);
    const carriage = object.getObjectByName('wash-face:' + door.id)!;
    const pivot = carriage.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.hypot(pivot.x - x, pivot.z - z) < .001, door.id + ' pressure covers must ride on the door');
    // Allow the perimeter brushes and the flush tracks, then check the full
    // approach up to the centre of the chamber with the leaves retracted.
    const half = DOOR_W / 2 - .05;
    const passage = new THREE.Box3(
      new THREE.Vector3(x - half, .05, Math.min(z, mount.pos[2])),
      new THREE.Vector3(x + half, 2.12, Math.max(z, mount.pos[2])),
    );
    const lcd = DOOR_JAMB_SCREEN;
    const screen = new THREE.Box3().setFromCenterAndSize(
      new THREE.Vector3(x - dz * lcd.x, lcd.y, z + Math.sign(mount.pos[2] - z) * (lcd.offset + .1)),
      new THREE.Vector3(lcd.width, lcd.height, .2),
    );
    for (const mesh of object.children) {
      if (!(mesh instanceof THREE.Mesh) || mesh.userData.dynamic) continue;
      const bounds = new THREE.Box3().setFromObject(mesh);
      assert.ok(!passage.intersectsBox(bounds), door.id + ' clear of stationary metalwork');
      assert.ok(!screen.intersectsBox(bounds), door.id + ' status screen clear of trim');
    }
  }
});

test('wash hardware follows the pressure slide through a pry and a restore without blocking the open throat', t => {
  const m = createMaterials(32, 1);
  t.after(() => disposeMaterials(m));
  const fittings = pieces.find(p => p.id === 'wing_wash_fittings')!;
  const wash = fittings.generate({}, new Rng('travel'), m);
  const carrier = wash.object.getObjectByName('wash-face:D_W9_W8')!;
  const scene = new THREE.Group();
  scene.add(wash.object);
  const station = new THREE.Group();
  station.name = 'door:D_W9_W8';
  scene.add(station);

  // The standard jamb screen draws one frame when the door is built.
  const noop = () => undefined;
  const ctx = new Proxy({}, { get: () => noop });
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'document');
  if (!saved) {
    Object.defineProperty(globalThis, 'document', { configurable: true, value: {
      createElement: () => ({ getContext: () => ctx }),
    } });
    t.after(() => { Reflect.deleteProperty(globalThis, 'document'); });
  }
  if (typeof Path2D === 'undefined') {
    Object.defineProperty(globalThis, 'Path2D', { configurable: true, value: function Path() { return ctx; } });
    t.after(() => { Reflect.deleteProperty(globalThis, 'Path2D'); });
  }
  const door = buildDoor('pressure_slide', 4, () => 'closed', new Rng('pressure'), m, undefined, { split: true });
  station.add(door.leaves);
  for (const fraction of [0, .7, 1, .45, 0]) {
    door.setOpen(fraction);
    wash.tick!(1, .016);
    if (fraction === 1) {
      assert.equal(carrier.visible, false);
      continue;
    }
    assert.equal(carrier.visible, true);
    const actual = door.leaves.getObjectByName('slide-leaf-1')!;
    for (const face of carrier.children) {
      assert.equal(Math.abs(face.position.x), actual.position.x);
      const local = face.clone();
      local.position.set(0, 0, 0);
      const box = new THREE.Box3().setFromObject(local);
      assert.ok(box.max.z < .3 && box.min.z > .1, 'pulls fit between leaf and jamb');
      assert.ok(box.min.x >= -.51 && box.max.x <= .51, 'no overhang into passage');
    }
  }
});
