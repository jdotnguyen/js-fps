import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { PLAYER_BODY_TUNING, PlayerBody, TURN_IN_PLACE_DONE, legFacing, limitLag, turnInPlace, type PlayerBodyView } from './playerBody.ts';
import { ctx } from '../ai/enemyTestKit.ts';

// first-person-body spec, openspec player-body-in-game D1, D2.

const DEG = Math.PI / 180;
const DT = 1 / 60;
const T = PLAYER_BODY_TUNING;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Velocity at `angle` from the view at `yaw` (positive: to the left, as yaw turns). */
const vel = (yaw: number, angle: number, speed = 3): { vx: number; vz: number } => ({
  vx: -Math.sin(yaw + angle) * speed,
  vz: -Math.cos(yaw + angle) * speed,
});

test('the legs turn toward the movement, but never more than 70° from the view', () => {
  for (const yaw of [0, 1.2, -2.8]) {
    const fwd = vel(yaw, 0);
    assert.ok(Math.abs(wrap(legFacing(yaw, fwd.vx, fwd.vz, T) - yaw)) < 1e-9, 'walking forward faces the view');
    const diag = vel(yaw, 40 * DEG);
    assert.ok(Math.abs(wrap(legFacing(yaw, diag.vx, diag.vz, T) - yaw) - 40 * DEG) < 1e-9, 'a diagonal is followed');
    const right = vel(yaw, -90 * DEG);
    assert.ok(Math.abs(wrap(legFacing(yaw, right.vx, right.vz, T) - yaw) + 70 * DEG) < 1e-9, 'strafing right clamps at 70°');
    const left = vel(yaw, 100 * DEG);
    assert.ok(Math.abs(wrap(legFacing(yaw, left.vx, left.vz, T) - yaw) - 70 * DEG) < 1e-9, 'strafing left clamps at 70°');
  }
});

test('moving more than 110° from the view backpedals: the legs face the reversed direction', () => {
  const yaw = 0.5;
  const back = vel(yaw, 180 * DEG);
  assert.ok(Math.abs(wrap(legFacing(yaw, back.vx, back.vz, T) - yaw)) < 1e-9, 'straight back faces the view');
  const backRight = vel(yaw, -130 * DEG);
  assert.ok(Math.abs(wrap(legFacing(yaw, backRight.vx, backRight.vz, T) - yaw) - 50 * DEG) < 1e-9, '130° back-right faces 50° left of the view');
  const notYet = vel(yaw, 105 * DEG);
  assert.ok(Math.abs(wrap(legFacing(yaw, notYet.vx, notYet.vz, T) - yaw) - 70 * DEG) < 1e-9, 'at 105° it still walks forward, clamped');
});

test('standing still, the body turns in place only past 55°, and stops within 3° of the view', () => {
  let heading = 0;
  let turning = false;
  // The view at 50° past the body: it stays put.
  for (let i = 0; i < 120; i++) {
    const r = turnInPlace(50 * DEG - heading, turning, DT, T);
    heading += r.step;
    turning = r.turning;
  }
  assert.equal(heading, 0, 'no turn at 50°');
  // At 60° it catches up, then stops.
  const yaw = 60 * DEG;
  let steps = 0;
  for (; steps < 600; steps++) {
    const r = turnInPlace(yaw - heading, turning, DT, T);
    heading += r.step;
    turning = r.turning;
    if (!turning) break;
  }
  assert.ok(steps > 1 && steps < 600, `the turn finished (${steps} steps)`);
  const lag = Math.abs(wrap(yaw - heading));
  assert.ok(lag < TURN_IN_PLACE_DONE, `stopped ${lag / DEG}° from the view`);
  assert.ok(wrap(yaw - heading) >= 0, 'did not overshoot');
  assert.equal(turnInPlace(yaw - heading, false, DT, T).step, 0, 'once stopped it stays stopped');
});

test('the view is never more than 85° past the body', () => {
  for (const [yaw, heading] of [[0, 2], [3, -3], [-1, 1], [0.2, 0.1]] as const) {
    const h = limitLag(yaw, heading, T.maxLag);
    assert.ok(Math.abs(wrap(yaw - h)) <= T.maxLag + 1e-9, `yaw ${yaw}, heading ${heading}`);
  }
  assert.equal(limitLag(0.2, 0.1, T.maxLag), 0.1, 'a body within the limit is left alone');
});

function view(over: Partial<PlayerBodyView> = {}): PlayerBodyView {
  return { x: 2, y: 0, z: -1, vx: 0, vz: 0, grounded: true, yaw: 0.4, firstPerson: true, armsHidden: false, shown: true, ...over };
}

test('after an update, the neck bone is neckBack behind the eye along the view, whatever the clip does with the torso', () => {
  const body = new PlayerBody({ seed: 'player-body-test', outfit: 'security', height: 1.85 }, ctx());
  const yaw = 0.4;
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const neck = new THREE.Vector3();
  let leaned = 0;
  // Jog forward, the feet moving with the velocity.
  let x = 2;
  let z = -1;
  for (let i = 0; i < 90; i++) {
    const v = vel(yaw, 0, 3.2);
    x += v.vx * DT;
    z += v.vz * DT;
    body.update(DT, view({ x, z, yaw, ...v }));
    leaned = Math.max(leaned, Math.abs(body.neckAhead + T.neckBack));
    body.group.updateMatrixWorld(true);
    body.humanoid.jointWorld('neck', neck);
    const ahead = (neck.x - x) * fwd.x + (neck.z - z) * fwd.z;
    const side = (neck.x - x) * -fwd.z + (neck.z - z) * fwd.x;
    assert.ok(Math.abs(ahead + T.neckBack) < 1e-6, `frame ${i}: neck ${ahead} m ahead of the eye`);
    assert.ok(Math.abs(side) < 1e-6, `frame ${i}: neck ${side} m to the side`);
  }
  assert.ok(leaned > 0.01, `the jog moved the neck off its mark before the anchor (${leaned} m), so the anchor did the work`);
  body.dispose();
});

test('first person collapses the head and neck, and suppresses both arms when requested', () => {
  const body = new PlayerBody({ seed: 'player-body-test', outfit: 'security', height: 1.85 }, ctx());
  const scale = (j: 'head' | 'neck' | 'upperArm_L' | 'upperArm_R'): number => body.humanoid.bones[j].scale.x;
  body.update(DT, view());
  assert.ok(scale('head') < 1e-3 && scale('neck') < 1e-3, 'head and neck hidden');
  assert.equal(scale('upperArm_L'), 1, 'arms drawn with no viewmodel arms');
  body.update(DT, view({ armsHidden: true }));
  assert.ok(scale('upperArm_L') < 1e-3 && scale('upperArm_R') < 1e-3, 'arms hidden under the viewmodel');
  body.update(DT, view({ armsHidden: false }));
  assert.equal(scale('upperArm_R'), 1, 'ordinary unarmed play resumes');
  body.update(DT, view({ firstPerson: false, armsHidden: true }));
  assert.equal(scale('head'), 1, 'the fly camera shows the head');
  assert.equal(scale('upperArm_L'), 1, 'and the arms');
  body.dispose();
});

test('a seated restore keeps both arms suppressed through the first standing frame', () => {
  const body = new PlayerBody({ seed: 'player-body-test', outfit: 'security', height: 1.85 }, ctx());
  body.update(0, view({ seated: true, armsHidden: true }));
  assert.ok(body.humanoid.poseIs('sit_idle'));
  for (const dt of [0, DT]) {
    body.update(dt, view({ armsHidden: true }));
    assert.ok(body.humanoid.poseIs('idle'));
    assert.ok(body.humanoid.bones.upperArm_L.scale.x < 1e-3);
    assert.ok(body.humanoid.bones.upperArm_R.scale.x < 1e-3);
  }
  body.dispose();
});

test('the body casts no shadow and follows `shown`', () => {
  const body = new PlayerBody({ seed: 'player-body-test', outfit: 'security', height: 1.85 }, ctx());
  body.update(DT, view());
  let casters = 0;
  body.group.traverse((o) => {
    if (o.castShadow) casters++;
  });
  assert.equal(casters, 0);
  assert.equal(body.group.visible, true);
  body.update(DT, view({ shown: false }));
  assert.equal(body.group.visible, false);
  body.dispose();
});

test('a frozen scene leaves the body as it is, but a body never placed is put at the feet even then', () => {
  const body = new PlayerBody({ seed: 'player-body-test', outfit: 'security', height: 1.85 }, ctx());
  // The session starts frozen (a tutorial card up on the first frame): the body must not stand at the world origin.
  body.update(0, view({ x: 30, z: 20, yaw: 1 }));
  assert.ok(Math.abs(body.group.position.x - 30) < 0.3 && Math.abs(body.group.position.z - 20) < 0.3, `placed at ${body.group.position.toArray()}`);
  const at = body.group.position.clone();
  // Frozen again, the feet a little further on: nothing moves, but `shown` is followed.
  body.update(0, view({ x: 30.5, z: 20, yaw: 1, shown: false }));
  assert.ok(body.group.position.equals(at), 'not moved while frozen');
  assert.equal(body.group.visible, false);
  body.dispose();
});

test('a spawn or load far from the last feet puts the body there at once, facing the view', () => {
  const body = new PlayerBody({ seed: 'player-body-test', outfit: 'security', height: 1.85 }, ctx());
  body.update(DT, view({ yaw: 0 }));
  body.update(DT, view({ x: 40, z: 12, yaw: 2 }));
  assert.ok(Math.abs(body.group.position.x - 40) < 0.3 && Math.abs(body.group.position.z - 12) < 0.3);
  assert.ok(Math.abs(wrap(body.humanoid.heading - 2)) < 1e-6);
  body.dispose();
});
