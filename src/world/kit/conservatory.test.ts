import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { Rng } from '../../core/rng.ts';
import type { Materials } from '../../render/materials.ts';
import { DEFAULT_MOTOR, jumpApex } from '../../actors/motor.ts';
import { CollisionWorld } from '../collision.ts';
import { FixtureSources } from '../stationDetail.ts';
import { SHADOW_CONES } from '../shadowPool.ts';
import { gardenWalk } from './conservatoryGarden.ts';
import { crownShoal } from './conservatoryShoal.ts';
import {
  annulusBoxes,
  CLEARING_RADIUS,
  CONSERVATORY_PROPS,
  conservatoryDomeCollision,
  conservatoryDomeWaypoints,
  DOME_DOORWAYS,
  DOME_HEIGHT,
  DOME_LIGHT_SLOTS,
  DOME_PATHS,
  DOME_RADIUS,
  DOME_RAMPS,
  DOME_SPOTS,
  FOREST_FLOOR_Y,
  KERB_HEIGHT,
  KNEE_WALL_HEIGHT,
  LIFT_DOORS,
  liftDoorCollision,
  RAMP_RUN,
  rampWidth,
  SHELF_ROCK,
  shelfHeight,
  shelfRocks,
  WALKWAY_INNER_RADIUS,
  WALKWAY_Y,
} from './conservatory.ts';
import { readLevel } from '../../data/levels/readLevel.ts';
import type { LevelData } from '../../data/types/level.ts';
import { RENDER_TIERS } from '../../render/tiers.ts';

const corners = (c: { min: readonly number[]; max: readonly number[] }): Array<[number, number]> => [
  [c.min[0]!, c.min[2]!],
  [c.max[0]!, c.min[2]!],
  [c.min[0]!, c.max[2]!],
  [c.max[0]!, c.max[2]!],
];

test('conservatory waypoints stand on a floor with room for a player capsule', () => {
  const world = new CollisionWorld();
  for (const c of conservatoryDomeCollision()) world.add({ min: c.min, max: c.max }, c.tag, c.surface);
  const r = 0.35;
  const h = 1.75;
  for (const wp of conservatoryDomeWaypoints()) {
    const [x, y, z] = wp.pos;
    const floor = world.find(x - 0.1, z - 0.1, x + 0.1, z + 0.1).some((c) => c.maxY >= y - 0.05 && c.maxY <= y + 0.15);
    assert.ok(floor, `missing floor support at ${wp.id}`);
    const clips = world.find(x - r, z - r, x + r, z + r).filter((c) => c.maxY > y + 0.05 && c.minY < y + h);
    assert.equal(clips.length, 0, `waypoint ${wp.id} clipped ${clips.map((c) => c.tag).join(',')}`);
  }
});

// Spec conservatory "The dome is a real circle of the stated size" (ep03-conservatory-overhaul D1, D2).
test('the dome walls lie on a 30 m circle and nothing but a doorway leaves it', () => {
  const all = conservatoryDomeCollision();
  const walls = all.filter((c) => c.tag.startsWith('conservatory:wall_'));
  assert.ok(walls.length > 100, 'the glass ring is built');
  for (const w of walls) {
    for (const [x, z] of corners(w)) {
      const d = Math.hypot(x, z);
      assert.ok(Math.abs(d - DOME_RADIUS) <= 0.5, `${w.tag} corner at ${d.toFixed(2)} m, not on the 30 m circle`);
    }
  }
  // Nothing extends outside the circle except the doorways.
  for (const c of all) {
    if (c.tag.startsWith('conservatory:doorway')) continue;
    for (const [x, z] of corners(c)) assert.ok(Math.hypot(x, z) <= DOME_RADIUS + 1e-6, `${c.tag} reaches ${Math.hypot(x, z).toFixed(3)} m`);
  }
  // The ring is closed: every point of the wall circle is walled, except in a doorway.
  const inGap = (x: number, z: number): boolean => DOME_DOORWAYS.some((d) => x >= d.gap.minX && x <= d.gap.maxX && z >= d.gap.minZ && z <= d.gap.maxZ);
  for (let deg = 0; deg < 360; deg += 0.5) {
    const a = (deg * Math.PI) / 180;
    const x = Math.sin(a) * (DOME_RADIUS - 0.2);
    const z = Math.cos(a) * (DOME_RADIUS - 0.2);
    if (inGap(x, z)) continue;
    // A body 0.35 m round cannot slip through: some wall box lies within its radius.
    const near = walls.some((w) => Math.max(w.min[0] - x, 0, x - w.max[0]) ** 2 + Math.max(w.min[2] - z, 0, z - w.max[2]) ** 2 < 0.35 ** 2);
    assert.ok(near, `gap in the glass ring at ${deg} degrees`);
  }
});

test('annulus boxes never leave their annulus', () => {
  for (const [rIn, rOut, step] of [[0, 30, 1], [25.7, 30, 0.4], [26, 26.4, 0.4], [29.55, 30, 0.5]] as const) {
    for (const b of annulusBoxes(rIn, rOut, step, 0, 1)) {
      for (const [x, z] of corners(b)) assert.ok(Math.hypot(x, z) <= rOut + 1e-9, `box corner past ${rOut}`);
      // The nearest point of the box to the centre stays outside the hole.
      const nx = Math.max(b.min[0], 0, -b.max[0]) === 0 ? 0 : Math.min(Math.abs(b.min[0]), Math.abs(b.max[0]));
      const nz = Math.max(b.min[2], 0, -b.max[2]) === 0 ? 0 : Math.min(Math.abs(b.min[2]), Math.abs(b.max[2]));
      assert.ok(Math.hypot(nx, nz) >= rIn - 1e-9, `box reaches inside ${rIn}`);
    }
  }
});

test('the curved walk and ramp mouth keep their hard footfall surface and clear the kerb', () => {
  const collision = conservatoryDomeCollision();
  const covers = (tag: string, x: number, z: number) => collision.some((c) => c.tag.startsWith(tag)
    && c.min[0] <= x && c.max[0] >= x && c.min[2] <= z && c.max[2] >= z);
  // Stay one raster cell inside the edge. A straight collider under curved paving
  // would give soil footsteps and lower hearing distances on the outside bends.
  for (const { x, half, z } of gardenWalk) {
    for (const side of [-1, 0, 1]) {
      assert.ok(covers('conservatory:path_', x + side * (half - 0.5), z), `stone missing at z=${z}`);
    }
  }
  const mouth = gardenWalk.at(-1)!;
  for (let x = mouth.x - mouth.half + 0.3; x <= mouth.x + mouth.half - 0.3; x += 0.2) {
    // The final tread is the floor itself. Sample the raised run just above it.
    assert.ok(covers('conservatory:ramp_south_', x, mouth.z + 0.5));
    assert.ok(!covers('conservatory:kerb_', x, WALKWAY_INNER_RADIUS));
  }
});

// D4: the handrail looks 1 m tall but collides as a kerb a standing jump clears; the walkway is too high to jump back to.
test('the handrail kerb is under a standing jump and the walkway is beyond one', () => {
  const apex = jumpApex(DEFAULT_MOTOR.jumpSpeed, DEFAULT_MOTOR.gravity);
  const kerbs = conservatoryDomeCollision().filter((c) => c.tag.startsWith('conservatory:kerb_'));
  assert.ok(kerbs.length > 0, 'the kerb is built');
  for (const k of kerbs) {
    const top = k.max[1] - WALKWAY_Y;
    assert.ok(top < apex, `kerb top ${top.toFixed(2)} m is not under the jump apex ${apex.toFixed(2)} m`);
    assert.ok(top > DEFAULT_MOTOR.stepHeight, `kerb top ${top.toFixed(2)} m is low enough to walk over`);
  }
  assert.ok(KERB_HEIGHT < apex);
  assert.ok(WALKWAY_Y - FOREST_FLOOR_Y > DEFAULT_MOTOR.jumpReach, 'the walkway is out of a jump from the forest floor');
});

// ep03-conservatory-overhaul D3: the grow-light sun and its ring fills are pooled lights; all of them fit the smallest
// fill pool (Low) together, the dome builds a slot for each, and only the sun asks for a shadow.
test('the dome lights fit every fill pool, and the sun and the emergency spots are shadowed', () => {
  const room = (readLevel('stairwell') as LevelData).rooms.find((r) => r.id === 'C01_conservatory')!;
  const lights = room.lights ?? [];
  assert.equal(lights.length, DOME_LIGHT_SLOTS, 'one light per dome slot');
  assert.ok(lights.length <= RENDER_TIERS.low.fillLights, `${lights.length} pooled lights, Low pool ${RENDER_TIERS.low.fillLights}`);
  assert.deepEqual(lights.filter((l) => l.shadow).map((l) => l.id), ['cons_sun', 'cons_spot_north', 'cons_spot_south']);
  // ep03-conservatory-blackout D2: the spots start out, and take the two native shadow lights only once the sun is off.
  assert.deepEqual(lights.filter((l) => l.pattern === 'off').map((l) => l.id), ['cons_spot_north', 'cons_spot_south']);
  assert.ok(lights.filter((l) => (l.priority ?? 0) > 0).every((l) => l.shadow));
});

// The shadow bias is a fixed step of map depth, so from a lamp this high it once hid every caster within 4.5 m of the floor:
// benches, plants and people had no shadow.
test('from the shadowed lamps of the dome, a bench-high caster still shadows the floor', () => {
  const out = CONSERVATORY_PROPS.find((p) => p.id === 'conservatory_dome')!.generate({}, new Rng('t'), {} as Materials);
  const lamps = out.lightSlots.filter((s) => s.cone !== undefined);
  assert.equal(lamps.length, 1 + DOME_SPOTS.length);
  for (const lamp of lamps) {
    const near = lamp.optics?.near ?? 0.1;
    // Depth at distance d is 1 - near / d (far plane far away), so the bias spans d^2 * bias / near.
    const d = Math.hypot(lamp.pos[1] - FOREST_FLOOR_Y, 20);
    const gap = (d * d * Math.abs(SHADOW_CONES[lamp.kind].bias)) / near;
    assert.ok(gap < 0.35, `${gap.toFixed(2)} m of shadow lost over the floor`);
  }
});

const piece = (id: string) => CONSERVATORY_PROPS.find((p) => p.id === id)!.generate({}, new Rng('t'), {} as Materials);

test('the visible deck meets each ramp across its full width', () => {
  // The step colliders overlap the ring even when the grate stops short of the curve.
  const { object } = piece('conservatory_dome');
  object.updateMatrixWorld(true);
  const deck: THREE.Mesh[] = [];
  object.traverse(o => {
    if (o instanceof THREE.Mesh && ['cons_grate', 'cons_dark_steel'].includes(o.material.name)) deck.push(o);
  });
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 0.15);
  for (const ramp of DOME_RAMPS) {
    const { top, dir: [dx, dz] } = ramp;
    const half = rampWidth(ramp) / 2;
    for (const v of [0, half - 0.02, 0.02 - half]) {
      for (let u = 0.02; u >= -0.5; u -= 0.05) {
        const x = top[0] + dx * u - dz * v;
        const z = top[1] + dz * u + dx * v;
        ray.ray.origin.set(x, WALKWAY_Y + 0.05, z);
        assert.ok(ray.intersectObjects(deck, false).length, `gap at ${ramp.id} ramp at ${x}, ${z}`);
      }
    }
  }
});

test('visible paving reaches the clearing on both edges of the lobby walk and covers the ramp mouths', () => {
  // The collision mask includes round end caps. Raycast the actual square-ended paving instead.
  const { object } = piece('conservatory_dome');
  object.updateMatrixWorld(true);
  const stone: THREE.Mesh[] = [];
  object.traverse(o => {
    if (o instanceof THREE.Mesh && o.material.name === 'cons_stone') stone.push(o);
  });
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 0.1);
  const paved = (x: number, z: number) => {
    ray.ray.origin.set(x, FOREST_FLOOR_Y + 0.05, z);
    assert.ok(ray.intersectObjects(stone, false).length, `bare soil at ${x}, ${z}`);
  };
  for (const ramp of DOME_RAMPS) {
    const { top, dir: [dx, dz] } = ramp;
    const half = rampWidth(ramp) / 2;
    for (const v of [0, half - 0.05, 0.05 - half]) {
      paved(top[0] + dx * (RAMP_RUN + 0.04) - dz * v, top[1] + dz * (RAMP_RUN + 0.04) + dx * v);
    }
  }
  const path = DOME_PATHS.find(p => p.from[0] !== p.to[0] && p.from[1] !== p.to[1])!;
  const start = new THREE.Vector2(...path.from);
  const dir = new THREE.Vector2(...path.to).sub(start).normalize();
  for (const side of [-1, 1]) {
    const edge = start.clone().addScaledVector(new THREE.Vector2(dir.y, -dir.x), side * (path.width / 2 - 0.04));
    for (let d = 0; d < start.length(); d += 0.06) {
      if (edge.length() < CLEARING_RADIUS - 0.1) break;
      paved(edge.x, edge.y);
      edge.addScaledVector(dir, 0.06);
    }
  }
});

test('overhead fish stay outside the dome and inside their culling sphere throughout a turn', () => {
  const { fish, update } = crownShoal(DOME_RADIUS, DOME_HEIGHT, KNEE_WALL_HEIGHT);
  const pose = new THREE.Matrix4();
  const body = new THREE.Box3();
  fish.geometry.computeBoundingBox();
  for (let t = 0; t < 155; t += 0.5) {
    update(t);
    for (let i = 0; i < fish.count; i++) {
      fish.getMatrixAt(i, pose);
      // Include the lateral sweep of the tail in the vertex shader.
      body.copy(fish.geometry.boundingBox!).expandByVector(new THREE.Vector3(0, 0, 0.22)).applyMatrix4(pose);
      assert.ok(body.min.y > DOME_HEIGHT, 'the whole fish clears the highest point of the glass');
      assert.ok(fish.boundingSphere!.containsPoint(body.min) && fish.boundingSphere!.containsPoint(body.max));
    }
  }
});

// A face straddling two cutouts samples unrelated leaves or transparent
// pixels. This can hide whole stems on the far side of the garden.
test('each border triangle stays within one tile of the planting atlas', () => {
  const dome = piece('conservatory_dome');
  const mesh = dome.object.getObjectByName('cons_flowering_borders') as THREE.Mesh;
  const uv = mesh.geometry.getAttribute('uv');
  const index = mesh.geometry.getIndex()!;
  const tile = (i: number): number => {
    const u = uv.getX(i), v = uv.getY(i);
    assert.ok(u > 0 && u < 1 && v > 0 && v < 1);
    return Math.floor(u * 2) + 2 * Math.floor(v * 2);
  };
  assert.equal(uv.count, mesh.geometry.getAttribute('position').count);
  for (let i = 0; i < index.count; i += 3) {
    const a = tile(index.getX(i));
    assert.equal(tile(index.getX(i + 1)), a);
    assert.equal(tile(index.getX(i + 2)), a);
  }
});

test('the mist, particles and garden surfaces share lamp circuits through a blackout and a restore', () => {
  const dome = piece('conservatory_dome');
  const room = (readLevel('stairwell') as LevelData).rooms.find((r) => r.id === 'C01_conservatory')!;
  const sources = new FixtureSources();
  const claimed = new Set<number>();
  sources.add(room.props!.find(p => p.kit === 'conservatory_dome')!.member!, 0, dome.lightSlots.length);
  const lamps = ['cons_sun', 'cons_ring_8', 'cons_spot_north', 'cons_spot_south'].map(id => {
    const data = room.lights!.find(l => l.id === id)!;
    assert.ok(data.mount, id);
    const index = sources.resolve(data.mount, dome.lightSlots, claimed);
    claimed.add(index);
    const slot = dome.lightSlots[index]!;
    assert.ok(slot.emissive && slot.embedded, id);
    return { lens: slot.emissive, intensity: data.emissive! };
  });
  const mist = dome.object.getObjectByName('conservatory_dome:mist') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  const motes = dome.object.getObjectByName('conservatory_dome:motes') as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  const power = mist.material.uniforms.uPower!.value as THREE.Vector4;
  assert.equal(motes.material.uniforms.uPower!.value, power);
  for (const name of ['conservatory_dome:cons_stone', 'conservatory_dome:cons_fern', 'cons_flowering_borders']) {
    const mesh = dome.object.getObjectByName(name) as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
    const shader = {
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      uniforms: {} as Record<string, THREE.IUniform>,
    };
    mesh.material.onBeforeCompile(shader as never, {} as never);
    assert.equal(shader.uniforms.uDomePower?.value, power, name);
    assert.equal(shader.uniforms.uGardenOffset?.value, mesh.position.y, name);
    assert.match(shader.fragmentShader, /uDomePower\.x/, name);
  }
  for (const pattern of [[1, 1, 0, 0], [1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 1, 1], [1, 1, 0, 0]]) {
    lamps.forEach(({ lens, intensity }, i) => { lens.emissiveIntensity = intensity * pattern[i]!; });
    dome.tick!(0, 0);
    assert.deepEqual(power.toArray().map(Boolean), pattern.map(Boolean));
  }
});

// D15: LIFT 01's doors are shut in the dome wall until the Stalker forces them: closed, nobody passes the lobby's bay;
// forced, the doorway is open.
test('the lift doors close the lobby bay until they are forced open', () => {
  const closed = [...conservatoryDomeCollision(), ...liftDoorCollision()];
  const blocked = (boxes: ReadonlyArray<{ min: readonly number[]; max: readonly number[] }>, x: number): boolean =>
    boxes.some((b) => b.min[0]! <= x && b.max[0]! >= x && b.max[2]! > 28 && b.min[2]! < 30 && b.min[1]! < 1.5 && b.max[1]! > 1.5);
  for (let x = -9.9; x <= -6.1; x += 0.05) assert.ok(blocked(closed, x), `a gap beside the lift doors at x ${x.toFixed(2)}`);
  for (let x = LIFT_DOORS.x - 0.9; x <= LIFT_DOORS.x + 0.9; x += 0.05) assert.ok(!blocked(conservatoryDomeCollision(), x), `the doorway is walled at x ${x.toFixed(2)}`);

  const dome = piece('conservatory_dome');
  const doors = dome.colliders.slice(-liftDoorCollision().length);
  assert.equal(doors.length, liftDoorCollision().length);
  const enabled = (): boolean[] => doors.map((b) => b.enabled !== false);
  const emit = (open: boolean): void => {
    for (const l of dome.listeners ?? []) if (l.event === 'conservatory:lift_doors') l.fn({ open });
  };
  assert.ok(enabled().every(Boolean), 'the doors start shut');
  emit(true);
  assert.ok(enabled().every((e) => !e), 'forced open, they let the Stalker through');
  emit(false);
  assert.ok(enabled().every(Boolean), 'a reset shuts them');
  for (const name of ['lift01_door_l', 'lift01_door_r']) assert.ok(dome.object.getObjectByName(name), `the encounter slides ${name}`);
});

// D15: the rock shelf the floodlights show stays outside the dome, and out of the stairwell, vestibule and lift shaft
// that stand behind its south wall (piece space: world x -6..6, z -10..6).
test('the shelf outside never shows inside a room', () => {
  const ground = piece('conservatory_dome').object.getObjectByName('seabed-ground') as THREE.Mesh;
  const pos = ground.geometry.getAttribute('position');
  const index = ground.geometry.index!;
  assert.ok(index.count > 3000, 'the shelf is built');
  for (let i = 0; i < index.count; i++) {
    const v = index.getX(i);
    const x = pos.getX(v);
    const z = pos.getZ(v);
    assert.ok(Math.hypot(x, z) > WALKWAY_INNER_RADIUS, 'the shelf runs under the forest');
    assert.ok(!(x > -10 && x < 2 && z > 30), `the shelf runs into the stairwell at (${x}, ${z})`);
  }
});

// ep03-left-outside D14: the shelf and its boulders pass under the rooms built round the dome (the Signals wing, the
// Skybridge, the relay) only below their floors, so no rock shows through a floor. The dome's own room counts as the
// circle inside the glass: its cells are the square round it, and the shelf outside the glass is not in the room.
test('the shelf and every boulder stay below the floor of every room they pass under', () => {
  const level = readLevel('stairwell') as LevelData;
  const domeRoom = level.rooms.find((r) => (r.props ?? []).some((p) => p.kit === 'conservatory_dome'))!;
  const domeProp = (domeRoom.props ?? []).find((p) => p.kit === 'conservatory_dome')!;
  const [ox, oy, oz] = domeProp.pos;
  const yaw = ((domeProp.rot ?? 0) * Math.PI) / 180;
  const toWorld = (x: number, z: number): [number, number] => [ox + x * Math.cos(yaw) + z * Math.sin(yaw), oz - x * Math.sin(yaw) + z * Math.cos(yaw)];
  const CLEAR = 0.3; // under the floor slab
  const cells = level.rooms.flatMap((room) => {
    const layout = (room as { layout?: { cells?: Array<[number, number]>; deck?: number } }).layout;
    const floor = (layout?.deck ?? 0) * 4 + (room.floorY ?? 0);
    return (layout?.cells ?? []).map(([cx, cz]) => ({ room, floor, minX: cx * 4 - 2, maxX: cx * 4 + 2, minZ: cz * 4 - 2, maxZ: cz * 4 + 2 }));
  });
  assert.ok(cells.some((c) => c.room.id === 'E03_front_office'), 'the wing is read');
  const inDome = (x: number, z: number): boolean => Math.hypot(x - ox, z - oz) < DOME_RADIUS;
  const bad: string[] = [];

  const ground = piece('conservatory_dome').object.getObjectByName('seabed-ground') as THREE.Mesh;
  const pos = ground.geometry.getAttribute('position');
  const index = ground.geometry.index!;
  for (let t = 0; t < index.count; t += 3) {
    const pts = [0, 1, 2].map((k) => {
      const v = index.getX(t + k);
      const [x, z] = toWorld(pos.getX(v), pos.getZ(v));
      return { x, y: oy + pos.getY(v), z };
    });
    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minZ = Math.min(...pts.map((p) => p.z));
    const maxZ = Math.max(...pts.map((p) => p.z));
    const top = Math.max(...pts.map((p) => p.y));
    for (const c of cells) {
      if (maxX <= c.minX || minX >= c.maxX || maxZ <= c.minZ || minZ >= c.maxZ) continue;
      if (c.room === domeRoom && !pts.some((p) => inDome(p.x, p.z))) continue;
      if (top > c.floor - CLEAR) bad.push(`shelf ${(top - c.floor).toFixed(2)} m from ${c.room.id}'s floor at (${pts[0]!.x.toFixed(1)}, ${pts[0]!.z.toFixed(1)})`);
    }
  }

  for (const rock of shelfRocks()) {
    const [x, z] = toWorld(rock.x, rock.z);
    const reach = SHELF_ROCK.radius * rock.scale;
    const top = oy + shelfHeight(rock.x, rock.z) + (SHELF_ROCK.height - rock.sink) * rock.scale;
    for (const c of cells) {
      const dx = Math.max(c.minX - x, 0, x - c.maxX);
      const dz = Math.max(c.minZ - z, 0, z - c.maxZ);
      if (Math.hypot(dx, dz) >= reach) continue;
      if (c.room === domeRoom && Math.hypot(x - ox, z - oz) - reach >= DOME_RADIUS) continue;
      if (top > c.floor - CLEAR) bad.push(`boulder at (${x.toFixed(1)}, ${z.toFixed(1)}) ${(top - c.floor).toFixed(2)} m from ${c.room.id}'s floor`);
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('nature speakers follow garden occupancy on either visit, independent of the score', () => {
  const speaker = piece('nature_speaker');
  const active = speaker.soundLoops![0]!.active!;
  const send = (event: string, payload: unknown) => {
    for (const l of speaker.listeners ?? []) if (l.event === event) l.fn(payload);
  };
  assert.equal(active(), false);
  send('room:entered', { id: 'C01_conservatory' });
  send('conservatory:calm_music', { on: false });
  assert.equal(active(), true);
  send('level:reset', {});
  assert.equal(active(), true, 'a restore within the room keeps occupancy');
  send('room:entered', { id: 'B01_entry' });
  assert.equal(active(), false);
});
