import type { SubDescentScene } from '../data/types/cinematic.ts';
import type { CallScreen, PersonalScreen } from './subDescentProps.ts';
import { lineCues, sampleShots, type SampleOptions, type SceneEnds, type ShotsSample } from './timeline.ts';

/**
 * The Sub Descent timeline (openspec ep02-sub-descent-cinematic D5, D7, D12): the shared one (timeline.ts) with what only
 * this scene has, from its data (data/episodes/ep02/cinematic/sub_descent.json): the phone's screen, the cabin's power
 * through the flicker and after it, the shape's pass, Thalassa armed in the scroll, and the docking: the rise into the
 * moon pool and the docking light's sweep down his face. The scroll itself is the ocean's (subDescentOcean.ts), read
 * from the same cues. Pure maths, sampled with the audio clock's time.
 */

export interface SubDescentSample extends ShotsSample {
  /** What the phone's screen shows. */
  call: CallScreen;
  /** What his own phone on the table shows. */
  personal: PersonalScreen;
  /** The cabin's electric light, 0..1 of its own: the flicker's dip, then the sub's docking power. */
  power: number;
  /**
   * The lights in front of him (the panel's key and glow, the viewport's spill, the phone's glow): 1, and 0 from the cut
   * to the last shot, so his face is dark until the docking light reaches it (D7, revised after the second watch).
   */
  front: number;
  /** The shape's pass: 0 waiting beyond the far fringe, 1 gone off the near one. */
  shape: number;
  /** Whether Thalassa has been armed in the scroll. */
  station: boolean;
  /** The docking light: 0..1 of its brightness, and how far its sweep down his face has gone (0 above his brow, 1 past his chin). */
  docking: { level: number; sweep: number };
  /** The sub rocked by the shape's passing: the camera's roll (radians) and lift (metres), 0 at rest. */
  rock: { roll: number; lift: number };
}

export interface SubDescentOptions extends SampleOptions {
  reducedFlashing: boolean;
}

/** Everything the scene schedules on the audio clock, in scene seconds. */
export interface SubDescentSchedule {
  /** The first picture: the beds start here and fade up over `fadeIn`. */
  pictureAt: number;
  fadeIn: number;
  lines: ReadonlyArray<{ id: string; at: number }>;
  oneShots: SubDescentScene['oneShots'];
  /** The shape's pass begins: the swell leads it. */
  shapeAt: number;
  /** The moan, as its flank goes by the portholes. */
  moanAt: number;
  flickerAt: number;
  dropoutAt: number;
  dockingAt: number;
  /** His own phone buzzing on the table: each burst's start and end. */
  buzzes: ReadonlyArray<{ at: number; until: number }>;
  /** The clamps: the cut to black, and the end of the beds. */
  cutAt: number;
  endAt: number;
}

/**
 * The cabin's light after the flicker: the sub on docking power, its thrusters taking what the cabin had. It leaves his
 * face dark for the docking light to find in the last shot (sub-descent-scene "It ends on his face").
 */
export const DOCKING_POWER = 0.12;
/** How far through the shape's pass its moan sounds: as its flank goes by the portholes. */
export const MOAN = 0.25;
/** One degree, in radians. */
const THREE_DEGREE = Math.PI / 180;
/** Seconds the docking power takes to settle from the flicker's cue, with reduced flashing (without it, the stutter lands on it). */
const SETTLE = 0.8;
/**
 * The docking light from the docking: it comes up over `rise` seconds, and `sweep` keys how far along its travel
 * (`DOCKING_TRAVEL`) it is, in seconds after the docking, straight between keys. It finds his brow as it comes up and
 * reaches his eyes as it is full (about 2.5 s from the first glimmer), lingers on his face for about a second, then keeps
 * going down him until his face is dark again (chin last), and holds dark into the clamps (revised after the user's
 * watch, 2026-12-03: "slow down the light reveal of his face, also have the lights keep going down so it eventually
 * blacks his face out again").
 */
export const DOCKING_LIGHT = {
  rise: 3,
  sweep: [
    [0, 0],
    [2.6, 0.375],
    [3.5, 0.445],
    [5.6, 1],
  ],
} as const;
/**
 * The sub rocked as the shape's bulk goes by (D5): one slow roll, about 1 degree, and a lift of a centimetre, from
 * `from` of the way through the pass over `seconds`. With reduced motion, none. It starts a tenth of the way in, as
 * the body comes alongside the hull and before it is in the viewport (revised after the second watch; it was 0.22).
 */
export const ROCK = { from: 0.1, seconds: 3.6, roll: THREE_DEGREE * 1.1, lift: 0.012 } as const;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const smooth = (u: number): number => {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
};

export function subDescentEnds(scene: SubDescentScene): SceneEnds {
  return { cut: scene.cut, end: scene.cut + scene.blackSeconds };
}

export function subDescentSchedule(scene: SubDescentScene): SubDescentSchedule {
  const first = scene.shots[0]!;
  const { cut, end } = subDescentEnds(scene);
  return {
    pictureAt: first.start,
    fadeIn: first.fadeIn ?? 0,
    lines: lineCues(scene),
    oneShots: scene.oneShots,
    shapeAt: scene.cues.shape.at,
    moanAt: scene.cues.shape.at + MOAN * scene.cues.shape.duration,
    flickerAt: scene.cues.flicker.at,
    dropoutAt: scene.call.dropout,
    dockingAt: scene.cues.docking.at,
    buzzes: buzzesOf(scene.personal),
    cutAt: cut,
    endAt: end,
  };
}

/**
 * His own phone's buzz: a text is two short bursts; a call buzzes `on` seconds of every `period` until the phone dies.
 * The red flash brings no buzz of its own: the call is still buzzing over it.
 */
export const PERSONAL_BUZZ = { text: [0.22, 0.16, 0.22], on: 0.8, period: 1.5 } as const;
/** His lock screen goes dark this long after the message, and the new message slides in over this many seconds. */
export const PERSONAL_SCREEN = { timeout: 8, slide: 0.3, blinkHz: 2 } as const;

export function buzzesOf(own: SubDescentScene['personal']): Array<{ at: number; until: number }> {
  const [first, gap, second] = PERSONAL_BUZZ.text;
  const out = [
    { at: own.message.at, until: own.message.at + first },
    { at: own.message.at + first + gap, until: own.message.at + first + gap + second },
  ];
  for (let at = own.call; at < own.off; at += PERSONAL_BUZZ.period) out.push({ at, until: Math.min(own.off, at + PERSONAL_BUZZ.on) });
  return out;
}

/**
 * His own phone at `t`: dark, then lit on the older messages from `wake`, the new one sliding in at its time; dark again
 * after the timeout; the incoming call from `call`; the red flash and the 1% blinking from `low`; dead from `off`.
 */
export function personalAt(own: SubDescentScene['personal'], t: number): PersonalScreen {
  const dark = { mode: 'dark', fresh: 0, blink: false } as const;
  if (t < own.wake) return dark;
  if (t < own.call) {
    if (t >= own.message.at + PERSONAL_SCREEN.timeout) return dark;
    return { mode: 'texts', fresh: t < own.message.at ? 0 : clamp01((t - own.message.at) / PERSONAL_SCREEN.slide), blink: false };
  }
  if (t < own.low) return { mode: 'call', fresh: 1, blink: false };
  if (t < own.off) return { mode: 'low', fresh: 1, blink: Math.floor((t - own.low) * PERSONAL_SCREEN.blinkHz * 2) % 2 === 0 };
  return { mode: 'off', fresh: 1, blink: false };
}

/**
 * The phone's screen at `t`: the timer runs from the call's `seconds` at the first picture until the dropout and then
 * stands; the bars hold at four, waver in the last seconds before the dropout as the signal fails, and are gone after it.
 */
export function callAt(scene: SubDescentScene, t: number): CallScreen {
  const { call } = scene;
  const pictureAt = scene.shots[0]!.start;
  const seconds = call.seconds + Math.max(0, Math.min(t, call.dropout) - pictureAt);
  const left = call.dropout - t;
  let bars = 4;
  if (left <= 0) bars = 0;
  else if (left < 1.5) bars = 1;
  else if (left < 4) bars = Math.floor(t * 2.3) % 3 === 0 ? 3 : 2;
  else if (left < 8) bars = Math.floor(t * 1.7) % 4 === 0 ? 3 : 4;
  return { seconds, bars };
}

/**
 * The cabin's power (D7): full until the flicker; through it two quick dips and a stutter back, about a third of a
 * second, never a strobe; then settling to the docking power. With reduced flashing there is no dip, only the settle.
 */
export function powerAt(cue: SubDescentScene['cues']['flicker'], t: number, reducedFlashing: boolean): number {
  if (t < cue.at) return 1;
  if (reducedFlashing) return 1 - (1 - DOCKING_POWER) * smooth((t - cue.at) / SETTLE);
  const u = (t - cue.at) / cue.duration;
  if (u >= 1) return DOCKING_POWER;
  if (u < 0.25) return 0.2;
  if (u < 0.4) return 0.7;
  if (u < 0.7) return 0.12;
  return 0.12 + (DOCKING_POWER - 0.12) * ((u - 0.7) / 0.3);
}

/** The docking light at `t`: dark before the docking, then up over `DOCKING_LIGHT.rise` and down him along `sweep`. */
export function dockingAt(cue: SubDescentScene['cues']['docking'], t: number): { level: number; sweep: number } {
  const dt = t - cue.at;
  const keys = DOCKING_LIGHT.sweep;
  let sweep = dt <= 0 ? 0 : keys.at(-1)![1];
  for (let i = 1; i < keys.length && dt > 0; i++) {
    const [t0, s0] = keys[i - 1]!;
    const [t1, s1] = keys[i]!;
    if (dt <= t1) {
      sweep = s0 + ((s1 - s0) * (dt - t0)) / (t1 - t0);
      break;
    }
  }
  return { level: smooth(dt / DOCKING_LIGHT.rise), sweep };
}

/** The rock at `t`: a single roll one way and back, eased in and out, with the lift following it. */
export function rockAt(cue: SubDescentScene['cues']['shape'], t: number, reducedMotion: boolean): { roll: number; lift: number } {
  const u = (t - (cue.at + ROCK.from * cue.duration)) / ROCK.seconds;
  if (reducedMotion || u <= 0 || u >= 1) return { roll: 0, lift: 0 };
  const swell = Math.sin(Math.PI * u);
  return { roll: ROCK.roll * Math.sin(2 * Math.PI * u) * swell, lift: ROCK.lift * swell * swell };
}

export function sampleSubDescent(scene: SubDescentScene, t: number, options: SubDescentOptions): SubDescentSample {
  const shots = sampleShots(scene, t, subDescentEnds(scene), options);
  const { cues } = scene;
  return {
    ...shots,
    call: callAt(scene, t),
    personal: personalAt(scene.personal, t),
    power: powerAt(cues.flicker, t, options.reducedFlashing),
    front: t >= scene.shots.at(-1)!.start ? 0 : 1,
    shape: clamp01((t - cues.shape.at) / cues.shape.duration),
    station: t >= cues.station.at,
    docking: dockingAt(cues.docking, t),
    // An insert (the papers, his phone: all sharp) is held still through the rock (the user's note, 2026-12-03: "no
    // panning. That's distracting"); the rock moves only the shots on him.
    rock: shots.view && shots.view.focus.bokeh === 0 ? { roll: 0, lift: 0 } : rockAt(cues.shape, t, options.reducedMotion),
  };
}
