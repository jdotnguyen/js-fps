import assert from 'node:assert/strict';
import test from 'node:test';
import { EventBus } from '../core/events.ts';
import { COLLAPSE_RING_CUTOFF, wireStairwellChase, type StairwellAudioTarget } from './stairwellWiring.ts';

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
