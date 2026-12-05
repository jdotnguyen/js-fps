import type * as THREE from 'three';
import { Rng } from '../core/rng.ts';
import type { AudioEngine } from './engine.ts';

/**
 * In-world radio (intro-sequence spec / ADR-0023 "TAG FM"): a music file played through a small,
 * old speaker. The chain matches public/assets/audio/music/tag-fm/README.md so the game
 * sounds like tag-fm-01-radio-preview.wav:
 *   wow/flutter delay -> (+ hiss, crackle) -> HP 300 -> LP 3500 x2 -> peak 1.2 kHz
 *   -> tanh saturation -> LP 4500 -> level -> HRTF panner at the radio -> reach gain -> ambience bus.
 * It is diegetic, so it goes on the ambience bus, not the music bus.
 */

/** Tracks by id, as sequences name them (`{ "do": "radio", "track": "tag_fm_01" }`). */
export const RADIO_TRACKS: Record<string, string> = {
  tag_fm_01: 'assets/audio/music/tag-fm/tag-fm-01.mp3',
};

export const RADIO_FX = {
  wowHz: 0.5,
  wowDepth: 0.00045,
  flutterHz: 6,
  flutterDepth: 0.000012,
  baseDelay: 0.004,
  hissLevel: 0.005, // ~ -46 dBFS RMS
  hissDriftHz: 0.125,
  hissDrift: 0.25,
  cracklesPerSecond: 4,
  popsPerSecond: 0.3,
  highpass: 300,
  lowpass: 3500,
  peakHz: 1200,
  peakDb: 2.5,
  drive: 2.2,
  /** Level into the shaper so peaks sit near 0.7 (the dry mix peaks at -1.2 dBFS). */
  preGain: 0.8,
  postLowpass: 4500,
  /** -1.5 dB after band-limiting, as in the preview. */
  outGain: 0.84,
};

/**
 * Metres from the radio where it starts to fade out and where it is silent. The panner's inverse falloff never reaches
 * zero (its `maxDistance` only applies to the linear model), so without this the radio carries across the station.
 */
export const RADIO_REACH = { fadeFrom: 20, silentAt: 25 } as const;

/** The share of the radio that carries `distance` metres: all of it in the room, none beyond its reach. */
export function radioReach(distance: number): number {
  const { fadeFrom, silentAt } = RADIO_REACH;
  return Math.min(1, Math.max(0, (silentAt - distance) / (silentAt - fadeFrom)));
}

/** `tanh(drive * x) / tanh(drive)` sampled over -1..1, for a WaveShaperNode. */
export function saturationCurve(drive = RADIO_FX.drive, n = 2048): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(n);
  const norm = Math.tanh(drive);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(drive * x) / norm;
  }
  return curve;
}

/**
 * A loopable bed of crackle: sparse clicks (log-normal sizes, ~ -30 dBFS) plus rare bigger
 * pops (~ -24 dBFS), each a few-sample decaying burst so they read as dust, not digital ticks.
 */
export function crackleBuffer(sampleRate: number, seconds: number, rng: Rng, opts = RADIO_FX): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.floor(sampleRate * seconds));
  const place = (count: number, level: number): void => {
    for (let k = 0; k < count; k++) {
      const at = Math.floor(rng.next() * out.length);
      // Log-normal amplitude around `level`.
      const g = level * Math.exp((rng.next() + rng.next() + rng.next() - 1.5) * 0.9);
      const len = 6 + Math.floor(rng.next() * 18);
      const sign = rng.next() < 0.5 ? -1 : 1;
      for (let i = 0; i < len; i++) {
        const j = (at + i) % out.length; // wraps, so the bed loops cleanly
        const env = Math.exp(-i / (len * 0.25));
        out[j] = (out[j] ?? 0) + sign * g * env * (i % 2 === 0 ? 1 : -0.6);
      }
    }
  };
  place(Math.round(opts.cracklesPerSecond * seconds), 0.03);
  place(Math.round(opts.popsPerSecond * seconds), 0.06);
  return out;
}

/** White noise, for the hiss bed. */
export function noiseBuffer(sampleRate: number, seconds: number, rng: Rng): Float32Array<ArrayBuffer> {
  const out = new Float32Array(Math.floor(sampleRate * seconds));
  for (let i = 0; i < out.length; i++) out[i] = rng.next() * 2 - 1;
  return out;
}

/**
 * The cheap radio's sound (ep02-ending-and-credits D5), built once for every radio so they all sound the same: the
 * track through the wow/flutter delay, the hiss and crackle beds, then the speaker's filters and saturation, out of
 * `output` at `gain`. The in-world radio puts its panner after it; the credits' office radio plays it as it is.
 */
export interface RadioChain {
  readonly output: AudioNode;
  /** Start everything at context time `at`, the track `offset` seconds in. */
  start(at: number, offset: number): void;
  /** Stop the sources and disconnect every node. */
  stop(): void;
}

export function buildRadioChain(ctx: BaseAudioContext, buffer: AudioBuffer, rng: Rng, gain = 1): RadioChain {
  const fx = RADIO_FX;
  const sr = ctx.sampleRate;
  const sources: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [];
  const keep = <T extends AudioNode>(n: T): T => {
    nodes.push(n);
    return n;
  };

  // Music through a wobbling delay (wow + flutter). It loops: the track ends, the station plays it again.
  const music = new AudioBufferSourceNode(ctx, { buffer, loop: true });
  const delay = keep(new DelayNode(ctx, { delayTime: fx.baseDelay, maxDelayTime: 0.02 }));
  for (const [hz, depth] of [[fx.wowHz, fx.wowDepth], [fx.flutterHz, fx.flutterDepth]] as const) {
    const lfo = new OscillatorNode(ctx, { frequency: hz });
    lfo.connect(keep(new GainNode(ctx, { gain: depth }))).connect(delay.delayTime);
    sources.push(lfo);
  }
  const pre = keep(new GainNode(ctx, { gain: fx.preGain }));
  music.connect(delay).connect(pre);
  sources.push(music);

  // Hiss: band-limited noise with a slow level drift.
  const hissBuf = ctx.createBuffer(1, sr * 4, sr);
  hissBuf.copyToChannel(noiseBuffer(sr, 4, rng), 0);
  const hiss = new AudioBufferSourceNode(ctx, { buffer: hissBuf, loop: true });
  const hissGain = keep(new GainNode(ctx, { gain: fx.hissLevel }));
  const drift = new OscillatorNode(ctx, { frequency: fx.hissDriftHz });
  drift.connect(keep(new GainNode(ctx, { gain: fx.hissLevel * fx.hissDrift }))).connect(hissGain.gain);
  hiss.connect(keep(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1450, Q: 0.35 }))).connect(hissGain).connect(pre);
  sources.push(hiss, drift);

  // Crackle bed (9 s loop, so the pattern doesn't line up with the 64 s track).
  const crackBuf = ctx.createBuffer(1, Math.floor(sr * 9), sr);
  crackBuf.copyToChannel(crackleBuffer(sr, 9, rng), 0);
  const crackle = new AudioBufferSourceNode(ctx, { buffer: crackBuf, loop: true });
  crackle.connect(keep(new BiquadFilterNode(ctx, { type: 'highpass', frequency: 900 }))).connect(pre);
  sources.push(crackle);

  // Speaker: HP 300, 4th-order LP 3500, small-cabinet bump, saturation, post LP.
  let node: AudioNode = pre;
  const chain: AudioNode[] = [
    new BiquadFilterNode(ctx, { type: 'highpass', frequency: fx.highpass, Q: 0.707 }),
    new BiquadFilterNode(ctx, { type: 'lowpass', frequency: fx.lowpass, Q: 0.541 }),
    new BiquadFilterNode(ctx, { type: 'lowpass', frequency: fx.lowpass, Q: 1.307 }),
    new BiquadFilterNode(ctx, { type: 'peaking', frequency: fx.peakHz, Q: 1, gain: fx.peakDb }),
    new WaveShaperNode(ctx, { curve: saturationCurve(), oversample: '2x' }),
    new BiquadFilterNode(ctx, { type: 'lowpass', frequency: fx.postLowpass, Q: 0.707 }),
    new GainNode(ctx, { gain: fx.outGain * gain }),
  ];
  for (const n of chain) node = node.connect(keep(n));

  return {
    output: node,
    start(at, offset) {
      for (const s of sources) {
        if (s === music) music.start(at, offset % buffer.duration);
        else s.start(at);
      }
    },
    stop() {
      for (const s of sources) {
        try {
          s.stop();
        } catch {
          /* already stopped */
        }
      }
      for (const n of nodes) n.disconnect();
    },
  };
}

/**
 * The credits' office radio (ep02-ending-and-credits D5): the cheap radio's chain with no panner and no reach, a
 * steady, faint level into `out` (the menu engine's music bus, so it follows the music volume). It loops the track
 * until it fades out.
 */
export interface OfficeRadio {
  /** Fade out over `seconds`, then stop and free everything. */
  fadeOut(seconds: number): void;
  /** Stop at once and free everything. */
  stop(): void;
}

export function startOfficeRadio(ctx: BaseAudioContext, out: AudioNode, buffer: AudioBuffer, opts: { level: number; fadeIn: number; offset?: number; rng?: Rng }): OfficeRadio {
  const chain = buildRadioChain(ctx, buffer, opts.rng ?? new Rng('office radio'));
  const level = new GainNode(ctx, { gain: 0 });
  chain.output.connect(level).connect(out);
  const now = ctx.currentTime;
  level.gain.setValueAtTime(0, now);
  if (opts.fadeIn > 0) level.gain.linearRampToValueAtTime(opts.level, now + opts.fadeIn);
  else level.gain.setValueAtTime(opts.level, now);
  chain.start(now, opts.offset ?? 0);
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const stop = (): void => {
    if (stopped) return;
    stopped = true;
    if (timer !== null) clearTimeout(timer);
    chain.stop();
    level.disconnect();
  };
  return {
    fadeOut(seconds) {
      if (stopped || timer !== null) return;
      const t = ctx.currentTime;
      level.gain.cancelScheduledValues(t);
      level.gain.setValueAtTime(level.gain.value, t);
      level.gain.linearRampToValueAtTime(0, t + Math.max(0.01, seconds));
      timer = setTimeout(stop, Math.max(0.01, seconds) * 1000 + 100);
    },
    stop,
  };
}

interface Playing {
  track: string;
  stop: () => void;
}

export class RadioPlayer {
  private readonly audio: AudioEngine;
  private readonly decoded = new Map<string, Promise<AudioBuffer | null>>();
  private playing: Playing | null = null;
  private readonly rng = new Rng('radio');

  constructor(audio: AudioEngine) {
    this.audio = audio;
  }

  get track(): string | null {
    return this.playing?.track ?? null;
  }

  /** Start a track at a world position (replacing whatever was playing). null stops. */
  play(track: string | null, at: THREE.Vector3 | null, opts: { gain?: number } = {}): void {
    this.stop();
    if (!track) return;
    const url = RADIO_TRACKS[track];
    if (!url) {
      console.warn(`[radio] no track "${track}"`);
      return;
    }
    const token = { track, stop: () => undefined } as Playing;
    this.playing = token;
    void this.load(url).then((buffer) => {
      if (!buffer || this.playing !== token) return;
      token.stop = this.start(buffer, at, opts.gain ?? 1);
    });
  }

  stop(): void {
    this.playing?.stop();
    this.playing = null;
  }

  private load(url: string): Promise<AudioBuffer | null> {
    let p = this.decoded.get(url);
    if (!p) {
      p = fetch(import.meta.env.BASE_URL + url)
        .then((r) => {
          if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
          return r.arrayBuffer();
        })
        .then((b) => this.audio.ctx.decodeAudioData(b))
        .catch((err: unknown) => {
          console.warn(`[radio] could not load ${url}`, err);
          return null;
        });
      this.decoded.set(url, p);
    }
    return p;
  }

  private start(buffer: AudioBuffer, at: THREE.Vector3 | null, gain: number): () => void {
    const ctx = this.audio.ctx;
    const radio = buildRadioChain(ctx, buffer, this.rng, gain);
    const nodes: AudioNode[] = [];
    const keep = <T extends AudioNode>(n: T): T => {
      nodes.push(n);
      return n;
    };
    let node: AudioNode = radio.output;
    let unwatch = (): void => undefined;
    if (at) {
      node = node.connect(
        keep(
          new PannerNode(ctx, {
            panningModel: 'HRTF',
            distanceModel: 'inverse',
            refDistance: 1.5,
            maxDistance: 40,
            rolloffFactor: 1.4,
            positionX: at.x,
            positionY: at.y,
            positionZ: at.z,
          }),
        ),
      );
      const from = at.clone();
      const reach = keep(new GainNode(ctx, { gain: 0 }));
      let heard: number | null = null;
      unwatch = this.audio.watchListener((ear) => {
        const next = Math.round(radioReach(from.distanceTo(ear)) * 100) / 100;
        if (next === heard) return;
        if (heard === null) reach.gain.value = next;
        else reach.gain.setTargetAtTime(next, ctx.currentTime, 0.15);
        heard = next;
      });
      node = node.connect(reach);
    }
    node.connect(this.audio.buses.ambience);

    // Start the music at a random point so every visit doesn't begin on bar 1.
    radio.start(ctx.currentTime + 0.05, this.rng.next() * buffer.duration);
    return () => {
      unwatch();
      radio.stop();
      for (const n of nodes) n.disconnect();
    };
  }
}
