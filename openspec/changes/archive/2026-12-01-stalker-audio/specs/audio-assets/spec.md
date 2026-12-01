# Spec Delta: audio-assets

## ADDED Requirements

### Requirement: Stalker creature sounds are ElevenLabs recordings by surface and action
The Stalker SHALL have named ElevenLabs sound effects registered in `src/audio/sounds/creatures.ts` under `public/assets/audio/creatures/` covering floor locomotion (`plate`, `grate`, `concrete`), cover impacts and scrapes (metal rack, painted steel, wood crate), arm swings, blind vocalisations (coil chitter and snarl), and a seamless passive body loop, with no new procedural synth.

#### Scenario: Surface-aware floor and cover sound lookup
- **WHEN** `stalkerTouchdownSound` is queried for `prowl` and `bound` footfalls and hand slams across `plate`, `grate`, and `concrete`, and `stalkerCoverSound` is queried for `metalRack`, `metalScrape`, and `woodCrate`
- **THEN** each returns a registered `creatures.ts` sample name whose MP3 files exist on disk under `public/assets/audio/creatures/`

#### Scenario: Audio audit stays clean with all Stalker clips
- **WHEN** `npm run audio:audit` runs after generating and registering the Stalker clips
- **THEN** zero unreferenced procedural specs, zero unused registered samples, and zero unregistered audio files are reported
