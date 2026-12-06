# Tasks: Episode 3 Playable Main Stairwell & Vertical Chase

> Per `lean-test-suite`, unit tests cover only bounds, geometry/collision contracts, circuit logic, physics-on/off parity, checkpoint restore, and disposal; visuals, grate shadows, chase pacing, and audio are verified in the browser.

## 1. Shared Tower Playable Extensions (`src/world/stairwellTower.ts`)
- [ ] 1.1 Add `stairwellTowerCollision()` generating walkable step/ramp, landing, railing, closed-lift, and perimeter wall `CollisionWorld` boxes from the canonical constants, plus `stairwellTowerWaypoints()` for Giles and the Stalker across all 16 flights.
- [ ] 1.2 Export per-deck `ShadowAtlas`-ready light slot specs (`aim`, `cone`, `range`, `shadow: true`) and separable power-appliance part handles (`breaker_cabinet` / `transformer_box` doors, housings, coils) plus a collapsible Flight 8B group handle.
- [ ] 1.3 Add focused lean unit tests in `src/world/stairwellTower.test.ts` verifying collision continuity across all 16 flights, player capsule clearance (`radius 0.35 m`, `height 1.75 m`, `stepHeight 0.35 m`), and `ShadowAtlas` slot contract.

## 2. Playable Stairwell Level Data (`src/data/episodes/ep03/levels/stairwell/`)
- [ ] 2.1 Author `level.json`, `doors.json`, `rooms/S01.json` (Main Stairwell tower room), and `rooms/S02_vestibule.json` (Deck 9 Conservatory entry bulkhead) isolated strictly under `src/data/episodes/ep03/`.
- [ ] 2.2 Wire `cp_stairwell_start` (Deck 1 post-cutscene handoff as Okafor with Giles) and `cp_stairwell_climb` (Deck 4 post-fade-to-black chase start) checkpoints and verify clean load/restore in a lean unit test.

## 3. Stairwell Chase Set Piece & Rapier Destruction (`src/world/setpieces/stairwellChase.ts`)
- [ ] 3.1 Implement `stairwellChase.ts` (registered in `src/world/setpieces/index.ts`, zero room names in `src/world/level.ts`):
  - Beat 2 false-relief armored door slams on Deck 1–2 -> tilt-up + fade-to-black skip to Deck 4.
  - Beat 3 breach below -> Stalker climb with `BodyPusher` capsule + gentle pacing rubber-band so it stays 1–2 decks below through the open grates.
  - Per-deck power-appliance smash triggers: `PhysicsProps.release` (`loose: true`, `sound: "metal"`) propelling panels/coils down the `7 m x 9 m` open shaft + `planTip` fallback for `?physics=off` + spark burst + deck light circuit shutdown (smooth ramp under `reducedFlashing`).
  - Deck 8 -> Deck 9 Flight 8B collapse plunging the Stalker into the dark abyss and persisting collapsed/dark state across checkpoint restores.
- [ ] 3.2 Add lean unit tests for `stairwellChase` state transitions, `?physics=off` fallback parity, `reducedFlashing` dimming bound, checkpoint restore, and disposal.

## 4. Chase Dialogue VO & Audio Polish
- [ ] 4.1 Author panicked chase barks for Giles and Okafor in `src/data/episodes/ep03/dialogue/stairwell_chase.json` (neither knowing the Stalker is blind) and record via `scripts/vo-generate.ts --ids` on pinned models (`docs/voice-casting-standard.md`).
- [ ] 4.2 Layer metallic grate footstep impacts, electrical breaker pop/arc SFX, and Stalker roars reverberating up the 32 m shaft (`docs/audio-assets.md`).

## 5. Browser Verification & Episode 3 Card Art (`card.webp`)
- [ ] 5.1 Browser-verify via `npm run playtest:serve` (`?debug&slot=scratch`) on High, Medium, and Low quality: climb all 8 decks smoothly, confirm closed `LIFT 01` doors, confirm angled down-and-across grate shadows and pitch-black killed lower decks, watch Rapier breaker/transformer pieces fall down the shaft, verify `?physics=off` and `reducedFlashing`, and test `cp_stairwell_climb` reload.
- [ ] 5.2 Add `artShot` (Deck 1 bottom-up view of the 8-deck open-grate stairwell) to `src/data/episodes/ep03/episode.json` and capture `public/assets/episodes/ep03/card.webp` via `node scripts/capture-episode-art.mjs`.
