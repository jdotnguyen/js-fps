import { test } from 'node:test';
import assert from 'node:assert/strict';
import { director, run, stubTarget } from '../../../ai/enemyTestKit.ts';
import { squadEnemySource } from '../../../ai/squadEnemies.ts';
import { ZombieVoices } from '../../../audio/zombieVoices.ts';
import { DARK_NEAR_M, DARK_WAIT_EVERY_S, DARK_WAIT_FIRST_S, DarkRisen, type DarkBeam, type DarkP3, type DarkRisenAt, type DarkView } from './darkRisen.ts';

// openspec ep03-left-outside D8 revised: the risen stand still in the dark Exchange until lit, near or kept waiting.

const DT = 1 / 30;
const open = (): boolean => false;
const toward = (from: DarkP3, to: DarkP3): DarkBeam => {
  const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  return { origin: from, dir: { x: (to.x - from.x) / d, y: (to.y - from.y) / d, z: (to.z - from.z) / d } };
};
const feet = (x: number, z: number): DarkP3 => ({ x, y: 0, z });
const chest = (x: number, z: number): DarkP3 => ({ x, y: 1.3, z });
/** Three standing in a row west of the player, 6 m off, 3 m apart. */
const ROW: DarkRisenAt[] = [
  { id: 'a', feet: feet(-6, -3) },
  { id: 'b', feet: feet(-6, 0) },
  { id: 'c', feet: feet(-6, 3) },
];
const EYE: DarkP3 = { x: 0, y: 1.6, z: 0 };

function view(over: Partial<DarkView> = {}): DarkView {
  return { player: feet(0, 0), entered: false, beams: { player: null, giles: null }, blocked: open, ...over };
}
function standing(): DarkRisen {
  const d = new DarkRisen();
  d.stand(ROW.map((r) => r.id));
  return d;
}
/** Run `seconds`; every start, with the time it came. */
function play(d: DarkRisen, seconds: number, v: DarkView | ((t: number) => DarkView), risen: readonly DarkRisenAt[] = ROW): Array<{ id: string; why: string; t: number }> {
  const out: Array<{ id: string; why: string; t: number }> = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) for (const s of d.update(DT, risen, typeof v === 'function' ? v(t) : v)) out.push({ ...s, t });
  return out;
}

test('the player’s beam on one starts it within a moment, and the others in the dark stay', () => {
  const d = standing();
  const starts = play(d, 1, view({ beams: { player: toward(EYE, chest(-6, 0)), giles: null } }));
  assert.deepEqual(starts.map((s) => [s.id, s.why]), [['b', 'lit']]);
  assert.ok(starts[0]!.t < 0.35, `after ${starts[0]!.t.toFixed(2)} s`);
  assert.deepEqual(d.standing, ['a', 'c']);
});

test('a beam that only passes over one does not start it, but one that keeps coming back does', () => {
  const d = standing();
  const on = view({ beams: { player: toward(EYE, chest(-6, 0)), giles: null } });
  const off = view({ beams: { player: toward(EYE, chest(6, 0)), giles: null } });
  // A tenth of a second on it, a second away, again and again: never enough at once, and it drains between.
  assert.deepEqual(play(d, 6, (t) => (t % 1.1 < 0.1 ? on : off)), []);
  // A tenth on, a tenth off: it adds up.
  assert.equal(play(d, 2, (t) => (t % 0.2 < 0.1 ? on : off))[0]?.id, 'b');
});

test('Giles’s light counts only from near, in its middle, and once it has rested there', () => {
  const door: DarkP3 = { x: 2, y: 1.4, z: 0 };
  // From the hall door down the room: 'b' is 8 m off, past the part of his light that counts.
  assert.deepEqual(play(standing(), 4, view({ beams: { player: null, giles: toward(door, chest(-6, 0)) } })), []);
  // Close by, its middle on 'b': the neighbours 3 m either side, 31° off its middle, stay.
  const near: DarkP3 = { x: -1, y: 1.4, z: 0 };
  const lit = play(standing(), 4, view({ beams: { player: null, giles: toward(near, chest(-6, 0)) } }));
  assert.deepEqual(lit.map((s) => s.id), ['b']);
  assert.ok(lit[0]!.t > 1.3 && lit[0]!.t < 1.7, `after ${lit[0]!.t.toFixed(2)} s`);
  // Swept across as he walks (half a second on each): none.
  assert.deepEqual(play(standing(), 6, (t) => view({ beams: { player: null, giles: toward(near, chest(-6, ((t % 1.5) / 0.5 - 1) * 2)) } })), []);
});

test('a light through a wall finds nobody', () => {
  const d = standing();
  assert.deepEqual(play(d, 2, view({ beams: { player: toward(EYE, chest(-6, 0)), giles: null }, blocked: () => true })), []);
});

test('coming within about 3 m starts one at once, and only one on his own floor', () => {
  const d = standing();
  const close = DARK_NEAR_M - 0.1;
  assert.deepEqual(play(d, DT, view({ player: feet(-6 + close, 3) })).map((s) => [s.id, s.why]), [['c', 'near']]);
  assert.deepEqual(play(d, 1, view({ player: feet(-6 + DARK_NEAR_M + 0.4, 0) })), [], 'a little further off, nothing');
  assert.deepEqual(play(d, 1, view({ player: { x: -6, y: 4, z: -3 } })), [], 'on the floor above, nothing');
});

test('kept waiting, they come one at a time from a few seconds after he came in, the nearest first', () => {
  const d = standing();
  const risen = [...ROW, { id: 'far', feet: feet(-12, 0) }];
  d.stand(['far']);
  assert.deepEqual(play(d, 20, view(), risen), [], 'nobody while he stays out');
  const starts = play(d, 20, view({ entered: true, player: feet(-1, 2) }), risen);
  assert.deepEqual(starts.map((s) => [s.id, s.why]), [['c', 'waited'], ['b', 'waited'], ['a', 'waited'], ['far', 'waited']]);
  assert.ok(Math.abs(starts[0]!.t - DARK_WAIT_FIRST_S) < 0.05, `first after ${starts[0]!.t.toFixed(2)} s`);
  for (let i = 1; i < starts.length; i++) assert.ok(Math.abs(starts[i]!.t - starts[i - 1]!.t - DARK_WAIT_EVERY_S) < 0.05);
});

test('any start puts the next wait back; a shot one starts at once; the power starts the rest', () => {
  const d = standing();
  const lit = view({ entered: true, beams: { player: toward(EYE, chest(-6, -3)), giles: null } });
  const first = play(d, DARK_WAIT_FIRST_S - 0.5, lit);
  assert.deepEqual(first.map((s) => s.id), ['a']);
  assert.deepEqual(play(d, 0.4, view({ entered: true })), [], 'not yet');
  d.hit('c');
  assert.deepEqual(play(d, DT, view({ entered: true })).map((s) => [s.id, s.why]), [['c', 'hit']]);
  assert.deepEqual(d.startAll(), ['b']);
  assert.deepEqual(play(d, 30, view({ entered: true })), []);
  d.stand(['a']);
  d.reset();
  assert.deepEqual(d.standing, []);
});

test('in the game, the lit one comes at him while the unlit stand where they were', () => {
  const { dir } = director();
  const player = stubTarget('player', [0, 0, 0], { grabbable: false });
  player.light = false;
  dir.addTarget(player);
  dir.setSpawns(ROW.map((r) => ({ id: r.id, group: r.id, pos: [r.feet.x, 0, r.feet.z] as const, kind: 'floor', active: false, variant: 'shambler' as const, start: 'rise' as const, pose: 'corpseProne' })));
  for (const r of ROW) assert.ok(dir.spawnGroup(r.id, { pos: r.feet, yaw: 0, hold: { x: 0, y: 0, z: 0 } }));
  run(dir, 0.2);
  const at = (id: string) => dir.list.find((e) => e.group === id)!.position.clone();
  const stood = new Map(ROW.map((r) => [r.id, at(r.id)]));
  assert.equal(dir.list.length, 3);
  for (const e of dir.list) assert.ok(e.body.state === 'alive', 'up on its feet, not rising');

  const d = standing();
  const beam = toward(EYE, chest(-6, 0));
  run(dir, 4, undefined, () => {
    const risen = ROW.filter((r) => d.isStill(r.id)).map((r) => ({ id: r.id, feet: at(r.id) }));
    for (const s of d.update(1 / 60, risen, view({ beams: { player: beam, giles: null } }))) dir.holdGroup(s.id, null);
  });
  assert.ok(at('b').distanceTo(stood.get('b')!) > 1.5, `the lit one came ${at('b').distanceTo(stood.get('b')!).toFixed(2)} m`);
  for (const id of ['a', 'c']) assert.ok(at(id).distanceTo(stood.get(id)!) < 0.2, `${id} stayed (${at(id).distanceTo(stood.get(id)!).toFixed(2)} m)`);
  assert.equal(player.hits.length, 0, 'no blow from those standing');

  // Those still standing make no sound of their own and are nobody's target; the one let go is both.
  assert.deepEqual(squadEnemySource(dir).list().map((e) => e.id), ['b']);
  const groans: unknown[] = [];
  const voices = new ZombieVoices({ play: (c) => void groans.push(c), rng: () => 0.5 });
  for (let i = 0; i < 600; i++) voices.update(0.05, dir.list.filter((e) => e.group !== 'b'), { x: 0, y: 0, z: 0 });
  assert.equal(groans.length, 0, 'no idle groan from the still');
  for (let i = 0; i < 600; i++) voices.update(0.05, dir.list, { x: 0, y: 0, z: 0 });
  assert.ok(groans.length > 0, 'the one let go groans');
});
