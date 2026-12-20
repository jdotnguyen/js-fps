import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { EventBus } from '../core/events.ts';
import { validate } from '../core/validate.ts';
import objectives from '../data/episodes/ep03/objectives.json' with { type: 'json' };
import { objectivesValidator } from '../data/types/objectives.ts';
import { ObjectiveTracker, type Flags, type LooseBus } from '../ui/objectives.ts';
import { BREACH_REF_DISTANCE, COLLAPSE_RING_CUTOFF, wireStairwellObjectives, wireStairwellChase, type StairwellAudioTarget } from './episodes/ep03/stairwellWiring.ts';

test('lobby guidance follows the action and restores one target without replaying announcements', () => {
  const events = new EventBus();
  const flags: Flags = { 'obj:obj_stairwell_climb': 'active' };
  const off = wireStairwellObjectives(events, () => flags);
  const tracker = new ObjectiveTracker(validate(objectivesValidator(), objectives, 'ep03'), () => flags, events as unknown as LooseBus);
  const active = () => tracker.active().map((o) => o.target);
  const messages: string[] = [];
  events.on('objective:set', (e) => messages.push(e.id));
  events.emit('stairwell:state', { state: 'inspect', silent: true });
  assert.deepEqual(active(), ['anchor:stair_desk']);
  assert.deepEqual(messages, []);
  for (const state of ['car_confirmed', 'motion_alert', 'approach'] as const) events.emit('stairwell:state', { state });
  assert.deepEqual(active(), ['anchor:stair_desk']);
  events.emit('stairwell:state', { state: 'assist' });
  assert.deepEqual(active(), ['anchor:stair_lock_right']);
  events.emit('stairwell:state', { state: 'secured' });
  assert.deepEqual(active(), ['door:D_S01_S02']);
  messages.length = 0;
  for (const state of ['inspect', 'secured', 'chase', 'collapsed'] as const) {
    events.emit('stairwell:state', { state, silent: true });
    assert.deepEqual(active(), state === 'inspect' ? ['anchor:stair_desk'] : state === 'collapsed' ? [] : ['door:D_S01_S02']);
  }
  assert.deepEqual(messages, []);
  tracker.dispose();
  off();
});

test('wireStairwellChase routes shaft echo audio, barks, the catch, Giles and the exit, and cleans up on dispose', () => {
  const events = new EventBus();
  const played: Array<{ name: string; delay?: number }> = [];
  const barks: string[] = [];
  const acted: string[] = [];
  let reducedSeen = false;

  const audio: StairwellAudioTarget = {
    hasSound: () => true,
    play(name, opts) {
      played.push({ name, ...(opts?.delay !== undefined ? { delay: opts.delay } : {}) });
    },
  };

  events.on('stairwell:reduced_flashing', (e) => {
    reducedSeen = e.enabled;
  });

  const dispose = wireStairwellChase({
    events,
    audio,
    isPlaying: () => true,
    reducedFlashing: () => true,
    sayLine: (id) => barks.push(id),
    stopLine: (id) => barks.push('stop ' + id),
    aim: () => acted.push('aim'),
    cover: (at) => acted.push(at ? 'fire' : 'release'),
    onFall: () => acted.push('fall'),
    onCaught: (at) => acted.push(`caught ${at.y}`),
    lead: { set: (on) => acted.push(`lead ${on}`), move: (m) => acted.push(`move ${m.track.length}`) },
    openExit: () => acted.push('exit'),
  });

  assert.equal(reducedSeen, true);

  events.emit('stairwell:sound', { sound: 'stalkerCatchRoar', at: { x: 2.2, y: 12, z: 0 }, gain: 0.9 });
  assert.equal(played.length, 2, 'Stalker roar should emit direct sound plus vertical shaft slapback echo');
  assert.ok((played[1]?.delay ?? 0) > 0);

  events.emit('stairwell:bark', { deck: 4, id: 'chase_giles_01' });
  events.emit('stairwell:interrupt', { id: 'chase_giles_01' });
  assert.deepEqual(barks, ['chase_giles_01', 'stop chase_giles_01']);

  events.emit('stairwell:giles_lead', { on: true });
  events.emit('stairwell:giles_move', { track: [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], speed: 5.4, watch: null });
  events.emit('stairwell:aim', { target: { x: 4.8, y: 31.2, z: 1.6 } });
  events.emit('stairwell:cover', { target: { x: 4.8, y: 31.4, z: 1 } });
  events.emit('stairwell:cover', { target: null });
  events.emit('stairwell:fall', {});
  events.emit('stairwell:exit_open', {});
  events.emit('stairwell:caught', { at: { x: 2.2, y: 13.6, z: -4.3 } });
  assert.deepEqual(acted, ['lead true', 'move 2', 'aim', 'fire', 'release', 'fall', 'exit', 'caught 13.6']);

  dispose();
  played.length = 0;
  events.emit('stairwell:sound', { sound: 'stalkerCatchRoar', at: { x: 2.2, y: 12, z: 0 } });
  assert.equal(played.length, 0, 'dispose must unsubscribe all stairwell listeners');
});

test('Giles keeps both rail contacts through squad updates and drops the lean even when a hand was cleared', () => {
  const events = new EventBus();
  const poses: string[] = [];
  const step: { pose: (() => void) | null } = { pose: null };
  const body = {
    speed: 6.8, gaitRate: 1,
    handTargets: { L: null as THREE.Vector3 | null, R: null as THREE.Vector3 | null },
    handTargetWeights: { L: 1, R: 1 },
    aimTarget: null as THREE.Vector3 | null,
    setPose(pose: string) { poses.push(pose); },
  };
  const dispose = wireStairwellChase({
    events, audio: { hasSound: () => false, play() {} }, isPlaying: () => true, reducedFlashing: () => true,
    lead: { set() {}, move() {}, body: () => body, hold: (pose) => { step.pose = pose; } },
  });
  events.emit('stairwell:state', { state: 'secured', silent: true });
  step.pose?.();
  assert.ok(body.gaitRate > 0 && body.gaitRate < 1);
  assert.equal(body.speed, 6.8, 'the lead run keeps its ground speed');
  events.emit('stairwell:giles_lead', { on: false });
  assert.equal(body.gaitRate, 1);
  events.emit('stairwell:state', { state: 'chase' });
  step.pose?.();
  events.emit('stairwell:state', { state: 'collapsed' });
  assert.equal(body.gaitRate, 1, 'the walk to the rail uses normal steps');
  events.emit('stairwell:check_drop', { active: true });
  assert.ok(body.handTargets.R);
  body.handTargets.L = body.handTargets.R = null; // SquadMate.clearTaskRig()
  step.pose?.();
  assert.ok(body.handTargets.L && body.handTargets.R);
  assert.ok(body.aimTarget && body.aimTarget.y < 32);
  body.handTargets.R = null;
  events.emit('stairwell:check_drop', { active: false });
  assert.equal(step.pose, null);
  assert.equal(poses.at(-1), 'idle');
  assert.equal(body.handTargets.L, null);
  assert.equal(body.handTargets.R, null);
  assert.equal(body.aimTarget, null);
  events.emit('stairwell:check_drop', { active: true });
  const other = new THREE.Vector3();
  body.handTargets.R = other;
  dispose();
  assert.equal(body.handTargets.R, other);
  assert.equal(body.aimTarget, null);
});

test('the shaft echo keeps the landing strike and its audible range without changing other rack hits', () => {
  const events = new EventBus();
  const plays: NonNullable<Parameters<StairwellAudioTarget['play']>[1]>[] = [];
  const audio: StairwellAudioTarget = {
    hasSound: () => true,
    play: (_, opts) => { if (opts) plays.push(opts); },
  };
  const dispose = wireStairwellChase({ events, audio, isPlaying: () => true, reducedFlashing: () => false });
  const hit = { sound: 'stalkerHitMetalRack', at: { x: 4.2, y: 15, z: 0 } } as const;
  events.emit('stairwell:sound', { ...hit, variant: 0, refDistance: 19 });
  assert.ok(plays.some((play) => !play.delay));
  assert.ok(plays.some((play) => (play.delay ?? 0) > 0));
  for (const play of plays) {
    assert.equal(play.variant, 0);
    assert.equal(play.refDistance, 19);
  }
  plays.length = 0;
  events.emit('stairwell:sound', hit);
  assert.equal(plays[0]!.variant, undefined);
  assert.ok(plays[0]!.refDistance! < 19);
  dispose();
});

test('the collapse ring muffles everything but speech only while playing', () => {
  const events = new EventBus();
  const muffles: Array<[number | undefined, number | undefined]> = [];
  const audio: StairwellAudioTarget = {
    hasSound: () => true,
    play() {},
    muffle(seconds, cutoff) {
      muffles.push([seconds, cutoff]);
    },
  };
  let playing = true;
  const dispose = wireStairwellChase({
    events,
    audio,
    isPlaying: () => playing,
    reducedFlashing: () => false,
  });
  events.emit('stairwell:ring', { seconds: 2 });
  assert.deepEqual(muffles, [[2, COLLAPSE_RING_CUTOFF]]);
  playing = false;
  events.emit('stairwell:ring', { seconds: 2 });
  assert.deepEqual(muffles, [[2, COLLAPSE_RING_CUTOFF]]);
  dispose();
});

test("Deck 1's alarm, the rumble and the chase's music start and stop with the chase, and none outlives dispose", () => {
  const events = new EventBus();
  let playing = true;
  const loops: Array<{ name: string; offset?: number; gains: number[]; stopped: boolean }> = [];
  const shakes: number[] = [];
  const audio: StairwellAudioTarget = {
    hasSound: () => true,
    play() {},
    loop(name, opts) {
      const l = { name, ...(opts?.offset !== undefined ? { offset: opts.offset } : {}), gains: [] as number[], stopped: false };
      loops.push(l);
      return { setGain: (v) => void l.gains.push(v), stop: () => void (l.stopped = true) };
    },
  };
  const live = (name: string) => loops.filter((l) => l.name === name && !l.stopped);
  const dispose = wireStairwellChase({
    events,
    audio,
    isPlaying: () => playing,
    reducedFlashing: () => false,
    rumble: (amount) => shakes.push(amount),
  });

  events.emit('stairwell:alarm', { on: true });
  events.emit('stairwell:alarm', { on: true });
  assert.equal(live('stairwellAlarm').length, 1, 'one alarm loop');
  events.emit('stairwell:rumble', { amount: 0.01, seconds: 0.4 });
  assert.deepEqual(shakes, [0.01]);
  events.emit('stairwell:alarm', { on: false });
  assert.equal(live('stairwellAlarm').length, 0, 'the alarm stops with Deck 1');

  events.emit('stairwell:music', { cue: 'chase' });
  assert.equal(live('stairwellChaseMusic').length, 1);
  assert.equal(live('stairwellChaseMusic')[0]!.offset, 0, 'the cue starts at its head');
  events.emit('stairwell:music_intensity', { value: 1 });
  events.emit('stairwell:music', { cue: 'chase' });
  assert.equal(loops.filter((l) => l.name === 'stairwellChaseMusic').length, 1, 'asked again, it plays on');
  events.emit('stairwell:music', { cue: 'aftermath', cut: true });
  assert.equal(live('stairwellChaseMusic').length, 0, 'cut as the flight falls');
  assert.equal(live('stairwellAftermathDrone').length, 1);
  const drone = live('stairwellAftermathDrone')[0]!;
  const initial = drone.gains[0]!;
  events.emit('stairwell:ring', { seconds: 2 });
  assert.ok(drone.gains.at(-1)! < initial, 'the low drone drops under the ringing');
  events.emit('stairwell:bark', { deck: 9, id: 'chase_giles_03' });
  assert.equal(drone.gains.at(-1), initial, 'the same loop returns with Giles even without a voice handler');
  events.emit('stairwell:music', { cue: 'stop', cut: true });
  assert.equal(live('stairwellAftermathDrone').length, 0);

  // A jump's restore asks for the cue out of play: it starts with the chase's first tick in play.
  playing = false;
  events.emit('stairwell:music', { cue: 'chase' });
  assert.equal(live('stairwellChaseMusic').length, 0);
  playing = true;
  events.emit('stairwell:music_intensity', { value: 0.5 });
  assert.equal(live('stairwellChaseMusic').length, 1);

  events.emit('stairwell:alarm', { on: true });
  dispose();
  assert.equal(loops.filter((l) => !l.stopped).length, 0, 'dispose stops every loop');
});

test('the faulting riser box sounds where it is, one at a time, waits for play, and stops on none and on dispose', () => {
  const events = new EventBus();
  let playing = true;
  const loops: Array<{ name: string; x?: number; stopped: boolean }> = [];
  const audio: StairwellAudioTarget = {
    hasSound: () => true,
    play() {},
    loop(name, opts) {
      const l = { name, ...(opts?.position ? { x: opts.position.y } : {}), stopped: false };
      loops.push(l);
      return { setGain() {}, stop: () => void (l.stopped = true) };
    },
  };
  const live = () => loops.filter((l) => l.name === 'stairwellBreakerFault' && !l.stopped);
  const dispose = wireStairwellChase({ events, audio, isPlaying: () => playing, reducedFlashing: () => false });
  events.emit('stairwell:breaker', { deck: 1, at: { x: 0.6, y: 1.2, z: -3.4 } });
  assert.equal(live().length, 1);
  events.emit('stairwell:breaker', { deck: 3, at: { x: 0.6, y: 9.2, z: -3.4 } });
  assert.equal(live().length, 1, 'one at a time');
  assert.equal(live()[0]!.x, 9.2, 'at the new box');
  events.emit('stairwell:breaker', { deck: null });
  assert.equal(live().length, 0);
  playing = false;
  events.emit('stairwell:breaker', { deck: 5, at: { x: 0.6, y: 17.2, z: -3.4 } });
  assert.equal(live().length, 0, 'nothing out of play');
  playing = true;
  events.emit('stairwell:music_intensity', { value: 0.5 });
  assert.equal(live().length, 1, 'it sounds with the first tick in play');
  dispose();
  assert.equal(live().length, 0, 'dispose stops it');
});

test("both locks and the door carry up the shaft to Deck 4, while the first blows stay local", () => {
  const events = new EventBus();
  const plays: Array<{ name: string; ref?: number; delay?: number }> = [];
  const audio: StairwellAudioTarget = {
    hasSound: () => true,
    play(name, opts) {
      plays.push({ name, ...(opts?.refDistance !== undefined ? { ref: opts.refDistance } : {}), ...(opts?.delay ? { delay: opts.delay } : {}) });
    },
  };
  const dispose = wireStairwellChase({ events, audio, isPlaying: () => true, reducedFlashing: () => false });
  assert.ok(BREACH_REF_DISTANCE >= Math.hypot(10.7, 12.2, 2.7), 'full volume at the Deck 4 trigger');
  for (const sound of ['signalsHaleLock', 'batteryLeverLock', 'stairwellBreachBoom', 'concourseMetalTear', 'stairwellDoorRip', 'stairwellDoorSlam'] as const) {
    plays.length = 0;
    events.emit('stairwell:sound', { sound, at: { x: -5.9, y: 1.4, z: -1.6 }, gain: 1 });
    assert.ok(plays[0]!.ref !== undefined && plays[0]!.ref >= BREACH_REF_DISTANCE, `${sound} is heard from Deck 4`);
  }
  plays.length = 0;
  events.emit('stairwell:sound', { sound: 'stairwellBulkheadHit', at: { x: -5.9, y: 1.4, z: -1.6 }, gain: 1 });
  assert.equal(plays[0]!.ref, undefined, 'the hold\'s hits, heard on Deck 1, keep the default');
  dispose();
});
