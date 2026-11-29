# Design

## Context

See `proposal.md` for motivation and scope. Key codebase facts verified before design:
- `d41330c` (`action-flow-and-r11-climax`) added `R11` break-in vents, 4 `R11` spawns, 1 `R13d` `rusher` spawn, combat waves in `action_climax.json`, and 3 vent restores in `action_restore.json`—cleanly separable from `R06` claw ambush, `R10` ambush tuning, directional hit reactions, and latched Rapier `PhysicsProps` release (`src/physics/interaction.ts`).
- `R11.json` already places `power_terminal` at `(31.1, 0, 38)` (`rot: 270`, west wall), `electrical_box` to Giles's right at `(30.42, 0.9, 35.8)`, `power_box` to Giles's left at `(30.46, 0.9, 40.3)`, and `platform_trolley` south-center at `(35.6, 0, 44.7)`.
- `src/audio/sounds/ui.ts` already provides `uiHover`, `uiSelect`, and `uiMenuOpen`; `src/audio/sounds/power.ts` provides `breakerClunk` and `generatorPhase1..3`.
- `src/ui/mapScreen.ts` and `src/game/game.ts` already demonstrate a modal screen flow (pausing gameplay without showing the pause menu, freeing pointer lock, keeping menu audio active, and resuming on close).
- `src/render/viewmodel/viewmodel.ts` owns the first-person camera-space weapon rig with raise/lower interpolation, walk bob, and look sway.
- `src/script/actions.ts` already supports `npcLookAt { npc, target, turn: true }`, `npcAnim`, `fade`, `emit`, and `waitFor { event, match }`. `src/data/poses/gesture.json` does not yet contain a `point` gesture pose.

## Goals / Non-Goals

**Goals:**
- Cleanly revert only `R11`'s combat holdout and `R13d`'s rusher breach while preserving the `rusher` variant/asset and all other `action-flow-and-r11-climax` improvements.
- Build `terminal-puzzle` and `power-cell-dock` as clean, data-driven, reusable gameplay systems that `R11` debuts and later rooms can drop in without bespoke room code in `src/world/level.ts`.
- Deliver crisp audiovisual feedback: retro CRT phosphor styling with menu hover/click audio, Rapier physics dead-battery drop, visible first-person battery carry (no hands), auto-locking lever animation, Giles turning and pointing, and generated ElevenLabs SFX + pinned-voice Giles VO.

**Non-Goals:**
- Re-placing the `rusher` enemy in another room (deferred).
- Adding hand meshes or full physics grab/throw carrying for the battery (camera-space held battery viewmodel only).
- Adding a third puzzle to `R11` Phase 3 (Phase 3 runs automatically).

## Decisions

### D1. Scoped revert of `R11` combat from `d41330c`
Remove only the `R11`/`R13d` combat additions:
- `R11.json`: remove `r11_vent_ne`, `r11_vent_sw`, `r11_alcove_se` (and their two `ruptured_duct`s), all 4 entries in `spawns`, and the 3 vent anchors.
- `R13d.json`: remove `r13d_bulkhead_rusher` spawn and `r13d_rusher_breach` anchor.
- `action_climax.json`: remove `labB` combat score cues, `ventState`, `spawnGroup`, `waitGroup`, and combat `npcFollow` calls from `r11_power_bay`.
- `action_restore.json`: replace the 3 `r11_vent_*` restores with terminal-solved and dock-energized instant restores under `r11_powered`.
- Retain `rusher` in `enemies.json` / `body-models.json` / `ENEMY_VARIANT_IDS`, and keep `wall_vent_panel` and latched `PhysicsProps` intact (the latter directly powers the dropped dead battery!).

### D2. Pure circuit puzzle model + retro CRT overlay (`terminal-puzzle`)
- **Pure logic (`src/game/circuitPuzzle.ts`):** Represent each tile with `{ kind: 'straight' | 'elbow' | 'tee' | 'cross' | 'empty', rot: 0 | 1 | 2 | 3 }` using a 4-bit directional port mask (`N=1, E=2, S=4, W=8`) rotated bitwise by `rot`. Compute energized tiles via BFS starting from the bottom-left tile `(rows - 1, 0)` (requiring a West or South input connection) and mark solved when the top-right tile `(0, cols - 1)` is energized with an East or North output connection. Author `r11_phase1` as a 5×5 grid with a verified solution and deterministic non-solved starting scramble (unit-tested for solvability and non-trivial initial state).
- **CRT Overlay (`src/ui/terminalPuzzle.ts`):** Full-screen retro monochrome-green/amber phosphor terminal (`#040a07` scanlined frame, ASCII-style bezel, monospace header, interactive SVG/DOM grid, `[IN]` marker at SW, `[OUT]` marker at NE, `[ESC] DISCONNECT` hint).
  - Entering from `[E]` on an enabled `wall_terminal`: smooth `fade` to black (~0.25 s) -> pause gameplay in terminal modal mode (pointer lock released, pause menu suppressed, menu audio active, `terminalBoot` SFX) -> reveal CRT.
  - Mouse hover across cells triggers `uiHover` (throttled per cell change); left-click rotates CW 90° and right-click rotates CCW 90°, playing `uiSelect` and immediately updating live powered glow.
  - On solve: lock input, flash `CIRCUIT ONLINE // PHASE RELAY ENGAGED` (~0.7 s), play `terminalSolved`, fade to black, dismiss overlay, restore gameplay & pointer lock, fade back in, and emit `terminal:solved { id }`.
  - On `Escape`: fade to black, dismiss overlay, restore gameplay & pointer lock, fade back in without emitting `terminal:solved`.
- **Alternative considered:** Diegetic 3D raycast clicking directly on the wall mesh without fading. Rejected because small grid tiles at oblique 3D angles hurt legibility and the user specifically wants a full-screen old-school fade-to-black CRT terminal with menu hover/click audio.

### D3. Reusable `wall_terminal`, `battery_dock`, and `power_cell` kit pieces
Place all three pieces in `src/world/kit/transit.ts` (zero room names in `src/world/level.ts`):
- **`wall_terminal`:** Replaces `electrical_box` at `(30.42, 0.9, 35.8)` (`rot: 270`, right of Giles's `power_terminal`). Compact recessed CRT wall unit with a `CanvasScreen` showing `OFFLINE` -> `READY [E]` (pulsing phosphor) -> `ONLINE`. Activated by sequence event `terminal:enable { id, puzzleId }` and updated on `terminal:solved { id }` / `terminal:set { id, state }`.
- **`battery_dock`:** Replaces `power_box` at `(30.46, 0.9, 40.3)` (`rot: 270`, left of Giles's `power_terminal`). Industrial wall housing with:
  - Status LED (blinking red when `locked_dead` or `empty_open`, solid green when `locked_live`).
  - Animated mechanical locking lever pivoted at the housing side (`0°` locked down across the bay; `+75°` swung up open).
  - Latched dead battery cell mesh registered as a latched loose `PhysicsProps` body (`src/physics/interaction.ts`). When the player presses `[E]` to pull the lever (`locked_dead` -> `empty_open`), the lever animates up (~0.35 s, `batteryLeverPull`), and the dead cell releases dynamically with a gentle outward/downward impulse + tumble (`batteryDrop` + Rapier metal/plastic impact clatter; ballistic fallback when `?physics=off`).
  - Live glowing battery mesh hidden inside the bay until insertion. When the player presses `[E]` while carrying a power cell on an `empty_open` dock, the live cell appears seated (`batteryInsert`), the lever automatically animates back down (`+75° -> 0°` over ~0.3 s, `batteryLeverLock`), LED turns green, and `dock:powered { id }` fires.
  - Supports `dock:enable { id }` and `dock:set { id, state, instant }` so `cp_r11_powered` restores the dock locked-live with the dead cell silently settled on the floor and `level:reset` resets everything cleanly.
- **`power_cell`:** Placed on `platform_trolley` at `(35.6, 0.31, 44.7)` (resting flush on the trolley deck, clear of the `>= 1.2 m` aisle). Chunky industrial battery canister with glowing green charge bars so it reads unmistakably across the half-lit bay. Enabled via `cell:enable { id }`; interacting (`E`) hides the world mesh, plays `batteryPickup`, and activates the held-battery viewmodel.

### D4. First-person held battery viewmodel (no hand meshes)
Extend `src/render/viewmodel/viewmodel.ts` with `setHeldProp(kind: 'power_cell' | null)`:
- When set to `'power_cell'`, the active weapon lowers out of view and a camera-space chunky glowing power cell mesh smoothly rises from the bottom of the screen (`y` interpolates up over ~0.32 s) into lower-mid screen space, inheriting subtle walk bob and look sway so the player immediately knows they are carrying it without requiring hand models.
- Firing/reloading is suppressed while holding the cell; pressing `[E]` on a `locked_dead` dock still pulls the lever first (never soft-locking if the player picked up the spare cell early), and pressing `[E]` on an `empty_open` dock smoothly drops the carried cell out of viewmodel as the dock inserts it and raises the weapon back up.
- Cleared automatically on `level:reset`, checkpoint restore, or death.

### D5. Reusable `point` gesture pose & Giles's R11 Phase 2 acting
- Add `"point"` to `src/data/poses/gesture.json` (right arm raised forward along `-Z` / facing axis with elbow extended and index-pointing hand posture, left arm relaxed, subtle natural shoulder turn) and wire it in `src/data/cast/giles/motion.json`.
- Review the pose in the cast motion sandbox (`docs/cast-motion-sandbox.md`) on Giles's body model to confirm zero shoulder/torso clipping.
- In `r11_power_bay` Phase 2, run `npcLookAt { npc: "giles", target: "anchor:r11_spare_battery", turn: true }` alongside `npcAnim { npc: "giles", anim: "point", hold: 3.2 }` while Giles speaks his dead-battery VO, then turn him back toward `anchor:final_console` (`npcLookAt` + `typing`) once the beat finishes.

### D6. Audio & VO Pipeline
- **ElevenLabs SFX** (following `docs/audio-assets.md`, registered in `src/audio/sounds/power.ts` and logged in `CREDITS.md`):
  - `terminalBoot`, `terminalSolved` (retro CRT relay boot hum + crisp circuit lock-in chime)
  - `batteryLeverPull`, `batteryDrop`, `batteryPickup`, `batteryInsert`, `batteryLeverLock` (tactile heavy industrial latch, thud, seating slide, and automatic lock snap)
- **Giles VO** (following `docs/voice-casting-standard.md` via `scripts/vo-generate.ts`, tracked in `scripts/vo-takes.json`):
  - `r11_giles_phase1_cue`: Giles tells Jay the phase-1 relay lockout needs a manual patch on the small terminal to his right.
  - `r11_giles_phase2_battery`: Giles calls out the dead battery in the dock on his left and points Jay toward the fresh spare cell sitting on the trolley.

## Risks / Trade-offs

- **Player picks up spare battery before pulling the dock lever** → Dock interaction checks dock state first: if `locked_dead`, `[E]` always pulls the lever and drops the dead cell (even while carrying the fresh cell), then prompts `[E] Insert power cell`. Zero soft-lock regardless of order.
- **Pause/Esc conflict while CRT terminal is open** → Terminal overlay consumes `Escape` cleanly to exit back to gameplay (just like `mapScreen.ts`), preventing the pause menu from flashing underneath during fade-out.
- **Sequence timing on `?debug&jump=r11` automated tests** → Existing `action.test.ts` and debug jump flows simulate events; `r11_power_bay` waits on explicit events (`terminal:solved`, `dock:powered`), so headless tests can emit those events deterministically and verify every phase, restore, and aisle-clearance check.
- **Physics off (`?physics=off`) or instant checkpoint restore** → Dead battery drop uses the same dual path as `ceiling_vent` (Rapier body when physics is on, lightweight ballistic drop when off, instant floor rest on `instant: true`).
