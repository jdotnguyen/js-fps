# Proposal

## Why

Turning `R11 Power Bay` into a 3-phase combat wave holdout (`action-flow-and-r11-climax`) crowds the action pacing right after the flooded tunnel ambush (`R09`/`R10`) and replaces a moody breathing beat before the transit finale with another fight. Reverting `R11` to a non-combat bay and introducing two reusable interactive puzzle mechanics—a retro full-screen CRT circuit-routing terminal (Phase 1) and a physical lever-eject power-cell dock with first-person battery carry (Phase 2), followed by an automatic Phase 3 payoff—makes `R11` tactile, memorable, and grounded in Thalassa's industrial world while building reusable puzzle primitives for future rooms.

## What Changes

- **Revert `R11 Power Bay` combat additions from `action-flow-and-r11-climax`.** Remove the three break-in vents/panels (`r11_vent_ne`, `r11_vent_sw`, `r11_alcove_se`), `R11` wave spawns (`r11_wave_1a/1b/2`), `R13d`'s `r13d_bulkhead_rusher` spawn (`r11_wave_3`), combat score cues, and vent-restore steps from `R11.json`, `R13d.json`, `action_climax.json`, and `action_restore.json`. Keep all non-R11 parts of `action-flow-and-r11-climax` (Rapier vent physics, `R06` ceiling-claw ambush, `R10` ambush improvements, directional hit reactions) and keep the `rusher` enemy asset/variant in the codebase for later use.
- **Introduce a reusable CRT terminal circuit-routing puzzle (`terminal-puzzle`).** Add a compact wall-mounted interactive terminal prop (`wall_terminal`), a full-screen old-school retro CRT puzzle overlay (fade-to-black entry/exit, `ESC` cancel, pointer-free mouse controls), and a data-driven rotatable-tile circuit grid (straight, 90° elbow, 3-way T-junction, 4-way cross) connecting `IN` (bottom-left) to `OUT` (top-right) with live powered-path illumination and existing menu hover/click sounds (`uiHover`, `uiSelect`) plus generated terminal SFX.
- **Introduce a reusable lever-release power-cell dock and first-person held power cell (`power-cell-dock`).** Add an interactive wall-mounted `battery_dock` kit piece with an animated locking lever and latched dead cell, plus a pickupable `power_cell` prop. Pulling the lever swings it up and drops the dead battery onto the floor via Rapier rigid-body physics (reusing latched `PhysicsProps` release with `?physics=off` ballistic fallback). Picking up the spare battery lowers the weapon and raises a large glowing battery from the bottom of the screen into first-person view (no hand models needed); inserting it into the open dock seats the cell and automatically snaps the lever down to lock it.
- **Re-choreograph `R11 Power Bay` into a 3-phase interactive power-up with Giles VO, pointing gesture, and ElevenLabs SFX.**
  - **Phase 1:** Giles inspects `power_terminal`, prompts Jay via new VO to solve Phase 1 on the small wall terminal to his right (`x=30.42, z=35.8`), and fires Bank 1 + `generatorPhase1` once solved.
  - **Phase 2:** Giles diagnoses a dead battery in the dock to his left (`x=30.46, z=40.3`), calls out the swap via new VO, turns around (`npcLookAt` with `turn: true`), and plays a new reusable `point` gesture pose toward the fresh glowing cell resting on `platform_trolley` (`x=35.6, z=44.7`). Jay pulls the lever to drop the dead cell, carries the spare cell in first person, and slots it in (auto-locking the lever) to fire Bank 2 + `generatorPhase2`.
  - **Phase 3:** Runs automatically (Bank 3 + `generatorPhase3` + `D_R13d_R11` open + `cp_r11_powered` + walk to train) with no third puzzle and no combat.
  - Generate ElevenLabs SFX for the lever release, dead battery drop, fresh battery insertion, automatic lever lock-down, and terminal boot/circuit lock-in, and generate Giles's two new VO lines with his pinned voice and model (`scripts/vo-generate.ts`).

## Capabilities

### New Capabilities
- `terminal-puzzle`: Reusable interactive retro CRT terminal overlay and data-driven circuit-routing grid puzzle (fade transition, rotatable straight/elbow/T/cross tiles, bottom-left to top-right flow, menu hover/click audio, sequence completion hook).
- `power-cell-dock`: Reusable wall-mounted battery dock with animated release/auto-lock lever, Rapier-dropped dead cell, pickupable spare power cell, and first-person held-battery viewmodel presentation.

### Modified Capabilities
- `transit-wing`: Remove the `R11` 3-phase combat holdout and `R13d` rusher breach; replace `R11`'s power-up sequence with the interactive Phase 1 terminal circuit puzzle, Phase 2 Giles turn-and-point + lever-eject battery swap, and automatic Phase 3 energization.
- `character-motion`: Add a reusable `point` gesture pose so named characters (starting with Giles in `R11`) can turn and point clearly toward an in-world target.

## Impact

- UI & Overlay: New `src/ui/terminalPuzzle.ts` (and pure grid solver/flow module `src/game/circuitPuzzle.ts`), fade + modal input wiring in `src/game/game.ts` / `src/app/session.ts`.
- World Kit & Viewmodel: New `wall_terminal`, `battery_dock`, and `power_cell` kit pieces in `src/world/kit/transit.ts` (using latched `PhysicsProps` release from `src/physics/interaction.ts`), held-battery viewmodel state in `src/render/viewmodel/viewmodel.ts`.
- Sequences, Level Data & Poses: `src/data/levels/slice01/rooms/R11.json`, `R13d.json`, `src/data/sequences/action_climax.json`, `action_restore.json`, `src/data/poses/gesture.json`, `src/data/cast/giles/motion.json`, `src/data/dialogue/slice01_action.json`, `src/data/objectives.json`.
- Audio & VO: New ElevenLabs SFX registered in `src/audio/sounds/power.ts` (or dedicated area file), `CREDITS.md`, and 2 new Giles VO takes in `public/assets/vo/` + `scripts/vo-takes.json`.
- Tests: Pure unit tests for circuit grid routing/rotation, battery dock state machine, held-battery viewmodel, and updated `src/world/slice01.test.ts` / `src/script/action.test.ts`.
