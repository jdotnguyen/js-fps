# Proposal

## Why

The blind, jawless Stalker (`rig-stalker`) is Episode 2's stealth mini-boss in a dark freight storage hall (and foreshadowed before / stalking after the set piece). Because the player relies on positional audio to track where it is moving, whether it is creeping or launching a 4 m/s bound, and what cover it just struck, the Stalker needs a dedicated ElevenLabs sound palette covering floor surfaces (`plate` metal deck, `grate` metal grating, and `concrete`), cover strikes/scrapes (steel pallet racks and wooden crates), arm swings, blind vocalisations, and a passive body loop — auditionable live in the creature rig sandbox.

## What Changes

- **Add ElevenLabs creature SFX generator (`scripts/creatures-generate.ts` + `npm run creatures:generate`)**:
  - Manifest of 45 dry, close-mic prompts across 14 sound IDs using ElevenLabs `eleven_text_to_sound_v2` (`mp3_44100_128`), outputting to `public/assets/audio/creatures/`:
    - Floor locomotion: `stalkerStepProwlMetal` (4), `stalkerStepBoundMetal` (4), `stalkerHandSlamMetal` (3), `stalkerStepGrate` (4), `stalkerStepProwlConcrete` (4), `stalkerStepBoundConcrete` (4), `stalkerHandSlamConcrete` (3).
    - Cover strikes & scrapes: `stalkerHitMetalRack` (3), `stalkerScrapeMetal` (3), `stalkerHitWoodCrate` (3).
    - Body, arm swings & blind vocalisations: `stalkerArmSwing` (3), `stalkerCoilChitter` (3), `stalkerSnarl` (3), `stalkerIdleBed` (1 seamless loop).
  - Post-process with `ffmpeg`: mono conversion, leading-silence trimming for zero-lag timed hits/steps, seamless crossfade looping for `stalkerIdleBed`, and consistent peak/LUFS loudness normalization.
- **Register Stalker samples and add surface-aware cue helper (`src/audio/sounds/creatures.ts`, `src/audio/stalkerAudio.ts`)**:
  - Register all 14 sound IDs in `src/audio/sounds/creatures.ts` (sample-only, no new procedural synths per `audio-assets` spec).
  - Add `src/audio/stalkerAudio.ts` mapping `(mode, kind, surface)` to the exact floor sound ID plus cover-strike, arm-swing, coil-chitter, snarl, and idle-bed IDs for both gameplay encounters (`ep02-freight-storage`) and the sandbox.
- **Wire Stalker audio cues and live sandbox audition (`src/actors/creature/hybridGait.ts`, `src/render/fx/stalker.ts`, `src/sandbox/creatureRigSandbox.ts`)**:
  - Emit structured movement/action cues from `HybridGait` (`onCue`: `coil`, `bound`, `sweep`, `armSwing`) alongside `onTouchdown` (`foot` / `hand` with current gait mode).
  - Add a Web Audio audition panel in `/sandbox/creature-rig.html?creature=stalker` with **Sound on/off**, a **Floor surface** selector (`Metal deck` / `Metal grate` / `Concrete`), automatic playback synced to `Prowl`, `Freeze & Coil`, `Bound`, `Frantic Sweep`, and `Idle Bed`, plus direct audition buttons for **Hit Metal Rack**, **Scrape Metal**, and **Hit Wood Crate**.

## Capabilities

### New Capabilities
<!-- None: extends the existing `audio-assets` and `creature-motion` capabilities. -->

### Modified Capabilities
- `audio-assets`: Add the Stalker's 14 ElevenLabs sound IDs (floor surfaces, cover strikes/scrapes, arm swings, blind vocalisations, passive loop) registered in `src/audio/sounds/creatures.ts` with zero new procedural synths and full `audio:audit` coverage.
- `creature-motion`: Emit mode/action audio cues from `HybridGait` (`onCue` alongside `onTouchdown`) and support live surface-aware audio auditioning in `/sandbox/creature-rig.html?creature=stalker`.

## Impact

- **Generator & Assets**: `scripts/creatures-generate.ts`, `package.json` (`creatures:generate`), `public/assets/audio/creatures/*.mp3` (45 clips, ~1.2 MB total), `docs/audio-assets.md`, `docs/creature-rig.md`.
- **Audio & Rig**: `src/audio/sounds/creatures.ts`, `src/audio/stalkerAudio.ts`, `src/audio/stalkerAudio.test.ts`, `src/actors/creature/hybridGait.ts`, `src/actors/creature/hybridGait.test.ts`, `src/render/fx/stalker.ts`, `src/sandbox/creatureRigSandbox.ts`.
- **Audit & Compatibility**: `npm run audio:audit` and `src/audio/soundAreas.test.ts` remain green; zero impact on Juggernaut or Episode 1 audio.
