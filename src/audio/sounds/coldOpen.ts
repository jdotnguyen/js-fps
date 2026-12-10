/**
 * The New Game cold open (openspec intro-cold-open). Part of the sound registry (./index.ts). The title decodes these on
 * the menu engine (title preload); a play session never loads them (`COLD_OPEN_SAMPLES`, engine.ts).
 */

export const samples = {
  // The Halcyon's distress call, baked by `scripts/cold-open-bake.ts` from the `radio_halcyon` takes (D4).
  coldOpenCall: 'assets/audio/ambience/cold-open-call.mp3',
  // Episode 2's call, TAG's dive team on the trench wall: `scripts/cold-open-bake.ts ep02` from the `cold_dive_*` takes.
  coldOpenCallEp02: 'assets/audio/ambience/cold-open-call-ep02.mp3',
  // Episode 3's call, Station Meridian's held emergency channel: `scripts/cold-open-bake.ts ep03` from `cold_meridian_*` + breach SFX.
  coldOpenCallEp03: 'assets/audio/ambience/cold-open-call-ep03.mp3',
  // Episode 4's call, a crew member of Station Anvil whispering: `scripts/cold-open-bake.ts ep04` from the `cold_anvil_*` takes.
  coldOpenCallEp04: 'assets/audio/ambience/cold-open-call-ep04.mp3',
  // Episode 5's call, a surveyor on Kessler Deep: `scripts/cold-open-bake.ts ep05` from the `cold_kessler_*` takes.
  coldOpenCallEp05: 'assets/audio/ambience/cold-open-call-ep05.mp3',
  // Episode 6's call, the Halcyon asking her home port for a berth: `scripts/cold-open-bake.ts ep06` from the `cold_home_*` takes + hull knocks.
  coldOpenCallEp06: 'assets/audio/ambience/cold-open-call-ep06.mp3',
  // `npm run ambience:generate -- --id coldOpenStatic` (and coldOpenSquelch): the open channel, and the call cutting out.
  coldOpenStatic: 'assets/audio/ambience/bed-radio-static.mp3',
  coldOpenSquelch: 'assets/audio/ambience/oneshot-radio-squelch.mp3',
} as const satisfies Record<string, string | readonly string[]>;

/** Played only by the cold open, before any session exists. */
export const COLD_OPEN_SAMPLES = Object.keys(samples) as ReadonlyArray<keyof typeof samples>;
