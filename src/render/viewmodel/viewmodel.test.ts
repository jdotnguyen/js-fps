import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Player } from '../../actors/player.ts';
import { EventBus } from '../../core/events.ts';
import type { Input } from '../../core/input.ts';
import { GlbWeapon } from './glbWeapons.ts';
import { CUES, Viewmodel, type WeaponCue } from './viewmodel.ts';
import type { WeaponId } from './rig.ts';

/**
 * The weapon viewmodels' behaviour (swap-viewmodels-to-just-models, spec `weapon-viewmodels`): the pistol's single reload at its
 * authored length, the shotgun's one-clip shot and pump and its shell-by-shell reload, with the sound cues on the clips'
 * own times. The rigs here are hand-made (one bone, the real clip lengths), so only the state machine is under test.
 */

const DT = 1 / 60;

function weapon(id: WeaponId, clips: Record<string, number>): GlbWeapon {
  const scene = new THREE.Group();
  const bone = new THREE.Object3D();
  bone.name = 'Base';
  scene.add(bone);
  const animations = Object.entries(clips).map(
    ([name, len]) => new THREE.AnimationClip(`Armature|${name}`, len, [new THREE.VectorKeyframeTrack('Base.position', [0, len], [0, 0, 0, 0, 0, 0])]),
  );
  return new GlbWeapon(id, { scene, animations }, { url: '', scale: 0.024, ref: [0, 0, 0], bone: 'Base', muzzle: [0, 0, 0], rearSight: [0, 0, 0], frontSight: [0, 0, 1] });
}

interface Rig {
  player: Player;
  vm: Viewmodel;
  models: Record<WeaponId, GlbWeapon>;
  events: EventBus;
  /** Seconds simulated since the rig was built. */
  now(): number;
  step(seconds: number): void;
  /** Press and release a key over two frames. */
  press(action: 'fire' | 'reload' | 'weapon1' | 'weapon2'): void;
  log: { t: number; what: string }[];
}

function rig(reducedMotion = false, show: { armed: boolean; visible: boolean } = { armed: true, visible: true }): Rig {
  const events = new EventBus();
  const down = new Set<string>();
  const input = { locked: true, isDown: (a: string) => down.has(a), consumeWheel: () => 0 } as unknown as Input;
  const player = { yaw: 0, pitch: 0, velocity: new THREE.Vector2(), sprinting: false, aimBlend: 0, addKick() {} } as unknown as Player;
  const models: Record<WeaponId, GlbWeapon> = {
    pistol: weapon('pistol', { Take: 0.33, Shoot: 0.33, Reload: 3.67, Hide: 0.47 }),
    shotgun: weapon('shotgun', { Take: 0.63, Shoot: 1.04, ReloadStart: 0.63, Reload: 0.71, ReloadEnd: 0.71, Hide: 0.63 }),
  };
  const vm = new Viewmodel({
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    input,
    player,
    events,
    models,
    enabled: () => true,
    visible: () => show.visible,
    armed: () => show.armed,
    reducedMotion: () => reducedMotion,
  });
  let t = 0;
  const log: Rig['log'] = [];
  events.on('weapon:fired', ({ weapon: w }) => log.push({ t, what: `fired ${w}` }));
  events.on('weapon:cue', ({ cue }) => log.push({ t, what: `cue ${cue}` }));
  events.on('weapon:shellInsert', () => log.push({ t, what: 'shell' }));
  events.on('weapon:reloadStart', ({ weapon: w }) => log.push({ t, what: `reloadStart ${w}` }));
  events.on('weapon:reloaded', ({ weapon: w }) => log.push({ t, what: `reloaded ${w}` }));
  const step = (seconds: number): void => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      t += DT;
      vm.update(DT);
    }
  };
  const r: Rig = {
    player,
    vm,
    models,
    events,
    now: () => t,
    step,
    press(action) {
      down.add(action);
      step(DT);
      down.delete(action);
      step(DT);
    },
    log,
  };
  step(1.5); // the first draw and the holster lifting
  log.length = 0;
  return r;
}

const times = (r: Rig, what: string): number[] => r.log.filter((e) => e.what === what).map((e) => e.t);

/** Aim focus for the current weapon (a copy: the getter reuses its object). */
const focus = (r: Rig): { weapon: WeaponId; amount: number } => ({ ...r.vm.aimFocus });

for (const id of ['pistol', 'shotgun'] as const) {
  test(`${id} focus follows an interrupted aim and clears while the weapon is hidden`, () => {
    const r = rig();
    if (id === 'shotgun') {
      r.press('weapon2');
      r.step(2);
    }
    r.player.aimBlend = 0.5;
    r.step(DT);
    const half = focus(r);
    assert.equal(half.weapon, id);
    assert.ok(half.amount > 0 && half.amount < 1);
    // Released halfway: the softness reverses smoothly instead of snapping.
    r.player.aimBlend = 0.25;
    r.step(DT);
    assert.ok(focus(r).amount > 0 && focus(r).amount < half.amount);
    r.player.aimBlend = 0;
    r.step(DT);
    assert.equal(focus(r).amount, 0);
    r.player.aimBlend = 1;
    r.step(DT);
    assert.equal(focus(r).amount, 1);
    r.vm.group.visible = false;
    assert.equal(focus(r).amount, 0);
  });
}

for (const [from, key, to] of [['pistol', 'weapon2', 'shotgun'], ['shotgun', 'weapon1', 'pistol']] as const) {
  test(`switching ${from} to ${to} while aimed hands the focus over through zero`, () => {
    const r = rig();
    if (from === 'shotgun') {
      r.press('weapon2');
      r.step(2);
    }
    r.player.aimBlend = 1;
    r.step(DT);
    assert.deepEqual(focus(r), { weapon: from, amount: 1 });
    r.press(key);
    const trace = [focus(r)];
    for (let i = 0; i < 2 / DT; i++) {
      r.step(DT);
      trace.push(focus(r));
    }
    const at = trace.findIndex((f) => f.weapon === to);
    assert.ok(at > 0, 'the switch happens');
    // Neither weapon shows much focus around the swap, so the old profile never lands on the new model.
    assert.ok(trace[at - 1]!.amount < 0.02 && trace[at]!.amount < 0.02, `${trace[at - 1]!.amount} then ${trace[at]!.amount}`);
    // The outgoing focus only clears as the weapon leaves; the incoming one only builds as it rises.
    for (let i = 1; i < at; i++) assert.ok(trace[i]!.amount <= trace[i - 1]!.amount + 1e-9);
    for (let i = at + 1; i < trace.length; i++) assert.ok(trace[i]!.amount >= trace[i - 1]!.amount - 1e-9);
    assert.deepEqual(trace.at(-1), { weapon: to, amount: 1 });
  });
}

test('the shotgun focus fades out while a reload takes the gun off the sights, and returns as it comes back', () => {
  const r = rig();
  r.press('weapon2');
  r.step(2);
  r.player.aimBlend = 1;
  fireShots(r, 1, 1);
  assert.equal(focus(r).amount, 1, 'a shot and the pump leave the focus alone');
  r.press('reload');
  r.step(0.6);
  assert.ok(r.vm.reloading);
  assert.equal(focus(r).amount, 0);
  r.step(3);
  assert.ok(!r.vm.reloading);
  assert.equal(focus(r).amount, 1);
});

/** Fire `n` shots, leaving the cooldown (and for the shotgun the pump) between them. */
function fireShots(r: Rig, n: number, gap: number): void {
  for (let i = 0; i < n; i++) {
    r.press('fire');
    r.step(gap);
  }
}

test('pistol: a part-full reload takes the authored 3.7 s, with its sounds on the magazine moves, and fills the magazine', () => {
  const r = rig();
  fireShots(r, 4, 0.3);
  assert.equal(r.vm.ammoOf('pistol').loaded, 8);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  r.step(4);
  const at = (what: string): number => (times(r, what)[0] ?? NaN) - t0;
  assert.ok(Math.abs(at('cue magOut') - CUES.pistol.magOut) < 0.06, `magOut ${at('cue magOut')}`);
  assert.ok(Math.abs(at('cue magIn') - CUES.pistol.magIn) < 0.06, `magIn ${at('cue magIn')}`);
  assert.ok(Math.abs(at('cue slide') - CUES.pistol.slide) < 0.06, `slide ${at('cue slide')}`);
  assert.ok(Math.abs(at('reloaded pistol') - 3.67) < 0.06, `reloaded at ${at('reloaded pistol')}`);
  assert.equal(r.vm.ammoOf('pistol').loaded, 12);
  assert.equal(times(r, 'cue slide').length, 1, 'one slide sound, not a second soft one');
});

test('given no time (a frozen scene, game-pause) a reload neither moves on nor sounds, then carries on', () => {
  const r = rig();
  fireShots(r, 4, 0.3);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  r.step(1);
  const heard = r.log.length;
  for (let i = 0; i < 600; i++) r.vm.update(0);
  assert.equal(r.log.length, heard, 'no cue while frozen');
  assert.equal(r.vm.reloading, true);
  assert.equal(r.vm.ammoOf('pistol').loaded, 8);
  r.step(3);
  assert.ok(Math.abs((times(r, 'reloaded pistol')[0] ?? NaN) - t0 - 3.67) < 0.06, 'after the same 3.67 s of play');
});

test('pistol: an empty magazine reloads with the same animation at the same speed', () => {
  const r = rig();
  fireShots(r, 12, 0.3);
  assert.equal(r.vm.ammoOf('pistol').loaded, 0);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  r.step(4);
  assert.ok(Math.abs((times(r, 'reloaded pistol')[0] ?? NaN) - t0 - 3.67) < 0.06);
  assert.equal(r.vm.ammoOf('pistol').loaded, 12);
});

test('pistol: no shot during the reload, and switching away cancels it without adding rounds', () => {
  const r = rig();
  fireShots(r, 4, 0.3);
  r.log.length = 0;
  r.press('reload');
  r.step(1);
  r.press('fire');
  assert.deepEqual(times(r, 'fired pistol'), [], 'the trigger does nothing mid-reload');
  r.press('weapon2');
  r.step(3);
  assert.equal(r.vm.ammoOf('pistol').loaded, 8, 'no rounds added');
  assert.deepEqual(times(r, 'reloaded pistol'), [], 'the reload never finished');
  assert.equal(r.vm.weapon, 'shotgun');
});

function toShotgun(r: Rig): void {
  r.press('weapon2');
  r.step(2);
  assert.equal(r.vm.weapon, 'shotgun');
  r.log.length = 0;
}

test('shotgun: a shot is one motion, the pump sound and hull come 0.58 s in, and the next shot waits for the pump to be home', () => {
  const r = rig();
  toShotgun(r);
  const t0 = r.now();
  r.press('fire');
  r.step(0.5);
  r.press('fire');
  assert.equal(times(r, 'fired shotgun').length, 1, 'too soon for a second shot');
  r.step(0.5);
  const pump = (times(r, 'cue pump')[0] ?? NaN) - t0;
  assert.ok(Math.abs(pump - CUES.shotgun.pump) < 0.06, `pump cue at ${pump}`);
  assert.equal(times(r, 'cue pump').length, 1);
  r.press('fire');
  assert.equal(times(r, 'fired shotgun').length, 2, 'ready again by 0.85 s');
});

test('shotgun: a reload is an opening, one loading motion per shell, then a closing motion that racks the pump', () => {
  const r = rig();
  toShotgun(r);
  fireShots(r, 3, 0.95);
  assert.equal(r.vm.ammoOf('shotgun').loaded, 3);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  r.step(4);
  const shells = times(r, 'shell').map((t) => +(t - t0).toFixed(2));
  assert.equal(shells.length, 3, 'three shells go in');
  assert.ok(Math.abs(shells[0]! - (0.63 + CUES.shotgun.shell)) < 0.06, `first shell at ${shells[0]}`);
  assert.ok(Math.abs(shells[1]! - shells[0]! - 0.71) < 0.06, 'one shell per 0.71 s motion');
  const pump = (times(r, 'cue pump')[0] ?? NaN) - t0;
  assert.ok(Math.abs(pump - (0.63 + 3 * 0.71 + CUES.shotgun.pumpEnd)) < 0.08, `closing rack at ${pump}`);
  assert.ok(Math.abs((times(r, 'reloaded shotgun')[0] ?? NaN) - t0 - (0.63 + 3 * 0.71 + 0.71)) < 0.08);
  assert.equal(r.vm.ammoOf('shotgun').loaded, 6);
});

test('shotgun: firing mid-reload ends it at once with the shells already loaded kept', () => {
  const r = rig();
  toShotgun(r);
  fireShots(r, 3, 0.95);
  r.log.length = 0;
  r.press('reload');
  r.step(0.63 + CUES.shotgun.shell + 0.1);
  assert.equal(times(r, 'shell').length, 1);
  assert.equal(r.vm.ammoOf('shotgun').loaded, 4);
  r.press('fire');
  assert.equal(times(r, 'fired shotgun').length, 1, 'the shot is fired');
  assert.equal(times(r, 'reloaded shotgun').length, 1, 'and the reload ended');
  assert.equal(r.vm.ammoOf('shotgun').loaded, 3, 'one loaded, one fired: the other shells stay');
  r.step(3);
  assert.equal(times(r, 'shell').length, 1, 'no more shells go in');
});

test('shotgun: with no shell loaded yet, firing mid-reload does nothing', () => {
  const r = rig();
  toShotgun(r);
  fireShots(r, 6, 0.95);
  assert.equal(r.vm.ammoOf('shotgun').loaded, 0);
  r.log.length = 0;
  r.press('reload');
  r.step(0.2);
  r.press('fire');
  assert.deepEqual(times(r, 'fired shotgun'), []);
  r.step(1);
  assert.ok(times(r, 'shell').length >= 1, 'the reload carries on');
});

const cuesIn = (r: Rig): `cue ${WeaponCue}`[] => r.log.filter((e) => e.what.startsWith('cue ')).map((e) => e.what as `cue ${WeaponCue}`);
/** From pressing the pistol's key with the shotgun out to its slide sound: Hide, Take, then the rack up to the cue. */
const PISTOL_RACK_AT = 0.63 + 0.33 + (CUES.pistol.slide - CUES.pistol.rackFrom);

test('the draw racks the shotgun pump, and the pistol draw ends in a slide rack with one sound', () => {
  const r = rig();
  r.press('weapon2');
  r.step(2);
  assert.deepEqual(cuesIn(r), ['cue pump'], 'the shotgun racks as it comes up');
  r.log.length = 0;
  const loaded = r.vm.ammoOf('pistol').loaded;
  const t0 = r.now();
  r.press('weapon1');
  r.step(1.1);
  assert.equal(r.models.pistol.clip, 'Reload', 'the rack is the end of the reload motion');
  assert.equal(r.vm.reloading, false, 'but it is not a reload');
  r.step(2);
  assert.deepEqual(cuesIn(r), ['cue slide']);
  assert.ok(Math.abs((times(r, 'cue slide')[0] ?? NaN) - t0 - PISTOL_RACK_AT) < 0.08, `slide at ${(times(r, 'cue slide')[0] ?? NaN) - t0}`);
  assert.equal(r.models.pistol.clip, 'Rest', 'then it settles');
  assert.deepEqual(times(r, 'reloaded pistol'), []);
  assert.equal(r.vm.ammoOf('pistol').loaded, loaded);
});

test('pistol: a shot cuts the draw rack short, without its sound', () => {
  const r = rig();
  toShotgun(r);
  r.press('weapon1');
  r.step(0.63 + 0.33 + 0.2);
  r.press('fire');
  assert.equal(times(r, 'fired pistol').length, 1, 'the rack does not hold the trigger');
  r.step(2);
  assert.deepEqual(cuesIn(r), []);
  assert.equal(r.models.pistol.clip, 'Rest');
});

test('the rest pose breathes: the weapon is never perfectly still, and the drift is small', () => {
  const r = rig();
  const root = r.models.pistol.root;
  const seen = new Set<string>();
  let maxY = -Infinity;
  let minY = Infinity;
  for (let i = 0; i < 300; i++) {
    r.step(DT);
    seen.add(root.position.y.toFixed(6));
    maxY = Math.max(maxY, root.position.y);
    minY = Math.min(minY, root.position.y);
  }
  assert.ok(seen.size > 20, 'the position keeps changing over 5 s');
  assert.ok(maxY - minY < 0.0045, `a few millimetres at most, not ${((maxY - minY) * 1000).toFixed(1)} mm`);
});

test('with reduced motion the weapon does not breathe', () => {
  const r = rig(true);
  const root = r.models.pistol.root;
  const first = root.position.toArray();
  const rot = root.rotation.toArray();
  r.step(5);
  assert.deepEqual(root.position.toArray(), first);
  assert.deepEqual(root.rotation.toArray(), rot);
});

/** The held weapon's pose beside an untouched one stepped alongside it: how far a knock has moved it. */
function offRest(a: Rig, b: Rig): { x: number; move: number; turn: number } {
  const p = a.models.pistol.root;
  const q = b.models.pistol.root;
  const turn = Math.hypot(p.rotation.x - q.rotation.x, p.rotation.y - q.rotation.y, p.rotation.z - q.rotation.z);
  return { x: p.position.x - q.position.x, move: p.position.distanceTo(q.position), turn };
}

test('a hit knocks the weapon towards the blow and it is back within 0.4 s (player-hit-feedback)', () => {
  for (const side of ['L', 'R'] as const) {
    const hit = rig();
    const calm = rig();
    hit.vm.knock({ side, dir: { x: 0, y: 0 } }, 1);
    hit.step(0.06);
    calm.step(0.06);
    const peak = offRest(hit, calm);
    assert.ok(Math.sign(peak.x) === (side === 'L' ? -1 : 1) && Math.abs(peak.x) > 0.015, `${side}: ${peak.x} m`);
    assert.ok(peak.turn > 0.05, `turned ${peak.turn} rad`);
    hit.step(0.34);
    calm.step(0.34);
    const settled = offRest(hit, calm);
    assert.ok(settled.move < 0.002 && settled.turn < 0.008, `still ${settled.move} m, ${settled.turn} rad`);
  }
});

test('a shot fired during a knock still fires, and reduced motion knocks at most a third as far', () => {
  const r = rig();
  r.vm.knock({ side: null, dir: { x: 0, y: 0 } }, 1);
  r.press('fire');
  assert.equal(times(r, 'fired pistol').length, 1);

  const peak = (reduced: boolean): number => {
    const hit = rig(reduced);
    const calm = rig(reduced);
    hit.vm.knock({ side: 'L', dir: { x: 0, y: 0 } }, 1);
    hit.step(0.06);
    calm.step(0.06);
    return offRest(hit, calm).move;
  };
  assert.ok(peak(true) <= peak(false) / 3 + 1e-6);
});

test('setHeldProp("power_cell") raises the glowing battery from below into view, lowers the weapon, suppresses fire, and restores on clear', () => {
  const r = rig();
  const heldGroup = r.vm.group.getObjectByName('viewmodel_held_prop')!;
  assert.ok(heldGroup, 'held prop group exists in viewmodel');
  assert.equal(heldGroup.visible, false, 'hidden initially');
  assert.equal(r.vm.heldProp, null);

  const restWeaponY = r.models.pistol.root.position.y;
  r.vm.setHeldProp('power_cell');
  assert.equal(r.vm.heldProp, 'power_cell');
  r.step(0.05);
  const risingY = heldGroup.position.y;
  assert.equal(heldGroup.visible, true, 'becomes visible as it rises');
  r.step(0.4);
  assert.ok(heldGroup.position.y > risingY + 0.2, `battery rises from bottom (${risingY.toFixed(2)} -> ${heldGroup.position.y.toFixed(2)})`);
  assert.ok(heldGroup.position.y > -0.4 && heldGroup.position.y < -0.26, 'settles in lower-mid first-person view');
  assert.ok(r.models.pistol.root.position.y < restWeaponY - 0.12, 'equipped weapon lowers out of view while carrying cell');

  // Weapon firing is suppressed while holding the battery.
  r.log.length = 0;
  r.press('fire');
  assert.equal(times(r, 'fired pistol').length, 0, 'cannot fire while carrying power cell');

  // Clearing the held prop lowers the battery and brings the weapon back up.
  r.vm.setHeldProp(null);
  r.step(0.45);
  assert.equal(heldGroup.visible, false, 'battery hidden once lowered out of view');
  assert.ok(Math.abs(r.models.pistol.root.position.y - restWeaponY) < 0.03, 'weapon returns to hip pose');
  r.press('fire');
  assert.equal(times(r, 'fired pistol').length, 1, 'weapon can fire again after inserting cell');
});

test('a new viewmodel starts on the stock loadout, and setAmmo puts saved counts back within the magazine', async () => {
  const { STOCK_AMMO } = await import('../../game/loadout.ts');
  const { vm } = rig();
  for (const w of ['pistol', 'shotgun'] as const) {
    assert.deepEqual(vm.ammoOf(w), { loaded: STOCK_AMMO[w].mag, reserve: STOCK_AMMO[w].reserve }, `${w} starts on STOCK_AMMO`);
    assert.equal(vm.magSize(w), STOCK_AMMO[w].mag);
  }
  vm.setAmmo('pistol', 7, 24);
  assert.deepEqual(vm.ammoOf('pistol'), { loaded: 7, reserve: 24 });
  vm.setAmmo('shotgun', 40, -3);
  assert.deepEqual(vm.ammoOf('shotgun'), { loaded: 6, reserve: 0 });
});

// first-person-body spec "The body's arms give way to the viewmodel in play" (openspec player-body-in-game D5).
test("armsShown: the viewmodel's arms are shown with the gun out or a held prop, not unarmed or hidden", () => {
  const show = { armed: false, visible: true };
  const r = rig(false, show);
  assert.equal(r.vm.armsShown, false, 'unarmed with no held prop: the body draws its own arms');
  r.vm.setHeldProp('power_cell');
  r.step(0.45);
  assert.equal(r.vm.armsShown, true, 'a held prop');
  r.vm.setHeldProp(null);
  r.step(0.45);
  assert.equal(r.vm.armsShown, false, 'the prop put away');
  show.armed = true;
  r.step(0.1);
  assert.equal(r.vm.armsShown, true, 'the gun out');
  show.visible = false;
  r.step(0.1);
  assert.equal(r.vm.armsShown, false, 'the viewmodel hidden');
});
