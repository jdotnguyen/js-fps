import assert from 'node:assert/strict';
import test from 'node:test';
import { EventBus } from '../core/events.ts';
import { wireRelayClimax } from './relayClimaxWiring.ts';

test('wireRelayClimax routes sounds, dialogue, shakes, prepares credits on relay_ready, and completes once', () => {
  const events = new EventBus();
  const played: string[] = [];
  const spoken: string[] = [];
  const shakes: number[] = [];
  const toasts: string[] = [];
  let prepared = 0;
  let completed = 0;

  const off = wireRelayClimax({
    events,
    audio: {
      hasSound: () => true,
      play: (name) => played.push(name),
    },
    isPlaying: () => true,
    sayLine: (id) => {
      spoken.push(id);
    },
    onShake: (intensity) => shakes.push(intensity),
    onToast: (title) => toasts.push(title),
    prepareCredits: () => prepared++,
    onEpisodeComplete: () => completed++,
  });

  events.emit('relay:sound', { sound: 'hullGroan', at: { x: 4, y: 34, z: -54 }, gain: 0.7 });
  events.emit('relay:bark', { id: 'relay_hale_01' });
  events.emit('relay:shake', { intensity: 0.04, duration: 0.6 });
  events.emit('relay:state', { state: 'relay_ready', silent: false });
  events.emit('relay:finished', {});
  events.emit('relay:finished', {});

  assert.deepEqual(played, ['hullGroan']);
  assert.deepEqual(spoken, ['relay_hale_01']);
  assert.deepEqual(shakes, [0.04]);
  assert.equal(toasts.length, 1);
  assert.equal(prepared, 1);
  assert.equal(completed, 1, 'completion handoff fires only once');

  off();
  events.emit('relay:bark', { id: 'relay_giles_03' });
  assert.deepEqual(spoken, ['relay_hale_01'], 'unsubscribed after cleanup');
});
