import { renderReverbIr } from '../audio/reverb.ts';
import { Rng } from '../core/rng.ts';
import type { SceneClips } from './twoWeeksBeforeAssets.ts';
import type { TimelineSchedule } from './twoWeeksBeforeTimeline.ts';

/**
 * The post-credits scene's own audio graph (openspec post-credits-two-weeks-before D7, D9): voice, music, crowd and bass
 * buses into one master. Everything is scheduled on the context's clock at once, so the picture (which samples the same
 * clock) cannot drift from it, and the room's sound is cut on the very instant of the bass hit.
 */

export interface SceneAudioOutput {
  ctx: AudioContext;
  /** Where the scene's master goes (the menu engine's master, which carries the master volume). */
  out: AudioNode;
  /** The player's volume settings, 0..1. */
  volumes: { voice: number; music: number; sfx: number };
}

/** The crowd beyond the shoji: muffled by the paper, a little of the next room's reverb, about 10 dB under the music. */
export const CROWD = { cutoff: 700, q: 0.7, dry: 0.6, wet: 0.25 } as const;
/** Seconds the room's sound takes to reach zero on the bass hit. */
const CUT = 0.008;
/** Seconds an abort takes to fade out, so cutting a waveform does not click. */
const FADE_OUT = 0.03;

export class SceneAudio {
  private readonly output: SceneAudioOutput;
  private readonly clips: SceneClips;
  private readonly after: (ms: number, fn: () => void) => void;
  private readonly nodes: AudioNode[] = [];
  private readonly sources: AudioBufferSourceNode[] = [];
  private master: GainNode | null = null;
  private bassEnded = false;
  private ringing = false;
  private done = false;

  constructor(output: SceneAudioOutput, clips: SceneClips, after: (ms: number, fn: () => void) => void) {
    this.output = output;
    this.clips = clips;
    this.after = after;
  }

  /** Schedule the whole scene, with scene time 0 at context time `t0`. */
  start(t0: number, plan: TimelineSchedule): void {
    const { ctx, out, volumes } = this.output;
    const master = this.keep(new GainNode(ctx, { gain: 1 }));
    master.connect(out);
    this.master = master;
    const bus = (level: number): GainNode => {
      const node = this.keep(new GainNode(ctx, { gain: level }));
      node.connect(master);
      return node;
    };
    const voice = bus(volumes.voice);
    const music = bus(volumes.music);
    const crowd = bus(volumes.sfx);
    const bass = bus(volumes.sfx);
    const hit = t0 + plan.bassHitAt;

    // The room's sound comes up with the picture and drops to nothing on the bass hit.
    const room = (into: AudioNode): GainNode => {
      const node = this.keep(new GainNode(ctx, { gain: 0 }));
      node.gain.setValueAtTime(0, t0 + plan.pictureAt);
      node.gain.linearRampToValueAtTime(1, t0 + plan.pictureAt + plan.fadeIn);
      node.gain.setValueAtTime(1, hit);
      node.gain.linearRampToValueAtTime(0, hit + CUT);
      node.connect(into);
      return node;
    };
    const loop = (buffer: AudioBuffer, into: AudioNode): void => {
      const source = this.source(buffer, true);
      source.connect(into);
      source.start(t0 + plan.pictureAt);
      source.stop(hit + CUT);
    };
    loop(this.clips.music, room(music));

    const crowdRoom = room(crowd);
    const muffle = this.keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: CROWD.cutoff, Q: CROWD.q }));
    const dry = this.keep(new GainNode(ctx, { gain: CROWD.dry }));
    const wet = this.keep(new GainNode(ctx, { gain: CROWD.wet }));
    const reverb = this.keep(new ConvolverNode(ctx, { buffer: this.nextRoom() }));
    muffle.connect(dry).connect(crowdRoom);
    muffle.connect(reverb).connect(wet).connect(crowdRoom);
    loop(this.clips.crowd, muffle);

    for (const line of plan.lines) {
      const buffer = this.clips.lines.get(line.id);
      if (!buffer) continue;
      const source = this.source(buffer, false);
      source.connect(voice);
      source.start(t0 + line.at);
    }

    const drone = this.source(this.clips.bassHit, false);
    drone.connect(bass);
    drone.onended = () => {
      this.bassEnded = true;
      if (this.ringing) this.release();
    };
    drone.start(hit);
  }

  /** The scene ran to its end: the bass hit rings out over the start of the scroll, then everything is let go. */
  end(): void {
    this.ringing = true;
    if (this.bassEnded) this.release();
  }

  /** Silence at once (Escape, a failure) and let everything go. */
  stop(): void {
    if (this.done || !this.master) return;
    this.done = true;
    const now = this.output.ctx.currentTime;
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

  private keep<T extends AudioNode>(node: T): T {
    this.nodes.push(node);
    return node;
  }

  private source(buffer: AudioBuffer, loop: boolean): AudioBufferSourceNode {
    const source = this.keep(new AudioBufferSourceNode(this.output.ctx, { buffer, loop }));
    this.sources.push(source);
    return source;
  }

  /** A small dry room, from the game's own impulse responses. */
  private nextRoom(): AudioBuffer {
    const { ctx } = this.output;
    const [left, right] = renderReverbIr(ctx.sampleRate, 'small_office', new Rng('two-weeks-crowd'));
    const ir = ctx.createBuffer(2, left.length, ctx.sampleRate);
    ir.copyToChannel(left, 0);
    ir.copyToChannel(right, 1);
    return ir;
  }
}
