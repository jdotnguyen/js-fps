import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadWithoutTextures } from '../castModelTestKit.ts';
import { Stalker } from '../../render/fx/stalker.ts';
import { compileLimit, limitUse, swingTwist } from './limits.ts';
import { STALKER_DEF, STALKER_POSES } from './stalker.ts';

// openspec rig-stalker, spec creature-motion: HybridGait prowl, explosive tripod bound, corner banking, coil, and frantic sweep.

const MODEL = new URL('../../../public/assets/models/infected/rusher.glb', import.meta.url);

async function makeStalker(): Promise<Stalker> {
  return new Stalker(await loadWithoutTextures(MODEL));
}

test('onCue fires coil, bound, sweep, and two armSwing cues during frantic_sweep', async () => {
  const s = await makeStalker();
  const cues: string[] = [];
  s.onCue = (cue) => cues.push(cue);

  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.coil(new THREE.Vector3(0, 1, 4));
  s.gait.bound([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 3)], 4.0);
  s.gait.sweep(s.acts);

  const dt = 1 / 60;
  for (let i = 0; i < 120 && s.gait.active; i++) s.update(dt);

  assert.deepEqual(cues, ['coil', 'bound', 'sweep', 'armSwing', 'armSwing']);
});

// openspec stalker-motion-and-kills, spec creature-motion: living stand, search, head snap.

test('a search only walks legs its reach check allows', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  // A wall along x = 0.3: only stops on the -X side are reachable.
  s.gait.search(new THREE.Vector3(0, 0, 0), 2.5, 6, { canReach: (_from, to) => to.x < 0.3 });
  for (let i = 0; i < 600 && s.gait.active; i++) {
    s.update(1 / 60);
    assert.ok(s.root.position.x < 0.35, `crossed the wall at x=${s.root.position.x.toFixed(2)}`);
  }
});

test('onCue reports snap on a head snap and search when a search starts', async () => {
  const s = await makeStalker();
  const cues: Array<{ cue: string; at: THREE.Vector3 }> = [];
  s.onCue = (cue, at) => cues.push({ cue, at: at.clone() });
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  s.gait.snap(new THREE.Vector3(2, 1.5, 2));
  s.gait.search(new THREE.Vector3(0, 0, 1), 2, 2);
  for (let i = 0; i < 60; i++) s.update(1 / 60);
  assert.deepEqual(cues.map((c) => c.cue), ['snap', 'search']);
  assert.ok(cues.every((c) => c.at.y > 1), 'cues carry the head position');
});
test('every Stalker pose loads with each joint inside its limits', () => {
  const st = { twist: 0, su: 0, sv: 0 };
  const bad: string[] = [];
  for (const [name, pose] of Object.entries(STALKER_POSES.poses)) {
    for (const [joint, r] of Object.entries(pose.joints)) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(r[0]), THREE.MathUtils.degToRad(r[1]), THREE.MathUtils.degToRad(r[2]), 'XYZ'));
      const lim = compileLimit(STALKER_DEF.limits[joint]!);
      swingTwist(q, lim, st);
      const use = limitUse(st, lim);
      if (use.twist > 1.002 || use.swing > 1.002) bad.push(`${name} ${joint}`);
    }
  }
  assert.deepEqual(bad, []);
  for (const seq of ['strike', 'pin', 'drag', 'haul', 'shoulder_charge']) assert.ok(STALKER_POSES.sequences?.[seq], `sequence ${seq}`);
});

test('onCue reports charge on launch, lunge as the lunge starts and strike once when the blow lands', async () => {
  const s = await makeStalker();
  const cues: string[] = [];
  s.onCue = (cue) => cues.push(cue);
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  s.gait.charge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 3)], 4.5);
  for (let i = 0; i < 20; i++) s.update(1 / 60);
  s.gait.lunge(s.root.position.clone().add(new THREE.Vector3(0, 1.1, 2)));
  for (let i = 0; i < 120 && s.gait.active; i++) s.update(1 / 60);
  assert.deepEqual(cues, ['charge', 'lunge', 'strike']);
});

// openspec stalker-weight-and-clearance task 3.1 (D3): the headroom crouch.
const DECK = { z0: 6, z1: 10, underside: 1.94 };
const underDeck = (_x: number, z: number): number => (z >= DECK.z0 && z <= DECK.z1 ? DECK.underside : Infinity);

test('charging under a 1.94 m deck: it slows to a crouch before the edge, keeps every bone below the deck, and rises past it', async () => {
  const s = await makeStalker();
  s.gait.headroom = underDeck;
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.gait.charge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 16)], 4.5);
  const bones: THREE.Bone[] = [];
  s.root.traverse((o) => { if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone); });
  assert.ok(bones.length >= s.rig.joints.length, 'every bone of the skeleton');
  const dt = 1 / 60;
  const p = new THREE.Vector3();
  let crouched = false;
  let fastest = 0;
  let underFastest = 0;
  for (let i = 0; i < 60 * 14 && s.gait.active; i++) {
    s.update(dt);
    fastest = Math.max(fastest, s.gait.speed);
    crouched ||= s.gait.crouching;
    for (const bone of bones) {
      bone.getWorldPosition(p);
      if (p.z >= DECK.z0 - 0.05 && p.z <= DECK.z1 + 0.05) {
        assert.ok(p.y < DECK.underside, `${bone.name} at ${p.y.toFixed(2)} m reaches into the deck (root z ${s.root.position.z.toFixed(2)})`);
      }
    }
    if (s.root.position.z >= DECK.z0 && s.root.position.z <= DECK.z1) underFastest = Math.max(underFastest, s.gait.speed);
  }
  assert.ok(crouched, 'it crouched');
  assert.ok(fastest > 4, `it charged on open floor (${fastest.toFixed(2)} m/s)`);
  assert.ok(underFastest <= 0.95, `no faster than a prowl under the deck (${underFastest.toFixed(2)} m/s)`);
  assert.ok(!s.gait.crouching, 'it rose once past the deck');
  assert.ok(Math.abs(s.root.position.z - 16) < 0.1, 'and reached the end of its path');
  s.rig.update(1);
  let top = 0;
  for (const bone of bones) top = Math.max(top, bone.getWorldPosition(p).y);
  assert.ok(top > 1.95, `standing upright again (${top.toFixed(2)} m)`);
});

test('with clear headroom every gait moves exactly as it does without a headroom probe', async () => {
  const run = async (probe: boolean, mode: 'prowl' | 'bound' | 'charge') => {
    const s = await makeStalker();
    if (probe) s.gait.headroom = () => Infinity;
    s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
    s.gait[mode]([new THREE.Vector3(0, 0, 0), new THREE.Vector3(2, 0, 5), new THREE.Vector3(2, 0, 9)]);
    const out: number[] = [];
    const head = new THREE.Vector3();
    for (let i = 0; i < 240 && s.gait.active; i++) {
      s.update(1 / 60);
      s.rig.joint('Bone_SM_Head_17').bone.getWorldPosition(head);
      out.push(s.root.position.x, s.root.position.y, s.root.position.z, s.root.rotation.y, head.y);
    }
    return out;
  };
  for (const mode of ['prowl', 'bound', 'charge'] as const) {
    assert.deepEqual(await run(true, mode), await run(false, mode), `${mode} unchanged`);
  }
});

// ep03-stairwell-overhaul D5: the stairwell Stalker charges up real flights, its feet on the treads, never gliding flat.
const RISE = 0.2;
const TREAD = 0.48;
/** A flight of 10 steps climbing +Z from z = 0, y = 0; flat floor before it and a landing at 2 m after it. */
const treadAt = (_x: number, z: number): number => (z <= 0 ? 0 : z >= 10 * TREAD ? 10 * RISE : (Math.floor(z / TREAD) + 1) * RISE);

test('a charge with followFloor climbs a flight: the root rides the slope and every foot lands on a tread', async () => {
  const s = await makeStalker();
  const touch: THREE.Vector3[] = [];
  s.onFootfall = (_side, _kind, at) => touch.push(at.clone());
  s.gait.placeAt(new THREE.Vector3(0, 0, -2), 0);
  s.update(0);
  const path = [new THREE.Vector3(0, 0, -2), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 2, 4.8), new THREE.Vector3(0, 2, 7)];
  s.gait.charge(path, 4.5, { followFloor: (x, z) => treadAt(x, z) });
  let topY = 0;
  for (let i = 0; i < 60 * 6 && s.gait.active; i++) {
    s.update(1 / 60);
    topY = Math.max(topY, s.root.position.y);
    if (s.gait.pathDistance > 2.5 && s.gait.pathDistance < 6.5) {
      // On the flight the root is near the slope's height there, never left on the floor it started on.
      const slopeY = THREE.MathUtils.clamp(((s.root.position.z - 0) / 4.8) * 2, 0, 2);
      assert.ok(Math.abs(s.root.position.y - slopeY) < 0.4, `root ${s.root.position.y.toFixed(2)} m against the slope ${slopeY.toFixed(2)} m`);
    }
  }
  assert.ok(topY >= 1.9, `it climbed to the landing (${topY.toFixed(2)} m)`);
  const onFlight = touch.filter((p) => p.z > 0.1 && p.z < 10 * TREAD - 0.1);
  assert.ok(onFlight.length >= 3, `it stepped on the flight (${onFlight.length} footfalls)`);
  for (const p of onFlight) assert.ok(Math.abs(p.y - treadAt(p.x, p.z)) < 1e-6, `a foot at z ${p.z.toFixed(2)} landed at ${p.y.toFixed(2)} m, the tread is at ${treadAt(p.x, p.z).toFixed(2)} m`);
});

test('setPathSpeed changes a running charge\'s pace without starting its path over', async () => {
  const s = await makeStalker();
  s.gait.placeAt(new THREE.Vector3(0, 0, 0), 0);
  s.update(0);
  s.gait.charge([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 40)], 3.5, { snapFacing: true });
  for (let i = 0; i < 90; i++) s.update(1 / 60);
  const at = s.gait.pathDistance;
  assert.ok(at > 2, 'under way');
  s.gait.setPathSpeed(6.5);
  for (let i = 0; i < 90; i++) s.update(1 / 60);
  assert.ok(s.gait.pathDistance > at, 'the same path, further along');
  assert.ok(s.gait.speed > 5.5, `faster (${s.gait.speed.toFixed(2)} m/s)`);
});
