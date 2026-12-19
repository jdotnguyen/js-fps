import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus, type EventMap } from '../../core/events.ts';
import { labBPane } from './labBPane.ts';
import type { SetPieceLevel } from './types.ts';

function fixture() {
  const room = new THREE.Group();
  const events = new EventBus();
  const anchors: Record<string, THREE.Vector3> = {
    labb_glass: new THREE.Vector3(2, 1.5, 4),
    labb_palm_L: new THREE.Vector3(1.72, 1.48, 4.06),
    labb_palm_R: new THREE.Vector3(2.31, 1.39, 4.06),
  };
  const level: SetPieceLevel = {
    id: 'slice01', events, materials: {} as SetPieceLevel['materials'],
    roomGroup: (id) => id === 'R03' ? room : null,
    anchor: (id) => anchors[id] ? { pos: anchors[id], yaw: 0 } : null,
  };
  const hit = (overrides: Partial<EventMap['kill:palm']> = {}) => events.emit('kill:palm', {
    npc: 'researcher_b', glass: 'anchor:labb_glass', hand: 'L',
    at: { x: 2.3, y: 1.56, z: 4.06 }, mouth: { x: 2, y: 1.5, z: 4.06 }, ...overrides,
  });
  const visible = () => room.children.filter((m) => m.visible);
  const blow = (overrides: Partial<EventMap['creature:glassHit']> = {}) => events.emit('creature:glassHit', {
    npc: 'researcher_b_creature', glass: 'anchor:labb_glass',
    left: { x: 1.65, y: 1.51, z: 4.06 }, right: { x: 2.36, y: 1.49, z: 4.06 }, ...overrides,
  });
  return { level, room, hit, blow, visible };
}

test('only live paired blows displace water, reusing one bounded buffer on the lab face', () => {
  const { level, room, blow, visible } = fixture();
  const pane = labBPane.attach(level)!;
  level.events.emit('creature:pound', { npc: 'researcher_b_creature' });
  blow({ npc: 'other_creature' });
  blow({ glass: 'anchor:ward_glass' });
  blow({ right: { x: 2, y: 1, z: 3.94 } });
  assert.equal(visible().length, 0);
  blow();
  const mesh = visible()[0] as THREE.Mesh;
  const buffer = mesh.geometry.getAttribute('position');
  const count = room.children.length;
  for (let i = 0; i < 36; i++) {
    blow({ left: { x: 0.35, y: 2.41, z: 4.06 }, right: { x: 3.6, y: 0.6, z: 4.06 } });
    pane.update!(0.04);
    assert.equal(room.children.length, count);
    assert.deepEqual(visible(), [mesh]);
    assert.equal(mesh.geometry.getAttribute('position'), buffer);
    const n = mesh.geometry.drawRange.count;
    const index = mesh.geometry.getIndex()!;
    assert.ok(n <= index.count);
    const bounds = new THREE.Box3();
    for (let j = 0; j < n; j++) {
      bounds.expandByPoint(mesh.localToWorld(new THREE.Vector3().fromBufferAttribute(buffer, index.getX(j))));
    }
    assert.ok(bounds.min.x > 0.16 && bounds.min.x < 1 && bounds.max.x > 3 && bounds.max.x < 3.84);
    assert.ok(bounds.min.y > 0.41 && bounds.max.y < 2.54);
    assert.equal(bounds.min.z, 4.06);
    assert.equal(bounds.max.z, 4.06);
  }
  pane.update!(0.6);
  assert.equal(visible().length, 0);
  blow();
  level.events.emit('labb:blackout', {});
  assert.equal(visible().length, 0);
  blow();
  assert.equal(visible().length, 0);
  pane.reset!();
  blow();
  assert.equal(visible().length, 1);
  pane.reset!();
  assert.equal(visible().length, 0);
  pane.dispose();
  blow();
  assert.equal(mesh.visible, false);
});

test('live and restored impressions share one pair, and pre-drop reset accepts new contacts', () => {
  const { level, hit, blow, visible, room } = fixture();
  const pane = labBPane.attach(level)!;
  const settle = () => level.events.emit('labb:settled', {});
  const marks = () => visible().map((m) => {
    const mesh = m as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    return [m.name, ...m.position.toArray(), mesh.material.opacity, mesh.material.emissive.getHex()];
  });
  hit();
  hit({ hand: 'R' });
  blow();
  level.events.emit('labb:blackout', {});
  settle();
  const pair = visible();
  const live = marks();
  assert.deepEqual(pair.map((m) => m.name).sort(), ['labb-palm-L', 'labb-palm-R']);
  for (const hand of ['L', 'R']) {
    const m = pair.find((mesh) => mesh.name === `labb-palm-${hand}`)!;
    const anchor = level.anchor!(`labb_palm_${hand}`)!;
    assert.equal(m.position.x, anchor.pos.x);
    assert.equal(m.position.z, anchor.pos.z);
  }
  pane.update!(10);
  assert.deepEqual(marks(), live);
  pane.reset!();
  assert.equal(visible().length, 0);
  settle();
  settle();
  hit();
  blow();
  assert.deepEqual(visible(), pair);
  assert.deepEqual(marks(), live);
  level.events.emit('labb:clear', {});
  assert.equal(visible().length, 0);
  hit();
  blow();
  assert.equal(visible().length, 3);
  level.events.emit('labb:clear', {});
  assert.equal(visible().length, 0);
  pane.dispose();
  settle();
  assert.ok(pair.every((m) => !m.visible));
  assert.equal(room.children.length, 0);
});

test('the lab side of the centre pane only accepts its own live contacts', () => {
  const { level, hit, visible } = fixture();
  assert.equal(labBPane.attach({ ...level, id: 'other' }), null);
  assert.equal(labBPane.attach({ ...level, anchor: () => null }), null);
  const pane = labBPane.attach(level)!;
  hit({ npc: 'priya' });
  hit({ glass: 'anchor:ward_glass' });
  hit({ at: { x: 6, y: 1.6, z: 4.06 } });
  hit({ at: { x: 2, y: 1.6, z: 3.94 } });
  hit({ at: { x: 2, y: 2.9, z: 4.06 } });
  assert.equal(visible().length, 0);
  hit({ at: { x: 3.7, y: 2.44, z: 4.06 }, mouth: { x: 0.3, y: 0.51, z: 4.06 } });
  assert.equal(visible().length, 2);
  for (const mesh of visible()) {
    const { min, max } = new THREE.Box3().setFromObject(mesh);
    assert.ok(min.x > 0.16 && max.x < 3.84 && min.y > 0.41 && max.y < 2.54);
    assert.equal(mesh.position.z, 4.06);
  }
  pane.dispose();
});

test('repeated strikes refresh one print per side and one breath patch, reset and teardown leave no marks', () => {
  const { level, room, hit, visible } = fixture();
  const pane = labBPane.attach(level)!;
  const meshes = [...room.children] as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[];
  for (let i = 0; i < 24; i++) {
    hit({ hand: i % 2 ? 'R' : 'L', at: { x: i % 2 ? 1.62 : 2.29, y: 1.47, z: 4.06 } });
    pane.update!(0.1);
  }
  assert.deepEqual(room.children, meshes);
  assert.equal(visible().length, 3);
  pane.update!(2);
  assert.deepEqual(visible().map((o) => o.position.x).sort(), [1.62, 2.29]);
  pane.reset!();
  assert.equal(visible().length, 0);
  hit();
  assert.equal(visible().length, 2);
  const resources = new Set(meshes.flatMap((m) => [m.geometry, m.material, ...(m.material.map ? [m.material.map] : [])]));
  let disposed = 0;
  for (const r of resources) r.addEventListener('dispose', () => { disposed++; });
  pane.reset!();
  pane.dispose();
  assert.equal(disposed, resources.size);
  assert.equal(room.children.length, 0);
  hit();
  assert.ok(meshes.every((m) => !m.visible));
});
