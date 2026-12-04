import type { TopsideCallScene } from '../data/types/cinematic.ts';
import { lineCues, sampleShots, type SampleOptions, type SceneEnds, type ShotsSample } from './timeline.ts';

/**
 * The post-credits scene's timeline (openspec post-credits-two-weeks-before D6, D9; post-credits-topside-call D4, D7):
 * the shared one (timeline.ts) with what only this scene has, from its data (data/episodes/ep01/cinematic/topside_call.json):
 * the phone, the tablet's feed, the room's sound, the lounge track's fade and the bass hit. Pure maths, like the shared one.
 */

/**
 * The phone on the table: `dark` before it rings, `ringing` until it is answered (buzzing, and shaking, in bursts while
 * `buzzing`), `answered` with the call's running time, and `ended` once the masked man hangs up.
 */
export interface PhoneSample {
  state: 'dark' | 'ringing' | 'answered' | 'ended';
  buzzing: boolean;
  /** Seconds the call has run: 0 until it is answered, and its whole length once it has ended. */
  seconds: number;
}

/** The tablet's feed: where in its clip it should be now (D4: the timeline owns the clock). */
export interface FeedSample {
  time: number;
}

export interface TimelineSample extends ShotsSample {
  /** Level of the room's sound (lounge track and crowd), 0..1: up with the picture, cut at the bass hit. */
  room: number;
  phone: PhoneSample;
  /** Null while the tablet is dark: before the feed starts, and from the bass hit. */
  feed: FeedSample | null;
}

/** Everything the scene schedules on the audio clock, in scene seconds. */
export interface TimelineSchedule {
  /** The first picture: the room's sound starts here and fades up over `fadeIn`. */
  pictureAt: number;
  fadeIn: number;
  lines: ReadonlyArray<{ id: string; at: number }>;
  /** The phone: its caller, each burst of its buzz, the speaker's click as it is answered and the tone as it hangs up. */
  phone: { caller: string; buzzes: ReadonlyArray<{ at: number; until: number }>; answer: number; end: number };
  /** The tablet's clip starts here. */
  feedAt: number;
  /** The lounge track falls from its full level to silence between these, ahead of the last shot. */
  musicFade: { from: number; to: number };
  /** The bass hit, the cut to black and the end of the room's sound. */
  bassHitAt: number;
  endAt: number;
}


/** The phone buzzes for `on` seconds of every `period`, from the ring until it is answered. */
export const BUZZ = { on: 0.8, period: 2 } as const;

/** Each burst of the buzz, the last cut short by the answer. */
function buzzes(phone: TopsideCallScene['phone']): Array<{ at: number; until: number }> {
  const out: Array<{ at: number; until: number }> = [];
  for (let at = phone.ring; at < phone.answer; at += BUZZ.period) out.push({ at, until: Math.min(at + BUZZ.on, phone.answer) });
  return out;
}

export function phoneAt(phone: TopsideCallScene['phone'], t: number): PhoneSample {
  if (t < phone.ring) return { state: 'dark', buzzing: false, seconds: 0 };
  if (t < phone.answer) return { state: 'ringing', buzzing: (t - phone.ring) % BUZZ.period < BUZZ.on, seconds: 0 };
  if (t < phone.end) return { state: 'answered', buzzing: false, seconds: t - phone.answer };
  return { state: 'ended', buzzing: false, seconds: phone.end - phone.answer };
}

/** The scene's cut to black (the bass hit) and its end. */
export function sceneEnds(scene: TopsideCallScene): SceneEnds {
  return { cut: scene.bassHit.at, end: scene.bassHit.at + scene.blackSeconds };
}

export function timelineSchedule(scene: TopsideCallScene): TimelineSchedule {
  const first = scene.shots[0]!;
  const { cut, end } = sceneEnds(scene);
  return {
    pictureAt: first.start,
    fadeIn: first.fadeIn ?? 0,
    lines: lineCues(scene),
    phone: { caller: scene.phone.caller, buzzes: buzzes(scene.phone), answer: scene.phone.answer, end: scene.phone.end },
    feedAt: scene.feed.start,
    musicFade: { from: scene.shots.at(-1)!.start - scene.musicFadeOut, to: scene.shots.at(-1)!.start },
    bassHitAt: cut,
    endAt: end,
  };
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export function sampleTimeline(scene: TopsideCallScene, t: number, options: SampleOptions): TimelineSample {
  const shots = sampleShots(scene, t, sceneEnds(scene), options);
  const phone = phoneAt(scene.phone, t);
  const pictureAt = scene.shots[0]!.start;
  const fadeIn = scene.shots[0]!.fadeIn ?? 0;
  const lit = shots.phase === 'card' || shots.phase === 'shot';
  const feed = lit && t >= scene.feed.start ? { time: t - scene.feed.start } : null;
  const room = shots.phase !== 'shot' ? 0 : fadeIn > 0 ? clamp01((t - pictureAt) / fadeIn) : 1;
  return { ...shots, room, phone, feed };
}
