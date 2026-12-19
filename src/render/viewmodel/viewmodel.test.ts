import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { Player } from '../../actors/player.ts';
import { EventBus } from '../../core/events.ts';
import type { Input } from '../../core/input.ts';
import { makeStationRadio } from '../../world/kit/stationRadio.ts';
import { GlbWeapon, WEAPON_MODELS, type WeaponModels } from './glbWeapons.ts';
import { CUES, SPECS, Viewmodel, type WeaponCue } from './viewmodel.ts';
import { WEAPON_IDS, type WeaponId } from './rig.ts';

/**
 * The weapon viewmodels' behaviour (swap-viewmodels-to-just-models, spec `weapon-viewmodels`): the pistol's single reload at its
 * authored length, the shotgun's one-clip shot and pump and its shell-by-shell reload, with the sound cues on the clips'
 * own times. The rigs here are hand-made (one bone, the real clip lengths), so only the state machine is under test.
 */

const DT = 1 / 60;

test('examining swaps point lights without changing the warmed light count, even on interruption', () => {
  const { vm, step } = rig();
  const count = () => {
    let n = 0;
    vm.group.traverseVisible(node => { if (node instanceof THREE.PointLight) n++; });
    return n;
  };
  step(1);
  const warmed = count();
  assert.ok(warmed > 0);
  for (const instant of [false, true]) {
    const root = new THREE.Group();
    root.add(new THREE.PointLight());
    vm.setHeldExamine({ root, radius: 0.1, reach: 0.1 });
    step(DT);
    assert.equal(count(), warmed);
    step(0.5);
    assert.equal(count(), warmed);
    vm.setHeldExamine(null, instant);
    step(DT);
    assert.equal(count(), warmed);
    step(0.5);
    assert.equal(count(), warmed);
    assert.equal(root.parent, null);
  }
  vm.dispose();
});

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
    shotgun: weapon('shotgun', { Take: 0.63, Shoot: 1.04, ReloadStart: 0.63, Reload: 0.71, ReloadEnd: 0.71, Hide: 0.63 }),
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
  assert.deepEqual(times(r, 'cue eject'), times(r, 'cue pump'), 'the hull leaves on the shot pump');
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

test('shotgun: a short reserve closes the reload once, without a phantom ejection', () => {
  const r = rig();
  toShotgun(r);
  r.vm.setAmmo('shotgun', 0, 2);
  r.press('reload');
  r.step(5);
  assert.deepEqual(r.vm.ammoOf('shotgun'), { loaded: 2, reserve: 0 });
  assert.equal(times(r, 'reloaded shotgun').length, 1);
  assert.deepEqual(cuesIn(r), ['cue pump']);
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

// ep03-rootworks-to-relay D2: Okafor turns his handheld down to nothing before lowering it.
test('the radio volume display counts down to a blank screen, holds while lowering, and clears on an instant stow', () => {
  const r = rig();
  const radio = r.vm.group.getObjectByName('viewmodel_station_radio')!;
  const display = radio.getObjectByName('radio_volume')!;
  const lit = (): number => display.children.filter((c) => c.name.startsWith('radio_volume_bar_') && c.visible).length;
  assert.equal(display.visible, false, "the radio's own screen by default");

  r.vm.setHeldProp('station_radio');
  r.vm.setRadioVolume(5);
  r.step(0.45);
  assert.equal(display.visible, true);
  for (const n of [5, 4, 3, 2, 1, 0]) {
    r.vm.setRadioVolume(n);
    assert.equal(lit(), n);
  }
  r.vm.setHeldProp(null);
  r.step(0.1);
  assert.equal(display.visible, true, 'the blank screen goes down with the radio');
  assert.equal(lit(), 0);

  r.vm.setRadioVolume(null);
  assert.equal(display.visible, false);
  r.vm.setHeldProp('station_radio');
  r.vm.setRadioVolume(1);
  r.vm.setHeldProp(null, true);
  assert.equal(display.visible, false, 'a death or restore leaves no readout behind');
  assert.equal(r.vm.group.getObjectByName('viewmodel_held_prop')!.visible, false);
});

test('the radio display leaves the shared radio materials alone, and dispose frees its own', () => {
  const materials = (root: THREE.Object3D): THREE.Material[] => {
    const out: THREE.Material[] = [];
    root.traverse((o) => {
      if (o instanceof THREE.Mesh) out.push(o.material as THREE.Material);
    });
    return out;
  };
  const world = materials(makeStationRadio());
  const before = world.map((m) => (m as THREE.MeshStandardMaterial).emissiveIntensity);
  const r = rig();
  r.vm.setRadioVolume(0);
  const own = new Set(materials(r.vm.group.getObjectByName('viewmodel_station_radio')!));
  assert.ok(world.every((m) => !own.has(m)), 'the viewmodel radio shares no material with a world radio');
  assert.deepEqual(world.map((m) => (m as THREE.MeshStandardMaterial).emissiveIntensity), before);
  let freed = 0;
  let sharedFreed = 0;
  for (const m of own) m.addEventListener('dispose', () => freed++);
  for (const m of new Set(world)) m.addEventListener('dispose', () => sharedFreed++);
  r.vm.dispose();
  assert.equal(freed, own.size);
  assert.equal(sharedFreed, 0);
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
