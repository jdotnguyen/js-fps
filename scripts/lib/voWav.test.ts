import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wavSpeech } from './voWav.ts';

const chunk = (id: string, body: Buffer): Buffer => {
  const head = Buffer.alloc(8);
  head.write(id, 0);
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body, Buffer.alloc(body.length % 2)]);
};

const wav = (data: Buffer, after: Buffer[] = []): Buffer => {
  const fmt = Buffer.alloc(16);
  fmt.writeUInt16LE(1, 0);
  fmt.writeUInt16LE(1, 2);
  fmt.writeUInt32LE(24000, 4);
  fmt.writeUInt32LE(48000, 8);
  fmt.writeUInt16LE(2, 12);
  fmt.writeUInt16LE(16, 14);
  return chunk('RIFF', Buffer.concat([Buffer.from('WAVE'), chunk('fmt ', fmt), chunk('data', data), ...after]));
};

const pcm = Buffer.from(new Int16Array([0, 16384, -16384, 32767]).buffer);
const heard = [0, 0.5, -0.5, 32767 / 32768];

test('bare PCM wrapped once reads as it is', () => {
  const read = wavSpeech(wav(pcm));
  assert.equal(read.sampleRate, 24000);
  assert.deepEqual([...read.samples], heard.map(Math.fround));
});

test('a reply that was already a WAV: only its speech is read, not its header or content credentials', () => {
  const reply = wav(pcm, [chunk('C2PA', Buffer.from('jumbc2pa content credentials '.repeat(40)))]);
  const read = wavSpeech(wav(reply));
  assert.equal(read.sampleRate, 24000);
  assert.deepEqual([...read.samples], heard.map(Math.fround));
});

test('a file with no data chunk is refused', () => {
  assert.throws(() => wavSpeech(chunk('RIFF', Buffer.from('WAVE'))), /no data chunk/);
});
