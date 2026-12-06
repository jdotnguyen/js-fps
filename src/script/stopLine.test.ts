/**
 * The `stopLine` sequence step (ep01-playthrough-audit D15): ends one named line on the real SpeechManager and leaves the
 * rest alone. A playing line stops (its subtitle ends), a queued line is dropped, an unknown or finished line does nothing.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventBus } from '../core/events.ts';
import { DialogueLibrary } from '../dialogue/library.ts';
import { SpeechManager, type VoicePlayer } from '../dialogue/speech.ts';
import type { SequenceHost } from './host.ts';
import { SequenceManager } from './runtime.ts';
import { validateSequences } from './schema.ts';
import type { Flags, SequenceDef } from './types.ts';

const speakers: unknown = JSON.parse(readFileSync(new URL('../data/dialogue/speakers.json', import.meta.url), 'utf8'));
const L = (id: string): Record<string, unknown> => ({
  id, speaker: 'engineer', text: 'One two three.', emote: 'neutral', channel: 'local', priority: 'story', audio: null, minDuration: 1, choices: [],
});
const library = new DialogueLibrary(speakers, { 't.json': { chapter: 't', lines: [L('line_a'), L('line_b'), L('line_c')] } });

function setup(stopLines: string[]) {
  const bus = new EventBus();
  const log: string[] = [];
  const player: VoicePlayer = { play: () => ({ stop: () => undefined }) };
  bus.on('speech:started', (e) => log.push(`start ${e.id}`));
  bus.on('speech:ended', (e) => log.push(`end ${e.id} ${e.reason}`));
  bus.on('speech:dropped', (e) => log.push(`drop ${e.id}`));
  const sm = new SpeechManager(bus, library, player);
  const host: SequenceHost = {
    events: { on: () => () => undefined, emit: () => undefined },
    flags: {} as Flags,
    resolve: () => ({ x: 0, y: 0, z: 0 }),
    warn: (m) => log.push(`warn ${m}`),
    stopLine: (line) => sm.stop(line),
  };
  const [seq] = validateSequences({
    's.json': { id: 's', steps: stopLines.map((line) => ({ do: 'stopLine', line })) },
  }) as [SequenceDef];
  const m = new SequenceManager(host, [seq!]);
  return { sm, log, run: () => (m.start('s'), m.update(1 / 60)) };
}

test('stopLine ends a line that is playing, and only that line', () => {
  const { sm, log, run } = setup(['line_a']);
  sm.say('line_a');
  run();
  assert.deepEqual(log, ['start line_a', 'end line_a stopped']);
  assert.equal(sm.speaking(), null);
});

test('stopLine drops a queued line and leaves the playing one', () => {
  const { sm, log, run } = setup(['line_b']);
  sm.say('line_a');
  sm.say('line_b');
  run();
  assert.ok(!log.includes('start line_b'), 'the queued line never starts');
  assert.ok(log.includes('end line_b stopped') || log.includes('drop line_b'), log.join());
  assert.ok(!log.some((e) => e.startsWith('end line_a')), 'line_a keeps playing');
});

test('stopLine does nothing for an unknown or a finished line', () => {
  const { sm, log, run } = setup(['no_such_line', 'line_c']);
  sm.say('line_c');
  for (let t = 0; t < 3; t += 0.05) sm.update(0.05);
  assert.deepEqual(log, ['start line_c', 'end line_c finished']);
  run();
  assert.deepEqual(log, ['start line_c', 'end line_c finished'], 'no extra events, no warnings');
});

test('stopLine without a host hook is harmless', () => {
  const { run, log } = setup([]);
  run();
  assert.deepEqual(log, []);
});
