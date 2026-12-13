/** How one Freight cue becomes plays: one take, its own distance, and dry steps and breaths (ep02-freight-sound-and-escape D4). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STALKER_REF_DISTANCE } from '../../../audio/stalkerAudio.ts';
import { SAMPLE_URLS, SOUND_SPECS, STATION_WIDE_SOUNDS } from '../../../audio/sounds.ts';
import { FREIGHT_REF_DISTANCES, cueRefDistance, freightCuePlays, freightOwnsPa, isDryCue, type CueInput, type HallBounds } from './freightCue.ts';

const hall: HallBounds = { x0: 40, x1: 72, z0: 50, z1: 86 };
const at = { x: 50, y: 1, z: 60 };
const inHall = { x: 56, y: 1.6, z: 70 };

test('the station PA yields from Freight entry through the gate, then resumes in Service', () => {
  for (const room of ['freight_entry_hall', 'freight_hall', 'freight_exit_vestibule']) assert.ok(freightOwnsPa(room));
  for (const room of ['W2', 'W6', 'W7', null]) assert.equal(freightOwnsPa(room), false);
});

const echoed = (cue: CueInput) => freightCuePlays({ at, hall, listener: inHall, echo: true, ...cue });

test('every play of a cue is the same take: the echo copies repeat the hit they follow', () => {
  for (const sound of ['freightRackCollapse', 'stalkerDistractRoar', 'freightGrilleRaise']) {
    const plays = echoed({ sound, variant: 1 });
    assert.equal(plays.length, 3, sound);
    assert.ok(plays.every((p) => p.variant === 1), `${sound}: ${JSON.stringify(plays.map((p) => p.variant))}`);
  }
  // Without a chosen take the plays name none, and the engine picks as before.
  assert.ok(echoed({ sound: 'freightRackCollapse' }).every((p) => p.variant === undefined));
});

test("a cue's distance: its own, else its sound's, else the Stalker's, else the engine default", () => {
  assert.equal(cueRefDistance({ sound: 'freightGrilleRaise' }), FREIGHT_REF_DISTANCES.freightGrilleRaise);
  assert.equal(cueRefDistance({ sound: 'freightGrilleRaise', refDistance: 3 }), 3, "the cue's own wins");
  assert.equal(cueRefDistance({ sound: 'stalkerHandSlamConcrete' }), STALKER_REF_DISTANCE);
  assert.equal(cueRefDistance({ sound: 'stalkerHandSlamConcrete', refDistance: 5 }), 5, 'a landing can carry further than a touchdown');
  assert.equal(cueRefDistance({ sound: 'freightShutterRoll' }), undefined, 'unlisted machinery keeps the engine default');
  // A panner throws on a bad distance, and a throw in a frame stops the game.
  for (const bad of [0, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(cueRefDistance({ sound: 'freightGrilleRaise', refDistance: bad }), FREIGHT_REF_DISTANCES.freightGrilleRaise, `${bad}`);
    assert.equal(cueRefDistance({ sound: 'freightShutterRoll', refDistance: bad }), undefined, `${bad}`);
  }
});

test('the direct play and its echo copies share the distance; an unplaced or station-wide sound has none', () => {
  const plays = echoed({ sound: 'freightHoistLurch', refDistance: 7 });
  assert.equal(plays.length, 3);
  assert.ok(plays.every((p) => p.refDistance === 7));
  assert.ok(echoed({ sound: 'stalkerDistractRoar' }).every((p) => p.refDistance === STALKER_REF_DISTANCE));
  assert.ok(echoed({ sound: 'freightShutterRoll' }).every((p) => p.refDistance === undefined));
  for (const sound of STATION_WIDE_SOUNDS) {
    const [only, ...rest] = freightCuePlays({ sound, at, hall, echo: true, refDistance: 6, variant: 0 });
    assert.equal(rest.length, 0, sound);
    assert.equal(only!.refDistance, undefined, `${sound} plays at the player`);
  }
  const [unplaced] = freightCuePlays({ sound: 'powerDown', refDistance: 6 });
  assert.equal(unplaced!.refDistance, undefined);
});

test('every Freight distance names a registered sound and stays inside the panner range', () => {
  for (const [sound, d] of Object.entries(FREIGHT_REF_DISTANCES)) {
    assert.ok(sound in SAMPLE_URLS || sound in SOUND_SPECS, `${sound} is registered`);
    assert.ok(Number.isFinite(d) && d! > 0 && d! < 50, `${sound}: ${d}`);
    assert.ok(!STATION_WIDE_SOUNDS.has(sound), `${sound} is placed, so a distance means something`);
  }
});

test('steps and close breathing are one clean play, whatever the cue asks', () => {
  for (const sound of ['stalkerStepProwlConcrete', 'stalkerStepBoundConcrete', 'stalkerStepGrate', 'stalkerSniff', 'stalkerIdlePurr', 'stalkerGlassBreath', 'stalkerRetreatExhale', 'stalkerPreChargeInhale']) {
    assert.ok(isDryCue(sound), sound);
    const plays = echoed({ sound, gain: 2, variant: 0 });
    assert.equal(plays.length, 1, `${sound}: no slapback copies`);
    const [p] = plays;
    assert.equal(p!.delay, undefined);
    assert.equal(p!.cutoff, undefined);
    assert.equal(p!.rateScale, undefined);
    assert.equal(p!.gain, 2);
    assert.ok(p!.reverb > 0, `${sound} keeps the room's reverb`);
  }
  // Large impacts and calls keep their reflections.
  for (const sound of ['stalkerHandSlamConcrete', 'stalkerDistractRoar', 'stalkerAlertShriek', 'stalkerHitMetalRack', 'freightBinCrash', 'freightLampCrash']) {
    assert.ok(!isDryCue(sound), sound);
    assert.equal(echoed({ sound }).length, 3, sound);
  }
  assert.ok(!isDryCue('freightHallBed'), 'only the Stalker is matched by name');
});

test('the direct play is clean: no delay, filter or detune, and its gain and reverb are as the cue gives them', () => {
  for (const sound of ['freightGrilleRaise', 'freightHoistLurch', 'stalkerDistractRoar', 'stalkerStepProwlConcrete']) {
    const [direct] = echoed({ sound, gain: 3.5, reverb: 0.72, occlude: false, variant: 0 });
    assert.deepEqual(direct!.at, at);
    assert.equal(direct!.gain, 3.5);
    assert.equal(direct!.reverb, 0.72);
    assert.equal(direct!.occlude, false);
    assert.equal(direct!.delay, undefined);
    assert.equal(direct!.cutoff, undefined);
    assert.equal(direct!.rateScale, undefined);
  }
});
