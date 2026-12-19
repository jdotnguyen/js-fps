import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { BoxColliders, DEFAULT_MOTOR, moveBody } from '../actors/motor.ts';
import { validate } from '../core/validate.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { levelValidator } from '../data/types/level.ts';
import { createMaterials, disposeMaterials } from '../render/materials.ts';
import { CollisionWorld } from './collision.ts';
import { loadLevel } from './level.ts';
import { KitRegistry } from './registry.ts';
import { Rng } from '../core/rng.ts';
import { deckLightIds } from './setpieces/stairwellChase.ts';
import { FALL_END, SHEAR_AT } from './deckNineFall.ts';
import {
  CLEAR_HEADROOM,
  COLLAPSIBLE_FLIGHT_B_DECKS,
  DECK_COUNT,
  DECK_HEIGHT,
  DOOR_SETTLE_S,
  FLIGHT_A_CENTER_X,
  FLIGHT_WIDTH,
  FLIGHT_Z_NORTH,
  HALF_DECK_HEIGHT,
  RISER_DECKS,
  STEP_RISE,
  STEPS_PER_FLIGHT,
  buildStairwellTower,
  stairwellTowerCollision,
  stairwellTowerLightSlots,
  stairwellTowerWaypoints,
} from './stairwellTower.ts';

test('stairwell tower keeps player step-height and headroom clearance bounds', () => {
  assert.ok(STEP_RISE > 0 && STEP_RISE <= 0.35, `step rise ${STEP_RISE} m exceeds player stepHeight (0.35 m)`);
  assert.ok(CLEAR_HEADROOM >= 2.0, `clear headroom ${CLEAR_HEADROOM} m must clear player height`);
  assert.equal(STEPS_PER_FLIGHT * STEP_RISE, HALF_DECK_HEIGHT, 'steps must meet mid-landing with no vertical gap');
});

test('stairwell tower collision supports continuous player capsule traversal, Deck 9 doorway clearance, and 4-tier Flight B collapse tags', () => {
  const boxes = stairwellTowerCollision({ exitOpeningDeck9: true });
  const world = new CollisionWorld();
  for (const b of boxes) world.add({ min: b.min, max: b.max }, b.tag, b.surface);

  // Deck 9 Conservatory doorway opening (X: 3.1..4.9, Y: 32.05..34.3, Z: -6.2..-5.95) must stay completely clear
  const doorHits = world
    .find(3.1, -6.2, 4.9, -5.95)
    .filter((c) => c.maxY > 32.05 && c.minY < 34.3);
  assert.equal(doorHits.length, 0, `Deck 9 doorway obstructed by ${doorHits.map((h) => h.tag).join(',')}`);

  const waypoints = stairwellTowerWaypoints();
  assert.equal(waypoints[0]!.pos[1], 0);
  assert.equal(waypoints.at(-1)!.pos[1], DECK_COUNT * DECK_HEIGHT);

  const playerRadius = 0.35;
  const playerHeight = 1.75;
  const stepHeight = 0.35;

  let prevFloorY = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i]!.pos;
    const b = waypoints[i + 1]!.pos;
    const steps = 16;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      const expectedY = a[1] + (b[1] - a[1]) * t;
      let floorY = -Infinity;
      for (const c of world.colliders) {
        if (!c.enabled) continue;
        if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ && c.maxY <= expectedY + 0.45 && c.maxY >= expectedY - 0.5) {
          if (c.maxY > floorY) floorY = c.maxY;
        }
      }
      assert.ok(Number.isFinite(floorY), `missing floor support at (${x.toFixed(2)}, ${expectedY.toFixed(2)}, ${z.toFixed(2)})`);
      assert.ok(floorY - prevFloorY <= stepHeight + 1e-4, `step jump ${(floorY - prevFloorY).toFixed(3)} m exceeds stepHeight`);
      prevFloorY = floorY;

      const hits = world
        .find(x - playerRadius, z - playerRadius, x + playerRadius, z + playerRadius)
        .filter((c) => c.maxY > floorY + stepHeight + 0.01 && c.minY < floorY + playerHeight);
      assert.equal(hits.length, 0, `capsule clipped ${hits.map((h) => h.tag).join(',')} at (${x.toFixed(2)}, ${floorY.toFixed(2)}, ${z.toFixed(2)})`);
    }
  }

  const flight8BBoxes = boxes.filter((b) => b.flight8B);
  assert.equal(flight8BBoxes.length, STEPS_PER_FLIGHT);
  for (const cd of COLLAPSIBLE_FLIGHT_B_DECKS) {
    assert.equal(
      boxes.filter((b) => b.flightBDeck === cd).length,
      STEPS_PER_FLIGHT,
      `Flight ${cd}B must tag all ${STEPS_PER_FLIGHT} step colliders`,
    );
  }
});

test('a runner can enter each inspection bay from the stairs and is stopped by its outer rails', () => {
  const world = new BoxColliders(stairwellTowerCollision());
  for (const [y, z, edge] of [[12, -4.3, -1.4], [26, 2.7, 4.4]] as const) {
    const feet = { x: FLIGHT_A_CENTER_X, y, z: Number(z), grounded: true, vy: 0 };
    const walk = (dx: number, dz: number, steps: number) => {
      for (let i = 0; i < steps; i++) {
        moveBody(feet, dx, dz, 1 / 60, DEFAULT_MOTOR, world);
        assert.equal(feet.y, y, 'continuous floor and no step onto the rail');
      }
    };
    walk(-0.1, 0, 27);
    assert.ok(feet.x < 0, 'entrance clear');
    walk(0, 0.1, 45);
    assert.ok(feet.z < edge && feet.z > edge - 0.65, 'can approach the south rail');
    walk(-0.1, 0, 26);
    assert.ok(feet.x > -1.6 && feet.x < -0.95, 'west edge is guarded');
    if (y === 26) {
      walk(0, -0.1, 40);
      assert.ok(feet.z > 1.6 && feet.z < 2.25, 'north return closes the gap to the stairs');
    }
  }
});

test('stairwell tower exports valid ShadowAtlas light slot contracts for every deck', () => {
  const slots = stairwellTowerLightSlots();
  const ids = new Set<string>();
  const decksCovered = new Set<number>();
  for (const s of slots) {
    assert.ok(!ids.has(s.id), `duplicate light slot id ${s.id}`);
    ids.add(s.id);
    decksCovered.add(s.deck);
    const aimLen = Math.hypot(s.aim[0], s.aim[1], s.aim[2]);
    assert.ok(Math.abs(aimLen - 1) < 1e-4, `aim vector on ${s.id} must be unit length`);
    assert.ok(s.range > 0 && s.cone > 0 && s.cone < 90, `invalid spot range/cone on ${s.id}`);
  }
  assert.equal(decksCovered.size, DECK_COUNT);
  const switched = Array.from({ length: DECK_COUNT }, (_, i) => deckLightIds(i + 1)).flat();
  assert.deepEqual(slots.map((s) => s.id), switched, 'power restoration must address every lamp in slot order');
});

test('stairwell tower mounts inner-column risers with red fault LEDs, 4-tier collapsible groups, and preserves shared Materials on dispose', () => {
  const sharedMats = createMaterials(8, 4);
  const tower = buildStairwellTower({
    materials: sharedMats,
    shadowDecks: [1],
    includeDeck1Bulkhead: true,
    includeFloor: false,
    includeCeiling: false,
  });
  try {
    assert.equal(tower.decks.length, DECK_COUNT);
    assert.deepEqual(tower.appliances.map((a) => a.deck), [...RISER_DECKS], 'one riser on each of Decks 1, 3, 5 and 7');
    assert.ok(tower.deck1Bulkhead, 'playable tower exposes Deck 1 bulkhead handle');
    for (const cd of COLLAPSIBLE_FLIGHT_B_DECKS) {
      assert.ok((tower.flightBGroups.get(cd)?.children.length ?? 0) > 0, `Flight ${cd}B group must hold mesh parts`);
    }
    for (const app of tower.appliances) {
      assert.ok(app.position[0] <= 1.05, `deck ${app.deck} riser must sit on the inner shaft column overhanging the void`);
      assert.deepEqual(
        app.separableParts.map((p) => p.name).sort(),
        ['appliance_coil', 'appliance_door', 'appliance_housing'],
        `deck ${app.deck} riser tears into a door, a housing and a coil`,
      );
      assert.equal(app.faultLedMaterial.emissiveIntensity, 0, 'red fault LED starts unlit while energized');
    }

    tower.setDeckPower(1, 0);
    assert.equal(tower.getDeckPower(1), 0);
    assert.equal(tower.getDeckPower(2), 1);
    assert.ok(tower.decks[0]!.lights.every((l) => l.intensity === 0));
    assert.ok(tower.decks[0]!.emissiveMaterials.every((m) => m.emissiveIntensity === 0));
    assert.ok(tower.appliances[0]!.faultLedMaterial.emissiveIntensity > 0, 'dead riser ignites tiny red fault LED');

    tower.setDeckPower(1, 1);
    assert.ok(tower.decks[0]!.lights.every((l, i) => l.intensity === tower.decks[0]!.baseIntensities[i]));
    assert.equal(tower.appliances[0]!.faultLedMaterial.emissiveIntensity, 0);
    // Multiple lenses use a single material per deck, which must never span two circuits.
    for (const deck of tower.decks.slice(1)) {
      tower.setDeckPower(deck.deck, 0);
      for (const other of tower.decks) {
        assert.equal(other.emissiveMaterials[0]!.emissiveIntensity === 0, deck.deck === other.deck);
      }
      tower.setDeckPower(deck.deck, 1);
    }
  } finally {
    tower.dispose();
    disposeMaterials(sharedMats);
  }
  assert.equal(tower.root.children.length, 0);
});

test('playable stairwell level validates, binds all 8 decks of lights & checkpoints, and disposes cleanly', async () => {
  const g = globalThis as { document?: unknown; Path2D?: unknown };
  const hadDoc = 'document' in g;
  const prevDoc = g.document;
  const hadPath2D = 'Path2D' in g;
  const prevPath2D = g.Path2D;
  if (!g.document) {
    const noop = () => undefined;
    const grad = () => ({ addColorStop: noop });
    const ctx = new Proxy(
      { measureText: () => ({ width: 10 }), createLinearGradient: grad, createRadialGradient: grad },
      { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop) },
    );
    g.document = { createElement: () => ({ width: 256, height: 128, getContext: () => ctx, style: {} }) };
  }
  if (!g.Path2D) {
    const noop = () => undefined;
    g.Path2D = function Path2D() {
      return new Proxy({}, { get: () => noop });
    };
  }
  const registry = new KitRegistry({ glb: {} });
  const data = validate(levelValidator(registry.ids()), readLevel('stairwell'), 'episodes/ep03/levels/stairwell');
  const room = data.rooms.find((r) => r.id === 'S01')!;
  const ids = stairwellTowerLightSlots().map((s) => s.id);
  assert.deepEqual(room.lights?.slice(0, ids.length).map((l) => l.id), ids, 'lamp data must match the kit slot order');
  const cpIds = new Set(data.checkpoints.map((c) => c.id));
  assert.ok(cpIds.has('cp_stairwell_start') && cpIds.has('cp_stairwell_top'));

  const mats = createMaterials(8, 4);
  const events = new EventBus();
  const scene = new THREE.Scene();
  const level = await loadLevel(data, {
    materials: mats,
    registry,
    events,
    scene,
    lightBudget: { fillLights: 8, shadowLights: 2, shadowMapSize: 512 },
  });
  try {
    for (let d = 1; d <= DECK_COUNT; d++) {
      assert.equal(level.setLight(`stair_d${d}_a`, 'off'), true, `stair_d${d}_a missing in built level`);
      assert.equal(level.setLight(`stair_d${d}_a`, 'steady'), true);
    }
    for (const id of ['stair_alarm_a', 'stair_alarm_b', 'stair_breaker_d1', 'stair_breaker_d3', 'stair_breaker_d5', 'stair_breaker_d7']) {
      assert.equal(level.setLight(id, 'alarm'), true, `${id} is a light of the built level`);
    }
    const gate = level.group.getObjectByName('stair_access_gate')!;
    const blocked = () => level.collision.find(2.1, gate.position.z - 0.05, 2.3, gate.position.z + 0.05).some((c) => c.enabled && c.minY < 1 && c.maxY > 1);
    for (const state of ['inspect', 'assist', 'secured', 'chase', 'collapsed', 'inspect'] as const) {
      events.emit('stairwell:state', { state });
      assert.equal(gate.visible, state === 'inspect' || state === 'assist');
      assert.equal(blocked(), gate.visible, state);
    }
    events.emit('stairwell:state', { state: 'secured' });
    // Follow the actual lobby floor with a capsule. Include the old south wall seam,
    // both work stands and the route back to the first step with the gate retracted.
    const lobby = data.rooms.find((r) => r.id === 'S01')!;
    for (const id of ['stair_panel', 'stair_desk', 'stair_lock_left', 'stair_lock_right', 'stair_waiting']) {
      const mark = lobby.anchors?.find((a) => a.id === id);
      assert.ok(mark, id);
      const [x,,z] = mark.pos;
      const path = [[-1.6, 0], [-1.6, z], [x, z]];
      for (let i = 1; i < path.length; i++) {
        const [ax, az] = path[i - 1] as [number, number];
        const [bx, bz] = path[i] as [number, number];
        const hits = level.collision.find(Math.min(ax, bx) - 0.35, Math.min(az, bz) - 0.35,
          Math.max(ax, bx) + 0.35, Math.max(az, bz) + 0.35);
        assert.ok(hits.some((c) => c.maxY === 0 && c.minX <= bx && bx <= c.maxX && c.minZ <= bz && bz <= c.maxZ), id);
        assert.deepEqual(hits.filter((c) => c.enabled && c.minY < 2 && c.maxY > 0.35).map((c) => c.tag), [], id);
      }
    }
    // Every lamp lights on every tier: a coned slot with no shadow spot (all of them on Low) lights only if it may fill.
    const towerOut = registry.create('stairwell_tower', {}, new Rng(1), mats);
    const coned = towerOut.lightSlots.filter((l) => l.cone !== undefined);
    assert.ok(coned.length >= DECK_COUNT * 3, 'the deck lamps are coned');
    for (const l of coned) assert.equal(l.fill, true, `the lamp at ${l.pos.join(', ')} may light as a fill`);
    // The handrail left after the shear belongs to the landing. Its final transform must match a silent restore.
    const rail = towerOut.object.getObjectByName('deck9_torn_handrail')!;
    const before = rail.quaternion.clone();
    const send = (event: string, payload = {}) => {
      for (const l of towerOut.listeners ?? []) if (l.event === event) l.fn(payload);
    };
    const flights = towerOut.latchedProps!.filter((f) => f.id.startsWith('stair_flight_'));
    assert.equal(flights.length, 4);
    const order: string[] = [];
    // The lip stays traversable on intact treads, during shear and after a silent restore.
    const canStepBack = () => {
      const world = new BoxColliders(towerOut.colliders.filter((b) => b.enabled !== false));
      const feet = { x: 4.8, y: 32, z: FLIGHT_Z_NORTH, grounded: true, vy: 0 };
      for (let i = 0; i < 10; i++) moveBody(feet, 0, 0.1, 1 / 60, DEFAULT_MOTOR, world);
      return feet.z > FLIGHT_Z_NORTH;
    };
    assert.ok(canStepBack());
    send('stairwell:collapse_8b');
    assert.ok(canStepBack());
    for (let t = 0; t < FALL_END + 1; t += 0.05) {
      towerOut.tick!(t, 0.05);
      for (const f of flights) {
        if (f.object.rotation.x !== 0 && !order.includes(f.id)) order.push(f.id);
      }
    }
    assert.deepEqual(order, COLLAPSIBLE_FLIGHT_B_DECKS.map((d) => 'stair_flight_' + d + 'b'));
    assert.ok(flights.every((f) => !f.object.visible));
    assert.ok(canStepBack());
    const after = rail.quaternion.clone();
    assert.ok(before.angleTo(after) > 0);
    send('level:reset');
    assert.ok(canStepBack());
    assert.ok(flights.every((f) => f.object.visible));
    assert.ok(before.angleTo(rail.quaternion) < 1e-5);
    send('stairwell:collapse_8b');
    for (let t = 0; t < SHEAR_AT[7]; t += 0.05) towerOut.tick!(t, 0.05);
    send('stairwell:collapse_8b', { instant: true });
    assert.ok(canStepBack());
    assert.ok(flights.every((f) => !f.object.visible), 'silent restore also parks in-flight spans');
    assert.ok(after.angleTo(rail.quaternion) < 1e-5);
    // The collapsible flights and the riser boxes' parts are lifted out of the tower to latch: each is put back in the scene
    // (ep03-stairwell-overhaul D7, the flights once missing). The level's group is what the session adds to the scene.
    for (const cd of COLLAPSIBLE_FLIGHT_B_DECKS) {
      const flight = level.group.getObjectByName(cd === 8 ? 'stairwell_flight_8b' : `stairwell_flight_${cd}b`);
      assert.ok(flight, `Flight ${cd}B is in the scene`);
      let top: THREE.Object3D = flight;
      while (top.parent) top = top.parent;
      assert.equal(top, level.group, `Flight ${cd}B hangs from the level`);
    }
    for (const part of ['appliance_door', 'appliance_housing', 'appliance_coil']) {
      const found: THREE.Object3D[] = [];
      level.group.traverse((o) => {
        if (o.name === part) found.push(o);
      });
      assert.equal(found.length, RISER_DECKS.length, `every riser's ${part} is in the level`);
    }
    for (const cp of data.checkpoints) {
      assert.equal(level.roomAt(new THREE.Vector3(cp.pos[0], cp.pos[1] + 0.5, cp.pos[2]))?.data.id, cp.room, `checkpoint ${cp.id} outside ${cp.room}`);
    }
  } finally {
    level.dispose();
    registry.dispose();
    disposeMaterials(mats);
    if (!hadDoc) delete g.document;
    else g.document = prevDoc;
    if (!hadPath2D) delete g.Path2D;
    else g.Path2D = prevPath2D;
  }
});

test("Deck 9's open south edge is railed from the bridge to Flight 8B's head, and stays clear for Flight 8B", () => {
  const top = DECK_COUNT * DECK_HEIGHT;
  const rail = stairwellTowerCollision().find((c) => c.tag === 'stairwell:d9_main_rail_s');
  assert.ok(rail, 'a rail collider on Deck 9');
  assert.ok(rail.min[0] <= 1.1 && rail.max[0] >= FLIGHT_A_CENTER_X + FLIGHT_WIDTH / 2, 'it spans the whole edge above Flight 8A');
  assert.ok(rail.max[2] <= FLIGHT_Z_NORTH + 1e-6 && rail.min[1] <= top && rail.max[1] >= top + 1, 'at the edge, waist high');
  assert.ok(rail.max[0] <= 3.7, "it stops short of Flight 8B's head (x >= 3.7), the way up");
});

test('the torn-off bulkhead leaf flies, then rests flat on Deck 1 clear of Flight 1A, and a reset stands it back up', () => {
  const sharedMats = createMaterials(8, 4);
  const tower = buildStairwellTower({ materials: sharedMats, includeDeck1Bulkhead: true, includeFloor: false, includeCeiling: false });
  try {
    const door = tower.deck1Bulkhead!;
    const leaf = door.doorLeaf.children[0]!;
    const box = () => { tower.root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(leaf); };
    const shut = box();
    door.setBreached(true, 0.2);
    assert.ok(box().getCenter(new THREE.Vector3()).x > shut.getCenter(new THREE.Vector3()).x + 1, 'in the air, it is well out of its frame');
    door.setBreached(true, DOOR_SETTLE_S);
    const rest = box();
    assert.ok(rest.max.y - rest.min.y < 0.3, `it lies flat (${(rest.max.y - rest.min.y).toFixed(2)} m tall)`);
    assert.ok(rest.min.y > -0.05, 'on the deck, not through it');
    assert.ok(rest.max.x < FLIGHT_A_CENTER_X - FLIGHT_WIDTH / 2, `west of Flight 1A (to x ${rest.max.x.toFixed(2)})`);
    assert.ok(rest.min.x > -5.9, 'inside the tower');
    door.setBreached(false);
    const back = box();
    assert.ok(back.min.distanceTo(shut.min) < 1e-6 && back.max.distanceTo(shut.max) < 1e-6, 'a reset puts it back in its frame');
  } finally {
    tower.dispose();
    disposeMaterials(sharedMats);
  }
});
