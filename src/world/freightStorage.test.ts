import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { DEFAULT_MOTOR, moveBody, type MotorState } from '../actors/motor.ts';
import { validate } from '../core/validate.ts';
import { EventBus } from '../core/events.ts';
import { validateItemTable } from '../data/types/items.ts';
import { levelValidator, type LevelData } from '../data/types/level.ts';
import { validateUiText } from '../data/types/uiText.ts';
import { freightLevel } from './setpieces/freight/freightTestLevel.ts';
import type { Materials } from '../render/materials.ts';
import { CollisionWorld } from './collision.ts';
import { FREIGHT_FAN, HOPPER_BOXES, HOPPER_LAMP, MEZZANINE, hopperLampFallTime, yawedFootprint } from './kit/freight.ts';

// Headless canvas stubs for kit pieces that build sign/screen textures.
const noop = (): void => undefined;
const ctx = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }) : noop),
  set: (t, k, v) => ((t[k] = v), true),
});
(globalThis as { Path2D?: unknown }).Path2D ??= function Path2D(): unknown {
  return new Proxy({}, { get: () => noop });
};
(globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx, style: {} }) };

const { KitRegistry } = await import('./registry.ts');
const { Level } = await import('./level.ts');

const json = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const items = validate(validateItemTable, json('../data/items.json'), 'data/items.json');
const ui = validate(validateUiText, json('../data/dialogue/ui.json'), 'data/dialogue/ui.json');
const registry = new KitRegistry({ glb: {} });
const data: LevelData = validate(
  levelValidator(registry.ids(), { items: new Set(Object.keys(items)), uiText: new Set(Object.keys(ui)) }),
  // The hall's geometry, in the frame it was authored in (ep02-research-wing D4): the numbers below are that frame's.
  freightLevel('authored'),
  'freight rooms (authored frame)',
);

function fakeMaterials(): Materials {
  const s = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color });
  return {
    paintTeal: s(0x2f6f70), paintDark: s(0x222222), paintBone: s(0xccccbb), steel: s(0x888888), diamond: s(0x777777),
    grating: s(0x666666), rubber: s(0x111111), hazard: s(0xccaa00),
    labTile: s(0x889096), labPanel: s(0xb2b8bc), concrete: s(0x55585a),
    diamondHazard: s(0x886622), diamondRusty: s(0x775544), hazardClean: s(0xccaa00), rustHeavy: s(0x664433),
    rustDrip: s(0x775533), rustBlotch: s(0x887766), concreteFloor: s(0x55585a), concretePainted: s(0x333537),
    tileBroken: s(0x889096), tileWall: s(0xaaaaaa), tileWashroom: s(0x667777), signDanger: s(0xaa4422),
    servicePaint: s(0x777879), hullPlate: s(0x667076), boltPanel: s(0x778088), steelBrushed: s(0x88929a), deckCorrugated: s(0x444a50),
    acousticCeiling: s(0x9a9e9a), vinylPanel: s(0xb8b0a0), officeCeiling: s(0xccccca), woodPanel: s(0x6a4a30), carpet: s(0x2e3440),
    steelDark: s(0x465058), cleanWall: s(0xb8b6ac), cleanSlate: s(0x62707a), cleanTeal: s(0x3b787c), sterileWhite: s(0xffffff), deconFloor: s(0xc3ccd2), bloom: s(0xc8c8c8),
    glass: new THREE.MeshPhysicalMaterial({ transparent: true }),
    black: s(0x000000), cable: s(0x111111), glowCyan: s(0x00ffff),
  };
}

function build() {
  const events = new EventBus();
  const level = new Level(data, { materials: fakeMaterials(), registry, events, scene: new THREE.Scene(), inventory: null, uiText: ui });
  return { level, events };
}

test('freight_storage enforces Hybrid-C Mezzanine blocking on arrival, 250+ Hopper blood decals, 7 LMB lures, 20 latched Rapier rack cargo, and climbs the north stair', () => {
  const { level, events } = build();
  try {
    assert.deepEqual(
      data.rooms.map((r) => r.id),
      ['freight_entry_hall', 'freight_hall', 'freight_exit_vestibule'],
    );
    assert.ok(data.doors.some((d) => d.id === 'D_freight_entry' && d.kit === 'pressure_slide'));
    const hall = data.rooms.find((r) => r.id === 'freight_hall')!;
    const hallProps = hall.props ?? [];
    assert.equal(hallProps.filter((p) => p.kit === 'freight_rack').length, 8, '4 parallel rows × 2 wings = 8 racks');
    assert.equal(level.physicsProps().filter((p) => p.id.startsWith('freight_throw_')).length, 7, '7 pickable LMB throwable lures registered');
    assert.equal(level.physicsProps().filter((p) => p.id.startsWith('rack_a_cargo_') || p.id.startsWith('rack_b_cargo_')).length, 20, '20 latched Rapier cargo bodies on the 2 knockable racks');

    // Blood massacre cluster has >= 250 real photographic decals reaching up the Hopper wall.
    const bloodRoot = level.roomGroup('freight_hall')?.getObjectByName('freight-blood-massacre');
    assert.ok(bloodRoot, 'freight-blood-massacre prop exists');
    let decalCount = 0;
    bloodRoot.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) decalCount += o.count;
    });
    assert.ok(decalCount >= 250, `Hopper massacre cluster has >= 250 photographic blood decals (got ${decalCount})`);

    // Hybrid-C Arrival Gating: ALL 5 West->East lanes are physically blocked before Cutscene 1!
    const colliders = level.playerWorld.colliders as CollisionWorld;
    const walkEast = (startX: number, z: number): number => {
      const b: MotorState = { x: startX, y: 0, z, vy: 0, grounded: true };
      for (let i = 0; i < 160; i++) moveBody(b, 3.2 / 60, 0, 1 / 60, DEFAULT_MOTOR, colliders);
      return b.x;
    };
    assert.ok(walkEast(8.0, 0.4) < 11.5, 'Lane 1 (NW rack -> Hopper west end) blocked by wide box on arrival');
    assert.ok(walkEast(3.0, 4.9) < 7.5, "Lane 2 blocked at its west mouth by the rolling wire cage on arrival");
    assert.ok(walkEast(11.0, 11.1) < 16.0, 'Lane 3 center aisle blocked by suspended hoist container on arrival');
    assert.ok(walkEast(11.0, 17.1) < 13.3, 'Lane 4 blocked on arrival');
    assert.ok(walkEast(11.0, 21.0) < 13.3, 'Lane 5 blocked on arrival');

    // Cutscene 1 smashes Lane 2 rolling cage -> Lane 2 becomes cleanly walkable past the bloody Hopper!
    events.emit('freight:lane_cage' as never, { smashed: true, instant: true } as never);
    assert.ok(walkEast(3.0, 4.9) > 10.5, 'Lane 2 opens cleanly at its west mouth once Cutscene 1 shoves the rolling cage aside');
    assert.ok(walkEast(8.0, 4.9) > 15.5, 'and runs clear past the bloody Hopper');
    assert.ok(walkEast(11.0, 11.1) < 16.0, 'Lane 3 remains blocked until Mezzanine hoist lifts container');

    // Act 3 Mezzanine restore lifts Lane 3 suspended hoist container -> wide center aisle opens!
    events.emit('freight:hoist' as never, { pose: 'parked', instant: true } as never);
    assert.ok(walkEast(11.0, 11.1) > 17.5, 'Lane 3 center aisle opens cleanly once Mezzanine hoist lifts container');

    // After both knockdowns Josh still gets out (stalker-weight-and-clearance D6): rack_b lies across the centre aisle's
    // east half (x 17.7-24.7, z 8.0-12.8) and rack_a over its west half's far side (z 11.65-14.45), so from the stair's
    // foot he runs west along the north lane past rack_b's end, through the gap between the wings into the aisle, and
    // along its near side to the grille.
    events.emit('freight:rack_knock' as never, { id: 'rack_a', knocked: true, instant: true } as never);
    events.emit('freight:rack_knock' as never, { id: 'rack_b', knocked: true, instant: true } as never);
    const josh: MotorState = { x: 27.15, y: 0, z: 3.2, vy: 0, grounded: true };
    for (const [x, z] of [[25.1, 3.7], [25.1, 4.9], [15.5, 4.9], [15.5, 9.8], [4.0, 9.8]] as const) {
      for (let i = 0; i < 600 && Math.hypot(x - josh.x, z - josh.z) > 0.05; i++) {
        const d = Math.hypot(x - josh.x, z - josh.z);
        const step = Math.min(3.5 / 60, d);
        moveBody(josh, ((x - josh.x) / d) * step, ((z - josh.z) / d) * step, 1 / 60, DEFAULT_MOTOR, colliders);
      }
      assert.ok(Math.hypot(x - josh.x, z - josh.z) < 0.1, `Josh's escape reaches (${x}, ${z}) after both knockdowns (stopped at ${josh.x.toFixed(2)}, ${josh.z.toFixed(2)})`);
    }
    const lying = (x: number, z: number) => colliders.query(x - 0.01, z - 0.01, x + 0.01, z + 0.01, []).some((b) => b.max[1] > 0.3 && b.min[1] < 1.5);
    assert.ok(lying(21.2, 10.5) && lying(21.2, 12.5), 'rack_b lies south across the centre aisle');
    assert.ok(!lying(21.2, 5.0), 'and leaves the north lane clear');

    // Exit grille blocks when closed, walks into calm vestibule when open.
    const exit = level.anchor('freight_exit')!;
    const walkToExit = (): number => {
      const b: MotorState = { x: 2.5, y: 0, z: 12.0, vy: 0, grounded: true };
      for (let i = 0; i < 160; i++) moveBody(b, -3.5 / 60, 0, 1 / 60, DEFAULT_MOTOR, colliders);
      return b.x;
    };
    assert.ok(walkToExit() > 1.0, 'closed grille physically blocks player before x = 1.0');
    events.emit('freight:grille' as never, { open: true, instant: true } as never);
    assert.ok(walkToExit() <= exit.pos.x + 0.3, 'open grille lets player walk cleanly into calm exit vestibule');
    // Closing without `instant` rolls the shutter down smoothly over RAISE_DURATION instead of snapping shut in one frame.
    events.emit('freight:grille' as never, { open: false } as never);
    const shutter = level.roomGroup('freight_hall')?.getObjectByName('freight_grille-shutter')!;
    assert.ok(shutter.position.y > 2.5, 'starts rolling down from the top');
    level.update(1, 0.8, new THREE.Vector3(-1.5, 1.62, 12), false);
    assert.ok(shutter.position.y > 0.4 && shutter.position.y < 2.3, `mid-roll (${shutter.position.y.toFixed(2)} m)`);
    level.update(2, 1.2, new THREE.Vector3(-1.5, 1.62, 12), false);
    assert.ok(shutter.position.y < 0.02, 'closed behind the player');
    assert.ok(walkToExit() > 1.0, 'closed grille blocks again');

    // Portal visibility across the gate: `freight_exit_vestibule` draws from `freight_hall` and vice versa.
    const camToExit = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 100);
    camToExit.position.set(4.5, 1.62, 12.0);
    camToExit.lookAt(-4.0, 1.62, 12.0);
    camToExit.updateMatrixWorld(true);
    level.update(3, 0.016, camToExit.position, false, camToExit);
    assert.equal(level.roomVisible('freight_exit_vestibule'), true, 'exit vestibule visible beyond the gate from freight_hall');
    const camBack = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 100);
    camBack.position.set(-2.5, 1.62, 12.0);
    camBack.lookAt(4.5, 1.62, 12.0);
    camBack.updateMatrixWorld(true);
    level.update(3.1, 0.016, camBack.position, false, camBack);
    assert.equal(level.roomVisible('freight_hall'), true, 'freight_hall visible looking back from the exit vestibule');

    // PlayerMotor climbs the North stair (the only one, design 16) smoothly to +2.2 m without jumping.
    for (const [label, startZ, dirZ] of [['North stair', 3.4, 1]] as const) {
      const body: MotorState = { x: 27.15, y: 0, z: startZ, vy: 0, grounded: true };
      for (let i = 0; i < 140; i++) moveBody(body, 0, (dirZ * 3.2) / 60, 1 / 60, DEFAULT_MOTOR, colliders);
      assert.ok(body.y >= 2.15 && body.y <= 2.26, `${label} climbs cleanly to +2.2 m Mezzanine deck (reached y=${body.y.toFixed(2)})`);
    }
  } finally {
    level.dispose();
  }
});

test('the north stair is 1.2 m wide: the Stalker fits between its wall-side rail and the wall, and Josh still climbs and descends it', () => {
  // openspec stalker-weight-and-clearance task 2.1 (D1). Authored frame: the hall's wall behind the stair is at x 29.75.
  const { level } = build();
  try {
    const colliders = level.playerWorld.colliders as CollisionWorld;
    const WALL = 29.75;
    // The stair runs z 3.98-7.38; across it, from the wall toward the hall, the first thing met is its wall-side rail.
    for (const z of [4.2, 5.6, 7.1]) {
      const hit = colliders.raycast(WALL - 0.05, 1.0, z, -1, 0, 0, 4);
      assert.ok(hit, `the stair's rail is there at z ${z}`);
      const gap = hit.distance + 0.05;
      assert.ok(gap >= 1.85 && gap <= 1.95, `gap from the wall-side rail to the wall at z ${z}: ${gap.toFixed(2)} m`);
      const low = colliders.raycast(WALL - 0.05, 0.25, z, -1, 0, 0, 4);
      assert.ok(!low || low.distance + 0.05 >= 1.85, `nothing lower in the gap at z ${z} (${low ? (low.distance + 0.05).toFixed(2) : 'none'} m)`);
    }
    // A Stalker-sized body walks the gap behind the stair, from under the deck past the stair's foot.
    const stalker = { ...DEFAULT_MOTOR, radius: 0.72, height: 1.85, stepHeight: 0.15 };
    const body: MotorState = { x: (WALL + 27.87) / 2, y: 0, z: 10, vy: 0, grounded: true };
    // 7.8 m south, past the stair's foot (z 3.98) and short of the low crate at z 1.18 by the wall.
    for (let i = 0; i < 5.2 * 60; i++) moveBody(body, 0, -1.5 / 60, 1 / 60, stalker, colliders);
    assert.ok(body.z < 2.6 && body.y < 0.05, `through the gap behind the stair (at ${body.x.toFixed(2)}, ${body.z.toFixed(2)})`);
    assert.ok(Math.abs(body.x - (WALL + 27.87) / 2) < 0.05, `not pushed aside (x ${body.x.toFixed(2)})`);
    // Josh climbs the narrower stair and comes back down it.
    const josh: MotorState = { x: 27.15, y: 0, z: 3.4, vy: 0, grounded: true };
    for (let i = 0; i < 140; i++) moveBody(josh, 0, 3.2 / 60, 1 / 60, DEFAULT_MOTOR, colliders);
    assert.ok(josh.y >= 2.15 && josh.y <= 2.26, `up on the deck (y ${josh.y.toFixed(2)})`);
    for (let i = 0; i < 140; i++) moveBody(josh, 0, -3.2 / 60, 1 / 60, DEFAULT_MOTOR, colliders);
    assert.ok(josh.y < 0.05 && josh.z < 3.6, `back down on the floor (y ${josh.y.toFixed(2)}, z ${josh.z.toFixed(2)})`);
    assert.ok(Math.abs(josh.x - 27.15) < 0.05, 'the rails keep him on the treads');
  } finally {
    level.dispose();
  }
});

test("the Stalker's patrol point is open floor at least 1 m from everything, and the cart and its canister stand clear of rack_b's fall and the centre aisle", () => {
  // openspec stalker-weight-and-clearance task 2.2 (D8). Authored frame: the centre aisle runs z 8.0-14.2 between the rows,
  // and rack_b (x 17.7-24.7) falls south across it into z 7.75-12.8.
  const { level, events } = build();
  try {
    const colliders = level.playerWorld.colliders as CollisionWorld;
    const patrol = level.anchor('freight_patrol')!.pos;
    assert.ok(Number.isFinite(patrol.x) && Number.isFinite(patrol.z), "the patrol anchor is placed");
    const nearest = (): number => {
      let least = Infinity;
      for (const c of colliders.query(patrol.x - 3, patrol.z - 3, patrol.x + 3, patrol.z + 3, [])) {
        if (c.max[1] <= 0.05 || c.min[1] >= 1.85) continue;
        least = Math.min(least, Math.hypot(Math.max(c.min[0] - patrol.x, 0, patrol.x - c.max[0]), Math.max(c.min[2] - patrol.z, 0, patrol.z - c.max[2])));
      }
      return least;
    };
    for (const pose of ['arrival', 'parked'] as const) {
      events.emit('freight:hoist' as never, { pose, instant: true } as never);
      level.update(0, 0.016, new THREE.Vector3(26.8, 3.82, 11.2), false);
      assert.ok(nearest() >= 1.0, `hoist ${pose}: the patrol point is ${nearest().toFixed(2)} m from a collider`);
    }
    events.emit('freight:rack_knock' as never, { id: 'rack_a', knocked: true, instant: true } as never);
    events.emit('freight:rack_knock' as never, { id: 'rack_b', knocked: true, instant: true } as never);
    assert.ok(nearest() >= 1.0, `racks down: the patrol point is ${nearest().toFixed(2)} m from a collider`);
    assert.ok(patrol.z > 8.0 + 1 && patrol.z < 14.2 - 1, `it stands in the centre aisle (${patrol.x}, ${patrol.z})`);

    const hall = data.rooms.find((r) => r.id === 'freight_hall')!;
    const cart = (hall.props ?? []).find((p) => p.kit === 'freight_cart')!;
    const can = level.physicsProps().find((p) => p.id === 'freight_throw_can_c')!;
    assert.ok(cart && can, 'the cart and canister c are in the hall');
    // The cart's collider: 2.08 x 1.08 m about its position (turned 180°, square to the rows).
    const [cx, , cz] = cart.pos;
    assert.ok(cz - 0.54 > 12.8 + 0.15, `the cart (z ${(cz - 0.54).toFixed(2)}-${(cz + 0.54).toFixed(2)}) stands clear of rack_b's fall`);
    assert.ok(cz + 0.54 < 14.2, 'and against the row south of the aisle, not out in it');
    const canAt = can.object.getWorldPosition(new THREE.Vector3());
    assert.ok(Math.abs(canAt.x - cx) < 1.0 && Math.abs(canAt.z - cz) < 0.5 && canAt.y > 0.2, `canister c stands on the cart (${canAt.x.toFixed(2)}, ${canAt.y.toFixed(2)}, ${canAt.z.toFixed(2)})`);
    assert.ok(Math.hypot(cx - patrol.x, cz - patrol.z) > 3, 'away from the patrol point');
  } finally {
    level.dispose();
  }
});

test('freight_fan_light uses real physical shadows above the 5-blade fan (no cookie) and freight_worklight sweeps cleanly', () => {
  const { level, events } = build();
  try {
    const hall = data.rooms.find((r) => r.id === 'freight_hall')!;
    const fanDef = hall.lights!.find((l) => l.id === 'freight_fan_light')!;
    assert.equal(fanDef.cookie, undefined, 'freight_fan_light drops fake cookie in favor of true physical shadows');
    assert.equal(fanDef.shadow, true, 'freight_fan_light casts real dynamic shadows');

    const lights = level.roomLights('freight_hall');
    const fanLight = lights.find(
      (l) => l.kind === 'ceiling' && Math.hypot(l.position.x - 12.2, l.position.z - 11.2) < 0.25 && l.position.y > 7.0,
    );
    const worklight = lights.find((l) => l.kind === 'pendant');
    assert.ok(fanLight, 'freight_fan_light sits above the physical 5-blade fan & support cross-beams (y > 7.0)');
    assert.ok(worklight, 'freight_worklight claimed the hoist pendant slot');

    const eye = new THREE.Vector3(26.8, 3.82, 11.2);
    level.update(0, 0.016, eye, false);
    const startPos = worklight.position.clone();

    // Physical fan spins while powered and coasts to a complete dead stop (0 rad/s) on blackout!
    let rotor: THREE.Object3D | null = null;
    level.group.traverse((o) => {
      if (o.name === 'freight-fan-root') rotor = o.children[0] ?? null;
    });
    assert.ok(rotor, 'freight-fan-root rotor exists');
    const r0 = (rotor as THREE.Object3D).rotation.y;
    level.update(0.1, 0.1, eye, false);
    assert.ok(Math.abs((rotor as THREE.Object3D).rotation.y - r0) > 0.05, 'fan rotor spins while power is ON');
    events.emit('freight:power' as never, { on: false } as never);
    for (let i = 0; i < 30; i++) level.update(0.2 + i * 0.1, 0.1, eye, false);
    const rDarkA = (rotor as THREE.Object3D).rotation.y;
    for (let i = 0; i < 10; i++) level.update(3.5 + i * 0.1, 0.1, eye, false);
    const rDarkB = (rotor as THREE.Object3D).rotation.y;
    assert.equal(rDarkB, rDarkA, 'fan rotor freezes completely to 0 rpm after blackout coast-down');
    // Essential power (design 12): the station stays on backup but the fan turns again.
    events.emit('freight:power' as never, { on: false, essential: true } as never);
    for (let i = 0; i < 20; i++) level.update(4.5 + i * 0.1, 0.1, eye, false);
    const rEssA = (rotor as THREE.Object3D).rotation.y;
    level.update(6.6, 0.1, eye, false);
    assert.ok(Math.abs((rotor as THREE.Object3D).rotation.y - rEssA) > 0.05, 'fan rotor spins on essential power');
    events.emit('freight:power' as never, { on: true, instant: true } as never);

    events.emit('freight:hoist' as never, { pose: 'park_sweep' } as never);
    for (let i = 0; i < 60; i++) level.update(i * 0.1, 0.1, eye, false);
    assert.ok(worklight.position.distanceTo(startPos) > 8, 'worklight swept across hall on park_sweep');

    events.emit('level:reset', {});
    level.update(10, 0.016, eye, false);
    assert.ok(worklight.position.distanceTo(startPos) < 0.05, 'level:reset returns hoist worklight to arrival pose');
  } finally {
    level.dispose();
  }
});

test('the fan hangs on a down-rod: narrow blades at y 5.0, a non-casting housing, and a ~1 m blade shadow band', () => {
  const { level } = build();
  try {
    const eye = new THREE.Vector3(26.8, 3.82, 11.2);
    level.update(0, 0.016, eye, false);
    let fanRoot: THREE.Object3D | null = null;
    level.group.traverse((o) => {
      if (o.name === 'freight-fan-root') fanRoot = o;
    });
    assert.ok(fanRoot, 'freight-fan-root exists');
    const root = fanRoot as THREE.Object3D;
    const rotor = root.children[0]!;
    root.updateMatrixWorld(true);
    const rotorY = new THREE.Vector3().setFromMatrixPosition(rotor.matrixWorld).y;
    assert.ok(Math.abs(rotorY - FREIGHT_FAN.rotorY) < 0.01, `blades turn at y = 5.0 (got ${rotorY})`);
    assert.ok(FREIGHT_FAN.bladeWidth <= 0.31 && FREIGHT_FAN.hubRadius <= 0.11, 'blades about 0.3 m wide, hub radius about 0.1 m');

    // Everything of the rotor casts; the housing (duct ring, cross-beams, down-rod) does not.
    const rotorMeshes: THREE.Mesh[] = [];
    rotor.traverse((o) => {
      if (o instanceof THREE.Mesh) rotorMeshes.push(o);
    });
    assert.ok(rotorMeshes.length >= 6, 'hub and 5 blades');
    assert.ok(rotorMeshes.every((mesh) => mesh.castShadow), 'rotor meshes cast');
    const housing: THREE.Mesh[] = [];
    root.parent!.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData['noShadow'] === true) housing.push(o);
    });
    assert.ok(housing.length >= 5, `ring, beams and rod are marked noShadow (got ${housing.length})`);
    assert.ok(housing.every((mesh) => !mesh.castShadow), 'noShadow meshes do not cast');

    // A point light enlarges a shadow by (light to floor) / (light to caster): the blade band stays about 1 m wide.
    const scale = FREIGHT_FAN.lightY / (FREIGHT_FAN.lightY - FREIGHT_FAN.rotorY);
    assert.ok(scale < 3.6, `blade shadow scale ${scale.toFixed(2)}`);
    assert.ok(FREIGHT_FAN.bladeWidth * scale < 1.2, 'a blade throws a band under 1.2 m wide');
  } finally {
    level.dispose();
  }
});

test('no hoist pose, and no point on a move between poses, intersects the fan rotor swept volume', () => {
  const { level, events } = build();
  try {
    const eye = new THREE.Vector3(26.8, 3.82, 11.2);
    level.update(0, 0.016, eye, false);
    let fanRoot: THREE.Object3D | null = null;
    let hoistRoot: THREE.Object3D | null = null;
    level.group.traverse((o) => {
      if (o.name === 'freight-fan-root') fanRoot = o;
      if (o.name === 'freight-hoist-root') hoistRoot = o;
    });
    assert.ok(fanRoot && hoistRoot, 'fan and hoist exist');
    const fan = fanRoot as THREE.Object3D;
    const hoist = hoistRoot as THREE.Object3D;
    const axis = new THREE.Vector3();
    fan.getWorldPosition(axis);

    // Swept volume: the rotor's disc (its farthest vertex, at any spin angle). The thin down-rod above it is left out on
    // purpose: the bridge travels along x across the fan's axis (x = 12.2) at girder height (y 6.1-6.5), so the rod and a
    // girder cross for a moment on every move east; no rotor height can avoid that (see the change's tasks 8.1 notes).
    const rotor = fan.children[0]!;
    rotor.rotation.y = 0;
    fan.updateMatrixWorld(true);
    let reach = 0;
    const v = new THREE.Vector3();
    rotor.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const pos = o.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        reach = Math.max(reach, Math.hypot(v.x - axis.x, v.z - axis.z));
      }
    });
    const rotorBox = new THREE.Box3().setFromObject(rotor, true);
    assert.ok(reach > 2.0 && reach < 2.4, `rotor reach ${reach.toFixed(2)} m`);
    const volumes = [{ name: 'rotor', r: reach, y0: rotorBox.min.y, y1: rotorBox.max.y }];
    const MARGIN = 0.05;
    const hits = (box: THREE.Box3): string | null => {
      for (const c of volumes) {
        if (box.max.y < c.y0 - MARGIN || box.min.y > c.y1 + MARGIN) continue;
        const dx = Math.max(box.min.x - axis.x, 0, axis.x - box.max.x);
        const dz = Math.max(box.min.z - axis.z, 0, axis.z - box.max.z);
        if (Math.hypot(dx, dz) < c.r + MARGIN) return c.name;
      }
      return null;
    };

    // Solid hoist parts only: the lamp's light cone is a shader mesh, not geometry.
    const solids: THREE.Mesh[] = [];
    hoist.traverse((o) => {
      if (o instanceof THREE.Mesh && !(o.material instanceof THREE.ShaderMaterial)) solids.push(o);
    });
    assert.ok(solids.length >= 8, `hoist solids found (${solids.length})`);
    const check = (label: string): void => {
      hoist.updateMatrixWorld(true);
      for (const mesh of solids) {
        const hit = hits(new THREE.Box3().setFromObject(mesh, true));
        assert.equal(hit, null, `${label}: hoist part ${mesh.parent?.name || mesh.name || mesh.geometry.type} intersects the fan ${hit}`);
      }
    };

    // At rest (every pose holds the hoist still for a long stretch of play) no part of it may cross the fan's duct ring
    // either: the bridge's girders run at the ring's height (y 6.1-6.5), so they pass through it only while moving.
    const ringOf = new THREE.Box3();
    // The housing's wide pieces (the ring and its cross-beams, about 4.9 m across, centred on the fan's axis), not the rod.
    const ringMeshes: THREE.Mesh[] = [];
    level.group.updateMatrixWorld(true);
    level.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.userData['noShadow']) return;
      const box = new THREE.Box3().setFromObject(o, true);
      const c = box.getCenter(new THREE.Vector3());
      if (box.getSize(new THREE.Vector3()).x > 4.5 && Math.hypot(c.x - axis.x, c.z - axis.z) < 0.3) ringMeshes.push(o);
    });
    assert.ok(ringMeshes.length > 0, 'the duct ring and its beams found');
    for (const m of ringMeshes) ringOf.union(new THREE.Box3().setFromObject(m, true));
    const ringR = Math.max(ringOf.max.x - axis.x, axis.x - ringOf.min.x);
    const atRest = (label: string): void => {
      hoist.updateMatrixWorld(true);
      for (const mesh of solids) {
        const box = new THREE.Box3().setFromObject(mesh, true);
        if (box.max.y < ringOf.min.y || box.min.y > ringOf.max.y) continue;
        const dx = Math.max(box.min.x - axis.x, 0, axis.x - box.max.x);
        const dz = Math.max(box.min.z - axis.z, 0, axis.z - box.max.z);
        assert.ok(Math.hypot(dx, dz) > ringR, `${label}: hoist part ${mesh.parent?.name || mesh.name} reaches into the fan's duct ring`);
      }
    };

    const poses = ['arrival', 'reveal_sweep', 'parked'] as const;
    let t = 0;
    for (const from of poses) {
      for (const to of poses) {
        events.emit('freight:hoist' as never, { pose: from, instant: true } as never);
        level.update((t += 0.05), 0.05, eye, false);
        check(`pose ${from}`);
        atRest(`pose ${from}`);
        if (from === to) continue;
        events.emit('freight:hoist' as never, { pose: to } as never);
        for (let i = 0; i < 100; i++) {
          level.update((t += 0.05), 0.05, eye, false);
          check(`${from} -> ${to} step ${i}`);
        }
      }
    }
  } finally {
    level.dispose();
  }
});

test('yawedFootprint follows a yawed rectangle: it covers the shape and does not swell to its bounding box', () => {
  const hw = 1.5;
  const hd = 1.3;
  for (const deg of [8, 20, 35, -25]) {
    const yaw = (deg * Math.PI) / 180;
    const boxes = yawedFootprint(hw, hd, yaw);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const covered = (x: number, z: number): boolean => boxes.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
    // Points well inside the rectangle (piece-local u, v -> world x = u c + v s, z = -u s + v c) are covered.
    for (const [u, v] of [[0, 0], [1.2, 0.9], [-1.2, 0.9], [1.2, -0.9], [-1.2, -0.9]] as const) {
      assert.ok(covered(u * c + v * s, -u * s + v * c), `${deg} deg: interior point (${u}, ${v}) is blocked`);
    }
    // The corners of the unrotated-in-world bounding box are outside the rectangle and stay free.
    const reachX = hw * Math.abs(c) + hd * Math.abs(s);
    const reachZ = hw * Math.abs(s) + hd * Math.abs(c);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
      assert.ok(!covered(sx * (reachX - 0.05), sz * (reachZ - 0.05)), `${deg} deg: bounding box corner stays free`);
    }
    const area = boxes.reduce((a, [x0, z0, x1, z1]) => a + (x1 - x0) * (z1 - z0), 0);
    assert.ok(Math.abs(area - 4 * hw * hd) < 0.14 * 4 * hw * hd, `${deg} deg: footprint area ${area.toFixed(2)} is within 14% of ${(4 * hw * hd).toFixed(2)}`);
  }
});

test('the shoved blockers are yawed and still seal every lane edge to edge on arrival', () => {
  const { level } = build();
  try {
    const hall = data.rooms.find((r) => r.id === 'freight_hall')!;
    const blockers = (hall.props ?? []).filter((p) => p.kit === 'freight_blocker_box');
    assert.equal(blockers.length, 3, 'Lane 1, 4 and 5 blockers');
    for (const b of blockers) {
      const yaw = Math.abs(Number((b.params as { yaw?: number }).yaw ?? 0));
      assert.ok(yaw >= 8 && yaw <= 35, `a blocker sits ${yaw} deg off the grid (8-35)`);
    }
    const cage = (hall.props ?? []).find((p) => p.kit === 'freight_lane_cage')!;
    assert.ok(Math.abs(Number((cage.params as { yaw?: number }).yaw ?? 0)) >= 8, 'the lane cage is skewed too');
    assert.ok((hall.props ?? []).filter((p) => p.kit === 'freight_spill').length >= 4, 'spilled cargo along the shove paths');
    assert.ok((hall.props ?? []).filter((p) => p.kit === 'freight_scrape').length >= 4, 'floor scrape marks along the shove paths');

    const colliders = level.playerWorld.colliders as CollisionWorld;
    // Walk east along every line across the lane (the player's centre keeps 0.35 m off the rack and wall faces).
    const sweep = (label: string, startX: number, zMin: number, zMax: number, limit: number): void => {
      for (let z = zMin; z <= zMax + 1e-6; z += 0.1) {
        const b: MotorState = { x: startX, y: 0, z, vy: 0, grounded: true };
        for (let i = 0; i < 200; i++) moveBody(b, 3.2 / 60, 0, 1 / 60, DEFAULT_MOTOR, colliders);
        assert.ok(b.x < limit, `${label}: the player got through at z = ${z.toFixed(2)} (reached x = ${b.x.toFixed(2)})`);
      }
    };
    sweep('Lane 1', 8.0, -1.4, 1.45, 11.5);
    sweep('Lane 2 cage', 3.0, 3.75, 6.05, 7.5);
    sweep('Lane 4', 11.0, 16.15, 18.05, 13.3);
    sweep('Lane 5', 11.0, 20.35, 21.4, 13.3);
  } finally {
    level.dispose();
  }
});

test('the wall blood by the hopper sits on real faces only: every decal is 2-5 mm proud of one surface, edge to edge, and the cluster keeps 250+', () => {
  const { level } = build();
  try {
    level.update(0, 0.016, new THREE.Vector3(26.8, 3.82, 11.2), false);
    const group = level.roomGroup('freight_hall')!;
    group.updateMatrixWorld(true);
    const solids: THREE.Mesh[] = [];
    group.traverse((o) => {
      if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o.name.startsWith('room:')) solids.push(o);
    });
    assert.ok(solids.length > 0, 'merged room geometry found');

    const blood = group.getObjectByName('freight-blood-massacre')!;
    const hopperMeshes: THREE.InstancedMesh[] = [];
    let total = 0;
    blood.traverse((o) => {
      if (!(o instanceof THREE.InstancedMesh)) return;
      total += o.count;
      if (o.name.startsWith('freight-blood-hopper:')) hopperMeshes.push(o);
    });
    assert.ok(total >= 250, `the cluster keeps 250+ decals (got ${total})`);
    const hopperCount = hopperMeshes.reduce((n, o) => n + o.count, 0);
    assert.ok(hopperCount >= 10, `the north wall behind the hopper carries the blood (got ${hopperCount})`);

    const ray = new THREE.Raycaster();
    const m = new THREE.Matrix4();
    const centre = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const point = new THREE.Vector3();
    const origin = new THREE.Vector3();
    const NEAR = 0.02;
    const bad: string[] = [];
    for (const mesh of hopperMeshes) {
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        m.premultiply(mesh.matrixWorld);
        normal.set(0, 0, 1).transformDirection(m);
        // The decal lies flat on an axis plane.
        const axis = Math.max(Math.abs(normal.x), Math.abs(normal.y), Math.abs(normal.z));
        if (axis < 0.999) bad.push(`${mesh.name}[${i}] is not axis aligned (${normal.toArray().map((v) => v.toFixed(3))})`);
        centre.setFromMatrixPosition(m);
        const label = `${mesh.name}[${i}] at (${centre.x.toFixed(2)}, ${centre.y.toFixed(2)}, ${centre.z.toFixed(2)})`;
        for (const [cx, cy] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) {
          point.set(cx, cy, 0).applyMatrix4(m);
          origin.copy(point).addScaledVector(normal, NEAR);
          ray.set(origin, normal.clone().negate());
          ray.far = NEAR + 0.05;
          const hit = ray.intersectObjects(solids, false)[0];
          if (!hit) {
            bad.push(`${label}: corner (${cx}, ${cy}) hangs in the air`);
            continue;
          }
          const proud = hit.distance - NEAR;
          if (proud < 0.0015 || proud > 0.0055) bad.push(`${label}: corner (${cx}, ${cy}) is ${(proud * 1000).toFixed(1)} mm from the surface`);
        }
      }
    }
    assert.deepEqual(bad.slice(0, 12), [], `${bad.length} decal points are off a real face`);
  } finally {
    level.dispose();
  }
});

test('the cabin: shutters down until restore power, glass in the window, no interior cabin light, an unrailed catwalk with three diagonal edge spotlights, the south doorway walled up', () => {
  const { level, events } = build();
  try {
    const colliders = level.playerWorld.colliders as CollisionWorld;
    const hall = data.rooms.find((r) => r.id === 'freight_hall')!;
    assert.equal((hall.lights ?? []).some((l) => l.id === 'freight_cabin_light' || l.slot === 'emergency'), false, 'no mezzanine interior light');
    const spotDefs = (hall.lights ?? []).filter((l) => l.id?.startsWith('freight_catwalk_spot_'));
    assert.equal(spotDefs.length, 3, 'three spotlights along the edge of the catwalk');
    assert.ok(spotDefs.every((l) => l.shadow === true && l.pattern === 'off'), 'shadow-casting catwalk spots, off until power restore');
    // Check the built catwalk spotlight positions & diagonal downward aim in authored frame (catwalk outer edge x = 23.9).
    const lighting = level.lightingState();
    const catwalkSlots = lighting.slots
      .map((s) => s.slot)
      .filter((s) => s.kind === 'wall' && s.position.x > 22 && (s.aim?.y ?? 0) < 0);
    assert.equal(catwalkSlots.length, 3, 'all three catwalk edge light slots built');
    const upSlots = lighting.slots.map((s) => s.slot).filter((s) => s.kind === 'wall' && s.position.x > 22 && (s.aim?.y ?? 0) > 0.9);
    assert.equal(upSlots.length, 2, 'two ceiling-facing cabin uplights flank the Stalker spawn');
    assert.equal((hall.lights ?? []).filter((l) => l.id?.startsWith('freight_cabin_up_')).length, 2);
    for (const s of catwalkSlots) {
      assert.ok(Math.abs(s.position.x - 23.8) < 0.25 && Math.abs(s.position.y - 2.1) < 0.2, `at the catwalk outer edge (${s.position.x.toFixed(2)}, ${s.position.y.toFixed(2)})`);
      assert.ok(s.aim && s.aim.x < -0.6 && s.aim.y < -0.35, `aimed diagonally down into the hall (${s.aim?.toArray().map((v) => v.toFixed(2))})`);
    }

    let shutter: THREE.Object3D | undefined;
    let glass: THREE.Object3D | undefined;
    level.group.traverse((o) => {
      if (o.name === 'freight-cabin-shutter') shutter = o;
      if (o.name === 'freight-cabin-glass') glass = o;
    });
    assert.ok(shutter && glass, 'shutters and glass are built');
    const bottom = (): number => {
      level.group.updateMatrixWorld(true);
      return new THREE.Box3().setFromObject(shutter!).min.y;
    };
    assert.ok(Math.abs(bottom() - 3.25) < 0.02, `down to the sill (${bottom().toFixed(2)})`);
    events.emit('freight:shutters' as never, { open: true } as never);
    level.update(0, MEZZANINE.shutterRoll / 2, new THREE.Vector3(26.4, 3.8, 11.2), false);
    assert.ok(Math.abs(bottom() - (3.25 + 1.7 / 2)) < 0.05, `they roll up from the bottom at an even rate (${bottom().toFixed(2)} halfway)`);
    level.update(0, MEZZANINE.shutterRoll, new THREE.Vector3(26.4, 3.8, 11.2), false);
    assert.equal(shutter!.visible, false, 'fully up');
    events.emit('freight:shutters' as never, { open: false, instant: true } as never);
    assert.ok(Math.abs(bottom() - 3.25) < 0.02, 'a restore puts them down at once');
    events.emit('level:reset', {});
    assert.ok(Math.abs(bottom() - 3.25) < 0.02, 'level:reset puts them down');

    // The glass stops anything walking or reaching through the window.
    assert.ok(colliders.raycast(26.2, 4.0, 11.2, -1, 0, 0, 1.2) !== null, 'the window is glazed');
    // The catwalk: walkable from the north landing along the cabin's face, unrailed so nothing blocks jumping off its edge.
    const body: MotorState = { x: 26.0, y: 2.2, z: 7.7, vy: 0, grounded: true };
    for (let i = 0; i < 50; i++) moveBody(body, -1.5 / 60, 0, 1 / 60, DEFAULT_MOTOR, colliders);
    assert.ok(body.x < 25.3 && Math.abs(body.y - 2.2) < 0.06, `off the landing onto the catwalk (${body.x.toFixed(2)}, ${body.y.toFixed(2)})`);
    for (let i = 0; i < 120; i++) moveBody(body, 0, 2.4 / 60, 1 / 60, DEFAULT_MOTOR, colliders);
    assert.ok(body.z > 12.0 && Math.abs(body.y - 2.2) < 0.06, `along the cabin's face (z ${body.z.toFixed(2)})`);
    assert.equal(colliders.raycast(25.0, 2.7, 11.2, -1, 0, 0, 2.5), null, 'no rail collider along the catwalk edge');
    for (let i = 0; i < 90; i++) moveBody(body, -2.4 / 60, 0, 1 / 60, DEFAULT_MOTOR, colliders);
    assert.ok(body.x < 23.6 && body.y < 0.05, `drops cleanly off the unrailed catwalk onto the floor (${body.x.toFixed(2)}, ${body.y.toFixed(2)})`);
    // The south doorway is walled up: from inside the cabin there is no way out to the south.
    const inside: MotorState = { x: 27.6, y: 2.2, z: 12.6, vy: 0, grounded: true };
    for (let i = 0; i < 90; i++) moveBody(inside, 0, 2.4 / 60, 1 / 60, DEFAULT_MOTOR, colliders);
    assert.ok(inside.z < 14.1, `the south wall stops him (z ${inside.z.toFixed(2)})`);
    // There is no south stair: walking north from the south apron stays on the hall floor.
    const south: MotorState = { x: 27.45, y: 0, z: 19.0, vy: 0, grounded: true };
    for (let i = 0; i < 140; i++) moveBody(south, 0, -3.2 / 60, 1 / 60, DEFAULT_MOTOR, colliders);
    assert.ok(south.y < 0.05, `no stair up from the south (y ${south.y.toFixed(2)})`);
  } finally {
    level.dispose();
  }
});

test('the center path: from the north stair\'s foot down the middle of the hall to the grille, with nothing in the way', () => {
  const { level, events } = build();
  try {
    const colliders = level.playerWorld.colliders as CollisionWorld;
    events.emit('freight:lane_cage' as never, { smashed: true, instant: true } as never);
    events.emit('freight:hoist' as never, { pose: 'parked', instant: true } as never);
    level.update(0, 0.016, new THREE.Vector3(27.4, 1.6, 3.6), false);
    const hall = data.rooms.find((r) => r.id === 'freight_hall')!;
    assert.ok(!hall.props!.some((p) => p.kit === 'freight_bollard' && p.pos[0] > 24), 'no bollards by the Mezzanine');
    const body: MotorState = { x: 27.45, y: 0, z: 3.6, vy: 0, grounded: true };
    for (const [x, z] of [[25.1, 3.7], [25.1, 9.6], [12.0, 9.6], [3.2, 11.6]] as const) {
      for (let i = 0; i < 900 && Math.hypot(body.x - x, body.z - z) > 0.12; i++) {
        const d = Math.hypot(x - body.x, z - body.z);
        const v = Math.min(3, d * 30) / 60;
        moveBody(body, ((x - body.x) / d) * v, ((z - body.z) / d) * v, 1 / 60, DEFAULT_MOTOR, colliders);
      }
      assert.ok(Math.hypot(body.x - x, body.z - z) <= 0.12, `reached (${x}, ${z}); stuck at (${body.x.toFixed(2)}, ${body.z.toFixed(2)})`);
    }
  } finally {
    level.dispose();
  }
});

test('the two hanging lamps are the hall\'s only backup lights, and once knocked the north one swings north and south, lighting the hopper on its north swings', () => {
  const hall = data.rooms.find((r) => r.id === 'freight_hall')!;
  const backups = (hall.lights ?? []).filter((l) => (l.backupScale ?? 0) > 0).map((l) => l.id);
  assert.deepEqual(backups, ['freight_hopper_lamp', 'freight_hopper_lamp_s', 'freight_stair_lamp_n'], 'only the three hanging lamps stay lit on backup power');

  const { level, events } = build();
  try {
    let pivot: THREE.Object3D | null = null;
    const pivots: THREE.Object3D[] = [];
    level.update(0, 0.016, new THREE.Vector3(14.8, 1.6, 10.6), false);
    level.group.updateMatrixWorld(true);
    level.group.traverse((o) => {
      if (o.name !== 'freight-hopper-lamp-pivot') return;
      const w = o.getWorldPosition(new THREE.Vector3());
      if (w.x > 20) return;
      pivots.push(o);
      if (w.z < 10) pivot = o;
    });
    assert.equal(pivots.length, 2, 'a lamp between the four north racks and its twin between the four south racks');
    const [n, s] = pivots.map((o) => o.getWorldPosition(new THREE.Vector3()));
    assert.ok(Math.abs(n!.x - s!.x) < 1e-6 && Math.abs(n!.y - s!.y) < 1e-6, 'the twins hang alike, on the hall\'s center line');
    assert.ok(pivot, 'the lamp hangs from its pivot');
    const lamp = pivot as THREE.Object3D;
    const bulb = lamp.children.find((c) => c.type === 'Group')!;
    // The hopper's bin front, in the middle (world).
    const hopper = new THREE.Vector3(15.5, 0.9, 0.95);
    const offAim = (): number => {
      lamp.updateWorldMatrix(true, true);
      const at = bulb.getWorldPosition(new THREE.Vector3());
      const aim = new THREE.Vector3(0, -1, 0).transformDirection(bulb.matrixWorld);
      return THREE.MathUtils.radToDeg(aim.angleTo(hopper.clone().sub(at)));
    };
    let t = 0;
    const run = (seconds: number, each: (angle: number) => void = () => {}): void => {
      for (let i = 0; i < seconds * 60; i++) {
        level.update((t += 1 / 60), 1 / 60, new THREE.Vector3(1.4, 1.62, 12), false);
        each(lamp.rotation.x);
      }
    };
    run(1);
    assert.equal(lamp.rotation.x, 0, 'it hangs still until knocked');

    events.emit('freight:hopper_lamp' as never, { lamp: 'north', kick: 1.45 } as never);
    let north = 0;
    let south = 0;
    run(3, (a) => {
      north = Math.max(north, a);
      south = Math.min(south, a);
    });
    assert.ok(north > 0.45 && north < 0.75, `the knock swings it north ${north.toFixed(2)} rad`);
    assert.ok(south < -0.35, `and back south ${south.toFixed(2)} rad`);

    // Half a minute on, it still swings at least its floor, and its light sweeps on and off the hopper.
    run(30);
    let lit = 180;
    let dark = 0;
    let wide = 0;
    run(4, (a) => {
      wide = Math.max(wide, Math.abs(a));
      const off = offAim();
      lit = Math.min(lit, off);
      dark = Math.max(dark, off);
    });
    assert.ok(wide >= HOPPER_LAMP.swayFloor - 0.02, `it keeps swinging (${wide.toFixed(2)} rad)`);
    assert.ok(lit < 45, `on a north swing its beam falls on the hopper (${lit.toFixed(0)} deg off its aim)`);
    assert.ok(dark > 60, `on a south swing it leaves the hopper dark (${dark.toFixed(0)} deg off its aim)`);

    events.emit('freight:hopper_lamp' as never, { still: true } as never);
    run(0.5);
    assert.equal(lamp.rotation.x, 0, 'a restore to arrival hangs it still again');
  } finally {
    level.dispose();
  }
});

test('the hopper is soaked: 100+ blood decals projected onto its own steel, many wrapping its edges, none floating, shown with freight:blood', () => {
  const { level, events } = build();
  try {
    level.update(0, 0.016, new THREE.Vector3(26.8, 3.82, 11.2), false);
    const group = level.roomGroup('freight_hall')!;
    group.updateMatrixWorld(true);
    const blood = group.getObjectByName('freight-hopper-blood')!;
    assert.ok(blood, 'the hopper carries its blood');
    assert.equal(blood.visible, false, 'clean until Cutscene 1');
    const decals = Number(blood.userData['decals']);
    const wrapped = Number(blood.userData['wrapped']);
    assert.ok(decals >= 100, `at least 100 decals on the hopper (got ${decals})`);
    assert.ok(wrapped >= 20, `blood runs over its edges onto a second face (${wrapped} decals)`);
    const textures = new Set<string>();
    // Every vertex lies on the surface of one of the hopper's boxes (hopper at [15.5, 0, 0]): nothing hangs off it.
    const v = new THREE.Vector3();
    const off: string[] = [];
    const TOL = 0.0015;
    blood.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      textures.add(o.name);
      const pos = o.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        const x = v.x - 15.5;
        const onSome = HOPPER_BOXES.some(({ size, at }) => {
          const d = [Math.abs(x - at[0]) - size[0] / 2, Math.abs(v.y - at[1]) - size[1] / 2, Math.abs(v.z - at[2]) - size[2] / 2];
          return d.every((e) => e <= TOL) && d.some((e) => e >= -TOL);
        });
        if (!onSome) off.push(`${o.name} (${x.toFixed(3)}, ${v.y.toFixed(3)}, ${v.z.toFixed(3)})`);
      }
    });
    assert.deepEqual(off.slice(0, 8), [], `${off.length} decal points are off the hopper's steel`);
    assert.ok(textures.size >= 15, `many photo blood textures in use (${textures.size})`);
    events.emit('freight:blood' as never, { visible: true } as never);
    assert.equal(blood.visible, true, 'soaked once freight:blood shows it');
  } finally {
    level.dispose();
  }
});

test('the stair lamp hangs from the ceiling beside the north stair, clear of heads and the hoist, and when its chain snaps it drops to the floor and lies there lit', () => {
  const { level, events } = build();
  try {
    level.update(0, 0.016, new THREE.Vector3(27.4, 3.4, 6.8), false);
    const find = (): THREE.Object3D[] => {
      level.group.updateMatrixWorld(true);
      const out: THREE.Object3D[] = [];
      level.group.traverse((o) => {
        if (o.name === 'freight-hopper-lamp-pivot' && o.getWorldPosition(new THREE.Vector3()).x > 20) out.push(o);
      });
      return out;
    };
    const lamps = find();
    assert.equal(lamps.length, 1, 'one stair lamp, by the only stair');
    const lamp = lamps[0]!;
    const w = lamp.getWorldPosition(new THREE.Vector3());
    // The north stair runs x 26.55-27.75, z 3.98-7.38, its hall-side rail at x 26.43: the lamp hangs a metre or more off
    // that side over the hall floor, so it falls clear of the rail and the lunge onto it never reaches over it
    // (stalker-weight-and-clearance D5).
    assert.ok(w.x > 24.9 && w.x < 25.6 && w.z > 4.0 && w.z < 6.0, `beside the stair (${w.x.toFixed(2)}, ${w.z.toFixed(2)})`);
    assert.ok(26.43 - w.x >= 0.8, `clear of the rail (${(26.43 - w.x).toFixed(2)} m)`);
    assert.ok(w.z < 7.38, 'north of the catwalk');
    const rim = w.y - 2.4;
    assert.ok(rim > 2.2 + 1.8 + 0.3, `its shade hangs at ${rim.toFixed(2)} m, over a head on the stair`);
    assert.ok(w.x - 0.3 > 23.2 + 0.5, 'clear of the hoist');

    let heap: THREE.Object3D | undefined;
    level.group.traverse((o) => {
      if (o.name === 'freight-hopper-lamp-chain-heap' && o.getWorldPosition(new THREE.Vector3()).x > 20) heap = o;
    });
    assert.equal(heap?.visible, false, 'no torn chain yet');
    events.emit('freight:hopper_lamp' as never, { lamp: 'stair_n', fall: true } as never);
    const eye = new THREE.Vector3(27.4, 3.4, 6.8);
    const fallTime = hopperLampFallTime(FREIGHT_FAN.ceilingY - 0.1, 2.4);
    assert.ok(fallTime > 0.8 && fallTime < 1.2, `about a second to fall (${fallTime.toFixed(2)} s)`);
    for (let i = 0; i < Math.floor((fallTime - 0.08) * 60); i++) level.update(0, 1 / 60, eye, false);
    const falling = lamp.getWorldPosition(new THREE.Vector3()).y;
    assert.ok(falling < w.y - 2 && falling > 2.4, `falling (${falling.toFixed(2)} m)`);
    for (let i = 0; i < 10; i++) level.update(0, 1 / 30, eye, false);
    level.group.updateMatrixWorld(true);
    const box = new THREE.Box3();
    lamp.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.visible) box.expandByObject(o);
    });
    assert.ok(box.min.y > -0.08 && box.max.y < 0.7, `it lies on the floor (y ${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)})`);
    assert.ok(box.max.x < 26.43 - 0.3, `and clear of the stair's rail (to x ${box.max.x.toFixed(2)})`);
    assert.equal(heap!.visible, true, 'its torn chain lies beside it');
    // Others are left alone, and a restore hangs it back up.
    const others = find().length;
    assert.equal(others, 1);
    events.emit('freight:hopper_lamp' as never, { lamp: 'stair_n', sway: 0.09 } as never);
    level.group.updateMatrixWorld(true);
    assert.ok(Math.abs(lamp.getWorldPosition(new THREE.Vector3()).y - w.y) < 1e-6, 'a restore hangs it again');
    assert.equal(heap!.visible, false);
  } finally {
    level.dispose();
  }
});

test('the hall has a PA fixture high on its south wall, and every Station PA line in its sequences names it (a PA line without a fixture is silent)', () => {
  const { level } = build();
  try {
    const at = level.paSpeakerAt(new THREE.Vector3(14, 1.6, 10), 'pa_freight_hall');
    assert.ok(at, 'the freight_hall PA fixture exists');
    assert.ok(at.x > -1.75 && at.x < 29.75 && at.z > 20 && at.z < 21.75 && at.y > 3.5 && at.y < 7.2, `inside the hall, on the south wall, up high (${at.x.toFixed(2)}, ${at.y.toFixed(2)}, ${at.z.toFixed(2)})`);
    assert.ok(level.paSpeakerAt(new THREE.Vector3(14, 1.6, 10)), 'the nearest-fixture lookup finds it from the hall floor too');
  } finally {
    level.dispose();
  }
  const sequences = readFileSync(new URL('../data/episodes/ep02/sequences/freight_storage.json', import.meta.url), 'utf8');
  const lines = [...sequences.matchAll(/"do": "say", "line": "(pa_[a-z_]+)"[^}]*\}/g)];
  assert.ok(lines.length >= 3, 'the denial, the partial-power and the power-down lines are said');
  for (const m of lines) assert.ok(m[0].includes('"fixture": "pa_freight_hall"'), `${m[1]} names the hall's PA fixture`);
});
