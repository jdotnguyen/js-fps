# Tasks

## 1. ElevenLabs Creature SFX Generator

- [x] 1.1 Add `scripts/creatures-generate.ts` (manifest of all 45 Stalker clips across 14 sound IDs using ElevenLabs `eleven_text_to_sound_v2`, `ffmpeg` mono conversion, leading-silence trimming, peak/RMS normalization, seamless crossfade loop for `stalkerIdleBed`, `--list` / `--id` / `--all` / `--force` flags) and add `"creatures:generate"` to `package.json`; verify with `npm run creatures:generate -- --list`.
- [x] 1.2 Run `npm run creatures:generate -- --all` to generate all 45 normalized MP3 clips under `public/assets/audio/creatures/`; verify all 45 non-empty MP3 files exist on disk with reasonable durations and total size.

## 2. Audio Registry, Surface Helper, and HybridGait Cues

- [x] 2.1 Register all 14 Stalker sound IDs in `src/audio/sounds/creatures.ts`, add `src/audio/stalkerAudio.ts` (`StalkerSurface`, `StalkerCover`, `StalkerCue`, `stalkerTouchdownSound`, `stalkerCoverSound`, `stalkerCueSound`, `STALKER_IDLE_SOUND`), and add `src/audio/stalkerAudio.test.ts` verifying every surface/mode/cover/cue lookup maps to a registered sample whose MP3 files exist on disk; verify with `npm test -- src/audio/stalkerAudio.test.ts src/audio/soundAreas.test.ts`.
- [x] 2.2 Add `onCue` (`'coil' | 'bound' | 'sweep' | 'armSwing'`) to `src/actors/creature/hybridGait.ts` and forward it on `src/render/fx/stalker.ts`, adding unit assertions to `src/actors/creature/hybridGait.test.ts`; verify with `npm test -- src/actors/creature/hybridGait.test.ts`.

## 3. Live Sandbox Audio Audition and Documentation

- [x] 3.1 Add live Web Audio audition controls to `src/sandbox/creatureRigSandbox.ts` for the Stalker (`Sound on` checkbox, `Surface` selector `plate`/`grate`/`concrete`, `Idle bed` loop toggle, automatic synced playback on `onFootfall` and `onCue`, and direct buttons for `Hit Metal Rack`, `Scrape Metal`, `Hit Wood Crate`, `Coil Chitter`, `Snarl`, and `Arm Swing`); update `docs/audio-assets.md` and `docs/creature-rig.md`; verify `npm run typecheck`.

## 4. End-to-End Verification

- [x] 4.1 Run `npm run audio:audit`, `npm test -- src/audio/audit.test.ts src/audio/soundAreas.test.ts src/audio/stalkerAudio.test.ts src/actors/creature/hybridGait.test.ts`, `npm run typecheck`, and `npm run build` to confirm all audio audit checks, tests, and production bundle pass with zero regressions.

## Workflow follow-up

- Listen to the generated clips in `/sandbox/creature-rig.html?creature=stalker` and re-roll any individual clip with `npm run creatures:generate -- --id <id> --force` if desired.
- Archive `stalker-audio` and sync specs once satisfied.
