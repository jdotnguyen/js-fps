import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  computeShotIntensity,
  entryNormal,
  fireShot,
  projectBloodSpray,
  SPRAY_REACH_MAX,
  SPRAY_REACH_MIN,
  sprayable,
  sprayableSurface,
  sprayReachForIntensity,
  WEAPON_HITS,
  type ShotTargets,
} from './shots.ts';
import type { BodyHit } from './humanoid.ts';
import { CollisionWorld } from '../world/collision.ts';
import type { ColliderQuery } from './motor.ts';

const EMPTY_WORLD: ColliderQuery = {
  query: () => [],
};

function captureRays(spreadRad?: number, aimBlend = 0): THREE.Vector3[] {
  const dirs: THREE.Vector3[] = [];
  const targets: ShotTargets = {
    raycast(_o, dir) {
      dirs.push(dir.clone());
      return null;
    },
    applyHit: () => null,
  };
  let seed = 0;
  const seq = [0.25, 1.0, 0.75, 1.0];
  const random = (): number => seq[seed++ % seq.length]!;
  fireShot(WEAPON_HITS.pistol, new THREE.Vector3(0, 1.7, 0), new THREE.Vector3(0, 0, -1), aimBlend, EMPTY_WORLD, targets, random, 'player', spreadRad);
  return dirs;
}

test('fireShot uses explicit spreadRad override when provided', () => {
  const view = new THREE.Vector3(0, 0, -1);

  const [zeroDir] = captureRays(0, 0);
  assert.ok(zeroDir!.angleTo(view) < 1e-9, 'explicit 0 spread fires dead-center even at aimBlend 0');

  const [wideDir] = captureRays(0.08, 1);
  assert.ok(Math.abs(wideDir!.angleTo(view) - 0.08) < 1e-4, 'explicit wide spread overrides aimBlend 1');
});

test('fireShot preserves default aimBlend interpolation when spreadRad is omitted', () => {
  const view = new THREE.Vector3(0, 0, -1);

  const [hipDir] = captureRays(undefined, 0);
  assert.ok(Math.abs(hipDir!.angleTo(view) - WEAPON_HITS.pistol.hip) < 1e-4);

  const [aimDir] = captureRays(undefined, 1);
  assert.ok(Math.abs(aimDir!.angleTo(view) - WEAPON_HITS.pistol.aim) < 1e-4);
});

test('shot intensity and spray reach grow from distant grazing hits up to close heavy blasts', () => {
  const graze = computeShotIntensity({ totalDamage: 4.5, totalCore: 10, pellets: 1, minDistance: 12 });
  const pistol = computeShotIntensity({ totalDamage: 18, totalCore: 18, pellets: 1, minDistance: 3 });
  const shotgunClose = computeShotIntensity({ totalDamage: 72, totalCore: 160, pellets: 8, minDistance: 1.4, killed: true });
  assert.ok(graze < pistol && pistol < shotgunClose, `${graze} < ${pistol} < ${shotgunClose}`);
  assert.ok(sprayReachForIntensity(graze) >= SPRAY_REACH_MIN - 1e-6);
  assert.ok(sprayReachForIntensity(shotgunClose) <= SPRAY_REACH_MAX + 1e-6);
  assert.ok(sprayReachForIntensity(shotgunClose) > 3.5, 'heavy close shotgun blast reaches well past 3 m');
});

/** Build a corridor test room around -Z: side walls, back wall at -`wallAt`, floor at y = 0, ceiling at y = 2.8. */
function sprayCorridorShot(
  bodyAt: number,
  wallAt: number,
  opts: { by?: string; tag?: string; acoustic?: 'glass'; weapon?: 'pistol' | 'shotgun'; ceiling?: boolean; floor?: boolean } = {},
): ReturnType<typeof fireShot> {
  const world = new CollisionWorld();
  world.add(
    { min: [-5, 0, -wallAt - 0.2], max: [5, 3, -wallAt], ...(opts.acoustic ? { acoustic: opts.acoustic } : {}) },
    opts.tag ?? 'room:R1',
  );
  if (opts.floor) world.add({ min: [-5, -0.2, -20], max: [5, 0, 5] }, 'room:R1');
  if (opts.ceiling) world.add({ min: [-5, 2.8, -20], max: [5, 3.1, 5] }, 'room:R1');
  const humanoid = {} as BodyHit['humanoid'];
  const spec = WEAPON_HITS[opts.weapon ?? 'shotgun'];
  const targets: ShotTargets = {
    raycast: (o, dir, max) => (bodyAt <= max ? { humanoid, joint: 'spine', region: 'torso', distance: bodyAt, point: o.clone().addScaledVector(dir, bodyAt) } : null),
    applyHit: () => null,
  };
  return fireShot(spec, new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0, -1), 1, world, targets, () => 0.5, opts.by ?? 'player', 0, () => 0);
}

test('heavy shotgun hit reaches walls 3 m behind and sprays both wall and floor, while walls beyond max reach stay clean', () => {
  // Body at z = -1.5, wall at z = -4.5 (3 m gap behind the body).
  const hit = sprayCorridorShot(1.5, 4.5, { weapon: 'shotgun', floor: true, ceiling: true });
  const wallSprays = hit.sprays.filter((s) => Math.abs(s.normal.y) < 0.5);
  const floorSprays = hit.sprays.filter((s) => s.normal.y > 0.5);
  assert.ok(wallSprays.length > 0, 'reaches wall 3 m behind heavy shotgun blast');
  assert.ok(floorSprays.length > 0, 'casts directional floor splatter behind the body');
  assert.deepEqual(wallSprays[0]!.normal.toArray(), [0, 0, 1], 'facing back toward shooter');

  // Light distant pistol hit (body at 11 m, wall 3.2 m further at 14.2 m) does not reach 3.2 m.
  const farLight = sprayCorridorShot(11, 14.2, { weapon: 'pistol' });
  assert.equal(farLight.sprays.filter((s) => Math.abs(s.normal.y) < 0.5).length, 0);

  // Wall 6 m behind any shot (past SPRAY_REACH_MAX = 4.5 m) gets zero wall spray.
  const tooFar = sprayCorridorShot(1.5, 7.5, { weapon: 'shotgun' });
  assert.equal(tooFar.sprays.filter((s) => Math.abs(s.normal.y) < 0.5).length, 0);
});

test('only the player sprays surfaces', () => {
  assert.equal(sprayCorridorShot(2, 3.5, { floor: true }).sprays.length > 0, true);
  assert.equal(sprayCorridorShot(2, 3.5, { by: 'giles', floor: true }).sprays.length, 0);
  assert.equal(sprayCorridorShot(2, 3.5, { by: 'enemy', floor: true }).sprays.length, 0);
});

test('headBurst and limbSever project across walls, floors, and ceilings within reach', () => {
  const world = new CollisionWorld();
  world.add({ min: [-2, -0.2, -4], max: [2, 0, 4] }, 'room:R1'); // floor
  world.add({ min: [-2, 2.7, -4], max: [2, 3.0, 4] }, 'room:R1'); // ceiling (1.1 m above head)
  world.add({ min: [-1.8, 0, -4], max: [-1.5, 3, 4] }, 'room:R1'); // left wall
  world.add({ min: [1.5, 0, -4], max: [1.8, 3, 4] }, 'room:R1'); // right wall
  world.add({ min: [-2, 0, -3.5], max: [2, 3, -3.2] }, 'room:R1'); // back wall

  const burst = projectBloodSpray({
    origin: new THREE.Vector3(0, 1.65, 0),
    dir: new THREE.Vector3(0, 0.1, -1).normalize(),
    intensity: 1.3,
    mode: 'headBurst',
    world,
    floorY: () => 0,
    random: () => 0.4,
  });
  assert.ok(burst.some((s) => Math.abs(s.normal.y) < 0.5), 'sprays corridor walls');
  assert.ok(burst.some((s) => s.normal.y > 0.5), 'sprays floor');
  assert.ok(burst.some((s) => s.normal.y < -0.5), 'sprays ceiling above the bursting head');
});

test('sprayableSurface accepts walls, level floors and ceilings while rejecting doors, glass, railings and counters on all faces', () => {
  const wallN = new THREE.Vector3(0, 0, 1);
  const floorN = new THREE.Vector3(0, 1, 0);
  const ceilN = new THREE.Vector3(0, -1, 0);

  assert.equal(sprayable({ min: [0, 0, 0], max: [1, 3, 1] }), true, 'wall-height solid');
  assert.equal(sprayable({ min: [0, 0, 0], max: [0.05, 1.1, 4] }), false, 'railing vertical face');

  // Doors and glass are rejected on every face.
  assert.equal(sprayCorridorShot(2, 3, { tag: 'door:D_R09_R10' }).sprays.length, 0, 'closed door');
  assert.equal(sprayCorridorShot(2, 3, { acoustic: 'glass' }).sprays.length, 0, 'glass partition');

  // Level floor slab and ceiling slab are eligible.
  assert.equal(sprayableSurface({ min: [-4, -0.2, -4], max: [4, 0, 4] }, floorN, 0), true, 'level floor');
  assert.equal(sprayableSurface({ min: [-4, 2.7, -4], max: [4, 3.0, 4] }, ceilN, 0), true, 'level ceiling');

  // Low railing / counter (< 2 m tall, sitting on floor y = 0) is rejected on its sides, top, AND underside.
  const counter = { min: [0, 0, 0] as const, max: [1, 0.95, 2] as const };
  assert.equal(sprayableSurface(counter, wallN, 0), false, 'counter side');
  assert.equal(sprayableSurface(counter, floorN, 0), false, 'counter top');
  assert.equal(sprayableSurface(counter, ceilN, 0), false, 'counter underside');
});

test('the entered face of a box gives the normal, against the ray', () => {
  const box = { min: [0, 0, 0] as const, max: [1, 2, 3] as const };
  const cases: Array<[THREE.Vector3, THREE.Vector3, number[]]> = [
    [new THREE.Vector3(0, 1, 1), new THREE.Vector3(1, 0, 0.2).normalize(), [-1, 0, 0]],
    [new THREE.Vector3(1, 1, 1), new THREE.Vector3(-1, 0.1, 0).normalize(), [1, 0, 0]],
    [new THREE.Vector3(0.5, 0, 1), new THREE.Vector3(0.1, 1, 0).normalize(), [0, -1, 0]],
    [new THREE.Vector3(0.5, 2, 1), new THREE.Vector3(0, -1, 0.3).normalize(), [0, 1, 0]],
    [new THREE.Vector3(0.5, 1, 0), new THREE.Vector3(0.3, 0, 1).normalize(), [0, 0, -1]],
    [new THREE.Vector3(0.5, 1, 3), new THREE.Vector3(0.3, -0.2, -1).normalize(), [0, 0, 1]],
  ];
  for (const [p, d, n] of cases) assert.deepEqual(entryNormal(box, p, d).toArray().map((v) => v + 0), n, `${p.toArray()} along ${d.toArray().map((v) => v.toFixed(2))}`);
});

test('one discharge reports the actual pane or frame and incoming normal', () => {
  const world = new CollisionWorld();
  world.add({ min: [-1, 0, -2], max: [1, 2, -1.9], impact: 'glass' });
  world.add({ min: [-0.1, 0, -1.9], max: [0.1, 2, -1.7], impact: 'metal' });
  for (const [x, kind] of [[0.1, 'metal'], [0.11, 'glass']] as const) {
    const shot = fireShot(WEAPON_HITS.shotgun, new THREE.Vector3(x, 1, 0), new THREE.Vector3(0, 0, -1),
      1, world, { raycast: () => null, applyHit: () => null }, () => 0, 'player', 0);
    assert.equal(shot.face?.material, kind);
    assert.equal(shot.face.normal.z, 1);
  }
});
