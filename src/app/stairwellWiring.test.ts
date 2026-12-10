import assert from 'node:assert/strict';
import test from 'node:test';
import { EventBus } from '../core/events.ts';
import { BREACH_REF_DISTANCE, COLLAPSE_RING_CUTOFF, wireStairwellChase, type StairwellAudioTarget } from './stairwellWiring.ts';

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
    onCaught: (at) => acted.push(`caught ${at.y}`),
    lead: { set: (on) => acted.push(`lead ${on}`), move: (m) => acted.push(`move ${m.track.length}`) },
    openExit: () => acted.push('exit'),
  });

  assert.equal(reducedSeen, true);

  events.emit('stairwell:sound', { sound: 'stalkerCatchRoar', at: { x: 2.2, y: 12, z: 0 }, gain: 0.9 });
  assert.equal(played.length, 2, 'Stalker roar should emit direct sound plus vertical shaft slapback echo');
  assert.ok((played[1]?.delay ?? 0) > 0);

  events.emit('stairwell:bark', { deck: 4, id: 'chase_giles_01' });
  assert.deepEqual(barks, ['chase_giles_01']);

  events.emit('stairwell:giles_lead', { on: true });
  events.emit('stairwell:giles_move', { track: [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], speed: 5.4, watch: null });
  events.emit('stairwell:exit_open', {});
  events.emit('stairwell:caught', { at: { x: 2.2, y: 13.6, z: -4.3 } });
  assert.deepEqual(acted, ['lead true', 'move 2', 'exit', 'caught 13.6']);

  dispose();
  played.length = 0;
  events.emit('stairwell:sound', { sound: 'stalkerCatchRoar', at: { x: 2.2, y: 12, z: 0 } });
  assert.equal(played.length, 0, 'dispose must unsubscribe all stairwell listeners');
});

test('the collapse shot locks and releases through onCollapseFrame, and the ring muffles everything but speech', () => {
  const events = new EventBus();
  const frames: Array<string | null> = [];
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
    onCollapseFrame: (t) => frames.push(t ? `${t.x},${t.y},${t.z}` : null),
  });
  events.emit('stairwell:collapse_frame', { active: true, target: { x: 4.8, y: 29.4, z: 0 } });
  events.emit('stairwell:ring', { seconds: 2 });
  events.emit('stairwell:collapse_frame', { active: false });
  assert.deepEqual(frames, ['4.8,29.4,0', null]);
  assert.deepEqual(muffles, [[2, COLLAPSE_RING_CUTOFF]]);
  // Out of play (paused, a menu) no lock is taken, but a release always goes through.
  playing = false;
  events.emit('stairwell:collapse_frame', { active: true, target: { x: 0, y: 0, z: 0 } });
  events.emit('stairwell:collapse_frame', { active: false });
  assert.deepEqual(frames, ['4.8,29.4,0', null, null]);
  dispose();
});

test("Deck 1's alarm, the PA, the rumble and the chase's music start and stop with the chase, and none outlives dispose", () => {
  const events = new EventBus();
  let playing = true;
  const loops: Array<{ name: string; offset?: number; gains: number[]; stopped: boolean }> = [];
  const said: string[] = [];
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
    sayLine: (id) => said.push(id),
    rumble: (amount) => shakes.push(amount),
  });

  events.emit('stairwell:alarm', { on: true });
  events.emit('stairwell:alarm', { on: true });
  assert.equal(live('stairwellAlarm').length, 1, 'one alarm loop');
  events.emit('stairwell:pa', { id: 'chase_pa_60' });
  events.emit('stairwell:rumble', { amount: 0.01, seconds: 0.4 });
  assert.deepEqual(said, ['chase_pa_60']);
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

test("the breach's boom, tear and door carry up the shaft (they come as the player reaches Deck 2); a step keeps its own range", () => {
  const events = new EventBus();
  const plays: Array<{ name: string; ref?: number; delay?: number }> = [];
  const audio: StairwellAudioTarget = {
    hasSound: () => true,
    play(name, opts) {
      plays.push({ name, ...(opts?.refDistance !== undefined ? { ref: opts.refDistance } : {}), ...(opts?.delay ? { delay: opts.delay } : {}) });
    },
  };
  const dispose = wireStairwellChase({ events, audio, isPlaying: () => true, reducedFlashing: () => false });
  for (const sound of ['stairwellBreachBoom', 'concourseMetalTear', 'stairwellDoorRip', 'stairwellDoorSlam'] as const) {
    plays.length = 0;
    events.emit('stairwell:sound', { sound, at: { x: -5.9, y: 1.4, z: -1.6 }, gain: 1 });
    assert.ok(plays[0]!.ref !== undefined && plays[0]!.ref >= BREACH_REF_DISTANCE, `${sound} is heard from Deck 2`);
  }
  plays.length = 0;
  events.emit('stairwell:sound', { sound: 'stairwellBulkheadHit', at: { x: -5.9, y: 1.4, z: -1.6 }, gain: 1 });
  assert.equal(plays[0]!.ref, undefined, 'the hold\'s hits, heard on Deck 1, keep the default');
  dispose();
});
