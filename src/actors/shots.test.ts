import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { entryNormal, fireShot, SPRAY_REACH, sprayable, WEAPON_HITS, type ShotTargets } from './shots.ts';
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

// Wall spray (spec blood-decals, gore-wall-spray D5-D7): a player's body hit sprays the wall face close behind it.

/** A body `bodyAt` m down the view (-Z from the origin), and a 0.2 m thick wall whose face is at z = -`wallAt`. */
function sprayShot(bodyAt: number, wallAt: number, opts: { by?: string; tag?: string; acoustic?: 'glass'; view?: THREE.Vector3; floor?: boolean } = {}): ReturnType<typeof fireShot> {
  const world = new CollisionWorld();
  if (opts.floor) world.add({ min: [-5, -0.2, -20], max: [5, 0, 5] }, 'room:R1');
  else world.add({ min: [-5, 0, -wallAt - 0.2], max: [5, 3, -wallAt], ...(opts.acoustic ? { acoustic: opts.acoustic } : {}) }, opts.tag ?? 'room:R1');
  const humanoid = {} as BodyHit['humanoid'];
  const targets: ShotTargets = {
    raycast: (o, dir, max) => (bodyAt <= max ? { humanoid, joint: 'spine', region: 'torso', distance: bodyAt, point: o.clone().addScaledVector(dir, bodyAt) } : null),
    applyHit: () => null,
  };
  const view = opts.view ?? new THREE.Vector3(0, 0, -1);
  return fireShot(WEAPON_HITS.shotgun, new THREE.Vector3(0, 1.5, 0), view, 1, world, targets, () => 0.5, opts.by ?? 'player', 0);
}

test('a player hit sprays the wall face up to 2 m behind the body, facing the shooter, and not one further', () => {
  const near = sprayShot(3, 4.5);
  assert.equal(near.sprays.length, WEAPON_HITS.shotgun.pellets, 'one spray per pellet that hit');
  const s = near.sprays[0]!;
  assert.ok(Math.abs(s.point.z + 4.5) < 1e-6, 'on the wall face');
  assert.ok(Math.abs(s.gap - 1.5) < 1e-6);
  assert.deepEqual(s.normal.toArray(), [0, 0, 1], 'facing back toward the shooter');
  assert.equal(sprayShot(3, 3 + SPRAY_REACH).sprays.length, WEAPON_HITS.shotgun.pellets, 'exactly at the reach');
  assert.equal(sprayShot(3, 3 + SPRAY_REACH + 0.05).sprays.length, 0, 'past the reach');
  assert.equal(sprayShot(3, 6).sprays.length, 0, '3 m behind');
});

test('only the player sprays walls', () => {
  assert.equal(sprayShot(3, 4).sprays.length > 0, true);
  assert.equal(sprayShot(3, 4, { by: 'giles' }).sprays.length, 0);
});

test('no spray on a door, a glass pane, a railing or the floor', () => {
  assert.equal(sprayShot(3, 4, { tag: 'door:D_R09_R10' }).sprays.length, 0, 'a door');
  assert.equal(sprayShot(3, 4, { acoustic: 'glass' }).sprays.length, 0, 'glass');
  const down = new THREE.Vector3(0, -1, -0.6).normalize();
  assert.equal(sprayShot(1.2, 0, { floor: true, view: down }).sprays.length, 0, 'the floor behind a body shot from above');
  assert.equal(sprayable({ min: [0, 0, 0], max: [1, 3, 1] }), true, 'a wall-height box with no tag counts as a wall');
  assert.equal(sprayable({ min: [0, 0, 0], max: [0.05, 1.1, 4] }), false, 'a railing: its collision box is not its visible shape');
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
