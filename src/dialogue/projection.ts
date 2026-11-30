/**
 * voice-playback "A scene can project a voice" and "Local channel": while projected, a speaker's local lines are no
 * quieter than at a set distance. A local voice's panner uses Web Audio's inverse distance model with
 * `refDistance = LOCAL_VOICE_REF_M` and `rolloffFactor = LOCAL_VOICE_ROLLOFF`, so holding the level of distance `at`
 * beyond it is `fall(at) / fall(distance)`. Nearer than `at` the voice plays as normal, so it never sounds closer than
 * the speaker is.
 */

/** The local voice panner's reference distance (WebAudioVoicePlayer, voice-playback: Local channel). */
export const LOCAL_VOICE_REF_M = 4.0;

/** The local voice panner's inverse-model rolloff factor (WebAudioVoicePlayer, voice-playback: Local channel). */
export const LOCAL_VOICE_ROLLOFF = 0.6;

/** Highest boost a projected voice is given (about 30 m away). */
export const MAX_PROJECTION_GAIN = 8;

/** Level a local voice panner produces at `d` m in the open (Web Audio inverse distance model). */
export function localVoiceFalloff(d: number): number {
  const ref = LOCAL_VOICE_REF_M;
  if (d <= ref) return 1;
  return ref / (ref + LOCAL_VOICE_ROLLOFF * (d - ref));
}

/** Gain that makes a voice `distance` m away as loud as one `at` m away; 1 when nearer than `at`. */
export function projectionGain(distance: number, at: number): number {
  if (!(distance > at) || !(at > 0)) return 1;
  return Math.min(MAX_PROJECTION_GAIN, localVoiceFalloff(at) / localVoiceFalloff(distance));
}
