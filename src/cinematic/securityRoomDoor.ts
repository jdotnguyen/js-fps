/**
 * The station door heard from the credits (openspec ep02-security-room-hails D11): a door opening in the Security Room a bar
 * before the snap-cut, faint and muffled, as if heard in the room with the music radio and not through it. The existing
 * pressure door's sample, through a low-pass and a quiet gain, on the menu engine's sfx bus with no radio filter. It loads
 * with the room, plays once and is freed with it.
 */
import type { RadioOutput } from './securityRoomAudio.ts';

/** The sound: the station's pressure door opening (assets/audio/doors). */
export const DOOR_SOUND = 'assets/audio/doors/door-pressure-open.mp3';
/** How long before the snap-cut it sounds, in bars of the radio's track: a bar and a half, a little earlier than one bar. */
export const DOOR_LEAD_BARS = 1.5;
/** How muffled it is, Hz: a door in another room (tuned by ear). */
export const DOOR_CUTOFF_HZ = 2200;
/** How loud it is against the sfx bus (tuned by ear). */
export const DOOR_LEVEL = 0.35;

/** The game's loader: `fetch` under the public root, decoded on the door's context. */
export function fetchDoorSound(ctx: BaseAudioContext, baseUrl: string): (signal: AbortSignal) => Promise<AudioBuffer> {
  return async (signal) => {
    const res = await fetch(baseUrl + DOOR_SOUND, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${DOOR_SOUND}`);
    return ctx.decodeAudioData(await res.arrayBuffer());
  };
}

/** A door that is sounding: stop it now. */
export interface DoorPlayback {
  stop(): void;
}

/** Play the door once through its muffling chain into `output`. */
export function playDoor(output: RadioOutput, buffer: AudioBuffer): DoorPlayback {
  const ctx = output.ctx;
  const source = new AudioBufferSourceNode(ctx, { buffer });
  const muffle = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: DOOR_CUTOFF_HZ, Q: 0.7 });
  const level = new GainNode(ctx, { gain: DOOR_LEVEL });
  source.connect(muffle).connect(level).connect(output.out);
  let freed = false;
  const free = (): void => {
    if (freed) return;
    freed = true;
    source.disconnect();
    muffle.disconnect();
    level.disconnect();
  };
  source.onended = free;
  source.start();
  return {
    stop() {
      try {
        source.stop();
      } catch {
        /* already ended */
      }
      free();
    },
  };
}
