import { Rng } from '../core/rng.ts';
import { SceneAudioGraph, type SceneAudioOutput, type SceneSound } from './sceneAudio.ts';
import type { SubDescentSchedule } from './subDescentTimeline.ts';

/**
 * The Sub Descent's mix (openspec ep02-sub-descent-cinematic D5, D9, D10; sub-descent-scene "The sound of the sub"), on
 * the shared scene graph (sceneAudio.ts). The scene never leaves the cabin, so everything the sub makes is heard from
 * inside it, close and a little boxy: the deep sea through the hull, the motor and the water over the hull play from the
 * first picture to the cut, with the creaks, groans, pings and ballast at their times. The shape's moan is far off
 * outside, through the hull's muffle. Josh is dry with a small-room send (the cabin); the caller's murmur and the line's
 * break-up are the bleed from his earbud (already baked as such, D10). The clamps cut the beds dead on the cut to black and
 * ring out over it.
 */

export interface SubDescentClips {
  ambience: AudioBuffer;
  motor: AudioBuffer;
  water: AudioBuffer;
  creak: readonly AudioBuffer[];
  groan: readonly AudioBuffer[];
  ping: AudioBuffer;
  ballast: AudioBuffer;
  flicker: AudioBuffer;
  moan: AudioBuffer;
  dropout: AudioBuffer;
  surfacing: AudioBuffer;
  /** His own phone buzzing on the table. */
  buzz: AudioBuffer;
  clamps: AudioBuffer;
  lines: ReadonlyMap<string, AudioBuffer>;
}

/**
 * Levels on the effects bus (2026-12-02, with the deep-sea bed added 2026-12-03): the beds sit well under Josh (the hull
 * water is about 5 LU louder than the motor as recorded), the one-shots a little over the beds.
 */
export const SUB_MIX = {
  ambience: 0.6,
  motor: 0.85,
  water: 0.32,
  oneShot: 0.55,
  moan: 0.9,
  flicker: 0.7,
  dropout: 0.55,
  surfacing: 0.8,
  /**
   * His own phone on the table behind him, buzzing on the wood. The recording is loud (about -10 LUFS): at 0.2 it sits
   * about 8 dB under Josh and 7 dB over the beds, across the cabin from him.
   */
  buzz: 0.2,
  clamps: 1,
  /** The shape's sub-bass swell (2026-12-03): felt more than heard, so set high; the hull's muffle passes it whole. */
  swell: 1.1,
  /** Josh's small-room send. */
  roomSend: 0.16,
  /**
   * The murmur's level from the earbud (2026-12-03, after the user heard none of it): its clips are baked 22 dB under
   * Josh (D10), about -42 LUFS in their 300-1800 Hz band, where the hull water bed sits near -34 LUFS, so at 1 it was
   * masked whole. At 5 (+14 dB) it clears the water by about 6 dB in that band and stays about 11 dB under Josh: a
   * voice, faint, from his ear. Only the lines take it; the dropout keeps its own level.
   */
  murmur: 5,
} as const;
/** Inside: a little boxy (a peak in the low mids) and dull at the top. Through the hull: muffled, with a long wet tail. */
export const INSIDE = { peak: 320, gain: 3, q: 1.1, lowpass: 6500 } as const;
export const THROUGH_HULL = { lowpass: 520, dry: 0.7, wet: 0.55 } as const;
/**
 * The shape's swell (D5, sub-descent-scene "The sound of the sub"): it starts `lead` seconds before the pass and runs
 * `seconds`, rising over `rise` and dying over `fall`. A sine gliding `sub` Hz (from, peak, end) under low rumbling
 * noise, and a layer gliding `upper` Hz, a little driven so its harmonics carry on speakers too small for the sub.
 */
export const SWELL = { lead: 1, seconds: 9.5, rise: 2.6, fall: 3.4, sub: [28, 40, 30], upper: [64, 76, 66], noise: 0.45, upperLevel: 0.32 } as const;

/** The swell, rendered: mono samples at `sampleRate`, peaking at 0.9. Pure, so a test can listen to its shape. */
export function renderSwell(sampleRate: number, seed = 'sub-descent-swell'): Float32Array<ArrayBuffer> {
  const n = Math.round(SWELL.seconds * sampleRate);
  const out = new Float32Array(n);
  const rng = new Rng(seed);
  const glide = ([from, peak, end]: readonly number[], u: number): number => (u < 0.5 ? from! + (peak! - from!) * (u / 0.5) : peak! + (end! - peak!) * ((u - 0.5) / 0.5));
  let subPhase = 0;
  let upperPhase = 0;
  let rumble = 0;
  let rumble2 = 0;
  const pole = 1 - Math.exp((-2 * Math.PI * 45) / sampleRate);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const u = t / SWELL.seconds;
    const rise = Math.min(1, t / SWELL.rise);
    const fall = Math.min(1, (SWELL.seconds - t) / SWELL.fall);
    const env = Math.sin((Math.PI / 2) * Math.max(0, Math.min(rise, fall))) ** 2;
    subPhase += (2 * Math.PI * glide(SWELL.sub, u)) / sampleRate;
    upperPhase += (2 * Math.PI * glide(SWELL.upper, u)) / sampleRate;
    // Rumble: white noise through two gentle low-pass poles.
    rumble += pole * (rng.range(-1, 1) - rumble);
    rumble2 += pole * (rumble - rumble2);
    const upper = Math.tanh(2.2 * Math.sin(upperPhase)) / Math.tanh(2.2);
    const v = env * (Math.sin(subPhase) + SWELL.noise * rumble2 * 6 + SWELL.upperLevel * upper * (0.6 + 0.4 * env));
    out[i] = v;
    peak = Math.max(peak, Math.abs(v));
  }
  const gain = peak > 0 ? 0.9 / peak : 0;
  for (let i = 0; i < n; i++) out[i]! *= gain;
  return out;
}

/** Seconds the beds take to reach silence on the cut to black. */
const CUT = 0.008;

export function startSubDescentAudio(
  output: SceneAudioOutput,
  clips: SubDescentClips,
  after: (ms: number, fn: () => void) => void,
  t0: number,
  plan: SubDescentSchedule,
  fromEarbud: ReadonlySet<string>,
): SceneSound {
  const graph = new SceneAudioGraph(output, after);
  const { ctx } = graph;
  const { volumes } = output;
  const voice = graph.bus(volumes.voice);
  const sfx = graph.bus(volumes.sfx);
  const cut = t0 + plan.cutAt;

  // The sub's sound, from inside the cabin, faded up with the first picture and cut dead on the cut to black.
  const sub = graph.keep(new GainNode(ctx, { gain: 0 }));
  sub.gain.setValueAtTime(0, t0 + plan.pictureAt);
  sub.gain.linearRampToValueAtTime(1, t0 + plan.pictureAt + Math.max(0.05, plan.fadeIn));
  sub.gain.setValueAtTime(1, cut);
  sub.gain.linearRampToValueAtTime(0, cut + CUT);
  const boxy = graph.keep(new BiquadFilterNode(ctx, { type: 'peaking', frequency: INSIDE.peak, gain: INSIDE.gain, Q: INSIDE.q }));
  const dull = graph.keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: INSIDE.lowpass, Q: 0.7 }));
  sub.connect(boxy).connect(dull).connect(sfx);
  // The hull's muffle, for what is outside: far, low and wide.
  const muffle = graph.keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: THROUGH_HULL.lowpass, Q: 0.7 }));
  const dry = graph.keep(new GainNode(ctx, { gain: THROUGH_HULL.dry }));
  const wet = graph.keep(new GainNode(ctx, { gain: THROUGH_HULL.wet }));
  const wide = graph.keep(new ConvolverNode(ctx, { buffer: graph.room('flooded', 'sub-descent-outside') }));
  muffle.connect(dry).connect(sfx);
  muffle.connect(wide).connect(wet).connect(sfx);

  const play = (buffer: AudioBuffer, into: AudioNode, at: number, level: number, loop = false): AudioBufferSourceNode => {
    const gain = graph.keep(new GainNode(ctx, { gain: level }));
    const source = graph.source(buffer, loop);
    source.connect(gain).connect(into);
    source.start(at);
    return source;
  };
  for (const [buffer, level] of [[clips.ambience, SUB_MIX.ambience], [clips.motor, SUB_MIX.motor], [clips.water, SUB_MIX.water]] as const) {
    play(buffer, sub, t0 + plan.pictureAt, level, true).stop(cut + CUT);
  }
  const roles = { creak: clips.creak, groan: clips.groan, ping: [clips.ping], ballast: [clips.ballast] } as const;
  for (const cue of plan.oneShots) {
    const takes = roles[cue.sound];
    const buffer = takes[(cue.variant ?? 0) % takes.length]!;
    play(buffer, sub, t0 + cue.at, SUB_MIX.oneShot * (cue.gain ?? 1)).stop(cut + CUT);
  }
  play(clips.moan, muffle, t0 + plan.moanAt, SUB_MIX.moan);
  // Under it, the swell: dry, straight to the effects bus (a reverb would only smear the low end).
  const samples = renderSwell(ctx.sampleRate);
  const swell = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  swell.copyToChannel(samples, 0);
  play(swell, sfx, t0 + plan.shapeAt - SWELL.lead, SUB_MIX.swell).stop(cut + CUT);
  play(clips.flicker, sfx, t0 + plan.flickerAt, SUB_MIX.flicker);

  // Josh: dry, with a little of the cabin's small room. The murmur and the line's break-up come from his earbud.
  const room = graph.keep(new ConvolverNode(ctx, { buffer: graph.room('small_office', 'sub-descent-cabin') }));
  const send = graph.keep(new GainNode(ctx, { gain: SUB_MIX.roomSend }));
  const josh = graph.keep(new GainNode(ctx, { gain: 1 }));
  josh.connect(voice);
  josh.connect(send).connect(room).connect(voice);
  const earbud = graph.keep(new GainNode(ctx, { gain: 1 }));
  earbud.connect(voice);
  const murmur = graph.keep(new GainNode(ctx, { gain: SUB_MIX.murmur }));
  murmur.connect(earbud);
  graph.lines(t0, plan.lines, clips.lines, josh, murmur, fromEarbud);
  play(clips.dropout, earbud, t0 + plan.dropoutAt, SUB_MIX.dropout);

  // His own phone, buzzing on the table: a burst of the buzz for each (the user's notes, 2026-12-03).
  for (const burst of plan.buzzes) play(clips.buzz, sub, t0 + burst.at, SUB_MIX.buzz).stop(t0 + burst.until + CUT);
  play(clips.surfacing, sfx, t0 + plan.dockingAt, SUB_MIX.surfacing);
  const clamps = play(clips.clamps, sfx, cut, SUB_MIX.clamps);
  graph.tail(clamps);
  return graph;
}
