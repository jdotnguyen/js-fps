import { renderReverbIr, type ReverbPreset } from '../audio/reverb.ts';
import { Rng } from '../core/rng.ts';

/**
 * A cutscene's own audio graph (openspec post-credits-two-weeks-before D7, D9; post-credits-topside-call D2, D8;
 * ep02-sub-descent-cinematic D2): buses into one master, a phone line, and the lines, all scheduled on the context's
 * clock at once, so the picture (which samples the same clock) cannot drift from it. A scene's own mix (its beds, its
 * cues) is scheduled on top (topsideCallAudio.ts). It ends in one of two ways: stopped at once (`stop`: a skip, a
 * failure), or let ring out (`end`) until its tail has played, then let go.
 */

export interface SceneAudioOutput {
  ctx: AudioContext;
  /** Where the scene's master goes (the menu engine's master, which carries the master volume). */
  out: AudioNode;
  /** The player's volume settings, 0..1. */
  volumes: { voice: number; music: number; sfx: number };
}

/** What the player asks of a scene's sound once scheduled. */
export interface SceneSound {
  /** The scene ran to its end: let the tail ring out, then let everything go. */
  end(): void;
  /** Silence at once and let everything go. */
  stop(): void;
}

/**
 * A phone line (topside-call D2): the voice band only, a little presence, a touch of distortion and a compressor that
 * keeps it level, at Topside's level: both voices measure about 8 dB over the lounge track (2026-11-30). Into the voice bus.
 */
export const PHONE_LINE = { highpass: 300, lowpass: 3400, presence: { frequency: 1500, gain: 4, q: 1 }, drive: 2.2, makeup: 1 } as const;

/** A soft clipping curve for the phone line's waveshaper: tanh at `drive`, scaled back to unity at full scale. */
export function phoneCurve(drive: number, points = 1024): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    const x = (i / (points - 1)) * 2 - 1;
    curve[i] = Math.tanh(drive * x) / Math.tanh(drive);
  }
  return curve;
}

/** Seconds an abort takes to fade out, so cutting a waveform does not click. */
const FADE_OUT = 0.03;

export class SceneAudioGraph implements SceneSound {
  readonly output: SceneAudioOutput;
  readonly ctx: AudioContext;
  private readonly after: (ms: number, fn: () => void) => void;
  private readonly nodes: AudioNode[] = [];
  private readonly sources: AudioBufferSourceNode[] = [];
  private master: GainNode | null = null;
  private tailEnded = false;
  private ringing = false;
  private done = false;

  constructor(output: SceneAudioOutput, after: (ms: number, fn: () => void) => void) {
    this.output = output;
    this.ctx = output.ctx;
    this.after = after;
    const master = this.keep(new GainNode(output.ctx, { gain: 1 }));
    master.connect(output.out);
    this.master = master;
  }

  /** A bus into the master at `level`. */
  bus(level: number): GainNode {
    const node = this.keep(new GainNode(this.ctx, { gain: level }));
    node.connect(this.master!);
    return node;
  }

  /** The lines, each at its scene time from `t0`, on the voice bus, or through `phone` for those in `onPhone`. */
  lines(t0: number, cues: ReadonlyArray<{ id: string; at: number }>, clips: ReadonlyMap<string, AudioBuffer>, voice: AudioNode, phone: AudioNode | null, onPhone: ReadonlySet<string>): void {
    for (const line of cues) {
      const buffer = clips.get(line.id);
      if (!buffer) continue;
      const source = this.source(buffer, false);
      source.connect(phone && onPhone.has(line.id) ? phone : voice);
      source.start(t0 + line.at);
    }
  }

  /** The phone line's chain (`PHONE_LINE`), ending in `into`; its input is returned. */
  phoneLine(into: AudioNode): AudioNode {
    const { ctx } = this;
    const { presence } = PHONE_LINE;
    const chain = [
      new BiquadFilterNode(ctx, { type: 'highpass', frequency: PHONE_LINE.highpass, Q: 0.7 }),
      new BiquadFilterNode(ctx, { type: 'lowpass', frequency: PHONE_LINE.lowpass, Q: 0.7 }),
      new BiquadFilterNode(ctx, { type: 'peaking', frequency: presence.frequency, Q: presence.q, gain: presence.gain }),
      new WaveShaperNode(ctx, { curve: phoneCurve(PHONE_LINE.drive), oversample: '2x' }),
      new DynamicsCompressorNode(ctx, { threshold: -26, knee: 6, ratio: 4, attack: 0.004, release: 0.12 }),
      new GainNode(ctx, { gain: PHONE_LINE.makeup }),
    ].map((node) => this.keep(node));
    chain.slice(1).reduce<AudioNode>((from, node) => from.connect(node), chain[0]!);
    chain.at(-1)!.connect(into);
    return chain[0]!;
  }

  /** A room's impulse response from the game's own (audio/reverb.ts), the same every time for a seed. */
  room(kind: ReverbPreset, seed: string): AudioBuffer {
    const { ctx } = this;
    const [left, right] = renderReverbIr(ctx.sampleRate, kind, new Rng(seed));
    const ir = ctx.createBuffer(2, left.length, ctx.sampleRate);
    ir.copyToChannel(left, 0);
    ir.copyToChannel(right, 1);
    return ir;
  }

  /** The scene's last sound, which rings on past its end: once it has played and the scene has ended, all is let go. */
  tail(source: AudioBufferSourceNode): void {
    source.onended = () => {
      this.tailEnded = true;
      if (this.ringing) this.release();
    };
  }

  end(): void {
    this.ringing = true;
    if (this.tailEnded) this.release();
  }

  stop(): void {
    if (this.done || !this.master) return;
    this.done = true;
    const now = this.ctx.currentTime;
    const gain = this.master.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(0, now + FADE_OUT);
    for (const source of this.sources) source.stop(now + FADE_OUT);
    this.after(FADE_OUT * 1000 + 50, () => this.disconnect());
  }

  private release(): void {
    if (this.done) return;
    this.done = true;
    this.disconnect();
  }

  private disconnect(): void {
    for (const source of this.sources) source.onended = null;
    for (const node of this.nodes) node.disconnect();
    this.sources.length = 0;
    this.nodes.length = 0;
    this.master = null;
  }

  keep<T extends AudioNode>(node: T): T {
    this.nodes.push(node);
    return node;
  }

  source(buffer: AudioBuffer, loop: boolean): AudioBufferSourceNode {
    const source = this.keep(new AudioBufferSourceNode(this.ctx, { buffer, loop }));
    this.sources.push(source);
    return source;
  }
}
