/** Jay's crouch: a toggle that lowers the eye, slows him to a creep and marks his footsteps as crouched (soft, unheard). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { BoxColliders, type Aabb } from './motor.ts';
import { PLAYER_TUNING, Player, type PlayerDeps } from './player.ts';

const DT = 1 / 60;
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Aabb => ({ min: [x0, y0, z0], max: [x1, y1, z1] });

function rig(extra: Aabb[] = []) {
  const pressed = new Set<string>();
  const held = new Set<string>();
  const input = {
    consumeLook: () => ({ x: 0, y: 0 }),
    isDown: (a: string) => held.has(a),
    wasPressed: (a: string) => pressed.delete(a),
    axis: (_neg: string, pos: string) => (pos === 'moveForward' && held.has('moveForward') ? 1 : 0),
  };
  const events = new EventBus();
  const camera = new THREE.PerspectiveCamera();
  const deps = {
    camera,
    input,
    events,
    settings: () => ({ reducedMotion: false, mouseSensitivity: 1, invertY: false, fov: 75 }),
    flashlight: { on: false, toggle: () => undefined },
    interactions: { update: () => null },
    difficulty: () => ({ grabMashCount: 6 }),
    world: {
      colliders: new BoxColliders([box(-5, -0.3, -40, 5, 0, 5), ...extra]),
      surfaceAt: () => 'metal',
    },
  } as unknown as PlayerDeps;
  const p = new Player(deps);
  p.placeAtEye(new THREE.Vector3(0, PLAYER_TUNING.eyeHeight, 0), 0);
  const steps: Array<{ crouch?: boolean; sprint: boolean }> = [];
  events.on('player:footstep', (e) => steps.push(e));
  const run = (frames: number): void => {
    for (let i = 0; i < frames; i++) {
      p.update(DT);
      p.applyCamera(DT);
    }
  };
  return { p, camera, pressed, held, steps, run };
}

test('a seated view leaves the saved eye standing and releases independently of a dialogue lock', () => {
  const { p, camera, run } = rig();
  const stand = p.control.push({ seated: true });
  const finish = p.control.push({ move: 'locked' });
  run(1);
  assert.ok(camera.position.y < PLAYER_TUNING.eyeHeight);
  assert.ok(camera.position.y > PLAYER_TUNING.crouchEyeHeight);
  assert.equal(p.crouching, false);
  assert.equal(p.standingEye().y, PLAYER_TUNING.eyeHeight);
  stand();
  run(60);
  assert.equal(camera.position.y, PLAYER_TUNING.eyeHeight);
  assert.equal(p.control.state.move, 'locked');
  finish();
});

test('crouch toggles: a lower eye, a creep, and soft crouched footsteps; press again to stand', () => {
  const { p, camera, pressed, held, steps, run } = rig();
  pressed.add('crouch');
  run(60);
  assert.equal(p.crouching, true);
  assert.ok(Math.abs(camera.position.y - PLAYER_TUNING.crouchEyeHeight) < 0.03, `eye at ${camera.position.y.toFixed(2)} m`);

  held.add('moveForward');
  run(60);
  const z0 = p.body.z;
  run(120);
  const speed = (z0 - p.body.z) / 2;
  assert.ok(Math.abs(speed - PLAYER_TUNING.crouchSpeed) < 0.05, `creeps at ${speed.toFixed(2)} m/s`);
  assert.ok(steps.length > 0 && steps.every((s) => s.crouch === true && !s.sprint), 'every step is crouched');

  // Sprint can't be held while crouched; pressing it stands him up and runs.
  held.add('sprint');
  run(10);
  assert.equal(p.crouching, true, 'holding sprint alone keeps him crouched');
  assert.equal(p.sprinting, false);
  pressed.add('sprint');
  run(30);
  assert.equal(p.crouching, false, 'pressing sprint stands him up');
  assert.equal(p.sprinting, true);
  held.delete('sprint');

  steps.length = 0;
  run(90);
  assert.ok(steps.length > 0 && steps.every((s) => s.crouch === undefined), 'standing steps are not crouched');
  assert.ok(Math.abs(camera.position.y - p.body.y - PLAYER_TUNING.eyeHeight) < 0.06, 'eye back up');

  // Jump while crouched stands him up instead of jumping.
  pressed.add('crouch');
  run(5);
  assert.equal(p.crouching, true);
  pressed.add('jump');
  run(2);
  assert.equal(p.crouching, false);
  assert.ok(p.body.grounded, 'no jump from a crouch');
});

test('crouched, the body is short enough to pass under a 1.3 m beam; standing waits until he is clear of it', () => {
  // A beam across the way, its underside 1.3 m up, from z -2 to -4.
  const { p, pressed, held, run } = rig([box(-5, 1.3, -4, 5, 1.6, -2)]);
  held.add('moveForward');
  run(90);
  assert.ok(p.body.z > -2, `standing, the beam stops him (z ${p.body.z.toFixed(2)})`);

  pressed.add('crouch');
  run(5);
  assert.equal(p.crouching, true);
  // Under the beam, ask to stand: he stays down while it is overhead.
  for (let i = 0; i < 300 && p.body.z > -3; i++) run(1);
  assert.ok(p.body.z <= -3, `crouched, he gets under it (z ${p.body.z.toFixed(2)})`);
  held.delete('moveForward');
  run(10);
  pressed.add('crouch');
  run(30);
  assert.equal(p.crouching, true, 'no room to stand under the beam');
  assert.ok(p.body.y < 0.01, 'and he is not pushed up into it');
  // Creep on out: he stands as soon as his head is clear.
  held.add('moveForward');
  for (let i = 0; i < 300 && p.crouching; i++) run(1);
  assert.equal(p.crouching, false, 'stands once clear');
  assert.ok(p.body.z < -4 + 0.2, `only past the beam (z ${p.body.z.toFixed(2)})`);
});

test('the body under the camera is hidden from the moment he crouches until the eye is back at full height', () => {
  const { p, pressed, run } = rig();
  assert.equal(p.atFullHeight, true);
  pressed.add('crouch');
  run(1);
  assert.equal(p.atFullHeight, false, 'hidden at once');
  run(60);
  pressed.add('crouch');
  run(1);
  assert.equal(p.crouching, false);
  assert.equal(p.atFullHeight, false, 'still hidden on the way up');
  let frames = 1;
  for (; frames < 120 && !p.atFullHeight; frames++) run(1);
  assert.equal(p.atFullHeight, true, 'shown again at full height');
  assert.ok(frames / 60 < 0.8, `the stand-up takes ${(frames / 60).toFixed(2)} s`);
  assert.equal(p.standingEye().y - p.eyePosition().y, 0);
});

test('a save made while crouched stores the standing eye, so a load stands him on the floor', () => {
  const { p, pressed, run } = rig();
  pressed.add('crouch');
  run(60);
  const saved = p.standingEye();
  assert.ok(Math.abs(saved.y - PLAYER_TUNING.eyeHeight) < 1e-6);
  p.placeAtEye(saved, 0);
  assert.equal(p.crouching, false);
  assert.ok(Math.abs(p.body.y) < 1e-6, `on the floor (${p.body.y.toFixed(3)})`);
});
