import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { EventBus } from '../core/events.ts';
import { chapterFiles, contentFile } from '../data/contentFolders.ts';
import { readLevel } from '../data/levels/readLevel.ts';
import { posesJson } from '../data/poseFiles.ts';
import { DialogueLibrary } from '../dialogue/library.ts';
import { ENDING_LINES, GILES_CCTV, MINA_CCTV, MINA_EYE, MINA_GLASS, MINA_LINE } from '../world/setpieces/relayClimax.ts';
import { haleCommands, minaCommands, MINA_WRITE_POSE, NOTEBOOK_ITEM, RELAY_LINE_FALLBACK_S, wireRelayClimax } from './episodes/ep03/relayClimaxWiring.ts';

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

test("Hale stays available to the flood rig and returns to his intercom on reset", async () => {
  const events = new EventBus();
  const cmds: Array<[string, Record<string, unknown>]> = [];
  let here = true;
  const off = wireRelayClimax({ events, audio: quietAudio, isPlaying: () => true, npc: (a, s) => void cmds.push([a, { ...s }]), hasNpc: () => here });

  events.emit('relay:hale', { beat: 'appeal' });
  await flush();
  assert.ok(cmds.some(([a, s]) => a === 'npcMoveTo' && s['to'] === 'anchor:hale_booth_glass' && s['settle'] === 'hale_hand_glass'));
  events.emit('relay:hale', { beat: 'floating' });
  await flush();
  assert.ok(!cmds.some(([a]) => a === 'despawn'));
  assert.ok(!haleCommands('swept', false).some(([a, s]) => a === 'npcMoveTo' && !s['instant']));
  here = false;
  cmds.length = 0;
  events.emit('relay:hale', { beat: 'floating' });
  await flush();
  assert.equal(cmds[0]?.[0], 'spawn', 'legacy flooded save without a body');
  cmds.length = 0;
  events.emit('relay:hale', { beat: 'intercom', instant: true });
  await flush();
  assert.equal(cmds[0]?.[0], 'spawn', 'spawned again before he is posed');
  assert.ok(cmds.some(([a, s]) => a === 'npcAnim' && s['anim'] === 'hale_intercom'));
  off();
});

// ep03-left-outside D10: Mina in the relay.
test("Mina's beats become her NPC commands, Hale looks at her, and the notebook goes into her hand", async () => {
  const events = new EventBus();
  const cmds: Array<[string, Record<string, unknown>]> = [];
  const carried: Array<[string, string, boolean]> = [];
  const off = wireRelayClimax({
    events,
    audio: quietAudio,
    isPlaying: () => true,
    npc: (a, s) => void cmds.push([a, { ...s }]),
    hasNpc: () => true,
    carry: (npc, item, held) => void carried.push([npc, item, held]),
  });

  events.emit('relay:mina', { beat: 'gallery' });
  await flush();
  assert.ok(cmds.some(([a, s]) => a === 'npcMoveTo' && s['npc'] === 'mina' && s['to'] === 'anchor:relay_mina_glass' && s['instant'] === undefined), 'she walks to her mark');
  assert.deepEqual(carried.at(-1), ['mina', NOTEBOOK_ITEM, false], 'not holding the notebook yet');

  events.emit('relay:hale', { beat: 'mina' });
  await flush();
  assert.deepEqual(cmds.at(-1), ['npcLookAt', { npc: 'hale', target: [MINA_GLASS.x, MINA_GLASS.y + MINA_EYE, MINA_GLASS.z] }], 'Hale looks at her face');

  cmds.length = 0;
  events.emit('relay:mina', { beat: 'notebook' });
  await flush();
  assert.deepEqual(carried.at(-1), ['mina', NOTEBOOK_ITEM, true]);
  assert.deepEqual(cmds, [], 'the notebook is no command');

  events.emit('relay:state', { state: 'skybridge', silent: true });
  assert.deepEqual(carried.at(-1), ['mina', NOTEBOOK_ITEM, false], 'back on the bridge it is Okafor\'s again');
  off();

  assert.deepEqual(minaCommands('cameras', true), [['npcMoveTo', { npc: 'mina', to: 'anchor:relay_mina_cctv', settle: MINA_WRITE_POSE, settleReach: 0.9, speed: 1.35, instant: true }]]);
  assert.equal(minaCommands('to_okafor', false)[0]?.[1]['to'], 'player');
});

test('the relay keeps Giles under scene control between sequences for both walks', () => {
  const events = new EventBus();
  const calls: string[] = [];
  const off = wireRelayClimax({
    events, audio: quietAudio, isPlaying: () => true,
    npc: (action, step) => { calls.push(action === 'npcFollow' && step['stay'] ? 'stay' : action); },
  });
  events.emit('relay:giles', { beat: 'console' });
  events.emit('relay:giles', { beat: 'cameras' });
  assert.deepEqual(calls, ['stay', 'npcMoveTo', 'stay', 'npcMoveTo']);
  off();
});

test('restoring the completed watch releases the previous scripted gaze without a chair token', async () => {
  const events = new EventBus();
  const targets: unknown[] = [];
  const off = wireRelayClimax({
    events, audio: quietAudio, isPlaying: () => true,
    npc: (action, step) => {
      if (action === 'npcLookAt') targets.push(step['target']);
    },
  });
  events.emit('relay:mina', { beat: 'cameras', instant: true });
  await flush();
  assert.deepEqual(targets, ['none']);
  off();
});

test("Mina's seat is answered with its token only in the current writing pose beside Giles", async () => {
  const events = new EventBus();
  const seated: number[] = [];
  events.on('relay:mina_seated', ({ token }) => seated.push(token));
  let arrive!: () => void;
  let seatedPose = false;
  const check = () => events.emit('relay:check', { mark: 'chairs', ready: true });
  const cmds: string[] = [];
  let here = true;
  const off = wireRelayClimax({
    events,
    audio: quietAudio,
    isPlaying: () => true,
    npc: (a, s) => {
      cmds.push(`${a}:${String(s['target'] ?? s['to'] ?? '')}`);
      return a === 'npcMoveTo' ? new Promise<void>((r) => (arrive = r)) : undefined;
    },
    hasNpc: () => here,
    actor: id => id === 'giles' ? { ...GILES_CCTV, moving: false, pose: 'sit_chair' } :
      here ? { ...MINA_CCTV, moving: false, pose: seatedPose ? MINA_WRITE_POSE : 'idle' } : null,
  });

  events.emit('relay:mina', { beat: 'cameras', token: 5 });
  await flush();
  assert.deepEqual(seated, [], 'not while she is still walking');
  arrive();
  await flush();
  await flush();
  check();
  assert.deepEqual(seated, [], 'resolution alone cannot confirm arrival');
  seatedPose = true;
  check();
  check();
  assert.deepEqual(seated, [5]);
  assert.deepEqual(cmds, ['npcMoveTo:anchor:relay_mina_cctv', 'npcLookAt:none'], 'sat, her eyes go down to the notebook');

  here = false;
  events.emit('relay:mina', { beat: 'cameras', token: 6 });
  check();
  assert.deepEqual(seated, [5], 'a missing actor cannot confirm a seat');

  here = true;
  events.emit('relay:mina', { beat: 'cameras', token: 7 });
  await flush();
  events.emit('relay:clear', {});
  events.emit('relay:mina', { beat: 'answer' });
  arrive();
  await flush();
  check();
  assert.equal(cmds.filter(c => c === 'npcLookAt:none').length, 1, 'stale arrival cannot clear the restored gaze');
  assert.deepEqual(seated, [5]);
  off();
});

test("Mina's marks, pose and lines exist where the relay expects them", () => {
  const level = readLevel('stairwell') as {
    rooms: Array<{ id: string; anchors?: Array<{ id: string; pos: [number, number, number] }>; props?: Array<{ kit: string; pos: [number, number, number] }> }>;
  };
  const gallery = level.rooms.find((r) => r.id === 'H01_relay_gallery')!;
  for (const [id, at] of [['relay_mina_glass', MINA_GLASS], ['relay_mina_cctv', MINA_CCTV]] as const) {
    const a = gallery.anchors?.find((x) => x.id === id);
    assert.ok(a, `H01 anchor ${id}`);
    assert.deepEqual(a.pos, [at.x, at.y, at.z], `${id} is where the set piece stages her`);
  }
  // Spec skybridge-relay "Mina answers Hale": she answers at the dry gallery intercom, within reach of her mark.
  const talkback = gallery.props?.find((p) => p.kit === 'relay_gallery_intercom');
  assert.ok(talkback && Math.hypot(talkback.pos[0] - MINA_GLASS.x, talkback.pos[2] - MINA_GLASS.z) < 0.7, 'the gallery intercom stands at her mark');
  assert.ok(MINA_WRITE_POSE in posesJson.poses, `pose ${MINA_WRITE_POSE}`);

  const chapters = Object.fromEntries(chapterFiles().map((f) => [`data/${f.key}`, JSON.parse(readFileSync(f.url, 'utf8')) as unknown]));
  const library = new DialogueLibrary(JSON.parse(readFileSync(contentFile('dialogue', 'speakers.json'), 'utf8')), chapters);
  const speakers: Record<string, string> = { [MINA_LINE]: 'mina', relay_okafor_notebook: 'medic', relay_mina_names: 'mina' };
  for (const id of [MINA_LINE, ...ENDING_LINES]) assert.ok(library.hasLine(id), `line ${id}`);
  for (const [id, speaker] of Object.entries(speakers)) assert.equal(library.line(id).speaker, speaker, id);
  for (const id of [MINA_LINE, 'relay_mina_names']) assert.equal(library.line(id).audio, `assets/vo/${id}.mp3`, `${id} is wired as a voiced line`);
});

test('lost speech keeps the remaining subtitle time and a cleared scene ignores late completions', async () => {
  const events = new EventBus();
  const done: unknown[] = [];
  events.on('relay:line_done', event => done.push(event));
  let finish!: (reason: string) => void;
  const off = wireRelayClimax({
    events, audio: quietAudio, isPlaying: () => true, lineSeconds: () => 5,
    sayLine: () => new Promise(resolve => { finish = resolve; }),
  });
  for (const reason of ['stopped', 'interrupted']) {
    events.emit('relay:bark', { id: MINA_LINE, token: 1 });
    finish(reason);
    await flush();
    assert.deepEqual(done.pop(), { id: MINA_LINE, token: 1, minimum: 5 });
  }
  events.emit('relay:bark', { id: MINA_LINE, token: 2 });
  events.emit('relay:clear', {});
  finish('finished');
  await flush();
  assert.deepEqual(done, []);
  off();
});

test('a failed walk cannot confirm a seat, even with a previous writing pose', async () => {
  const events = new EventBus();
  const seats: number[] = [];
  events.on('relay:mina_seated', p => seats.push(p.token));
  const off = wireRelayClimax({
    events, audio: quietAudio, isPlaying: () => true,
    npc: () => Promise.reject(new Error('interrupted')),
    actor: id => id === 'mina' ? { ...MINA_CCTV, pose: MINA_WRITE_POSE, moving: false }
      : { ...GILES_CCTV, pose: 'sit_chair', moving: false },
  });
  events.emit('relay:mina', { beat: 'cameras', token: 12 });
  await flush();
  events.emit('relay:check', { mark: 'chairs', ready: true });
  assert.deepEqual(seats, []);
  off();
});
