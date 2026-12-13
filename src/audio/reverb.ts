import type { Rng } from '../core/rng.ts';
import { impulseResponse, type Buf, type IrShape } from './dsp.ts';

/**
 * Per-room reverb presets (spec audio-mix: Room reverb). Each is a procedural impulse response; rooms pick one
 * with the `atmosphere.reverb` key in level data. `freight_hall` is opt-in for Episode 2's Freight Storage only
 * (ep02-freight-sound-and-escape D4); other rooms asking for an unknown name such as `large_hall` still get the corridor.
 */
export const REVERB_PRESETS = ['metal_corridor', 'metal_hall', 'small_office', 'flooded', 'freight_hall'] as const;
export type ReverbPreset = (typeof REVERB_PRESETS)[number];

export const DEFAULT_REVERB: ReverbPreset = 'metal_corridor';

/** Seconds to crossfade between two presets on a room change. */
export const REVERB_CROSSFADE = 0.5;

/**
 * A band of the tail that rings a little longer and louder: the low-mid body of a big steel and concrete space. Added
 * back on top of the tail through a 0 dB-peak band-pass, so the rest of the response is unchanged.
 */
export interface ReverbResonance {
  /** Centre, Hz. */
  hz: number;
  /** Band-pass Q: higher is narrower and rings longer. */
  q: number;
  /** Share of the band-passed tail added back (0.5 is about +3.5 dB at the centre). */
  mix: number;
}

export interface ReverbSpec {
  rt60: number;
  /** Wet level at the output of the convolver. */
  level: number;
  shape: IrShape;
  resonance?: ReverbResonance;
}

export const REVERB_SPECS: Record<ReverbPreset, ReverbSpec> = {
  // Short and bright: hard walls close together.
  metal_corridor: {
    rt60: 1.6,
    level: 0.55,
    shape: {
      cutoff: 6000, darken: 2.2, floor: 300, predelay: 0,
      taps: [[0.007, 0.7, 0], [0.011, 0.55, 1], [0.017, 0.45, 0], [0.023, 0.4, 1], [0.031, 0.3, 0], [0.043, 0.25, 1]],
    },
  },
  // Long and open: late first reflection, widely spaced echoes off a far ceiling.
  metal_hall: {
    rt60: 3.2,
    level: 0.5,
    shape: {
      cutoff: 5000, darken: 1.4, floor: 350, predelay: 0.022,
      taps: [[0.012, 0.5, 0], [0.027, 0.45, 1], [0.049, 0.35, 0], [0.071, 0.3, 1], [0.097, 0.22, 0], [0.131, 0.18, 1]],
    },
  },
  // Dry: soft furnishings, almost no tail.
  small_office: {
    rt60: 0.5,
    level: 0.4,
    shape: {
      cutoff: 4500, darken: 3.5, floor: 400, predelay: 0.003,
      taps: [[0.004, 0.6, 0], [0.007, 0.45, 1], [0.011, 0.3, 0]],
    },
  },
  // Dark and long: sound through water, sparse reflections.
  flooded: {
    rt60: 3.8,
    level: 0.65,
    shape: {
      cutoff: 1800, darken: 1.0, floor: 150, predelay: 0.012,
      taps: [[0.015, 0.4, 0], [0.034, 0.3, 1], [0.062, 0.22, 0]],
    },
  },
  // Freight Storage (ep02-freight-sound-and-escape D4): the metal hall made bigger and darker. A short predelay and modest
  // first taps keep direct sounds precise. Reflections are spaced wide, as off far racks and walls. The tail loses its top
  // sooner and keeps a low-mid body. It stays no longer than `flooded`, so it adds no convolution cost beyond what the
  // station already pays. Audition starting point; tune by ear at the D6 listening positions.
  freight_hall: {
    rt60: 3.5,
    level: 0.48,
    shape: {
      cutoff: 3800, darken: 1.8, floor: 240, predelay: 0.018,
      taps: [[0.016, 0.42, 0], [0.036, 0.36, 1], [0.061, 0.3, 0], [0.09, 0.25, 1], [0.126, 0.19, 0], [0.171, 0.14, 1]],
    },
    resonance: { hz: 170, q: 2.5, mix: 0.5 },
  },
};

export function isReverbPreset(name: string): name is ReverbPreset {
  return (REVERB_PRESETS as readonly string[]).includes(name);
}

/** Unknown or missing names fall back to the corridor, so a typo in level data is not silent-fatal. */
export function resolveReverb(name: string | undefined): ReverbPreset {
  return name !== undefined && isReverbPreset(name) ? name : DEFAULT_REVERB;
}

export function renderReverbIr(sr: number, preset: ReverbPreset, rng: Rng): [Buf, Buf] {
  const spec = REVERB_SPECS[preset];
  const ir = impulseResponse(sr, spec.rt60, rng.fork(`reverb:${preset}`), spec.shape);
  if (spec.resonance) for (const ch of ir) addResonance(ch, sr, spec.resonance);
  return ir;
}

/** Add a band-passed copy of `ch` back onto itself, in place (RBJ band-pass, constant 0 dB peak gain). */
function addResonance(ch: Buf, sr: number, r: ReverbResonance): void {
  const w0 = (2 * Math.PI * r.hz) / sr;
  const alpha = Math.sin(w0) / (2 * r.q);
  const a0 = 1 + alpha;
  const b0 = alpha / a0;
  const a1 = (-2 * Math.cos(w0)) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < ch.length; i++) {
    const x = ch[i]!;
    const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    ch[i] = x + r.mix * y;
  }
}
