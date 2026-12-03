/**
 * Giles and Okafor fighting free of the infected (squad-hit-reactions D11): the stomp that kicks a latched crawler off, the
 * shove that breaks a grab, and the scrabble of a hand clamping onto an ankle. Played from the mate's body
 * (`src/app/squadHurtAudio.ts`). The blows landing on them reuse Jay's `hitClaw` and `hitBite` (player.ts). Part of the
 * sound registry (./index.ts).
 */

export const samples = {
  // ElevenLabs, scripts/gore-generate.ts (squad_stomp_*, squad_shove_*, squad_latch_*).
  squadStomp: [1, 2, 3].map((i) => `assets/audio/gore/squad-stomp-${i}.mp3`),
  squadShove: [1, 2].map((i) => `assets/audio/gore/squad-shove-${i}.mp3`),
  squadLatch: [1, 2].map((i) => `assets/audio/gore/squad-latch-scrabble-${i}.mp3`),
} as const satisfies Record<string, string | readonly string[]>;
