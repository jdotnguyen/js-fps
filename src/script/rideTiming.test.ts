/**
 * The train ride against the shipped voice clips (openspec fix-r13d-r16-finale): the real `r15a_train_ride` script,
 * ride controller and speech manager, with each line lasting as long as its MP3. Re-recording a clip so that it no
 * longer fits its slot fails here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ControlStack } from '../actors/control.ts';
import { mp3Seconds } from '../audio/mp3TestKit.ts';
import { EventBus, type EventName } from '../core/events.ts';
import type { DialogueLine } from '../data/types/dialogue.ts';
import { DialogueLibrary } from '../dialogue/library.ts';
import { SpeechManager, type VoicePlayer } from '../dialogue/speech.ts';
import { TransitRideController } from '../game/transitRide.ts';
import type { SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';

const json = (rel: string): unknown => JSON.parse(readFileSync(new URL(rel, import.meta.url), 'utf8'));
const climax = 'data/episodes/ep01/sequences/action_climax.json';
const defs = validateSequences({ [climax]: json(`../${climax}`) }).filter((d) => d.id === 'r15a_train_ride' || d.id === 'r16_arrival_finale');
const library = new DialogueLibrary(json('../data/dialogue/speakers.json'), { 'slice01_action.json': json('../data/episodes/ep01/dialogue/slice01_action.json') });

const clipSeconds = new Map<string, number>();
function lineSeconds(line: DialogueLine): number {
  let s = clipSeconds.get(line.id);
  if (s === undefined) {
    s = mp3Seconds(new URL(`../../public/${line.audio!}`, import.meta.url));
    assert.ok(s > 0.5, `${line.id}: read its clip length`);
    clipSeconds.set(line.id, s);
  }
  // What the voice player adds around a recording (voicePlayer.ts).
  return s + (line.channel === 'radio' ? 0.16 : 0.08) + (line.channel === 'pa' && line.paChime ? 0.82 : 0);
}

/** Board the train and run until the finale starts. `longer`: extra seconds on a line's clip. */
async function ride(longer: Record<string, number> = {}) {
  const events = new EventBus();
  let now = 0;
  const marks: Array<{ t: number; name: string }> = [];
  const mark = (name: string): void => void marks.push({ t: now, name });
  const player: VoicePlayer = { play: ({ line }) => ({ duration: lineSeconds(line) + (longer[line.id] ?? 0), stop() {} }) };
  const speech = new SpeechManager(events, library, player);
  events.on('speech:started', (e) => mark(`say ${e.id}`));
  events.on('speech:ended', (e) => mark(`${e.reason} ${e.id}`));
  for (const name of ['transit:stage:pullout', 'transit:stage:arrival', 'transit:stage:arrived', 'transit:arrived_r16']) {
    events.on(name as EventName, () => mark(name));
  }
  const control = new ControlStack();
  const base: Partial<SequenceHost> = {
    events: events as unknown as SequenceHost['events'],
    flags: { r11_powered: true, r15a_ready_to_depart: true },
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => mark(`warn ${m}`),
    pushControl: (over, owner) => control.push(over, owner),
    walkTo: () => Promise.resolve(),
    say: (line, opts) => speech.say(line, opts),
    setLight: (room, pattern) => (mark(`room ${room} ${pattern}`), true),
    sfx: (id) => mark(`sfx ${id}`),
    npc: () => undefined,
    squadRegroup: () => [],
    squadPlaceIn: () => [],
    squadCatchUpIn: () => [],
    inRoom: () => true,
  };
  // Everything the script does that this test does not measure succeeds and does nothing.
  const host = new Proxy(base, { get: (t, k) => (k in t ? t[k as keyof SequenceHost] : () => true) }) as SequenceHost;
  const sequences = new SequenceManager(host, defs);
  const train = new TransitRideController({
    events,
    level: { propState: () => null, setPropTransform: () => true, anchor: () => null },
    player: { body: { x: 48, y: 0.5, z: 38, vy: 0, grounded: true }, yaw: 0, pitch: 0, placeAtEye() {}, applyCamera() {} },
  });
  events.emit('trigger:r15a_boarded' as EventName, {} as never);
  const first = (name: string): number | undefined => marks.find((m) => m.name === name)?.t;
  for (let frame = 1; frame <= 180 * 60 && first('transit:arrived_r16') === undefined; frame++) {
    now = frame / 60;
    sequences.update(1 / 60);
    train.update(1 / 60);
    speech.update(1 / 60);
    await Promise.resolve();
    await Promise.resolve();
  }
  const at = (name: string): number => {
    const t = first(name);
    assert.ok(t !== undefined, `"${name}" happened`);
    return t;
  };
  assert.deepEqual(marks.filter((m) => m.name.startsWith('warn')), []);
  return { marks, at, finale: sequences.isRunning('r16_arrival_finale') };
}

test('the power-loss announcement plays alone between the interrupted call and arrival', async () => {
  const r = await ride();
  const cutoff = r.at('finished r15a_heins_04');
  const arrival = r.at('transit:stage:arrival');
  const afterCall = r.marks.filter(m => m.t > cutoff && m.t < arrival);
  assert.deepEqual(afterCall.filter(m => m.name.startsWith('say ')).map(m => m.name), ['say r16_pa_01']);
  assert.ok(r.at('finished r16_pa_01') <= arrival);
});

test('an announcement that runs past the arrival never makes the script miss it', async () => {
  const r = await ride({ r16_pa_01: 8 });
  assert.ok(r.at('finished r16_pa_01') > r.at('transit:stage:arrival'), 'the line really is late');
  const ready = Math.max(r.at('transit:stage:arrived'), r.at('finished r15a_okafor_03'));
  const quiet = r.at('transit:arrived_r16') - ready;
  assert.ok(quiet <= 2, `the finale starts ${quiet.toFixed(1)} s after the last arrival line and the stop`);
});
