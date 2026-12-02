# Tasks

## 1. Story and pure 3-vial puzzle engine

- [x] 1.1 Record Josh Burrill's Batch 47 hydrothermal vent-enzyme catalyst backstory and 3-variant synthesizer design in `docs/characters.md`.
- [x] 1.2 Implement `src/game/chemPuzzle.ts` with adjacent-only pour rules, BFS solver, dead-end checker, and the 3-variant `ep02_josh_synth` pool (`30/50/80`, `90/50/40`, `50/30/70` mL).
- [x] 1.3 Add unit tests in `src/game/chemPuzzle.test.ts` verifying distinct capacities, distinct non-zero starts, exact 5-move optimums, and zero dead-end states across all three variants.

## 2. Fullscreen fallback UI and 3D hero apparatus

- [x] 2.1 Implement the fullscreen overlay (`src/ui/chemPuzzle.ts`, `src/ui/styles/chemPuzzle.css`) and unit tests (`src/ui/chemPuzzle.test.ts`).
- [x] 2.2 Create the shared PBR material library (`src/sandbox/chem/materials.ts`) and custom `onBeforeCompile` sloshing liquid and pipe-flow shaders (`src/sandbox/chem/shaders.ts`).
- [x] 2.3 Build the authored 3D TAG Bio-Synthesizer BS-03 (`src/sandbox/chem/synthesizerModel.ts`) with proportional cylinders, etched ticks, 3D cyan target laser, 6 clickable 3D switches, live LCDs, exposed lower synthesis reactor, instanced bubbles, and relief steam puffs.
- [x] 2.4 Build the layered Port Intake Bio-Prep 02 lab bay (`src/sandbox/chem/labRoom.ts`) with Josh's Batch 47 clipboard, sample rack, reagent bottles, and Episode 1 imported GLB props.
- [x] 2.5 Wire smooth `[E]` 3D camera zoom, raycast 3D interaction, keyboard shortcuts, and `EffectComposer` post-processing in `sandbox/chem-puzzle.html` and `src/sandbox/chemPuzzleSandbox.ts`.

## 3. ElevenLabs audio integration and verification

- [x] 3.1 Add `scripts/chem-generate.ts` (`npm run chem:generate`) following `threejs-audio-generator` and generate all 8 realistic stereo MP3 clips into `public/assets/audio/chem/`.
- [x] 3.2 Register the `chemSynth` sound area in `src/audio/sounds/chemSynth.ts`, `src/audio/sounds/index.ts`, and `docs/audio-assets.md`, and wire Web Audio `ui`/`sfx`/`ambience` buses in `src/sandbox/chemPuzzleSandbox.ts`.
- [x] 3.3 Verify with `npm run typecheck`, `npm run audio:audit`, unit tests, and headless Chromium walkthrough confirming 3D rendering, solving, renderer budgets, and 8/8 Web Audio buffer decoding.
