/**
 * The post-credits scene (openspec post-credits-two-weeks-before D9). Part of the sound registry (./index.ts). The scene
 * loads these on its own audio graph, after the session is gone; a play session never loads them (`CINEMATIC_SAMPLES`,
 * engine.ts). The music, the bass hit and the call-end tone come from `scripts/cinematic-audio-render.ts`.
 */
import type { samples as ambience } from './ambience.ts';

export const samples = {
  // TAG FM 02, the lounge track in the loft: a seamless loop, played dry (no radio effect).
  topsideLounge: 'assets/audio/music/tag-fm/tag-fm-02.mp3',
  // The deep blackout drone that comes with the cut to black. It starts on its first sample.
  topsideBassHit: 'assets/audio/cinematic/two-weeks-bass-hit.mp3',
  // The phone on the table (openspec post-credits-topside-call D8). A burst of its buzz on the wood, played once per
  // burst while it rings, and the tap and click of the speakerphone: `npm run ambience:generate -- --id topsidePhoneBuzz`
  // (and topsidePhoneSpeaker). The call-end tone is rendered with the others here.
  topsidePhoneBuzz: 'assets/audio/ambience/oneshot-phone-buzz.mp3',
  topsidePhoneSpeaker: 'assets/audio/ambience/oneshot-phone-speaker.mp3',
  topsidePhoneEnd: 'assets/audio/cinematic/phone-call-end.mp3',
} as const satisfies Record<string, string | readonly string[]>;

/** The crowd beyond the shoji is the Commons' recorded murmur bed, registered in ./ambience.ts. */
export const TOPSIDE_CROWD = 'ambCommons' satisfies keyof typeof ambience;

/** Played only by the post-credits scene. */
export const CINEMATIC_SAMPLES = Object.keys(samples) as ReadonlyArray<keyof typeof samples>;
