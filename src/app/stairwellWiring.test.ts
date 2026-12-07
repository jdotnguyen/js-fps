import assert from 'node:assert/strict';
import test from 'node:test';
import { EventBus } from '../core/events.ts';
import { wireStairwellChase, type StairwellAudioTarget } from './stairwellWiring.ts';

test('wireStairwellChase routes shaft echo audio, barks, mid-climb skips, and cleans up on dispose', () => {
  const events = new EventBus();
  const played: Array<{ name: string; delay?: number }> = [];
  const barks: string[] = [];
  const skips: string[] = [];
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
    onMidClimbSkip: (_to, cp) => skips.push(cp),
  });

  assert.equal(reducedSeen, true);

  events.emit('stairwell:sound', { sound: 'stalkerCatchRoar', at: { x: 2.2, y: 12, z: 0 }, gain: 0.9 });
  assert.equal(played.length, 2, 'Stalker roar should emit direct sound plus vertical shaft slapback echo');
  assert.ok((played[1]?.delay ?? 0) > 0);

  events.emit('stairwell:bark', { deck: 4, id: 'chase_giles_01' });
  assert.deepEqual(barks, ['chase_giles_01']);

  events.emit('stairwell:mid_climb_skip', { to: { x: 2.2, y: 12, z: -4.3 }, checkpoint: 'cp_stairwell_climb' });
  assert.deepEqual(skips, ['cp_stairwell_climb']);

  dispose();
  played.length = 0;
  events.emit('stairwell:sound', { sound: 'stalkerCatchRoar', at: { x: 2.2, y: 12, z: 0 } });
  assert.equal(played.length, 0, 'dispose must unsubscribe all stairwell listeners');
});
