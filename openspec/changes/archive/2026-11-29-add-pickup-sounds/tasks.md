# Tasks

## 1. The recordings

- [x] 1.1 Add `scripts/pickups-generate.ts` and the `pickups:generate` npm script (design D3), with eight manifest entries (D2). Verify `npm run pickups:generate -- --list` shows all eight.
- [x] 1.2 Generate the clips into `public/assets/audio/pickups/`. Verify with ffprobe and volumedetect that all eight are mono, under about 0.6 s, start without leading silence, with the loudest 50 ms near -12 dB RMS and no clipping (design D3).
- [x] 1.3 Document them: the generator row and the `player.ts` area description in `docs/audio-assets.md`, and an ElevenLabs row in `CREDITS.md`. Verify the documented command matches `package.json`.

## 2. Playing them

- [x] 2.1 Register `pickupPistolAmmo`, `pickupShells` and `pickupMedkit` in `src/audio/sounds/player.ts` and add `pickup` to `isPrioritySample`. Verify `npm test -- src/audio/soundAreas.test.ts src/audio/sounds.test.ts src/audio/engine.test.ts` passes.
- [x] 2.2 Add `src/audio/pickupSounds.ts` (D1, D4) and `pickupSounds.test.ts`. Verify the test covers each kind's sound, none for `weapon_shotgun`, SFX bus with no position, rate within range, and nothing played or thrown when the sound is not loaded.
- [x] 2.3 Hook it up in `src/app/session.ts` beside the weapon sound listeners. Verify `npm run typecheck`, `npm run audio:audit` and `npm test -- src/audio/pickupSounds.test.ts src/audio/audit.test.ts src/game/pickups.test.ts` pass.

## 3. In play

- [x] 3.1 In a private copy (`npm run playtest:serve`, `?debug&slot=scratch`), collect each supply kind placed and dropped. Verify one matching sound each, none for a medkit at full health, shells without the shotgun, the shotgun rack or a loaded save, and no console errors; stop the server and close the browser.
- [x] 3.2 Ask the player to listen: the three are told apart, none reads as a casing or a reload, and each is audible in a fight without being loud in a quiet room. Verify by the player's approval, after any prompt or gain changes they ask for.
