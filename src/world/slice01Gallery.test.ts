import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { loadSlice01 } from './headlessSlice.ts';
import { AMBIENT } from './level.ts';
import { RENDER_TIERS } from '../render/tiers.ts';
import { installAtlasForTests } from '../render/testing/stubAtlasRenderer.ts';
import { lightBudgetOf } from './world.ts';

installAtlasForTests();

// openspec refresh-observation-gallery: the observation gallery (R03) as a clean, dim lounge for the
// briefing and the drop (ADR-0014, ADR-0023).

const { level } = loadSlice01();
interface RoomView {
  ambient: { intensity: number };
}
const room = (id: string): RoomView => (level as unknown as { roomById: Map<string, RoomView> }).roomById.get(id)!;

test('R03 uses the dim gallery ambient, and the emergency tint still swaps it and restores it', () => {
  assert.equal(room('R03').ambient.intensity, AMBIENT.gallery.intensity);
  assert.ok(AMBIENT.gallery.intensity < AMBIENT.normal.intensity, 'darker than the default ambient');
  assert.ok(level.tintRoomLights('R03', 'emergency'));
  assert.equal(room('R03').ambient.intensity, AMBIENT.emergency.intensity);
  assert.ok(level.tintRoomLights('R03', 'none'));
  assert.equal(room('R03').ambient.intensity, AMBIENT.gallery.intensity);
});

test('the black tint is a true blackout (the Lab B escape): no ambient, no glow; emergency and none bring it back', () => {
  for (const id of ['R03', 'R04']) {
    const before = room(id).ambient.intensity;
    assert.ok(level.setRoomLights(id, 'off'));
    assert.ok(level.tintRoomLights(id, 'black'));
    assert.equal(room(id).ambient.intensity, 0, `${id} ambient`);
    for (const l of level.roomLights(id)) for (const e of l.light.emissives) assert.equal(e.emissive.getHex(), 0, `${id} ${l.kind} glow`);
    // The controller can be dark while a static clone of its diffuser still glows.
    const visible = new Set<THREE.Material>();
    level.group.traverse((o) => {
      if (o instanceof THREE.Mesh) visible.add(o.material);
    });
    for (const l of level.roomLights(id)) {
      if (l.kind !== 'ceiling') continue;
      assert.ok(l.light.emissives.some((e) => visible.has(e)), `${id} ceiling controller drives the rendered panel`);
    }
    assert.ok(level.tintRoomLights(id, 'emergency'));
    assert.equal(room(id).ambient.intensity, AMBIENT.emergency.intensity, `${id} back to the red`);
    assert.ok(level.tintRoomLights(id, 'none'));
    assert.equal(room(id).ambient.intensity, before, `${id} authored ambient`);
    level.setRoomLights(id, 'steady');
  }
});

test('R03 has 1 m of bare metal along the Lab B glass: hard footsteps there, carpet behind it', () => {
  const surfaceAt = (x: number, z: number): string | null => level.collision.surfaceAt(x, 0, z);
  for (const x of [4, 8, 12]) {
    assert.equal(surfaceAt(x, 21.3), 'metal', `strip at x ${x}`);
    assert.equal(surfaceAt(x, 20.3), 'rubber', `carpet at x ${x}`);
  }
  assert.equal(surfaceAt(8, 16), 'rubber', 'carpet in the back half');
});

/** R03 colliders between the floor and head height that overlap the box (x0..x1, z0..z1); walls and door frames sit outside these boxes. */
function blockers(x0: number, x1: number, z0: number, z1: number): string[] {
  return level.collision
    .find(x0, z0, x1, z1)
    .filter((c) => c.enabled && c.tag === 'room:R03' && c.maxY > 0.05 && c.minY < 1.8 && c.minX < x1 && c.maxX > x0 && c.minZ < z1 && c.maxZ > z0)
    .map((c) => `[${c.minX.toFixed(2)}..${c.maxX.toFixed(2)}] x [${c.minZ.toFixed(2)}..${c.maxZ.toFixed(2)}]`);
}

test('R03 keeps the door-to-door lane along the back wall clear (briefing walk-in, escape to R05 after the drop)', () => {
  assert.deepEqual(blockers(2.3, 13.7, 14.8, 17.6), []);
});

test('R03 keeps the stage between the team and the glass clear (Heins, the drop spot)', () => {
  assert.deepEqual(blockers(5.4, 10.6, 17, 20.75), []);
});

/** R03's raw light slots in index order (debug.slots lists each room's slots in order; R03 is x 2..14, z 14..22). */
const r03Slots = (): Array<{ kind: string; claimed: boolean; x: number }> =>
  level.debug.slots.filter((s) => s.pos.x > 2 && s.pos.x < 14 && s.pos.z > 14 && s.pos.z < 22 && s.pos.y > 0.5).map((s) => ({ kind: s.kind, claimed: s.claimed, x: Math.round(s.pos.x * 100) / 100 }));

test('R03 light slots: six ceilings, then the west lamp and the east pair; every fixture is claimed (no dead diffusers)', () => {
  const slots = r03Slots();
  assert.deepEqual(slots.map((s) => s.kind), ['ceiling', 'ceiling', 'ceiling', 'ceiling', 'ceiling', 'ceiling', 'pendant', 'pendant', 'pendant']);
  assert.ok(slots[6]!.x < 5.4 && slots.slice(7).every((s) => s.x > 10.6), 'lamps stay on their own side of the briefing stage');
  assert.ok(slots.every((s) => s.claimed), 'no dead fixture in the gallery');
});

test('every pendant socket in the station has an authored light', () => {
  // The rounds and emergency wings use this socket for work lights as well as hanging lamps.
  const unused = level.debug.slots.filter((s) => s.kind === 'pendant' && !s.claimed);
  assert.deepEqual(unused.map((s) => s.pos.toArray()), [], 'unclaimed pendant sockets');
});

// render-lighting spec (fidelity-first-rendering): every R03 fixture is a real light. On Low the 12 fill lights go to
// R03's 9 and Lab B's 3 nearest the glass; on Medium and High both rooms are fully lit; on Medium the two nearest
// opted-in lights cast shadows, and on High every one of them does, all six of Lab B's included (labb-dynamic-lights).
test('R03 and Lab B stay lit on every tier, and on High every opted-in light in both casts shadows', () => {
  const real = (id: string): number => level.roomLights(id).filter((l) => l.light.light !== null).length;
  const shadowed = (id: string): number[] =>
    level.roomLights(id).flatMap((l, i) => (l.light.light instanceof THREE.SpotLight ? [i] : []));
  const at = (q: keyof typeof RENDER_TIERS): void => {
    level.setLightBudget(lightBudgetOf(RENDER_TIERS[q]));
    level.update(0, 1 / 60, new THREE.Vector3(8, 1.62, 17.4), false); // brief_jay
  };
  assert.equal(level.roomLights('R03').length, 9, 'nine lit fixtures');
  assert.equal(level.roomLights('R04').length, 6, 'Lab B claims all six ceiling fixtures');
  at('low');
  assert.equal(real('R03'), 9, 'Low: every gallery fixture casts real light');
  assert.equal(real('R04'), 3, 'Low: the three Lab B lights nearest the glass light the room; the others only glow');
  assert.deepEqual(shadowed('R03'), [], 'Low: no room shadows');
  at('high');
  assert.equal(real('R03'), 9);
  assert.equal(real('R04'), 6, 'High: all of Lab B lit');
  assert.deepEqual(shadowed('R03'), [0, 1, 2, 3, 4, 5, 6, 7, 8], 'High: every gallery fixture casts shadows');
  assert.deepEqual(shadowed('R04'), [0, 1, 2, 3, 4, 5], 'High: every Lab B fixture casts shadows through the glass');
  at('medium');
  assert.equal(real('R04'), 6, 'Medium: 16 fill lights cover both rooms');
  assert.equal(shadowed('R03').length, 2, 'Medium: the two nearest opted-in lights');
  assert.deepEqual(shadowed('R04'), [], 'Medium: none left for Lab B');
  level.setLightBudget({ fillLights: 8, shadowLights: 0, shadowMapSize: 1024 });
});

test('Lab B: the six fixtures keep the room on one neutral white, with Voss\'s flickering key light over her bench', () => {
  const lights = level.roomLights('R04');
  const ids = (level.source.rooms.find((r) => r.id === 'R04')?.lights ?? []).map((l) => [l.id, l.slot, l.pattern, l.shadow]);
  assert.deepEqual(ids, [
    ['r04_ceil_glass_w', 0, 'steady', true],
    ['r04_ceil_glass_mid', 1, 'steady', true],
    ['r04_ceil_glass_e', 2, 'steady', true],
    ['r04_ceil_back_w', 3, 'steady', true],
    ['r04_ceil_key', 4, 'flicker', true],
    ['r04_ceil_back_e', 5, 'steady', true],
  ]);
  for (const l of lights) assert.equal(l.light.pattern === 'flicker' || l.light.pattern === 'steady', true);
  const victim = level.anchor('labb_victim')!.pos;
  const dist = lights.map((l) => l.position.distanceTo(victim));
  assert.equal(dist.indexOf(Math.min(...dist)), 4, 'the key light (slot 4) is the fixture nearest Voss');
});

test('the drop reaches every R03 fixture, lamps and shadow lights included, with drop.json unchanged', () => {
  // drop.json drives R03 with lightState flicker, then alarm + emergency (gameHost.setLight = setRoomLights + tintRoomLights).
  const drop = JSON.stringify(JSON.parse(readFileSync(new URL('../data/episodes/ep01/sequences/drop.json', import.meta.url), 'utf8')));
  assert.ok(drop.includes('"do":"lightState","room":"R03","pattern":"flicker"'), 'drop flickers R03');
  assert.ok(drop.includes('"do":"lightState","room":"R03","pattern":"alarm","tint":"emergency"'), 'drop turns R03 to the red alarm');
  assert.ok(level.setRoomLights('R03', 'flicker'));
  assert.ok(level.roomLights('R03').every((l) => l.light.pattern === 'flicker'));
  assert.ok(level.setRoomLights('R03', 'alarm'));
  assert.ok(level.tintRoomLights('R03', 'emergency'));
  const red = new THREE.Color('#ff2a1a');
  for (const l of level.roomLights('R03')) {
    assert.equal(l.light.pattern, 'alarm', `${l.kind} follows the alarm`);
    for (const e of l.light.emissives) assert.ok(e.emissive.equals(red), `${l.kind} glows emergency red`);
  }
  level.tintRoomLights('R03', 'none');
  level.setRoomLights('R03', 'steady');
});
