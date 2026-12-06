/**
 * The office radio under Episode 2's ending (openspec ep02-ending-and-credits D5): TAG FM 1 through the in-world radio's
 * cheap-radio chain (`startOfficeRadio`), with no place and no panner, on the menu engine's music bus. It starts at the
 * episode's lead-in, before the cut, plays on through the Security Room and the whole credits, and fades out when they
 * close. It loads on its own, apart from the room, so a room that fails to load still has its radio.
 */
import { RADIO_TRACKS, startOfficeRadio, type OfficeRadio } from '../audio/radio.ts';
import type { Rng } from '../core/rng.ts';

/** The track the radio plays (a 64 s loop). */
export const OFFICE_RADIO_TRACK = RADIO_TRACKS['tag_fm_01']!;
/** One faint level: about -18 dB under the menu theme (D5), tuned by ear. */
export const OFFICE_RADIO_LEVEL = 0.126;
/** How fast a radio freed without a fade-out goes quiet, s (a session discarded mid lead-in). */
export const OFFICE_RADIO_QUICK_FADE = 0.3;
/**
 * TAG FM 1's bars, in seconds of the track: 120 BPM in 4/4 from its first sample, so a bar line every 2 s, the kick
 * loudest on each downbeat (measured from the file; its 64 s loop is 32 whole bars). The ending cuts to black on one.
 */
export const OFFICE_RADIO_BARS = { first: 0, bar: 2 } as const;
/** The shortest fade-in a late start gets, s, so a buffer that decodes after the cut never clicks in. */
const MIN_FADE_IN = 0.05;

export interface RadioOutput {
  ctx: BaseAudioContext;
  /** The menu engine's music bus. */
  out: AudioNode;
}

export interface SecurityRoomRadioDeps {
  /** Fetch and decode the track; rejects when it cannot. */
  load(signal: AbortSignal): Promise<AudioBuffer>;
  start?: typeof startOfficeRadio;
  rng?: Rng;
  warn?: (message: string) => void;
}

export interface SecurityRoomRadio {
  /**
   * Fade in over `fadeIn` s, the cut that follows it landing on a bar line: the track starts a bar less `fadeIn` in, so
   * it is on the bar line when the fade is over. Before the track has decoded, it starts when it does, the fade counted from now.
   */
  start(fadeIn: number): void;
  /** Fade out over `seconds` and stop; a radio not yet started never starts. */
  fadeOut(seconds: number): void;
  /** Free the radio. One already fading out finishes its fade; one still playing fades out quickly. */
  dispose(): void;
  /**
   * How far into the track it is, s, counted from its first sample and not wrapped at the loop (the loop is whole bars; it
   * starts a bar less its fade-in in);
   * null until it sounds and once it is fading out.
   */
  trackTime(): number | null;
  /** For tests: whether it has been asked to start, is sounding, or has finished. */
  readonly state: 'idle' | 'waiting' | 'playing' | 'fading' | 'done';
}

export function createSecurityRoomRadio(output: RadioOutput, deps: SecurityRoomRadioDeps): SecurityRoomRadio {
  const start = deps.start ?? startOfficeRadio;
  const warn = deps.warn ?? ((m: string) => console.warn(m));
  const abort = new AbortController();
  let buffer: AudioBuffer | null = null;
  let radio: OfficeRadio | null = null;
  let state: SecurityRoomRadio['state'] = 'idle';
  /** When `start` was asked, on the audio clock, and the fade it asked for. */
  let asked: { at: number; fadeIn: number } | null = null;
  /** When the track's first sample would have played, on the audio clock (the track starts `offset` s in). */
  let startedAt = 0;

  const sound = (): void => {
    if (!buffer || !asked || state !== 'waiting') return;
    const now = output.ctx.currentTime;
    const left = asked.fadeIn - (now - asked.at);
    // The cut falls where the fade was to end: a bar line, so the picture cuts on a downbeat (ep02-security-room-hails D13).
    const offset = Math.max(0, OFFICE_RADIO_BARS.first + OFFICE_RADIO_BARS.bar - left);
    startedAt = now - offset;
    radio = start(output.ctx, output.out, buffer, { level: OFFICE_RADIO_LEVEL, fadeIn: Math.max(MIN_FADE_IN, left), offset, ...(deps.rng ? { rng: deps.rng } : {}) });
    state = 'playing';
  };

  deps.load(abort.signal).then(
    (decoded) => {
      if (abort.signal.aborted) return;
      buffer = decoded;
      sound();
    },
    (err: unknown) => {
      if (!abort.signal.aborted) warn(`[credits] office radio: ${(err as Error)?.message ?? String(err)}`);
    },
  );

  const fadeOut = (seconds: number): void => {
    if (state === 'playing') {
      radio!.fadeOut(seconds);
      state = 'fading';
    } else if (state === 'idle' || state === 'waiting') {
      state = 'done';
    }
    abort.abort();
  };

  return {
    get state() {
      return state;
    },
    trackTime() {
      return state === 'playing' ? output.ctx.currentTime - startedAt : null;
    },
    start(fadeIn) {
      if (state !== 'idle') return;
      asked = { at: output.ctx.currentTime, fadeIn };
      state = 'waiting';
      sound();
    },
    fadeOut,
    dispose() {
      if (state !== 'fading') fadeOut(OFFICE_RADIO_QUICK_FADE);
      abort.abort();
    },
  };
}

/** The game's loader: `fetch` under the public root, decoded on the radio's context. */
export function fetchOfficeRadio(ctx: BaseAudioContext, baseUrl: string): (signal: AbortSignal) => Promise<AudioBuffer> {
  return async (signal) => {
    const res = await fetch(baseUrl + OFFICE_RADIO_TRACK, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${OFFICE_RADIO_TRACK}`);
    return ctx.decodeAudioData(await res.arrayBuffer());
  };
}
