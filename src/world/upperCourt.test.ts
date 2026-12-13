import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BoxColliders, ceilingHeight, DEFAULT_MOTOR, moveBody, type Aabb, type MotorState } from '../actors/motor.ts';
import { Rng } from '../core/rng.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import type { LevelData } from '../data/types/level.ts';
import type { Materials } from '../render/materials.ts';
import { UPPER_COURT_PIECES } from './kit/upperCourt.ts';
import { UPPER_RESIDENTIAL_PIECES } from './kit/upperResidential.ts';
import { residentialFixtures } from './kit/upperResidentialParts.ts';
import { CELL, DECK_H } from './kit/types.ts';

// Exercise the actual court solids and motor in isolation. The existing upperDeck test covers
// the assembled level, doors and Katie's search marks. No DOM, texture loads or navmesh build.
const level = readLevel('upper_deck') as LevelData;
const room = level.rooms.find(r => r.id === 'U06')!;
const plain = new THREE.MeshStandardMaterial();
const materials = new Proxy({} as Materials, { get: () => plain });
const lounge = level.rooms.find(r => r.id === 'U19')!;
const solids: Aabb[] = [];
const kits = [...UPPER_COURT_PIECES, ...UPPER_RESIDENTIAL_PIECES];
for (const item of [...room.pieces, ...(room.props ?? []), ...(lounge.props ?? [])]) {
  const piece = kits.find(p => p.id === item.kit);
  if (!piece) continue;
  const out = piece.generate(item.params ?? {}, new Rng(item.kit), materials);
  const positions = 'pos' in item ? [item.pos] : (item.cells ?? (item.cell ? [item.cell] : [])).map(
    ([x, y, z]) => [x * CELL, y * DECK_H, z * CELL] as const,
  );
  for (const pos of positions) {
    const matrix = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(item.rot ?? 0)).setPosition(pos[0], pos[1], pos[2]);
    for (const c of out.colliders) {
      const box = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max)).applyMatrix4(matrix);
      if (c.enabled !== false) solids.push({ min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] });
    }
  }
  out.object.traverse(mesh => { if (mesh instanceof THREE.Mesh) mesh.geometry.dispose(); });
}
// The lounge uses the ordinary flat carpet tiles. Supply their tops without loading the shared kit.
for (const [i, j] of lounge.layout!.cells) {
  const y = lounge.layout!.deck! * DECK_H;
  solids.push({ min: [i * CELL - 2, y - 0.1, j * CELL - 2], max: [i * CELL + 2, y, j * CELL + 2] });
}
const world = new BoxColliders(solids);
const at = (x: number, y: number, z: number): MotorState => ({ x, y, z, grounded: true, vy: 0 });
const deck = DECK_H * room.layout!.deck!;

function walk(body: MotorState, x: number, z: number) {
  const steps = Math.ceil(Math.hypot(x - body.x, z - body.z) / 0.045);
  const dx = (x - body.x) / steps;
  const dz = (z - body.z) / steps;
  for (let i = 0; i < steps; i++) {
    const result = moveBody(body, dx, dz, 1 / 60, DEFAULT_MOTOR, world);
    assert.ok(!result.blocked && body.grounded, 'obstruction or drop at ' + JSON.stringify(body));
    const head = body.y + DEFAULT_MOTOR.height;
    assert.ok(head <= deck + room.height! && ceilingHeight(body.x, body.z, body.y + 0.01, head, DEFAULT_MOTOR, world) >= head);
  }
  assert.ok(Math.hypot(body.x - x, body.z - z) < 0.01);
}

test('the north lane stays level and the inset has a walkable way out', () => {
  for (const z of [-0.65, 0, 0.7]) {
    const body = at(56, deck, z);
    walk(body, 20, z);
    assert.equal(body.y, deck);
  }
  const body = at(43, deck, 0);
  walk(body, 43, 6);
  walk(body, 40, 6);
  assert.ok(body.y < deck);
  walk(body, 43, 6);
  assert.equal(body.y, deck);
});

test('the cabin walk forms a guarded circuit reached and left on foot', () => {
  const player = at(37.25, deck, 0);
  walk(player, player.x, 12.5);
  assert.ok(player.y >= deck + DEFAULT_MOTOR.height);
  const top = player.y;
  for (const [x, z] of [[44.3, 12.5], [44.3, -0.5], [35.6, -0.5], [35.6, 12.5], [37.25, 12.5]] as const) {
    walk(player, x, z);
    assert.equal(player.y, top);
  }
  walk(player, player.x, 0);
  assert.equal(player.y, deck);
  for (const [x, z, dx, dz] of [[44.3, 6, -1, 0], [35.6, 6, 1, 0], [40, -0.5, 0, 1], [40, 12.5, 0, -1]] as const) {
    const probe = at(x, top + DEFAULT_MOTOR.jumpReach - DEFAULT_MOTOR.stepHeight, z);
    assert.ok(moveBody(probe, 1.6 * dx, 1.6 * dz, 1 / 60, DEFAULT_MOTOR, world).blocked, 'unguarded edge');
  }
});

test('the gallery stair leaves a clear approach to the lounge and Katie can move off the threshold', () => {
  const door = level.doors.find(d => d.id === 'D_U06_U19')!;
  const [x, , z] = door.cell;
  const player = at(x * CELL, deck, 0);
  const katie = lounge.anchors!.find(a => a.id === 'u19_katie_look')!.pos;
  walk(player, x * CELL, z * CELL + CELL / 2 + DEFAULT_MOTOR.radius + 0.3);
  walk(player, katie[0], katie[2]);
  assert.equal(player.y, katie[1]);
});

test('restoring lounge fixtures switches TV light and sound together and keeps the lamp independent', () => {
  const controls = new Map<string, { set: (v: number) => void; light: () => boolean; audio: () => boolean }>();
  for (const prop of lounge.props ?? []) {
    const kit = kits.find(p => p.id === prop.kit);
    if (!kit || !(prop.params?.tv || prop.params?.fixture)) continue;
    const out = kit.generate(prop.params ?? {}, new Rng(prop.kit), materials);
    for (const fixture of residentialFixtures(out.object)) {
      const gate = out.lightSlots.find(slot => slot.gate)?.gate;
      assert.ok(gate, fixture.id);
      controls.set(fixture.id, {
        set: v => fixture.apply(v, true),
        light: () => gate.on,
        audio: () => out.soundLoops?.some(loop => loop.active?.()) ?? false,
      });
    }
  }
  const tv = controls.get('lounge_tv');
  const lamp = controls.get('lounge_lamp');
  assert.ok(tv && lamp);
  lamp.set(1);
  tv.set(0);
  assert.deepEqual([tv.audio(), tv.light(), lamp.light()], [false, false, true]);
  tv.set(1);
  lamp.set(0);
  assert.deepEqual([tv.audio(), tv.light(), lamp.light()], [true, true, false]);
});
