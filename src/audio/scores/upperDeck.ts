import type { Rng } from '../../core/rng.ts';
import type { RenderedScore } from '../scorePlayer.ts';
import { boxNote, MEDBAY_BEAT, PRIYA_MOTIF } from './medbay.ts';
import { edges, impact, midi, oneShotRoom, peak, saturate, scale, snapper, stereo, tom, withRoom, type Stereo } from './synth.ts';

export const UPPER_LOOP = MEDBAY_BEAT * 16;
const snap = snapper(UPPER_LOOP);
const tau = 2 * Math.PI;

function pair(s: Stereo, limit: number) {
  scale(s, limit / Math.max(peak(s), 0.001));
  return { left: s.l, right: s.r };
}

/** These phrases always start on their first note, even after a long wait at the window. */
function recollection(sr: number, rng: Rng) {
  const out = stereo(Math.round(sr * 11));
  // Felt softens the hammer transient. Slightly detuned strings decay against
  // a single bowed fifth. Release the pedal without resolving to the tonic.
  const strikes = [0.12, 2.18, 4.94];
  const weights = [0.87, 0.62, 0.48];
  for (const [note, beat] of PRIYA_MOTIF.slice(0, 3)) {
    const hz = midi(note - 12);
    const start = Math.round(strikes[beat]! * sr);
    let felt = 0;
    for (let i = start; i < out.l.length; i++) {
      const t = (i - start) / sr, w = tau * hz * t;
      // Two strings per key. The stretched upper partials die away first.
      const ring = Math.sin(w) + 0.64 * Math.sin(1.0019 * w + 0.15);
      const hammer = 0.83 * Math.sin(2.0006 * w) + 0.38 * Math.sin(3.002 * w)
        + Math.exp(-t * 4) * (0.28 * Math.sin(4.005 * w) + 0.17 * Math.sin(5.01 * w));
      const env = (1 - Math.exp(-t * 155)) * weights[beat]!;
      felt += (rng.range(-1, 1) - felt) * 0.17;
      const tap = (0.68 * felt + 0.38 * Math.sin(tau * 105 * t)) * Math.exp(-38 * t);
      const tone = env * (ring * (Math.exp(-t * 2.1) + 0.28 * Math.exp(-t * 0.55)) +
        hammer * Math.exp(-t * 3.1) + tap);
      out.l[i]! += tone;
      out.r[i]! += tone * 0.91;
    }
  }
  let bow = 0;
  let phase = 0;
  for (let i = 0; i < out.l.length; i++) {
    const t = i / sr;
    bow += 0.13 * (rng.range(-1, 1) - bow);
    phase += tau * midi(47) * (1 + 0.003 * Math.sin(t * 28 + 0.6 * Math.sin(t * 4)) + bow * 0.006) / sr;
    const body = Math.sin(phase) + 0.57 * Math.sin(phase * 2) + 0.41 * Math.sin(phase * 3)
      + 0.26 * Math.sin(phase * 4) + 0.14 * Math.sin(phase * 5) + 0.08 * Math.sin(phase * 7);
    const swell = Math.sin(Math.PI * Math.min(1, t / 9)) ** 2;
    const value = (body + 0.16 * bow) * swell * (0.29 + 0.035 * Math.sin(t * 3));
    out.l[i]! += value * 0.83;
    out.r[i]! += value;
  }
  return pair(edges(oneShotRoom(out, sr, 0.53, 3.6), sr, 0.08, 1.65), 0.36);
}

function memory(sr: number, kind: 'seat' | 'return', rng: Rng) {
  const torn = kind === 'return';
  const out = stereo(Math.round(sr * (5.6)));
  boxNote(out, sr, 0, torn ? 40 : 52, 0.33);
  for (const [note, beat] of PRIYA_MOTIF) {
    if (beat >= 3) break;
    const at = beat * MEDBAY_BEAT * (torn ? 0.5 : 1);
    boxNote(out, sr, at, note, 0.45);
    if (torn) boxNote(out, sr, at + 0.046, note - 13, 0.58, -27);
  }
  if (torn) {
    impact(out, sr, rng, 0, 0.93, 155);
    saturate(out, 2.1);
  }
  return pair(edges(oneShotRoom(out, sr, 0.46, 3.3), sr, 0.002, 0.45), torn ? 0.77 : 0.52);
}

export function renderUpperDeck(sr: number, rng: Rng): RenderedScore {
  const n = Math.round(sr * UPPER_LOOP);
  const hull = stereo(n), glass = stereo(n), steps = stereo(n), fracture = stereo(n);
  // Slightly beating, loop-aligned partials. Leave a hollow middle for the actors.
  for (let i = 0; i < n; i++) {
    const t = i / sr, phase = tau * i / n;
    const e = tau * snap(midi(28)) * t;
    const breath = 0.58 - 0.35 * Math.cos(phase * 2);
    const low = Math.sin(e) + Math.sin(tau * snap(midi(35)) * t) * 0.44;
    hull.l[i] = low * breath;
    hull.r[i] = low * (0.65 - 0.27 * Math.cos(phase * 2 + 0.7));
    const high = tau * snap(midi(71)) * t + 0.25 * Math.sin(phase * 5);
    glass.l[i] = Math.sin(high) + 0.75 * Math.sin(high + phase * 3);
    glass.r[i] = Math.sin(high + 0.4) + 0.75 * Math.sin(high - phase * 2);
  }
  for (let beat = 0; beat < 16; beat++) {
    const time = beat * MEDBAY_BEAT;
    tom(steps, sr, rng, time, 73, beat % 4 ? 0.48 : 0.86, -0.18);
    if (beat % 4 !== 2) tom(steps, sr, rng, time + 0.26, 98, 0.32, 0.3, 0.24);
  }
  for (const [note, beat] of PRIYA_MOTIF) {
    boxNote(fracture, sr, beat * MEDBAY_BEAT, note - 24, 0.54);
    boxNote(fracture, sr, beat * MEDBAY_BEAT + 0.09, note - 11, 0.3, 18);
  }
  // A short, dissonant double hit leaves room for Katie and the snarl.
  const shock = stereo(sr * 2);
  impact(shock, sr, rng, 0, 0.98, 117);
  impact(shock, sr, rng, 0.095, 0.75, 55);
  tom(shock, sr, rng, 0.12, 63, 0.88);
  const surge = stereo(sr * 4);
  impact(surge, sr, rng, 0, 0.9, 82);
  tom(surge, sr, rng, 0.33, 61, 0.75);
  return {
    sampleRate: sr,
    layers: {
      hull: pair(hull, 0.18), glass: pair(glass, 0.085),
      steps: pair(withRoom(steps, sr, 0.38), 0.27),
      fracture: pair(withRoom(saturate(fracture, 2), sr, 0.42), 0.21),
    },
    stingers: {
      shock: [pair(oneShotRoom(shock, sr, 0.32), 0.8)],
      seat: [memory(sr, 'seat', rng)], rail: [recollection(sr, rng)],
      return: [memory(sr, 'return', rng)], surge: [pair(oneShotRoom(surge, sr, 0.4), 0.71)],
    },
  };
}
