# Proposal

## Why

Episode 2's prologue introduces Josh Burrill as Lab B's newly arrived scientist before the Port Wing turns. Giving him a tactile, grounded 3D benchtop chemical synthesizer lets the player experience his multi-year commercial research (Batch 47 of his hydrothermal vent-enzyme catalyst) as a readable liquid-equalization puzzle distinct from Jay and Giles's electrical and plumbing work.

## What Changes

- Add a pure, data-driven 3-vial liquid-equalization puzzle engine (`ep02_josh_synth`) with three distinct 5-move, zero-dead-end playthrough variants (`30/50/80`, `90/50/40`, `50/30/70` mL) using adjacent-only transfers.
- Build a reusable 3D hero benchtop apparatus (TAG Bio-Synthesizer BS-03) and a playable dev test sandbox (`/sandbox/chem-puzzle.html`) inside a layered Port Intake Bio-Prep 02 lab bay.
- On `[E]`, glide the 3D camera into close-up benchtop operation with direct raycast interaction on physical 3D pour, reset, and step-back switches (plus keyboard shortcuts `1`-`4`, `R`, `Esc`), proportional borosilicate cylinders, a 3D cyan target laser sightline, live LCDs, and an exposed synthesis reactor bay.
- Generate and register realistic ElevenLabs laboratory foley and seamless lab bay ambience (`src/audio/sounds/chemSynth.ts`, `scripts/chem-generate.ts`) wired into Web Audio gain groups.
- Record Josh's Batch 47 hydrothermal vent-enzyme catalyst backstory in `docs/characters.md`.

## Capabilities

### New Capabilities

- `chem-synthesizer` covers the 3-vial liquid-equalization rules, 3-variant playthrough pool, 3D interactive benchtop apparatus and sandbox, visual synthesis feedback, and registered laboratory audio cues.

### Modified Capabilities

## Impact

Adds pure puzzle logic and unit tests under `src/game/`, fullscreen fallback overlay under `src/ui/`, authored 3D synthesizer/lab sandbox modules under `src/sandbox/chem/` and `sandbox/chem-puzzle.html`, a new `chemSynth` sound area under `src/audio/sounds/`, and an ElevenLabs manifest script at `scripts/chem-generate.ts`. Episode 2 level placement inside the wider Port Wing remains separate future work.
