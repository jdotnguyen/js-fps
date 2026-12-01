/** The eye nod (first-person-body spec "The eye nods in play", openspec player-body-in-game D3). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { CollisionWorld } from '../world/collision.ts';
import { Player, type PlayerDeps } from './player.ts';

const DEG = Math.PI / 180;
const NOD = 0.16;

function makePlayer(): { player: Player; camera: THREE.PerspectiveCamera; rays: THREE.Vector3[] } {
  const camera = new THREE.PerspectiveCamera();
  const rays: THREE.Vector3[] = [];
  const floor = new CollisionWorld();
  floor.add({ min: [-20, -0.2, -20], max: [20, 0, 20] }, 'static', 'metal');
  const deps = {
    camera,
    input: { consumeLook: () => ({ x: 0, y: 0 }), isDown: () => false, wasPressed: () => false, axis: () => 0 },
    events: new EventBus(),
    settings: () => ({ reducedMotion: false, mouseSensitivity: 1, invertY: false, fov: 75 }),
    flashlight: { on: false, toggle: () => undefined },
    interactions: {
      update: (_dt: number, origin: THREE.Vector3) => {
        rays.push(origin.clone());
        return null;
      },
    },
    difficulty: () => ({ grabMashCount: 6 }),
    world: { colliders: floor, surfaceAt: () => 'metal' },
  } as unknown as PlayerDeps;
  const player = new Player(deps);
  player.reset();
  player.placeAtEye(new THREE.Vector3(1, 1.7, 2), 0.7, 0);
  return { player, camera, rays };
}

/** The camera after `applyCamera` at pitch `pitch` with the given nod. */
function cameraAt(pitch: number, nod: number): THREE.Vector3 {
  const { player, camera } = makePlayer();
  player.eyeNod = nod;
  player.pitch = pitch;
  player.applyCamera(0);
  return camera.position.clone();
}

test('looking level, the nod leaves the camera where it is without a body', () => {
  assert.ok(cameraAt(0, NOD).distanceTo(cameraAt(0, 0)) < 1e-9);
  assert.ok(cameraAt(20 * DEG, NOD).distanceTo(cameraAt(20 * DEG, 0)) < 1e-9, 'looking up does not nod');
});

test('looking down by p, the camera sits 0.16·sin p forward and 0.16·(1 − cos p) lower', () => {
  const yaw = 0.7;
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  for (const p of [30 * DEG, 60 * DEG, 80 * DEG]) {
    const d = cameraAt(-p, NOD).sub(cameraAt(-p, 0));
    assert.ok(Math.abs(d.dot(fwd) - NOD * Math.sin(p)) < 1e-9, `forward at ${p / DEG}°`);
    assert.ok(Math.abs(d.y + NOD * (1 - Math.cos(p))) < 1e-9, `lower at ${p / DEG}°`);
    assert.ok(Math.abs(d.x * fwd.z - d.z * fwd.x) < 1e-9, `no sideways shift at ${p / DEG}°`);
  }
});

test('eyePosition ignores the nod; viewEye is the camera without bob', () => {
  const { player, camera } = makePlayer();
  const level = player.eyePosition();
  player.eyeNod = NOD;
  player.pitch = -60 * DEG;
  player.applyCamera(0);
  assert.ok(player.eyePosition().distanceTo(level) < 1e-9);
  assert.ok(player.viewEye().distanceTo(camera.position) < 1e-9);
});

test('saving and loading at 80° down puts the feet back where they were (placeAtEye round-trips)', () => {
  const { player } = makePlayer();
  player.eyeNod = NOD;
  player.pitch = -80 * DEG;
  player.applyCamera(0);
  const feet = { x: player.body.x, y: player.body.y, z: player.body.z };
  player.placeAtEye(player.eyePosition(), player.yaw, player.pitch);
  assert.ok(Math.abs(player.body.x - feet.x) < 1e-9 && Math.abs(player.body.y - feet.y) < 1e-9 && Math.abs(player.body.z - feet.z) < 1e-9);
});

test('the interaction ray starts at the nodded eye', () => {
  const { player, rays } = makePlayer();
  player.eyeNod = NOD;
  player.pitch = -60 * DEG;
  player.update(1 / 60);
  const origin = rays.at(-1);
  assert.ok(origin, 'the interaction ray ran');
  assert.ok(origin.distanceTo(player.viewEye()) < 1e-9);
  assert.ok(origin.distanceTo(player.eyePosition()) > 0.1, 'not the un-nodded eye');
});
