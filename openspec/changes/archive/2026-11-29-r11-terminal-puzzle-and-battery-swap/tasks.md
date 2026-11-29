# Tasks

## 1. Revert R11 Combat Additions

- [x] 1.1 Remove the `R11` break-in vents (`r11_vent_ne`, `r11_vent_sw`, `r11_alcove_se`, and their two `ruptured_duct`s), `R11` wave spawns (`r11_wave_1a/1b/2`), vent anchors from `src/data/levels/slice01/rooms/R11.json`, and `r13d_bulkhead_rusher` / `r13d_rusher_breach` from `src/data/levels/slice01/rooms/R13d.json` (keeping the `rusher` variant in `enemies.json` and `body-models.json`), and verify `npm test -- src/world/slice01.test.ts` reflects zero `R11`/`R13d` combat spawns.
- [x] 1.2 Remove the combat waves, vent bursts, combat score cues, and vent restores from `src/data/sequences/action_climax.json` (`r11_power_bay`) and `src/data/sequences/action_restore.json`, update `src/world/slice01.test.ts` and `src/script/action.test.ts` accordingly, and verify both test files pass.

## 2. Audio & Voice Assets (ElevenLabs SFX + Giles VO)

- [x] 2.1 Generate ElevenLabs SFX (`terminalBoot`, `terminalSolved`, `batteryLeverPull`, `batteryDrop`, `batteryPickup`, `batteryInsert`, `batteryLeverLock`) following `docs/audio-assets.md`, register them in `src/audio/sounds/power.ts`, record attribution in `CREDITS.md`, and verify the audio manifest/registry tests pass (`npm test -- src/audio/`).
- [x] 2.2 Author `r11_giles_phase1_cue` (cueing Jay to the right-side terminal for Phase 1) and `r11_giles_phase2_battery` (calling out the dead battery in the dock and pointing to the spare cell on the trolley) in `src/data/dialogue/slice01_action.json`, generate both clips via `scripts/vo-generate.ts` using Giles's pinned voice and model (`docs/voice-casting-standard.md`), log them in `scripts/vo-takes.json`, and verify the VO manifest check passes.

## 3. Terminal Circuit-Routing Puzzle (`terminal-puzzle`)

- [x] 3.1 Implement the pure data-driven circuit grid solver and puzzle definitions (`straight`, `elbow`, `tee`, `cross`, `empty`; CW/CCW rotation; live BFS power flow from bottom-left `IN` to top-right `OUT`; `r11_phase1` 5×5 layout) in `src/game/circuitPuzzle.ts` with colocated unit tests (`src/game/circuitPuzzle.test.ts`) verifying rotation, power propagation, non-solved start state, and solve detection.
- [x] 3.2 Implement the full-screen retro CRT terminal overlay (`src/ui/terminalPuzzle.ts`) with fade-to-black entry/exit, pointer-free mouse controls, `Escape` cancel, `uiHover` on tile hover, `uiSelect` on click rotation, and `terminalBoot`/`terminalSolved` SFX; wire modal pause/resume cleanly in `src/game/game.ts` and `src/app/session.ts` with unit tests covering open, cancel, solve, and audio triggers.
- [x] 3.3 Build the reusable `wall_terminal` kit piece in `src/world/kit/transit.ts` with live `CanvasScreen` states (`offline` / `ready` / `solved`) and `Interactions` registration gated by `terminal:enable` / `terminal:set`, and verify headless build and state transitions in `src/world/kit/transit.test.ts`.

## 4. Power-Cell Dock & First-Person Held Battery (`power-cell-dock`)

- [x] 4.1 Implement the reusable `battery_dock` and `power_cell` kit pieces in `src/world/kit/transit.ts` supporting `locked_dead` -> `empty_open` -> `locked_live`: animated lever pull upward (`batteryLeverPull`), latched-to-loose Rapier rigid-body drop for the dead cell (`src/physics/interaction.ts`) with `?physics=off` ballistic fallback and `batteryDrop` SFX, live cell insertion (`batteryInsert`), automatic lever lock-down (`batteryLeverLock`), red-to-green LED flip, and `dock:set { instant: true }` checkpoint restore; add unit tests covering every transition and order-independent interaction (picking up the spare cell before pulling the lever).
- [x] 4.2 Extend `src/render/viewmodel/viewmodel.ts` with `setHeldProp('power_cell' | null)` so picking up a spare cell lowers the weapon and smoothly raises a large glowing battery from the bottom of the screen into lower-mid first-person view (without hand meshes) with subtle bob/sway, suppresses weapon firing while carried, and restores the weapon on insert/reset; add unit tests in `src/render/viewmodel/viewmodel.test.ts`.

## 5. Pointing Gesture Pose & R11 Choreography

- [x] 5.1 Author the reusable standing `point` gesture pose in `src/data/poses/gesture.json`, map it in `src/data/cast/giles/motion.json`, verify activity coverage and posture tests pass (`npm test -- src/actors/`), and visually inspect the pose on Giles in the cast motion sandbox (`docs/cast-motion-sandbox.md`).
- [x] 5.2 Place `wall_terminal` (`r11_phase1_terminal` at `(30.42, 0.9, 35.8)`, right of Giles), `battery_dock` (`r11_battery_dock` at `(30.46, 0.9, 40.3)`, left of Giles), `power_cell` (`r11_spare_cell` on `platform_trolley` at `(35.6, 0.31, 44.7)`), and `anchor:r11_spare_battery` in `src/data/levels/slice01/rooms/R11.json`, and update `src/data/objectives.json` with Phase 1 and Phase 2 objective prompts; verify `>= 1.2 m` aisle clearance in `src/world/slice01.test.ts`.
- [x] 5.3 Choreograph the 3-phase `r11_power_bay` sequence in `src/data/sequences/action_climax.json` (Phase 1 VO -> `terminal:solved` -> Bank 1 + `generatorPhase1`; Phase 2 dead-battery VO + Giles `npcLookAt` turn + `point` -> `dock:powered` -> Bank 2 + `generatorPhase2`; Phase 3 automatic Bank 3 + `generatorPhase3` + `D_R13d_R11` open + `cp_r11_powered` + `r11:walk_to_train`) and `cp_r11_powered` instant restores in `src/data/sequences/action_restore.json`; verify end-to-end sequence flow and restore tests pass in `src/script/action.test.ts`.

## 6. Integration Verification & Playtest

- [x] 6.1 Run `npm run typecheck`, `npm run build`, and `npm test` to confirm clean compilation and zero regressions across the full suite.
- [x] 6.2 Playtest `?level=slice01&debug&jump=r11&slot=scratch` in a headless/private browser via `npm run playtest:serve` (and stop the server afterward): verify Phase 1 CRT terminal fade, hover/click audio, live power glow, solve -> Bank 1; Phase 2 Giles turn-and-point, lever pull + Rapier dead-cell drop, first-person raised battery carry, insert + auto-lock lever -> Bank 2; Phase 3 automatic lights + `D_R13d_R11` open + `cp_r11_powered` reload restore.

## Playtest follow-ups (main specs updated)

- [x] Retake Okafor's "Open fire" flood ambush line, which sounded like "Okafor!".
- [x] Replace the R11 entry whispers with one short Jay line about the dark.
- [x] Three full-grid Phase 1 variants with no dead-end piece on the solution, and pipes into the start and end corners.
- [x] Giles clicks the breaker, is confused and diagnoses before cueing Jay.
- [x] Seat the spare cell on the trolley.
- [x] Open `D_R13d_R11` only after the Phase 3 line.
- [x] Route Okafor and Giles through the middle of the bulkhead on the walk to R15a.

## Workflow follow-up

- Archive the change once implementation and playtest verification are complete.
- Verify the archived specs and commit the archive cleanly.
