import { readFileSync } from 'node:fs';

/** Test helper: seconds of audio in a shipped MP3, its layer III frames less the info frame and the encoder's gapless trim. */
export function mp3Seconds(file: URL): number {
  const b = readFileSync(file);
  const kbpsV1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const kbpsV2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  const hz: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  // Skip an ID3v2 tag (its size is four 7-bit bytes).
  let i = b.toString('latin1', 0, 3) === 'ID3' ? 10 + ((b[6]! << 21) | (b[7]! << 14) | (b[8]! << 7) | b[9]!) : 0;
  let seconds = 0;
  while (i + 4 <= b.length) {
    const version = (b[i + 1]! >> 3) & 3;
    const kbps = (version === 3 ? kbpsV1 : kbpsV2)[b[i + 2]! >> 4];
    const rate = hz[version]?.[(b[i + 2]! >> 2) & 3];
    if (b[i] !== 0xff || (b[i + 1]! & 0xe0) !== 0xe0 || ((b[i + 1]! >> 1) & 3) !== 1 || !kbps || !rate) {
      i++;
      continue;
    }
    const samples = version === 3 ? 1152 : 576;
    const bytes = Math.floor(((samples / 8) * kbps * 1000) / rate) + ((b[i + 2]! >> 1) & 1);
    const frame = b.subarray(i, i + bytes);
    const info = Math.max(frame.indexOf('Info'), frame.indexOf('Xing'));
    if (seconds === 0 && info >= 0) {
      // The header frame holds no audio; its encoder tag says how many samples to trim from the two ends.
      const flags = frame.readUInt32BE(info + 4);
      const tag = info + 8 + (flags & 1 ? 4 : 0) + (flags & 2 ? 4 : 0) + (flags & 4 ? 100 : 0) + (flags & 8 ? 4 : 0);
      const [a, mid, c] = [frame[tag + 21]!, frame[tag + 22]!, frame[tag + 23]!];
      seconds -= (((a << 4) | (mid >> 4)) + (((mid & 0x0f) << 8) | c)) / rate;
    } else seconds += samples / rate;
    i += bytes;
  }
  return seconds;
}
