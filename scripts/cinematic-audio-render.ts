/**
 * Renders the post-credits scene's generated sounds (openspec post-credits-two-weeks-before D9, post-credits-topside-call
 * D8), deterministically: the lounge track TAG FM 02, the blackout sound (the "bass hit") that ends the scene, and the
 * phone's call-end tone (three beeps, which the text-to-sound generator would only make as one long tone). All are
 * original and need only ffmpeg to encode.
 * TAG FM 01 came from a Python renderer that was never in the repo; this one follows the notes in
 * public/assets/audio/music/tag-fm/README.md.
 *
 *   node --experimental-strip-types scripts/cinematic-audio-render.ts              # both
 *   node --experimental-strip-types scripts/cinematic-audio-render.ts --only music
 *   node --experimental-strip-types scripts/cinematic-audio-render.ts --only hit
 *   node --experimental-strip-types scripts/cinematic-audio-render.ts --only end
 *
 * Dry 32-bit masters land in `previews/cinematic-audio/` (gitignored).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Rng } from '../src/core/rng.ts';

const ROOT = resolve(import.meta.dirname, '..');
const WORK = join(ROOT, 'previews/cinematic-audio');
const MUSIC_OUT = join(ROOT, 'public/assets/audio/music/tag-fm/tag-fm-02.mp3');
const HIT_OUT = join(ROOT, 'public/assets/audio/cinematic/two-weeks-bass-hit.mp3');
const END_OUT = join(ROOT, 'public/assets/audio/cinematic/phone-call-end.mp3');
/** The call-end tone sits well under the voices. */
const END_LUFS = -22;
const SR = 44100;
const TAU = Math.PI * 2;

const BPM = 84;
const BEAT = 60 / BPM;
/** Where the off-beat eighth lands in the beat. */
const SWING = 0.62;
const BARS = 32;
const LOOP = Math.round(BARS * 4 * BEAT * SR);
const MUSIC_LUFS = -24;
const SEED = 1977;

// ------------------------------------------------------------------ helpers

const hz = (note: string): number => {
  const m = /^([A-G])(b?)(\d)$/.exec(note);
  if (!m) throw new Error(`bad note "${note}"`);
  const semis = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1] as 'C'] - (m[2] ? 1 : 0);
  return 440 * 2 ** ((semis + (Number(m[3]) + 1) * 12 - 69) / 12);
};

/** Adds a voice into the loop at `at` seconds. What rings past the end wraps to the start, so the file loops. */
function add(buf: Float64Array, at: number, seconds: number, voice: (t: number) => number): void {
  const start = Math.round(at * SR);
  const n = Math.round(seconds * SR);
  const release = Math.min(n, Math.round(0.03 * SR));
  for (let i = 0; i < n; i++) {
    const tail = i > n - release ? (n - i) / release : 1;
    buf[(((start + i) % buf.length) + buf.length) % buf.length]! += voice(i / SR) * tail;
  }
}

/** One-pole lowpass. */
function lowpass(cutoff: number): (x: number) => number {
  const a = 1 - Math.exp((-TAU * cutoff) / SR);
  let y = 0;
  return (x) => (y += a * (x - y));
}

// ------------------------------------------------------------------ instruments

/** FM electric piano: a soft tine over a Rhodes-like body, with slow tremolo. */
function epiano(buf: Float64Array, at: number, f: number, dur: number, vel: number): void {
  add(buf, at, dur + 0.4, (t) => {
    const env = Math.min(1, t / 0.006) * Math.exp(-t / 1.5) * (t < dur ? 1 : Math.exp(-(t - dur) / 0.12));
    const index = 0.25 + 1.1 * vel * Math.exp(-t / 0.35);
    const body = Math.sin(TAU * f * t + index * Math.sin(TAU * f * t));
    const tine = 0.12 * vel * Math.exp(-t / 0.05) * Math.sin(TAU * f * 7 * t);
    return 0.11 * vel * env * (body + tine) * (1 + 0.18 * Math.sin(TAU * 4.2 * t));
  });
}

/** Vibraphone: a bar's fundamental and fourth partial, with the motor's tremolo. */
function vibes(buf: Float64Array, at: number, f: number, dur: number, vel: number): void {
  add(buf, at, dur + 0.9, (t) => {
    const env = Math.min(1, t / 0.004) * Math.exp(-t / 1.9) * (t < dur ? 1 : Math.exp(-(t - dur) / 0.3));
    const tone = Math.sin(TAU * f * t) + 0.22 * Math.exp(-t / 0.35) * Math.sin(TAU * f * 3.98 * t) + 0.05 * Math.exp(-t / 0.04) * Math.sin(TAU * f * 9.9 * t);
    return 0.2 * vel * env * tone * (1 - 0.22 * (0.5 + 0.5 * Math.sin(TAU * 4.8 * t)));
  });
}

/** Upright bass: a plucked, quickly darkening string. */
function bass(buf: Float64Array, at: number, f: number, dur: number, vel: number): void {
  add(buf, at, dur + 0.15, (t) => {
    const env = Math.min(1, t / 0.012) * Math.exp(-t / 0.9) * (t < dur ? 1 : Math.exp(-(t - dur) / 0.05));
    const tone = Math.sin(TAU * f * t) + 0.45 * Math.exp(-t / 0.25) * Math.sin(TAU * 2 * f * t) + 0.18 * Math.exp(-t / 0.12) * Math.sin(TAU * 3 * f * t);
    return 0.18 * vel * env * tone;
  });
}

/** String pad: two slightly detuned stacks with a slow swell. */
function pad(buf: Float64Array, at: number, f: number, dur: number, vel: number): void {
  add(buf, at, dur + 1.1, (t) => {
    const env = Math.min(1, t / 0.9) * (t < dur ? 1 : Math.max(0, 1 - (t - dur) / 1.1));
    let tone = 0;
    for (const detune of [0.9976, 1.0024]) for (let h = 1; h <= 4; h++) tone += Math.sin(TAU * f * detune * h * t + h) / (h * h);
    return 0.018 * vel * env * tone;
  });
}

/** Band-limited noise for the brushes: a swish across the beat, or a short tap. */
function brush(buf: Float64Array, rng: Rng, at: number, dur: number, vel: number, tap: boolean): void {
  const top = lowpass(tap ? 5200 : 3800);
  const bottom = lowpass(tap ? 900 : 1400);
  add(buf, at, dur, (t) => {
    const x = top(rng.range(-1, 1));
    const env = tap ? Math.min(1, t / 0.003) * Math.exp(-t / 0.07) : Math.sin((Math.PI * t) / dur) ** 2;
    return (tap ? 0.12 : 0.045) * vel * env * (x - bottom(x));
  });
}

/** A felt-beater kick, barely there. */
function kick(buf: Float64Array, at: number, vel: number): void {
  add(buf, at, 0.35, (t) => 0.12 * vel * Math.min(1, t / 0.004) * Math.exp(-t / 0.09) * Math.sin(TAU * (48 * t + 30 * 0.04 * (1 - Math.exp(-t / 0.04)))));
}

// ------------------------------------------------------------------ the tune

interface Chord {
  root: string;
  fifth: string;
  voicing: string[];
}
const chord = (root: string, fifth: string, ...voicing: string[]): Chord => ({ root, fifth, voicing });

/** The A section: 01's hook sits on darker, flat-side harmony than its F major original. */
const A: Chord[] = [
  chord('Bb1', 'F2', 'A3', 'D4', 'E4'), // Bbmaj7#11
  chord('A1', 'E2', 'G3', 'C4', 'E4'), // Am7
  chord('G1', 'D2', 'F3', 'A3', 'Bb3', 'D4'), // Gm9
  chord('C2', 'G1', 'E3', 'Bb3', 'D4'), // C9
  chord('F1', 'C2', 'Ab3', 'C4', 'Eb4', 'G4'), // Fm9
  chord('Db2', 'Ab1', 'F3', 'C4', 'Eb4'), // Dbmaj9
  chord('G1', 'Db2', 'F3', 'Bb3', 'Db4'), // Gm7b5
  chord('C2', 'G1', 'E3', 'Bb3', 'Db4'), // C7b9
];
const B: Chord[] = [
  chord('Eb2', 'Bb1', 'Gb3', 'Bb3', 'Db4', 'F4'), // Ebm9
  chord('Db2', 'Ab1', 'F3', 'Ab3', 'C4'), // Dbmaj7
  chord('Gb1', 'Db2', 'F3', 'Bb3', 'C4'), // Gbmaj7#11
  chord('F1', 'C2', 'Ab3', 'C4', 'Eb4'), // Fm7
  chord('Bb1', 'F2', 'Ab3', 'Db4', 'F4'), // Bbm7
  chord('Eb2', 'Bb1', 'G3', 'Db4', 'F4'), // Eb9
  chord('G1', 'Db2', 'F3', 'Bb3', 'Db4'), // Gm7b5
  chord('C2', 'G1', 'E3', 'Bb3', 'Eb4'), // C7#9
];

/** A melody note: bar within the section, beat from 0 (x.5 is the swung off-beat), length in beats, pitch. */
type Note = readonly [bar: number, beat: number, beats: number, pitch: string];
const MELODY_A: Note[] = [
  // The 01 hook, then the same shape a step higher.
  [0, 0, 1, 'A4'], [0, 1, 1.5, 'C5'], [0, 2.5, 0.5, 'E5'], [0, 3, 1, 'D5'],
  [1, 0, 1.5, 'C5'], [1, 1.5, 0.5, 'D5'], [1, 2, 2, 'A4'],
  [2, 0, 1, 'Bb4'], [2, 1, 1.5, 'D5'], [2, 2.5, 0.5, 'F5'], [2, 3, 1, 'E5'],
  [3, 0, 1.5, 'D5'], [3, 1.5, 0.5, 'E5'], [3, 2, 2, 'Bb4'],
  // A slower answer that sinks.
  [4, 0, 3, 'Ab4'], [4, 3, 1, 'G4'],
  [5, 0, 1.5, 'F4'], [5, 1.5, 2.5, 'C5'],
  [6, 0, 1.5, 'Bb4'], [6, 1.5, 0.5, 'Db5'], [6, 2, 2, 'G4'],
  [7, 0, 3, 'E4'],
];
const MELODY_B: Note[] = [
  [0, 0, 4, 'F5'],
  [1, 0, 1.5, 'Db5'], [1, 1.5, 2.5, 'Ab4'],
  [2, 0, 3, 'C5'], [2, 3, 1, 'Bb4'],
  [3, 0, 3.5, 'Ab4'],
  [4, 0, 1.5, 'Db5'], [4, 1.5, 2.5, 'F5'],
  [5, 0, 1.5, 'Eb5'], [5, 1.5, 2.5, 'Db5'],
  [6, 0, 3, 'Bb4'], [6, 3, 1, 'Db5'],
  [7, 0, 2.5, 'E5'],
];

function renderMusic(): Float64Array {
  const rng = new Rng(SEED);
  const dry = new Float64Array(LOOP);
  const when = (bar: number, beat: number): number => {
    const whole = Math.floor(beat);
    const off = beat - whole === 0.5 ? SWING : beat - whole;
    return (bar * 4 + whole + off) * BEAT + rng.range(-0.008, 0.008);
  };
  const vel = (v: number): number => v * rng.range(0.88, 1.08);
  const sections = [A, A, B, A];
  sections.forEach((chords, s) => {
    const bridge = chords === B;
    chords.forEach((c, i) => {
      const bar = s * 8 + i;
      for (const [k, n] of c.voicing.entries()) {
        epiano(dry, when(bar, 0) + k * 0.012, hz(n), 1.5 * BEAT, vel(0.62));
        if (!bridge) epiano(dry, when(bar, 2.5) + k * 0.008, hz(n), 0.9 * BEAT, vel(0.4));
        if (s > 0) pad(dry, when(bar, 0), hz(n), 3.8 * BEAT, bridge ? 1 : 0.6);
      }
      bass(dry, when(bar, 0), hz(c.root), 1.8 * BEAT, vel(0.9));
      bass(dry, when(bar, 2), hz(c.fifth), 1.4 * BEAT, vel(0.7));
      if (i % 4 === 3) bass(dry, when(bar, 3.5), hz(c.root), 0.35 * BEAT, vel(0.5));
      kick(dry, when(bar, 0), vel(0.7));
      for (let beat = 0; beat < 4; beat++) {
        brush(dry, rng, when(bar, beat), BEAT, vel(0.8), false);
        if (beat % 2 === 1) brush(dry, rng, when(bar, beat), 0.25, vel(0.6), true);
      }
    });
    for (const [bar, beat, beats, pitch] of bridge ? MELODY_B : MELODY_A) {
      // The second A drops an octave, so the hook comes back lower and further away.
      const f = hz(pitch) / (s === 1 ? 2 : 1);
      vibes(dry, when(s * 8 + bar, beat), f, beats * BEAT, vel(s === 1 ? 0.55 : 0.62));
    }
  });
  const tone = lowpass(6000);
  // Run the filter around the loop once first, so its state matches at the seam.
  for (const x of dry) tone(x);
  return reverb(dry.map(tone), 1.2, 0.2);
}

/** A small room (Schroeder combs and allpasses). Run over two passes of the loop, so the tail wraps seamlessly. */
function reverb(dry: Float64Array, rt: number, wet: number): Float64Array {
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ line: new Float64Array(d), i: 0, g: 10 ** ((-3 * d) / (SR * rt)), damp: lowpass(3500) }));
  const passes = [225, 556].map((d) => ({ line: new Float64Array(d), i: 0 }));
  const out = new Float64Array(dry.length);
  for (let k = 0; k < dry.length * 2; k++) {
    const x = dry[k % dry.length]!;
    let y = 0;
    for (const c of combs) {
      const v = c.line[c.i]!;
      c.line[c.i] = x + c.damp(v) * c.g;
      c.i = (c.i + 1) % c.line.length;
      y += v / combs.length;
    }
    for (const p of passes) {
      const v = p.line[p.i]!;
      const u = y + 0.5 * v;
      p.line[p.i] = u;
      p.i = (p.i + 1) % p.line.length;
      y = v - 0.5 * u;
    }
    if (k >= dry.length) out[k - dry.length] = x + wet * y;
  }
  return out;
}

// ------------------------------------------------------------------ the bass hit

/**
 * The blackout: a deep drone that is simply there on the black frame and sinks away over about 4 s, like power draining
 * out of the room. It has no knock or noise burst, and next to nothing above the low end. Two tones a little apart beat
 * against each other, over a low rumble; quiet second and third harmonics let smaller speakers carry it. It starts on
 * its first sample, so the scene can schedule it on the black frame.
 */
function renderHit(): Float64Array {
  const rng = new Rng(SEED + 1);
  const seconds = 4.5;
  const rumble = [60, 60, 60].map(lowpass);
  const dark = [220, 220, 220].map(lowpass);
  const out = new Float64Array(Math.round(seconds * SR));
  let phase = 0;
  let beating = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR;
    const f = 34 + 12 * Math.exp(-t / 0.9);
    phase += (TAU * f) / SR;
    beating += (TAU * f * 1.045) / SR;
    // Quick enough to read as instant, slow enough not to click.
    const attack = t < 0.025 ? Math.sin((Math.PI / 2) * (t / 0.025)) ** 2 : 1;
    // Held before it dies away: a fast decay would make it a drum hit.
    const env = Math.exp(-Math.max(0, t - 0.7) / 1.3) * Math.min(1, (seconds - t) / 1.2);
    const tone = Math.sin(phase) + 0.5 * Math.sin(beating) + 0.22 * Math.sin(2 * phase) + 0.08 * Math.sin(3 * beating);
    const low = rumble.reduce((x, filter) => filter(x), rng.range(-1, 1));
    out[i] = dark.reduce((x, filter) => filter(x), attack * env * (tone + 6 * low));
  }
  return out;
}

// ------------------------------------------------------------------ files

/** Mono 32-bit float WAV. */
/**
 * The phone hanging up: three short beeps stepping down (F5, D5, B4), each 110 ms with soft 6 ms edges and 90 ms apart, a
 * little square in tone (odd harmonics) as a phone's small speaker plays them.
 */
function renderCallEnd(): Float64Array {
  const beep = 0.11;
  const gap = 0.09;
  const edge = 0.006;
  const out = new Float64Array(Math.round((3 * beep + 2 * gap + 0.25) * SR));
  ['F5', 'D5', 'B4'].forEach((note, i) => {
    const f = hz(note);
    add(out, i * (beep + gap), beep, (t) => {
      const env = Math.min(1, t / edge, (beep - t) / edge);
      const tone = Math.sin(TAU * f * t) + Math.sin(TAU * 3 * f * t) / 6 + Math.sin(TAU * 5 * f * t) / 14;
      return 0.5 * Math.max(0, env) * tone;
    });
  });
  return out;
}

function writeWav(path: string, samples: Float64Array): void {
  const header = Buffer.alloc(44);
  const bytes = samples.length * 4;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + bytes, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(3, 20); // IEEE float
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(32, 34);
  header.write('data', 36);
  header.writeUInt32LE(bytes, 40);
  const data = Buffer.alloc(bytes);
  samples.forEach((v, i) => data.writeFloatLE(v, i * 4));
  writeFileSync(path, Buffer.concat([header, data]));
}

function normalizePeak(samples: Float64Array, db: number): Float64Array {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const gain = 10 ** (db / 20) / peak;
  return samples.map((v) => v * gain);
}

/** Integrated loudness in LUFS, as ffmpeg's ebur128 measures it. */
function loudness(path: string): number {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' });
  const found = [...run.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
  if (run.status !== 0 || !found) throw new Error(`could not measure ${path}:\n${run.stderr}`);
  return Number(found[1]);
}

function encode(wav: string, out: string, gainDb: number, bitrate: string): void {
  mkdirSync(dirname(out), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', wav, '-af', `volume=${gainDb.toFixed(2)}dB`, '-ac', '1', '-ar', String(SR), '-b:a', bitrate, out], { stdio: 'inherit' });
  console.log(`[cinematic-audio] ${out}: ${loudness(out).toFixed(1)} LUFS`);
}

const onlyAt = process.argv.indexOf('--only');
const only = onlyAt >= 0 ? process.argv[onlyAt + 1] : undefined;
if (only !== undefined && only !== 'music' && only !== 'hit' && only !== 'end') throw new Error(`--only takes "music", "hit" or "end", not "${only}"`);
mkdirSync(WORK, { recursive: true });
if (only === undefined || only === 'music') {
  const wav = join(WORK, 'tag-fm-02.wav');
  writeWav(wav, normalizePeak(renderMusic(), -3));
  encode(wav, MUSIC_OUT, MUSIC_LUFS - loudness(wav), '96k');
}
if (only === undefined || only === 'end') {
  const wav = join(WORK, 'phone-call-end.wav');
  writeWav(wav, normalizePeak(renderCallEnd(), -3));
  encode(wav, END_OUT, END_LUFS - loudness(wav), '64k');
}
if (only === undefined || only === 'hit') {
  const wav = join(WORK, 'bass-hit.wav');
  writeWav(wav, normalizePeak(renderHit(), -2));
  encode(wav, HIT_OUT, 0, '128k');
}
