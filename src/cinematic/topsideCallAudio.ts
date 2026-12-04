import { SceneAudioGraph, type SceneAudioOutput, type SceneSound } from './sceneAudio.ts';
import type { SceneClips } from './topsideCallAssets.ts';
import type { TimelineSchedule } from './topsideCallTimeline.ts';

/**
 * The post-credits scene's mix (openspec post-credits-two-weeks-before D7, D9; post-credits-topside-call D2, D8), on the
 * shared scene graph (sceneAudio.ts): the lounge track and the crowd beyond the shoji, the voices (Hale's through the
 * phone line), the phone's own sounds, and the bass hit, which cuts the room's sound on its very instant and rings out
 * over the start of the scroll.
 */

/** The crowd beyond the shoji: muffled by the paper, a little of the next room's reverb, about 10 dB under the music. */
export const CROWD = { cutoff: 700, q: 0.7, dry: 0.6, wet: 0.25 } as const;
/** The phone's own sounds (its buzz, the speaker's click and the call-end tone) are on the effects bus at this level. */
const PHONE_SFX = 0.8;
/** Seconds the room's sound takes to reach zero on the bass hit. */
const CUT = 0.008;

/**
 * Schedule the whole scene, with scene time 0 at context time `t0`. `onPhone` are the lines heard through the phone.
 * `after` runs a function some milliseconds later (the window's timer).
 */
export function startTopsideCallAudio(
  output: SceneAudioOutput,
  clips: SceneClips,
  after: (ms: number, fn: () => void) => void,
  t0: number,
  plan: TimelineSchedule,
  onPhone: ReadonlySet<string> = new Set(),
): SceneSound {
  const graph = new SceneAudioGraph(output, after);
  const { ctx } = graph;
  const { volumes } = output;
  const voice = graph.bus(volumes.voice);
  const phone = graph.phoneLine(voice);
  const effects = graph.bus(volumes.sfx * PHONE_SFX);
  const music = graph.bus(volumes.music);
  const crowd = graph.bus(volumes.sfx);
  const bass = graph.bus(volumes.sfx);
  const hit = t0 + plan.bassHitAt;

  // The room's sound comes up with the picture and drops to nothing on the bass hit.
  const room = (into: AudioNode): GainNode => {
    const node = graph.keep(new GainNode(ctx, { gain: 0 }));
    node.gain.setValueAtTime(0, t0 + plan.pictureAt);
    node.gain.linearRampToValueAtTime(1, t0 + plan.pictureAt + plan.fadeIn);
    node.gain.setValueAtTime(1, hit);
    node.gain.linearRampToValueAtTime(0, hit + CUT);
    node.connect(into);
    return node;
  };
  const loop = (buffer: AudioBuffer, into: AudioNode): void => {
    const source = graph.source(buffer, true);
    source.connect(into);
    source.start(t0 + plan.pictureAt);
    source.stop(hit + CUT);
  };
  // The lounge track fades away ahead of the last shot; the crowd carries on to the hit.
  const fade = graph.keep(new GainNode(ctx, { gain: 1 }));
  fade.gain.setValueAtTime(1, t0 + plan.musicFade.from);
  fade.gain.linearRampToValueAtTime(0, t0 + plan.musicFade.to);
  fade.connect(room(music));
  loop(clips.music, fade);

  const crowdRoom = room(crowd);
  const muffle = graph.keep(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: CROWD.cutoff, Q: CROWD.q }));
  const dry = graph.keep(new GainNode(ctx, { gain: CROWD.dry }));
  const wet = graph.keep(new GainNode(ctx, { gain: CROWD.wet }));
  // A small dry room, from the game's own impulse responses.
  const reverb = graph.keep(new ConvolverNode(ctx, { buffer: graph.room('small_office', 'two-weeks-crowd') }));
  muffle.connect(dry).connect(crowdRoom);
  muffle.connect(reverb).connect(wet).connect(crowdRoom);
  loop(clips.crowd, muffle);

  // Hale is heard through the phone (design D2).
  graph.lines(t0, plan.lines, clips.lines, voice, phone, onPhone);

  // The phone: a burst of buzz for each ring (the last cut short by the answer), the speaker coming on, the hang-up.
  for (const burst of plan.phone.buzzes) {
    const buzz = graph.source(clips.buzz, false);
    buzz.connect(effects);
    buzz.start(t0 + burst.at);
    buzz.stop(t0 + burst.until + CUT);
  }
  for (const [clip, at] of [[clips.speaker, plan.phone.answer], [clips.hangUp, plan.phone.end]] as const) {
    const source = graph.source(clip, false);
    source.connect(effects);
    source.start(t0 + at);
  }

  const drone = graph.source(clips.bassHit, false);
  drone.connect(bass);
  graph.tail(drone);
  drone.start(hit);
  return graph;
}
