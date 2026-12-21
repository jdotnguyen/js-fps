/**
 * The three records at Josh's, authored and printed offline like TAG FM 02.
 * Run node --experimental-strip-types scripts/road-records.ts with ffmpeg on PATH.
 * The stereo cabinet is a single positional emitter, so print a mono mix.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Rng } from '../src/core/rng.ts';

const dir = join(import.meta.dirname, '../public/assets/audio/music/road');
mkdirSync(dir, { recursive: true });
const sr = 32000;
const tau = Math.PI * 2;
type Part = 'pluck' | 'piano' | 'strings' | 'bass' | 'pulse' | 'kick' | 'hat' | 'brush' | 'brass';

function record(name: string, bars: number, bpm: number) {
  const rng = new Rng(name);
  const beat = 60 / bpm;
  const mix = new Float32Array(Math.round(bars * beat * 4 * sr));
  function note(at: number, key: number, duration: number, velocity: number, part: Part) {
    const start = Math.round(at * beat * sr);
    const count = Math.round(duration * beat * sr);
    const phase = tau * 440 * 2 ** ((key - 69) / 12) / sr;
    const gain = velocity * rng.range(.93, 1.04);
    let last = 0;
    for (let i = 0; i < count; i++) {
      const t = i / sr;
      const u = i / count;
      const a = phase * i;
      let y: number;
      switch (part) {
        case 'piano':
          y = Math.exp(-1.9 * t) * (Math.sin(a) + .4 * Math.sin(2.002 * a) + .21 * Math.sin(3.012 * a) * Math.exp(-3 * t));
          break;
        case 'strings':
          y = Math.min(1, 2.8 * t) * Math.sin(u * Math.PI) *
            (Math.sin(a) + .6 * Math.sin(a * 1.005 + .22 * Math.sin(32 * t)) + .27 * Math.sin(a * 2.002) +
             .12 * Math.sin(3 * a) + .08 * Math.sin(a * 4.01));
          break;
        case 'pluck':
          y = Math.exp(-3 * t) * (.85 * Math.sin(a) + .27 * Math.sin(2 * a) + .18 * Math.sin(3.002 * a)) +
            Math.exp(-17 * t) * (.26 * Math.sin(5.012 * a) + .18 * Math.sin(7.028 * a) + .13 * rng.range(-1, 1));
          break;
        case 'bass':
          y = Math.exp(-1.4 * t) * (Math.sin(a) + Math.sin(a * 2) * .32 + .13 * Math.sin(a * 3));
          break;
        case 'pulse':
          y = Math.exp(-1.85 * t) * (Math.sin(a) + .45 * Math.sin(1.013 * a) + .33 * Math.sin(3 * a) + .12 * Math.sin(a * 5));
          break;
        case 'brass':
          y = Math.min(1, t * 45) * (Math.sin(a) + .7 * Math.sin(2 * a) + .52 * Math.sin(3 * a) + .18 * Math.sin(5.01 * a));
          break;
        case 'kick':
          y = Math.exp(-14 * t) * Math.sin(tau * (52 * t - 2 * Math.exp(-40 * t)));
          break;
        default: {
          const noise = rng.range(-1, 1);
          y = Math.exp(-6 * u) * (part === 'hat' ? noise - last : noise + last);
          last = noise;
        }
      }
      const idx = (start + i) % mix.length;
      mix[idx] = mix[idx]! + gain * y * Math.min(1, t * 400, 9 * (1 - u));
    }
  }
  function print() {
    // Cross the seam with the same short room reflections as every other note.
    const dry = mix.slice();
    let peak = 0;
    for (let i = 0; i < dry.length; i++) {
      let sum = dry[i]!;
      for (let n = 1; n <= 5; n++) sum += (.17 / n) * dry[(i + dry.length - n * 3041) % dry.length]!;
      mix[i] = sum;
      peak = Math.max(peak, Math.abs(sum));
    }
    const out = join(dir, name + '.mp3');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(sr),
      '-ac', '1', '-i', 'pipe:0', '-af', 'volume=' + (.73 / peak), '-c:a', 'libmp3lame', '-b:a', '96k', out],
      { input: Buffer.from(mix.buffer) });
  }
  return { note, print };
}

// Sunday Service • loose fingerpicked major sevenths, walking bass and brushes.
{
  const { note, print } = record('sunday-service', 24, 82);
  const changes = [[41, 57, 60, 64, 67], [40, 55, 59, 62, 67], [38, 53, 57, 60, 65], [36, 52, 55, 59, 62],
    [34, 53, 57, 62, 65], [33, 52, 57, 60, 64], [31, 53, 57, 58, 62], [36, 52, 55, 58, 62]];
  for (let i = 0; i < 24; i++) {
    const c = changes[i % 8]!;
    const bar = i * 4;
    note(bar, c[0]!, 1.85, .56, 'bass');
    note(bar + 2, c[0]! + (i % 4 === 3 ? 12 : 7), 1.4, .42, 'bass');
    [1, 3, 2, 4, 1, 2, 3, 2].forEach((key, j) => {
      const t = bar + (j >> 1) + (j % 2 ? .58 : 0);
      note(t + .01, c[key]!, 1.42, j % 4 ? .43 : .54, 'pluck');
      note(t, 0, .29, j % 2 ? .032 : .052, 'hat');
    });
    for (const j of [1, 3]) note(bar + j + .015, 0, .44, .11, 'brush');
    if (i >= 8 && i < 20) {
      note(bar + .56, c[i % 2 ? 3 : 2]! + 12, 1.5, .24, 'piano');
      note(bar + 2.55, c[i % 3 ? 2 : 1]! + 12, 1.2, .21, 'piano');
    }
  }
  print();
}

// Atlantic Avenue • alternating octave bass, sixteenth pickups and a high answer.
{
  const { note, print } = record('atlantic-avenue', 32, 118);
  const changes = [[33, 57, 60, 64], [29, 57, 60, 65], [36, 55, 60, 64], [31, 55, 59, 62]];
  for (let i = 0; i < 32; i++) {
    const c = changes[i % 4]!;
    const bar = i * 4;
    for (let j = 0; j < 4; j++) {
      note(bar + j, 0, .73, .8, 'kick');
      if (j % 2) note(bar + j, 0, .6, .34, 'brush');
      note(bar + j + .5, 0, .33, .12, 'hat');
      note(bar + j, c[0]!, .41, .56, 'pulse');
      note(bar + j + .5, c[0]! + 12, .31, .43, 'pulse');
      if (i < 24 || i > 27) note(bar + j + .5, c[[1, 3, 2, 3][j]!]!, .35, .25, 'pulse');
    }
    if (i % 8 >= 4) {
      note(bar + .75, c[2]! + 12, .8, .23, 'pulse');
      note(bar + 1.75, c[3]! + 12, .32, .22, 'pulse');
      note(bar + 2.25, c[1]! + 12, 1.6, .24, 'pulse');
    }
    for (const key of c.slice(1)) note(bar, key, 4.45, .15, 'strings');
  }
  print();
}

// Static Harbour • slow open piano voicings with a suspended string line.
{
  const { note, print } = record('static-harbour', 16, 62);
  const changes = [[38, 50, 57, 64, 65], [34, 53, 57, 62, 65], [41, 48, 57, 60, 67], [36, 48, 55, 62, 64]];
  for (let i = 0; i < 16; i++) {
    const c = changes[i % 4]!;
    const at = i * 4;
    for (let j = 0; j <= 4; j++) {
      note(at + [0, .52, 1, 1.55, 2.6][j]!, c[j]!, 3.3, j ? .33 : .47, 'piano');
      if (i > 1 && j > 0 && j < 4) note(at + j * .02, c[j]!, 5.8, .105, 'strings');
    }
    if (i % 2) note(at + 3, c[2]! + 12, 2.2, .27, 'piano');
  }
  print();
}

// Two tuned reeds for the car and, transposed, the distant outgoing ferry.
{
  const { note, print } = record('twin-reed', 1, 240);
  note(0, 68, 1.95, .43, 'brass');
  note(.018, 71, 1.9, .41, 'brass');
  print();
}
