# Design

## Context

See `proposal.md` (Why) for motivation. The repo already runs ElevenLabs Sound Effects (`eleven_text_to_sound_v2`, `mp3_44100_128`) + `ffmpeg` trimming/normalization in `scripts/footsteps-generate.ts` and `scripts/gore-generate.ts`, with `ELEVENLABS_API_KEY` loaded from `.env` or `process.env`. Every creature sound registers in `src/audio/sounds/creatures.ts`, and `scripts/audio-audit.ts` verifies that no registered sample or file under `public/assets/audio/` goes unreferenced.

## Goals / Non-Goals

**Goals:**
- Provide a reproducible CLI generator (`scripts/creatures-generate.ts`, `npm run creatures:generate`) producing all 45 dry, normalized mono MP3 clips across 14 Stalker sound IDs in `public/assets/audio/creatures/`.
- Give the Stalker a cohesive, blind-predator acoustic identity (muffled shrouded-hood clicking/chittering and chest-resonating snarls rather than open-mouthed human roars; distinct quiet-prowl vs. slamming-bound cadence across `plate`, `grate`, and `concrete`; unmistakable metal-rack slams, steel claw scrapes, wood-crate impacts, and close-mic breathing/gut loop).
- Provide a surface-aware cue selector (`src/audio/stalkerAudio.ts`) and `HybridGait` cue events (`onCue`) so both `ep02-freight-storage` and `/sandbox/creature-rig.html?creature=stalker` play the exact same sounds by name.
- Let the viewer audition every Stalker sound live in `/sandbox/creature-rig.html?creature=stalker` synced to movement and surface selection.

**Non-Goals:**
- Wiring room-level stealth AI, occlusion, or freight storage triggers (owned by `ep02-freight-storage`).
- Adding new procedural synths (prohibited by `audio-assets`).
- Replacing existing CC0 loose-prop impact sounds (`src/audio/sounds/impacts.ts`) or Juggernaut footsteps.

## Decisions

### D1. Dedicated generator script (`scripts/creatures-generate.ts`) and folder (`public/assets/audio/creatures/`)
Follow `scripts/footsteps-generate.ts` and `scripts/gore-generate.ts`:
- Read `ELEVENLABS_API_KEY` from `process.env` or `.env` (never logged).
- Call `https://api.elevenlabs.io/v1/sound-generation` with `model_id: 'eleven_text_to_sound_v2'`, `output_format: 'mp3_44100_128'`, and per-clip `duration_seconds` + `prompt_influence` (`0.60–0.75`).
- Post-process via `ffmpeg` into mono 44.1 kHz MP3 (128 kbps):
  - **Timed hits/footsteps/swings** (`trim: true`): strip leading silence (`silenceremove=start_periods=1:start_threshold=-42dB`) so foot/hand plants fire with zero trigger lag, cap duration (`maxTrimSeconds`) with a short tail fade, and normalize peak to `targetPeakDb` (`-4.0 dB` for bound steps/hand slams/rack & crate hits, `-7.5 dB` for creeping prowl steps, `-5.5 dB` for arm swings/scrapes/chitter/snarl).
  - **Passive body loop** (`stalkerIdleBed`, `loop: true`): generate 8 s dry close-mic wet membrane breathing + subtle gut shifting, crossfade the final 1.2 s onto the opening 1.2 s (`acrossfade=d=1.2:c1=tri:c2=tri`) for a seamless ~6.8 s loop, and normalize mean loudness (`loudnorm` or linear gain) to `-22 dB` RMS so it sits eerily underneath footsteps without masking them.
- Support `--list`, `--all`, `--id <id>`, and `--force` so any single take can be auditioned and re-rolled without regenerating the other 44 clips.

### D2. Surface-aware lookup (`src/audio/stalkerAudio.ts`)
Define `export type StalkerSurface = 'plate' | 'grate' | 'concrete'` (matching `footsteps.ts` floor vocabulary) and `export type StalkerCover = 'metalRack' | 'metalScrape' | 'woodCrate'`:
- `stalkerTouchdownSound(mode, kind, surface)`:
  - `kind === 'hand'` -> `surface === 'concrete' ? 'stalkerHandSlamConcrete' : 'stalkerHandSlamMetal'` (grate also uses the sharp metallic hand slam).
  - `kind === 'foot'` & `surface === 'grate'` -> `'stalkerStepGrate'`.
  - `kind === 'foot'` & `surface === 'concrete'` -> `mode === 'bound' ? 'stalkerStepBoundConcrete' : 'stalkerStepProwlConcrete'`.
  - `kind === 'foot'` & `surface === 'plate'` -> `mode === 'bound' ? 'stalkerStepBoundMetal' : 'stalkerStepProwlMetal'`.
- `stalkerCoverSound(cover)` -> `'stalkerHitMetalRack' | 'stalkerScrapeMetal' | 'stalkerHitWoodCrate'`.
- `stalkerCueSound(cue)` -> `'coil' -> 'stalkerCoilChitter'`, `'bound' | 'sweep' -> 'stalkerSnarl'`, `'armSwing' -> 'stalkerArmSwing'`.
- `STALKER_IDLE_SOUND = 'stalkerIdleBed'`.
- Every one of the 14 registered IDs appears as an explicit string literal in `src/audio/stalkerAudio.ts`, keeping `npm run audio:audit` cleanly satisfied and giving gameplay encounters a single typed contract.

### D3. Action cue callbacks on `HybridGait` and `Stalker`
Extend `HybridGait` with:
- `onCue: ((cue: StalkerCue, at: THREE.Vector3) => void) | null = null` (`export type StalkerCue = 'coil' | 'bound' | 'sweep' | 'armSwing'`).
- Fire `'coil'` on entering `coil()`, `'bound'` on launching `bound()`, `'sweep'` on starting `sweep()`, and `'armSwing'` at the two peak slash moments of `frantic_sweep` (`~0.18 s` and `~0.60 s` into `sweep`, matching the `sweep_r` and `sweep_l` blends in `poses.json`).
- Pass the active locomotion mode (`'prowl' | 'bound' | 'coil' | 'settling'`) alongside `onTouchdown` (or read `stalker.gait.mode` in `Stalker.onFootfall`) so touchdown audio picks prowl vs. bound steps automatically without breaking existing `onTouchdown(side, point, kind)` callers.

### D4. Live Web Audio audition in `/sandbox/creature-rig.html?creature=stalker`
Add a lightweight browser-only `AudioContext` sample player inside `creatureRigSandbox.ts` (for Stalker only; stays off until the user enables **Sound** or clicks an audition button, obeying browser autoplay policies):
- Lazy-decodes `SAMPLE_URLS[id]` on demand, rotates randomly across variants with ±5% pitch variation so repeated steps never sound robotic.
- Adds a **Sound** section to the Stalker panel: `Sound on` checkbox, `Surface` dropdown (`Metal deck`, `Metal grate`, `Concrete`), `Idle bed` loop toggle, and one-shot audition buttons for **Hit Metal Rack**, **Scrape Metal**, **Hit Wood Crate**, **Coil Chitter**, **Snarl**, and **Arm Swing**.
- Automatically plays touchdown steps/hand slams (`stalkerTouchdownSound`) and movement cues (`onCue`) while `Sound on` is ticked.

## Risks / Trade-offs

- **ElevenLabs prompt variance** -> Occasionally a single SFX generation includes two steps or faint reverb. Mitigation: strong dry close-mic negative suffixes, `ffmpeg` leading-silence trim + duration cap (`maxTrimSeconds`), and `--id <id> --force` to re-roll any individual clip after listening in the sandbox.
- **Bundle / asset size** -> 45 short mono 128 kbps MP3s average ~15–35 KB each (~1.2 MB total in `public/assets/audio/creatures/`, fetched lazily on demand and never bundled into JS chunks). Mitigation: verify total folder size and `npm run build` chunk budgets remain unaffected.
- **Audio audit strictness** -> `npm run audio:audit` fails on any unregistered MP3 or unreferenced sample name. Mitigation: verify every file in `public/assets/audio/creatures/` is registered in `src/audio/sounds/creatures.ts`, referenced in `src/audio/stalkerAudio.ts`, and confirmed by `npm run audio:audit`.
