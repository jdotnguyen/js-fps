/**
 * The cutscenes' own sounds: the post-credits scene (openspec post-credits-two-weeks-before D9) and Episode 2's Sub
 * Descent (openspec ep02-sub-descent-cinematic D5, D9). Part of the sound registry (./index.ts). Each scene loads these
 * on its own audio graph; a play session never loads them (`CINEMATIC_SAMPLES`, engine.ts). The post-credits music, the
 * bass hit and the call-end tone come from `scripts/cinematic-audio-render.ts`; the rest are ElevenLabs generations,
 * each made by `npm run ambience:generate -- --id <name>` (variants by `<name>1`, `<name>2` and so on).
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

  // ---- The Sub Descent: Josh's personnel sub going down to the station (ep02-sub-descent-cinematic) ----
  // The three beds, seamless loops dry from the cabin, playing from the first picture to the cut: the deep sea heard
  // through the hull (a low pressure drone and faint distant life), the thruster motors' low hum (22.5 s) and the water
  // over the hull (24 s). The scene adds the cabin's close, boxy colour (design D5, D9).
  subDeepAmbience: 'assets/audio/ambience/bed-sub-deep-sea.mp3',
  subMotorHum: 'assets/audio/ambience/bed-sub-motor-hum.mp3',
  subHullWater: 'assets/audio/ambience/bed-sub-hull-water.mp3',
  // The hull under pressure: short steel creaks and deep, long groans, picked per play.
  subHullCreak: [
    'assets/audio/ambience/oneshot-sub-hull-creak-1.mp3',
    'assets/audio/ambience/oneshot-sub-hull-creak-2.mp3',
    'assets/audio/ambience/oneshot-sub-hull-creak-3.mp3',
  ],
  subPressureGroan: ['assets/audio/ambience/oneshot-sub-pressure-groan-1.mp3', 'assets/audio/ambience/oneshot-sub-pressure-groan-2.mp3'],
  // One sonar ping and its distant echo, now and then.
  subSonarPing: 'assets/audio/ambience/oneshot-sub-sonar-ping.mp3',
  // The ballast trimming: a valve hiss and bubbling outside.
  subBallastHiss: 'assets/audio/ambience/oneshot-sub-ballast-hiss.mp3',
  // The cabin lights' buzz and crackle as they dip at the signal loss (the 0.3 s flicker, design D7).
  subFlickerBuzz: 'assets/audio/ambience/oneshot-sub-flicker-buzz.mp3',
  // The shape's low, distant moan through the water as it passes the beams.
  subShapeMoan: 'assets/audio/ambience/oneshot-sub-shape-moan.mp3',
  // The call breaking up: crackle and garble, then the line going dead (2 s).
  subCallDropout: 'assets/audio/ambience/oneshot-sub-call-dropout.mp3',
  // Surfacing in the moon pool: the rush of water off the hull and splashes in the concrete hall.
  subSurfacing: 'assets/audio/ambience/oneshot-sub-surfacing.mp3',
  // The docking clamps closing: the picture cuts to black on its first sample, and its ring is over in under 3 s.
  subDockingClamps: 'assets/audio/ambience/oneshot-sub-docking-clamps.mp3',
} as const satisfies Record<string, string | readonly string[]>;

/** The crowd beyond the shoji is the Commons' recorded murmur bed, registered in ./ambience.ts. */
export const TOPSIDE_CROWD = 'ambCommons' satisfies keyof typeof ambience;

/** Played only by the cutscenes: the post-credits scene and the Sub Descent. */
export const CINEMATIC_SAMPLES = Object.keys(samples) as ReadonlyArray<keyof typeof samples>;
