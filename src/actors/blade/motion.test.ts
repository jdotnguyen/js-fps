import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Humanoid } from '../humanoid.ts';
import { creatureBody, stepBody } from './bladeTestKit.ts';

/** rig-necromorph task 5.3 (design D6): the creature never moves like a person (spec "It never moves like a person"). */

interface AnimView {
  mocapW: number;
  amp: number;
  idleLife: number;
  creature: unknown;
}
const anim = (h: Humanoid): AnimView => (h as unknown as { animator: AnimView }).animator;

/** Over `frames`, the largest captured-motion weight and human gait amplitude seen. */
function watch(h: Humanoid, frames: number, opts: { speed?: number } = {}): { mocap: number; gait: number; life: number } {
  let mocap = 0;
  let gait = 0;
  let life = 0;
  stepBody(h, frames, {
    ...opts,
    near: true,
    each: () => {
      const a = anim(h);
      mocap = Math.max(mocap, a.mocapW);
      gait = Math.max(gait, a.amp);
      life = Math.max(life, a.idleLife);
    },
  });
  return { mocap, gait, life };
}

for (const look of ['lab_creature', 'flood_elite'] as const) {
  test(`${look}: standing, no captured motion, no human gait and no human idle life`, async () => {
    const h = await creatureBody(look);
    assert.ok(anim(h).creature, 'it has its own motion');
    assert.deepEqual(watch(h, 120), { mocap: 0, gait: 0, life: 0 });
  });

  test(`${look}: walked by a script, no captured motion and no human walk cycle`, async () => {
    const h = await creatureBody(look);
    const seen = watch(h, 120, { speed: 1.2 });
    assert.equal(seen.mocap, 0);
    assert.equal(seen.gait, 0, 'the human gait never runs');
  });
}

test('getting up, no captured motion and no human gait', async () => {
  const h = await creatureBody('lab_creature');
  h.playDead('getUp_0');
  h.getUp();
  const seen = watch(h, 120);
  assert.equal(seen.mocap, 0);
  assert.equal(seen.gait, 0);
});

test('at rest its own idle keeps it alive: it breathes and its head moves', async () => {
  const h = await creatureBody('lab_creature');
  const chest = h.group.getObjectByName('chest')!;
  const head = h.group.getObjectByName('head')!;
  const chestQ: THREE.Quaternion[] = [];
  const headQ: THREE.Quaternion[] = [];
  stepBody(h, 300, { each: () => (chestQ.push(chest.quaternion.clone()), headQ.push(head.quaternion.clone())) });
  const spread = (qs: THREE.Quaternion[]): number => Math.max(...qs.map((q) => q.angleTo(qs[0]!)));
  assert.ok(THREE.MathUtils.radToDeg(spread(chestQ)) > 2, 'the chest moves with its breathing');
  assert.ok(THREE.MathUtils.radToDeg(spread(headQ)) > 8, 'the head snaps to new angles');
});

// ---------------------------------------------------------------------------------------------------------------------
// blade-creature-aggression task 3.2 (design D5; blade-creature "The hunter is never still", "A hit makes the hunter
// wilder", "The hunter stutters and stops hard"): the R06 hunter's motion style.

const STYLE = (await import('../../ai/enemyTestKit.ts')).TABLE.bladeHunter.hunt!.style;
const { BladeMotion } = await import('./motion.ts');
const { JOINTS } = await import('../skeleton.ts');
const { footing } = await import('./gait.test.ts');

const LEG = { hipY: 0.93, thigh: 0.445, shin: 0.44, ankle: 0.172 };
const TWITCHY = ['head', 'neck', 'shoulder_L', 'shoulder_R', 'upperArm_L', 'upperArm_R', 'foreArm_L', 'foreArm_R', 'chest'] as const;

/**
 * Run two motions from one seed, with and without the style, at `speed` m/s for `frames`; per frame, the largest difference
 * (degrees, any axis) the style makes on each twitching joint. `each` runs before every frame with both motions.
 */
function styleDiffs(seed: string, speed: number, frames: number, each?: (f: number, styled: InstanceType<typeof BladeMotion>) => void): number[][] {
  const plain = new BladeMotion(seed, LEG, 1.04);
  const styled = new BladeMotion(seed, LEG, 1.04);
  styled.style = STYLE;
  const a = new Map<string, number[]>();
  const b = new Map<string, number[]>();
  const into = (m: Map<string, number[]>) => (j: string, x: number, y: number, z: number): void => {
    const v = m.get(j) ?? [0, 0, 0];
    v[0]! += x;
    v[1]! += y;
    v[2]! += z;
    m.set(j, v);
  };
  const out: number[][] = [];
  for (let f = 0; f < frames; f++) {
    each?.(f, styled);
    a.clear();
    b.clear();
    const input = { dt: 1 / 60, time: f / 60, speed, gaitRate: 1, baseX: () => 0, pelvisY: -0.08, turnRate: 0, moved: { x: 0, z: -speed / 60, yaw: 0 }, charge: STYLE.bladeRaise };
    plain.update(into(a), input);
    styled.update(into(b), input);
    out.push(TWITCHY.map((j) => {
      const p = a.get(j) ?? [0, 0, 0];
      const q = b.get(j) ?? [0, 0, 0];
      return Math.max(...[0, 1, 2].map((k) => Math.abs(q[k]! - p[k]!)));
    }));
  }
  return out;
}

/** Twitches: times any joint's difference from the style rises through `deg` degrees. */
function twitches(diffs: number[][], deg: number, from = 0, to = diffs.length): number {
  let n = 0;
  for (let f = Math.max(1, from); f < to; f++) diffs[f]!.forEach((d, j) => (n += d >= deg && diffs[f - 1]![j]! < deg ? 1 : 0));
  return n;
}

test('hunting style: a 4 m run at 4 m/s shows at least two twitches of 10 degrees or more', () => {
  for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
    const d = styleDiffs(seed, 4, 60);
    assert.ok(twitches(d, 10) >= 2, `seed ${seed}: ${twitches(d, 10)} twitches`);
  }
});

test('hunting style: a hit makes it twitch more often for about 1.5 s', () => {
  let before = 0;
  let after = 0;
  let late = 0;
  for (let s = 0; s < 12; s++) {
    // Baseline over frames 60-120, hit at 120, then 120-180 (boosted) and 240-300 (faded).
    const d = styleDiffs(`hit-${s}`, 1.35, 300, (f, m) => f === 120 && m.onHit());
    before += twitches(d, 6, 60, 120);
    after += twitches(d, 6, 120, 180);
    late += twitches(d, 6, 240, 300);
  }
  assert.ok(after > before * 1.3, `twitches a second: ${before / 12} before the hit, ${after / 12} after`);
  assert.ok(late < after, `faded after 2 s: ${late / 12}`);
});

test('hunting style: without it, the motion takes no hit boost and no hitch', () => {
  const m = new BladeMotion('plain', LEG, 1);
  m.onHit();
  m.hitch();
  assert.equal(m.huntBoost, 0);
  assert.equal(m.style, null);
});

test('hunting style: a stop from 4 m/s settles within 0.35 s with both feet down', () => {
  for (const seed of ['a', 'b', 'c']) {
    const m = new BladeMotion(seed, LEG, 1.04);
    m.style = STYLE;
    const add = (): void => {};
    let settledAt = -1;
    for (let f = 0; f < 180; f++) {
      const speed = f < 90 ? 4 : 0;
      const o = m.update(add, { dt: 1 / 60, time: f / 60, speed, gaitRate: 1, baseX: () => 0, pelvisY: -0.08, turnRate: 0, moved: { x: 0, z: -speed / 60, yaw: 0 } });
      const down = o.contacts[0] === 1 && o.contacts[1] === 1;
      if (f >= 90 && down && settledAt < 0) settledAt = f;
      if (f >= 90 && !down) settledAt = -1;
    }
    assert.ok(settledAt >= 0 && (settledAt - 90) / 60 <= 0.35 + 1e-6, `seed ${seed}: settled ${((settledAt - 90) / 60).toFixed(2)} s after the stop`);
  }
});

test('hunting style on the body: no joint turns 30 degrees in a frame, and planted feet hold at 4 m/s', async () => {
  const h = await creatureBody('lab_creature');
  h.setHuntStyle(STYLE);
  assert.equal(h.huntStyle, STYLE);
  const bones = JOINTS.map((j) => h.group.getObjectByName(j.name)!);
  const prev = bones.map((b) => b.quaternion.clone());
  let worst = 0;
  let worstJoint = '';
  let frame = 0;
  const check = (): void => {
    frame++;
    bones.forEach((b, i) => {
      const d = THREE.MathUtils.radToDeg(b.quaternion.angleTo(prev[i]!));
      if (frame > 2 && d > worst) {
        worst = d;
        worstJoint = JOINTS[i]!.name;
      }
      prev[i]!.copy(b.quaternion);
    });
  };
  const f = footing(h, 4, 240, { each: () => {
    check();
    if (frame % 40 === 0) (h as unknown as { animator: { creature: { onHit(): void; hitch(): void } } }).animator.creature.onHit();
    if (frame % 25 === 0) h.huntHitch();
  } });
  assert.ok(f.slide < 0.1, `a planted foot slid ${(f.slide * 100).toFixed(1)} cm`);
  assert.ok(f.low > -0.03, `a foot sank ${(-f.low * 100).toFixed(1)} cm`);
  stepBody(h, 90, { near: true, each: check });
  assert.ok(worst <= 30, `${worstJoint} turned ${worst.toFixed(1)} degrees in one frame`);
});

// blade-creature-aggression task 3.3: only the hunter variant sets the style; the R09/R10 creature and the rest never do.
test('hunting style is off on the flood_elite and lab_creature bodies unless set', async () => {
  for (const look of ['flood_elite', 'lab_creature']) {
    const h = await creatureBody(look);
    assert.equal(h.huntStyle, null, `${look} moves without the hunting style`);
  }
});

// blade-creature-aggression task 3.5 (design D6; blade-creature "Out of the vent it lands on its knees"): the vent landing.
test('the vent landing: knees down first, standing within 1.0 s, no skin under the floor', async () => {
  const { lowestPoint } = await import('./bladeTestKit.ts');
  const h = await creatureBody('lab_creature');
  h.setHuntStyle(STYLE);
  h.playDead('blade_drop_fall');
  stepBody(h, 20, { near: true });
  h.getUp('blade_vent_land');
  const p = new THREE.Vector3();
  let low = Infinity;
  let stood = -1;
  let knees: [number, number] = [9, 9];
  for (let f = 1; f <= 90; f++) {
    stepBody(h, 1, { near: true });
    low = Math.min(low, lowestPoint(h));
    // The end of the first step (knees: blend 0.08 s, hold 0.2 s).
    if (f === 17) knees = [h.jointWorld('shin_L', p).y, h.jointWorld('shin_R', p).y];
    if (stood < 0 && h.state === 'alive') stood = f / 60;
  }
  assert.ok(stood > 0 && stood <= 1.0, `standing ${stood.toFixed(2)} s after landing`);
  assert.ok(low > -0.03, `skin ${(-low * 100).toFixed(1)} cm under the floor`);
  assert.ok(knees[0] < 0.12 && knees[1] < 0.12, `knees at ${knees.map((k) => (k * 100).toFixed(0)).join(' and ')} cm`);
});

test('a plain get-up keeps its old pace: the creature unfolds off the floor over more than 1.5 s', async () => {
  const h = await creatureBody('lab_creature');
  h.playDead('corpseProne');
  stepBody(h, 20, { near: true });
  h.getUp();
  let stood = -1;
  for (let f = 1; f <= 300 && stood < 0; f++) {
    stepBody(h, 1, { near: true });
    if (h.state === 'alive') stood = f / 60;
  }
  assert.ok(stood > 1.5, `stood in ${stood.toFixed(2)} s`);
});
