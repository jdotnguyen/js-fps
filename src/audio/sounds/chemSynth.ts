/** Episode 2 Josh Burrill 3D TAG Bio-Synthesizer BS-03 foley and lab bay ambience (scripts/chem-generate.ts). Part of the sound registry (./index.ts). */

export const samples = {
  chemHover: 'assets/audio/chem/chem-hover.mp3',
  chemPour: [
    'assets/audio/chem/chem-pour-1.mp3',
    'assets/audio/chem/chem-pour-2.mp3',
  ],
  chemReset: 'assets/audio/chem/chem-reset.mp3',
  chemEqualized: 'assets/audio/chem/chem-equalized.mp3',
  chemSynthesize: 'assets/audio/chem/chem-synthesize.mp3',
  chemComplete: 'assets/audio/chem/chem-complete.mp3',
  chemAmbience: 'assets/audio/chem/chem-ambience.mp3',
} as const satisfies Record<string, string | readonly string[]>;
