/**
 * Heins's calls over the desk radio (openspec ep02-security-room-hails D3): the game's own radio voice (`WebAudioVoicePlayer`:
 * squelch, static bed and the radio filter chain) on the menu engine's voice bus, since the session and its dialogue
 * system are gone by the time the Security Room shows. Recorded takes only: a line whose recording did not load is not
 * played, so the player's synthesized stand-in is never heard.
 */
import type { DialogueLine } from '../data/types/dialogue.ts';
import { WebAudioVoicePlayer } from '../dialogue/voicePlayer.ts';
import type { RadioOutput } from './securityRoomAudio.ts';
import { hailSpeaker } from './securityRoomData.ts';

/** The voice's level against the faint office radio, tuned by ear (D3). */
export const HAIL_VOICE_LEVEL = 0.5;

/** A call that is playing: its length in seconds (with the radio's closing squelch) and how to stop it. */
export interface HailPlayback {
  readonly duration: number;
  /** `interrupted` true cuts the voice; false lets the line end with the radio's closing squelch. */
  stop(interrupted: boolean): void;
}

export interface HailVoice {
  /** Fetch and decode the lines' recordings; a recording that fails is simply not available. */
  load(lines: readonly DialogueLine[]): Promise<void>;
  /** Whether the line's recording has been decoded. */
  has(line: DialogueLine): boolean;
  /** Play a line, `gain` times the voice's level (default 1). */
  play(line: DialogueLine, gain?: number): HailPlayback;
  /** Key the radio and say nothing: squelch, `seconds` of static, squelch (ep02-security-room-hails D10). */
  keyUp(seconds: number, gain?: number): HailPlayback;
  /** Free the decoded recordings and the voice's nodes. */
  dispose(): void;
}

export function createHailVoice(output: RadioOutput, baseUrl: string): HailVoice {
  const player = new WebAudioVoicePlayer(
    { ctx: output.ctx as AudioContext, master: output.out },
    { gain: HAIL_VOICE_LEVEL, reverbSend: 0, baseUrl },
  );
  return {
    async load(lines) {
      await player.loadLines(lines, { concurrency: 4, idle: false });
    },
    has: (line) => player.hasRecorded(line),
    play(line, gain = 1) {
      // The line's own gain is what the player scales a line by, so a cue's gain multiplies it.
      const scaled = gain === 1 ? line : { ...line, gain: (line.gain ?? 1) * gain };
      const playback = player.play({ line: scaled, profile: hailSpeaker(line.speaker), at: undefined, babble: false });
      return { duration: playback.duration ?? 0, stop: (interrupted) => playback.stop(interrupted) };
    },
    keyUp(seconds, gain = 1) {
      const playback = player.keyUp(seconds, gain);
      return { duration: playback.duration ?? 0, stop: (interrupted) => playback.stop(interrupted) };
    },
    dispose: () => player.dispose(),
  };
}
