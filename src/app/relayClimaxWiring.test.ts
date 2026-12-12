import assert from 'node:assert/strict';
import test from 'node:test';
import { EventBus } from '../core/events.ts';
import { haleCommands, RELAY_LINE_FALLBACK_S, wireRelayClimax } from './relayClimaxWiring.ts';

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

const quietAudio = { hasSound: () => false, play: () => undefined };
const flush = (): Promise<void> => new Promise((r) => setImmediate(r));

test('a waited-on line is answered when its voice ends, carrying the same token', async () => {
  const events = new EventBus();
  const done: Array<{ id: string; token: number; after?: number }> = [];
  events.on('relay:line_done', (p) => done.push(p));
  let finish!: (r: string) => void;
  const off = wireRelayClimax({ events, audio: quietAudio, isPlaying: () => true, sayLine: () => new Promise((r) => (finish = r)), lineSeconds: () => 6 });

  events.emit('relay:bark', { id: 'relay_hale_01', token: 7 });
  await flush();
  assert.deepEqual(done, [], 'nothing until the voice has finished');
  finish('finished');
  await flush();
  assert.deepEqual(done, [{ id: 'relay_hale_01', token: 7 }]);

  // A line the speech system drops is never shown: the scene holds for its subtitle time instead.
  events.emit('relay:bark', { id: 'relay_okafor_01', token: 8 });
  finish('dropped');
  await flush();
  assert.deepEqual(done.at(-1), { id: 'relay_okafor_01', token: 8, after: 6 });
  off();
});

test('with no voice to say it, a line is answered at once with its subtitle time', () => {
  const events = new EventBus();
  const done: Array<{ id: string; token: number; after?: number }> = [];
  events.on('relay:line_done', (p) => done.push(p));
  // No speech at all, then the game not playing (a menu): both still answer, so the scene cannot be stranded.
  const off = wireRelayClimax({ events, audio: quietAudio, isPlaying: () => true, lineSeconds: (id) => (id === 'relay_hale_01' ? 5.5 : 0) });
  events.emit('relay:bark', { id: 'relay_hale_01', token: 1 });
  events.emit('relay:bark', { id: 'relay_hale_02', token: 2 });
  off();
  assert.deepEqual(done, [
    { id: 'relay_hale_01', token: 1, after: 5.5 },
    { id: 'relay_hale_02', token: 2, after: RELAY_LINE_FALLBACK_S },
  ]);

  const spoken: string[] = [];
  const off2 = wireRelayClimax({ events, audio: quietAudio, isPlaying: () => false, sayLine: (id) => void spoken.push(id), lineSeconds: () => 3 });
  events.emit('relay:bark', { id: 'relay_hale_03', token: 3 });
  off2();
  assert.deepEqual(spoken, []);
  assert.deepEqual(done.at(-1), { id: 'relay_hale_03', token: 3, after: 3 });
});

test('a voice that ends after the wiring is torn down answers nobody', async () => {
  const events = new EventBus();
  const done: unknown[] = [];
  events.on('relay:line_done', (p) => done.push(p));
  let finish!: (r: string) => void;
  const off = wireRelayClimax({ events, audio: quietAudio, isPlaying: () => true, sayLine: () => new Promise((r) => (finish = r)) });
  events.emit('relay:bark', { id: 'relay_hale_01', token: 4 });
  off();
  finish('finished');
  await flush();
  assert.deepEqual(done, []);
});

test("Hale's beats become NPC commands, and he is put back at his intercom after the flood took him", async () => {
  const events = new EventBus();
  const cmds: Array<[string, Record<string, unknown>]> = [];
  let here = true;
  const off = wireRelayClimax({ events, audio: quietAudio, isPlaying: () => true, npc: (a, s) => void cmds.push([a, { ...s }]), hasNpc: () => here });

  events.emit('relay:hale', { beat: 'appeal' });
  await flush();
  assert.ok(cmds.some(([a, s]) => a === 'npcMoveTo' && s['to'] === 'anchor:hale_booth_glass' && s['settle'] === 'hale_hand_glass'));
  events.emit('relay:hale', { beat: 'gone' });
  await flush();
  assert.deepEqual(cmds.at(-1), ['despawn', { npc: 'hale' }]);
  here = false;
  cmds.length = 0;
  events.emit('relay:hale', { beat: 'gone' });
  events.emit('relay:hale', { beat: 'intercom', instant: true });
  await flush();
  assert.equal(cmds[0]?.[0], 'spawn', 'spawned again before he is posed');
  assert.ok(cmds.some(([a, s]) => a === 'npcAnim' && s['anim'] === 'hale_intercom'));
  assert.deepEqual(haleCommands('gone', false), [['despawn', { npc: 'hale' }]]);
  off();
});
