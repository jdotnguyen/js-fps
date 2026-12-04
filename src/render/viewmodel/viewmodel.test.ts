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
 * The weapon viewmodels' behaviour (swap-viewmodels-to-just-models, benelli-viewmodel, spec `weapon-viewmodels`): the pistol's
 * single reload at its authored length; the shotgun's semi-automatic shot, its last shot locking the bolt back, its full reload
 * from empty and its shell-by-shell reload otherwise, with the cues on the clips' own times. The rigs here are hand-made (one
 * bone, the real clip lengths), so only the state machine is under test.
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
    shotgun: weapon('shotgun', { Idle: 2.98, Shoot: 0.65, ShootLast: 2.15, ReloadOne: 1.65, ReloadOne2: 1.87, ReloadOneLoop: 0.802, ReloadOne2Loop: 0.926, ReloadFull: 7.07 }),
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
  assert.equal(focus(r).amount, 1, 'a shot leaves the focus alone');
  r.press('reload');
  r.step(0.6);
  assert.ok(r.vm.reloading);
  assert.equal(focus(r).amount, 0);
  r.step(3);
  assert.ok(!r.vm.reloading);
  assert.equal(focus(r).amount, 1);
});

/** Fire `n` shots, leaving the cooldown between them. */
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

test('shotgun: a shot is the recoil and the bolt cycling, the hull leaves 0.05 s in, and the next shot is ready at 0.65 s', () => {
  const r = rig();
  toShotgun(r);
  const t0 = r.now();
  r.press('fire');
  r.step(0.45);
  r.press('fire');
  assert.equal(times(r, 'fired shotgun').length, 1, 'too soon for a second shot');
  const eject = (times(r, 'cue eject')[0] ?? NaN) - t0;
  assert.ok(Math.abs(eject - CUES.shotgun.eject) < 0.04, `eject cue at ${eject}`);
  assert.equal(times(r, 'cue eject').length, 1);
  r.step(0.2);
  r.press('fire');
  assert.equal(times(r, 'fired shotgun').length, 2, 'ready again by 0.65 s');
  assert.equal(r.models.shotgun.clip, 'Shoot');
});

test('shotgun: the last shell locks the bolt back, and the gun stays open until it is reloaded', () => {
  const r = rig();
  toShotgun(r);
  fireShots(r, 5, 0.7);
  assert.equal(r.models.shotgun.clip, 'Idle', 'back at rest between shots');
  r.press('fire');
  assert.equal(r.vm.ammoOf('shotgun').loaded, 0);
  assert.equal(r.models.shotgun.clip, 'ShootLast');
  r.step(4);
  assert.equal(times(r, 'cue eject').length, 6, 'the last hull still leaves');
  assert.equal(r.models.shotgun.clip, 'ShootLast', 'held open, not back to the closed rest pose');
  r.press('reload');
  assert.equal(r.models.shotgun.clip, 'ReloadFull');
});

/** The clips the shotgun plays over the next `seconds`, starting with the current one, in order (repeats merged). */
function clipTrail(r: Rig, seconds: number): (string | null)[] {
  const trail = [r.models.shotgun.clip];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    r.step(DT);
    if (r.models.shotgun.clip !== trail[trail.length - 1]) trail.push(r.models.shotgun.clip);
  }
  return trail;
}

test('shotgun: a part-full reload rolls the gun in once, loads the rest with the loop pass by pass, and rolls it out once', () => {
  const r = rig();
  toShotgun(r);
  fireShots(r, 3, 0.7);
  assert.equal(r.vm.ammoOf('shotgun').loaded, 3);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  assert.equal(r.models.shotgun.clip, 'ReloadOne');
  const { at, enter, shell } = CUES.shotgun.loops.ReloadOne;
  const pass = 0.802;
  r.step(at + 0.05);
  assert.equal(r.models.shotgun.clip, 'ReloadOneLoop', 'the loop takes over from ReloadOne as the hand rests after the first shell');
  r.step(4);
  const shells = times(r, 'shell').map((t) => t - t0);
  // Joined at `enter`, the loop runs out its pass (back to the saddle), then each pass loads a shell.
  const first = at + pass - enter;
  const want = [CUES.shotgun.shellOne, first + shell, first + pass + shell];
  assert.equal(shells.length, 3, 'three shells go in');
  shells.forEach((t, i) => assert.ok(Math.abs(t - want[i]!) < 0.06, `shell ${i + 1} at ${t.toFixed(2)}, not ${want[i]!.toFixed(2)}`));
  // After the third, the hand rests (`enter`) and ReloadOne goes on from `at` to its end.
  const done = (times(r, 'reloaded shotgun')[0] ?? NaN) - t0;
  assert.ok(Math.abs(done - (first + pass + enter + (1.65 - at))) < 0.08, `reloaded at ${done.toFixed(2)}`);
  assert.equal(r.vm.ammoOf('shotgun').loaded, 6);
  assert.equal(r.models.shotgun.clip, 'Idle');
});

test('shotgun: part-full reloads take ReloadOne and ReloadOne2 in turn, each with its own loop and nothing of the other', () => {
  const r = rig();
  toShotgun(r);
  fireShots(r, 3, 0.7);
  r.press('reload');
  assert.deepEqual(clipTrail(r, 4), ['ReloadOne', 'ReloadOneLoop', 'ReloadOne', 'Idle']);
  fireShots(r, 2, 0.7);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  assert.equal(r.models.shotgun.clip, 'ReloadOne2');
  assert.deepEqual(clipTrail(r, 4), ['ReloadOne2', 'ReloadOne2Loop', 'ReloadOne2', 'Idle']);
  const { at, enter, shell } = CUES.shotgun.loops.ReloadOne2;
  const shells = times(r, 'shell').map((t) => t - t0);
  const want = [CUES.shotgun.shellOne2, at + 0.926 - enter + shell];
  shells.forEach((t, i) => assert.ok(Math.abs(t - want[i]!) < 0.06, `shell ${i + 1} at ${t.toFixed(2)}, not ${want[i]!.toFixed(2)}`));
  assert.equal(r.vm.ammoOf('shotgun').loaded, 6);
  fireShots(r, 1, 0.7);
  r.press('reload');
  assert.equal(r.models.shotgun.clip, 'ReloadOne', 'and back to ReloadOne');
});

test('shotgun: one shell missing plays ReloadOne straight through, without the loop', () => {
  const r = rig();
  toShotgun(r);
  fireShots(r, 1, 0.7);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  assert.deepEqual(clipTrail(r, 2), ['ReloadOne', 'Idle']);
  assert.ok(Math.abs((times(r, 'reloaded shotgun')[0] ?? NaN) - t0 - 1.65) < 0.08);
  assert.equal(r.vm.ammoOf('shotgun').loaded, 6);
});

test('shotgun: with the reserve running out mid-loop, the pass finishes and the gun rolls out', () => {
  const r = rig();
  toShotgun(r);
  r.vm.setAmmo('shotgun', 2, 2);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  r.step(4);
  const { at, enter } = CUES.shotgun.loops.ReloadOne;
  assert.equal(times(r, 'shell').length, 2);
  const done = (times(r, 'reloaded shotgun')[0] ?? NaN) - t0;
  assert.ok(Math.abs(done - (at + 0.802 - enter + enter + (1.65 - at))) < 0.08, `reloaded at ${done.toFixed(2)}`);
  assert.deepEqual(r.vm.ammoOf('shotgun'), { loaded: 4, reserve: 0 });
});

test('shotgun: from empty, the full reload loads shell by shell and goes on to the bolt once the gun is full', () => {
  const r = rig();
  toShotgun(r);
  r.vm.setAmmo('shotgun', 0, 18);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  assert.equal(r.models.shotgun.clip, 'ReloadFull');
  r.step(7);
  const shells = times(r, 'shell').map((t) => t - t0);
  assert.equal(shells.length, 6, 'six shells: the seventh in the clip does not fit');
  shells.forEach((t, i) => assert.ok(Math.abs(t - CUES.shotgun.shellFull[i]!) < 0.06, `shell ${i + 1} at ${t.toFixed(2)}`));
  // After the sixth the clip skips its seventh shell and goes on from the hand on the bolt.
  const done = (times(r, 'reloaded shotgun')[0] ?? NaN) - t0;
  assert.ok(Math.abs(done - (CUES.shotgun.shellFull[5]! + 7.07 - CUES.shotgun.fullEnd)) < 0.08, `reloaded at ${done.toFixed(2)}`);
  assert.deepEqual(r.vm.ammoOf('shotgun'), { loaded: 6, reserve: 12 });
});

test('shotgun: a full reload with two shells left loads them and goes on to the bolt', () => {
  const r = rig();
  toShotgun(r);
  r.vm.setAmmo('shotgun', 0, 2);
  r.log.length = 0;
  const t0 = r.now();
  r.press('reload');
  r.step(4);
  assert.equal(times(r, 'shell').length, 2);
  const done = (times(r, 'reloaded shotgun')[0] ?? NaN) - t0;
  assert.ok(Math.abs(done - (CUES.shotgun.shellFull[1]! + 7.07 - CUES.shotgun.fullEnd)) < 0.08, `reloaded at ${done.toFixed(2)}`);
  assert.deepEqual(r.vm.ammoOf('shotgun'), { loaded: 2, reserve: 0 });
});

test('shotgun: firing mid-reload ends it at once with the shells already loaded kept', () => {
  const r = rig();
  toShotgun(r);
  fireShots(r, 3, 0.7);
  r.log.length = 0;
  r.press('reload');
  r.step(CUES.shotgun.shellOne + 0.1);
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
  fireShots(r, 6, 0.7);
  assert.equal(r.vm.ammoOf('shotgun').loaded, 0);
  r.log.length = 0;
  r.press('reload');
  r.step(0.2);
  r.press('fire');
  assert.deepEqual(times(r, 'fired shotgun'), []);
  r.step(1);
  assert.ok(times(r, 'shell').length >= 1, 'the reload carries on');
});

test('shotgun: with no draw or holster clip a switch lowers it out of view and raises it, at rest', () => {
  const r = rig();
  r.press('weapon2');
  const root = r.models.shotgun.root;
  r.step(0.47 + 0.05); // the pistol's Hide, then the shotgun starts up
  assert.equal(r.vm.weapon, 'shotgun');
  const rising = root.position.y;
  r.step(1);
  assert.ok(root.position.y > rising + 0.1, `it rises into view (${rising.toFixed(3)} -> ${root.position.y.toFixed(3)})`);
  assert.equal(r.models.shotgun.clip, 'Idle');
  const up = root.position.y;
  r.press('weapon1');
  r.step(0.2);
  assert.ok(root.position.y < up - 0.1, 'and drops away as the pistol is chosen');
});

test('shotgun: at rest it plays its idle loop, and holds still with reduced motion', () => {
  const moving = rig();
  toShotgun(moving);
  assert.equal(moving.models.shotgun.clip, 'Idle');
  const still = rig(true);
  toShotgun(still);
  assert.equal(still.models.shotgun.clip, 'Rest');
});

const cuesIn = (r: Rig): `cue ${WeaponCue}`[] => r.log.filter((e) => e.what.startsWith('cue ')).map((e) => e.what as `cue ${WeaponCue}`);
/** From pressing the pistol's key with the shotgun out to its slide sound: the shotgun's drop, Take, then the rack up to the cue. */
const PISTOL_RACK_AT = 0.3 + 0.33 + (CUES.pistol.slide - CUES.pistol.rackFrom);

test('the shotgun comes up without a sound, and the pistol draw ends in a slide rack with one sound', () => {
  const r = rig();
  r.press('weapon2');
  r.step(2);
  assert.deepEqual(cuesIn(r), [], 'the shotgun has no rack to make on the way up');
  r.log.length = 0;
  const loaded = r.vm.ammoOf('pistol').loaded;
  const t0 = r.now();
  r.press('weapon1');
  r.step(0.9);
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
  r.step(0.3 + 0.33 + 0.2);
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

// research-wing spec: Josh holds the station radio up through Voss's first call.
test('setHeldProp("station_radio") raises the radio, display to the eye, into the lower right without hands, and lowers it on clear', () => {
  const show = { armed: false, visible: true };
  const r = rig(false, show);
  const held = r.vm.group.getObjectByName('viewmodel_held_prop')!;
  const radio = r.vm.group.getObjectByName('viewmodel_station_radio')!;
  const cell = r.vm.group.getObjectByName('viewmodel_power_cell')!;
  r.vm.setHeldProp('station_radio');
  r.step(0.05);
  const rising = held.position.y;
  r.step(0.45);
  assert.equal(r.vm.heldProp, 'station_radio');
  assert.ok(radio.visible && !cell.visible, 'the radio, not the battery');
  assert.ok(held.position.y > rising + 0.2, `it rises from below (${rising.toFixed(2)} -> ${held.position.y.toFixed(2)})`);
  // Fully on screen in the lower right of an 80° view at 16:9, clear of the cutscene letterbox (the bottom 11%).
  r.vm.group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(radio);
  const half = Math.tan((40 * Math.PI) / 180);
  for (const p of [box.min, box.max]) {
    const depth = -box.getCenter(new THREE.Vector3()).z;
    assert.ok(p.y / depth > -half * 0.7 && p.y / depth < 0, `within the view below the middle (${(p.y / depth / half).toFixed(2)})`);
    assert.ok(p.x / depth > 0 && p.x / depth < half * (16 / 9), `right of the middle (${(p.x / depth / half).toFixed(2)})`);
  }
  // Its display (the radio's -Z) faces the eye.
  const centre = box.getCenter(new THREE.Vector3());
  const front = new THREE.Vector3(0, 0, -1).applyQuaternion(radio.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(front.dot(centre.clone().negate().normalize()) > 0.95, 'display toward the eye');
  assert.equal(r.vm.armsShown, false, 'no hands: the body keeps its own arms');
  r.vm.setHeldProp(null);
  r.step(0.45);
  assert.equal(held.visible, false, 'lowered out of view');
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
