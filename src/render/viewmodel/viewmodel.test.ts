import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Player } from '../../actors/player.ts';
import { EventBus } from '../../core/events.ts';
import type { Input } from '../../core/input.ts';
import { GlbWeapon, WEAPON_MODELS, type WeaponModels } from './glbWeapons.ts';
import { CUES, SPECS, Viewmodel, type WeaponCue } from './viewmodel.ts';
import { WEAPON_IDS, type WeaponId } from './rig.ts';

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
  models: Required<WeaponModels>;
  events: EventBus;
  /** Seconds simulated since the rig was built. */
  now(): number;
  step(seconds: number): void;
  /** Press and release a key over two frames. */
  press(action: 'fire' | 'reload' | 'weapon1' | 'weapon2' | 'weapon3'): void;
  /** Hold a key down (or let it go). */
  hold(action: 'fire', down: boolean): void;
  /** Wheel notches for the next frame. */
  wheel(n: number): void;
  /** A controller button pressed for one frame. */
  pad(action: 'weapon2'): void;
  log: { t: number; what: string }[];
}

function rig(reducedMotion = false, show: { armed: boolean; visible: boolean } = { armed: true, visible: true }, owns?: (id: WeaponId) => boolean): Rig {
  const events = new EventBus();
  const down = new Set<string>();
  let wheel = 0;
  const padPressed = new Set<string>();
  const input = {
    locked: true,
    get controllerActive() {
      return padPressed.size > 0;
    },
    controllerWasPressed: (a: string) => padPressed.has(a),
    isDown: (a: string) => down.has(a),
    consumeWheel: () => {
      const n = wheel;
      wheel = 0;
      return n;
    },
  } as unknown as Input;
  const player = { yaw: 0, pitch: 0, velocity: new THREE.Vector2(), sprinting: false, aimBlend: 0, addKick() {} } as unknown as Player;
  const models: Required<WeaponModels> = {
    pistol: weapon('pistol', { Take: 0.33, Shoot: 0.33, Reload: 3.67, Hide: 0.47 }),
    shotgun: weapon('shotgun', { Idle: 2.98, Shoot: 0.65, ShootLast: 2.15, ReloadOne: 1.65, ReloadOne2: 1.87, ReloadOneLoop: 0.802, ReloadOne2Loop: 0.926, ReloadFull: 7.07 }),
    rifle: weapon('rifle', { Take: 0.833, Hide: 0.833, Shoot: 0.417, Reload: 4.583 }),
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
    ...(owns ? { owns } : {}),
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
    hold(action, on) {
      if (on) down.add(action);
      else down.delete(action);
    },
    wheel(n) {
      wheel = n;
    },
    pad(action) {
      padPressed.add(action);
      step(DT);
      padPressed.clear();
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

test('setHeldProp("power_cell") suppresses fire while held, and restores it on clear', () => {
  const r = rig();
  const heldGroup = r.vm.group.getObjectByName('viewmodel_held_prop')!;
  assert.ok(heldGroup, 'held prop group exists in viewmodel');
  assert.equal(heldGroup.visible, false, 'hidden initially');
  assert.equal(r.vm.heldProp, null);

  r.vm.setHeldProp('power_cell');
  assert.equal(r.vm.heldProp, 'power_cell');
  r.step(0.45);

  // Weapon firing is suppressed while holding the battery.
  r.log.length = 0;
  r.press('fire');
  assert.equal(times(r, 'fired pistol').length, 0, 'cannot fire while carrying power cell');

  // Clearing the held prop lowers the battery and brings the weapon back up.
  r.vm.setHeldProp(null);
  r.step(0.45);
  r.press('fire');
  assert.equal(times(r, 'fired pistol').length, 1, 'weapon can fire again after inserting cell');
});

// research-wing spec: Josh holds the station radio up through Voss's first call.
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

test('only the held weapon is coated, its wetness holds on pause and both rigs clear', () => {
  const r = rig();
  r.step(1);
  const blood = r.models.pistol.blood;
  assert.equal(blood.uVmBlood.value, 0);
  r.vm.splashBlood(0.8, true);
  assert.equal(blood.uVmDark.value, 1);
  assert.equal(blood.uVmBlood.value, 0.8);
  assert.equal(r.models.shotgun.blood.uVmBlood.value, 0);
  r.vm.update(0);
  assert.equal(blood.uVmWet.value, 1);
  r.step(7);
  assert.equal(blood.uVmWet.value, 0);
  assert.ok(blood.uVmBlood.value > 0);
  r.step(7.1);
  assert.equal(blood.uVmBlood.value, 0);
  r.vm.splashBlood(1, false);
  r.vm.clearBlood();
  assert.equal(blood.uVmBlood.value, 0);
});

// ---- the rifle (ep04-scar-rifle) ---------------------------------------------------------------------------------------

/** A rig holding the rifle, drawn and at rest. */
function rifleRig(owns?: (id: WeaponId) => boolean): Rig {
  const r = rig(false, { armed: true, visible: true }, owns);
  r.press('weapon3');
  r.step(2.5);
  r.log.length = 0;
  return r;
}

test('rifle: holding the trigger fires every 0.1 s and stops when it is let go; the pistol still fires once a press', () => {
  const r = rifleRig();
  assert.equal(r.vm.weapon, 'rifle');
  r.hold('fire', true);
  r.step(1);
  r.hold('fire', false);
  r.step(0.5);
  const shots = times(r, 'fired rifle');
  assert.ok(shots.length >= 10 && shots.length <= 11, `${shots.length} shots in 1 s`);
  for (let i = 1; i < shots.length; i++) assert.ok(shots[i]! - shots[i - 1]! > 0.09, `shots ${i - 1} and ${i} are ${(shots[i]! - shots[i - 1]!).toFixed(3)} s apart`);
  assert.equal(r.vm.ammoOf('rifle').loaded, 30 - shots.length);

  const p = rig();
  p.hold('fire', true);
  p.step(1);
  p.hold('fire', false);
  assert.equal(times(p, 'fired pistol').length, 1, 'the pistol is not automatic');
});

test('rifle: holding the trigger on an empty magazine dry fires once, not every 0.1 s', () => {
  const r = rifleRig();
  r.vm.setAmmo('rifle', 0, 60);
  let dry = 0;
  r.events.on('weapon:dryFire', () => dry++);
  r.hold('fire', true);
  r.step(1);
  r.hold('fire', false);
  assert.equal(dry, 1);
  assert.equal(times(r, 'fired rifle').length, 0);
});

test('rifle: from empty the whole clip, with the charging handle; part-full shorter and without it; both fill to 30', () => {
  const r = rifleRig();
  r.vm.setAmmo('rifle', 0, 60);
  r.press('reload');
  r.step(5);
  assert.deepEqual(r.log.filter((e) => e.what.startsWith('cue') || e.what.startsWith('reload')).map((e) => e.what),
    ['reloadStart rifle', 'cue magOut', 'cue magIn', 'cue charge', 'reloaded rifle']);
  const empty = times(r, 'reloaded rifle')[0]! - times(r, 'reloadStart rifle')[0]!;
  assert.ok(Math.abs(empty - 4.583) < 0.05, `empty reload ${empty.toFixed(2)} s`);
  assert.deepEqual(r.vm.ammoOf('rifle'), { loaded: 30, reserve: 30 });

  r.log.length = 0;
  r.vm.setAmmo('rifle', 12, 30);
  r.press('reload');
  r.step(5);
  assert.deepEqual(r.log.filter((e) => e.what.startsWith('cue')).map((e) => e.what), ['cue magOut', 'cue magIn']);
  const part = times(r, 'reloaded rifle')[0]! - times(r, 'reloadStart rifle')[0]!;
  assert.ok(Math.abs(part - (2.6 + 4.583 - 4.0)) < 0.05, `part-full reload ${part.toFixed(2)} s`);
  assert.deepEqual(r.vm.ammoOf('rifle'), { loaded: 30, reserve: 12 });
});

test('rifle: no shot during a reload, and switching away cancels it without adding rounds', () => {
  const r = rifleRig();
  r.vm.setAmmo('rifle', 5, 60);
  r.press('reload');
  r.step(0.5);
  r.press('fire');
  assert.equal(times(r, 'fired rifle').length, 0);
  r.press('weapon1');
  r.step(5);
  assert.deepEqual(r.vm.ammoOf('rifle'), { loaded: 5, reserve: 60 });
  assert.equal(times(r, 'reloaded rifle').length, 0);
});

test('rifle: key 3 equips it only when carried, and the wheel cycles through the weapons carried', () => {
  const noRifle = rig(false, { armed: true, visible: true }, (id) => id !== 'rifle');
  noRifle.press('weapon3');
  noRifle.step(2);
  assert.equal(noRifle.vm.weapon, 'pistol', 'not carried: nothing happens');

  const r = rig();
  const order: string[] = [];
  for (let i = 0; i < 3; i++) {
    r.wheel(1);
    r.step(2.5);
    order.push(r.vm.weapon);
  }
  assert.deepEqual(order, ['shotgun', 'rifle', 'pistol']);
  r.wheel(-1);
  r.step(2.5);
  assert.equal(r.vm.weapon, 'rifle', 'and back the other way');

  const skip = rig(false, { armed: true, visible: true }, (id) => id !== 'shotgun');
  skip.wheel(1);
  skip.step(2.5);
  assert.equal(skip.vm.weapon, 'rifle', 'the wheel skips the shotgun when it is not carried');
});

test('rifle: without its model the rifle is never carried', () => {
  const r = rig();
  const vm = new Viewmodel({
    scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), input: { locked: true, isDown: () => false, consumeWheel: () => 0 } as unknown as Input,
    player: r.player, events: new EventBus(), models: { pistol: r.models.pistol, shotgun: r.models.shotgun },
    enabled: () => true, visible: () => true, reducedMotion: () => false,
  });
  assert.equal(vm.owns('rifle'), false);
  assert.equal(vm.owns('shotgun'), true);
});

test('aimed, every weapon puts its rear and front sight on the crosshair (within 0.1°), the rear sight nearer', () => {
  for (const id of WEAPON_IDS) {
    const m = WEAPON_MODELS[id];
    const aim = SPECS[id].poses.aim;
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(aim.r[0], aim.r[1], aim.r[2], 'YXZ'));
    // The model is turned to face -Z (glbWeapons.ts), so its x and z flip about the reference point.
    const at = (v: readonly [number, number, number]) =>
      new THREE.Vector3(-(v[0] - m.ref[0]), v[1] - m.ref[1], -(v[2] - m.ref[2])).multiplyScalar(m.scale).applyQuaternion(turn).add(new THREE.Vector3(...aim.p));
    const off = (p: THREE.Vector3) => THREE.MathUtils.radToDeg(Math.hypot(p.x, p.y) / -p.z);
    const rear = at(m.rearSight);
    const front = at(m.frontSight);
    assert.ok(rear.z < 0 && front.z < rear.z, `${id}: rear ${rear.z.toFixed(3)}, front ${front.z.toFixed(3)}`);
    assert.ok(off(rear) < 0.1 && off(front) < 0.1, `${id}: rear ${off(rear).toFixed(3)}°, front ${off(front).toFixed(3)}°`);
  }
});

test('rifle: D-pad Right goes through the long guns carried, shotgun then rifle then shotgun', () => {
  const r = rig();
  const order: string[] = [];
  for (let i = 0; i < 3; i++) {
    r.pad('weapon2');
    r.step(2.5);
    order.push(r.vm.weapon);
  }
  assert.deepEqual(order, ['shotgun', 'rifle', 'shotgun']);
});
