# Design: Episode 3 Ocean Glass Skybridge, Director Hale's Booth & Surface Relay

## Context

See `proposal.md` for motivation. On disk today:
- `src/data/episodes/ep03/levels/stairwell/` is Episode 3's continuous level (`S01` -> `S02_vestibule` -> `C01_conservatory` -> `B01_entry` stub at `deck: 8`, `y = 32 m`, cell `[1, -10]`, world `[4.0, 32.0, -40.0]`).
- `conservatoryEncounter.ts` unlocks `D_C01_B01` upon O2 tank detonation, opening straight into `B01_entry`.
- Thalassa already ships the exact core systems we need:
  - `WaterBody` / `WaterSurface` / `addMurkTo` (`src/world/water.ts`, `src/render/water/`): per-room standing water with smooth `setLevel(target, seconds)`, reflections, murk depth, ripples, and splashes.
  - `exterior-ocean` (`src/world/kit/exteriorHull.ts`, `src/render/fx/seabed.ts`): shared abyssal ocean, seabed, exterior floodlights, and swimming fish behind any room with exterior windows.
  - `CharredMaterials` (`src/world/kit/charred.ts`) and `Stalker` / `HybridGait` (`src/render/fx/stalker.ts`).
  - `DocumentScreen` (`src/ui/documentScreen.ts`, `readable-documents` spec) supporting `kind: 'map' | 'form' | 'memo'` and `look: 'screen' | 'clipboard' | 'folder'`.
  - `CreditsRun` & `CREDITS_SCENES` (`src/app/creditsRun.ts`, `src/app/creditsScenes.ts`): any `CreditsScene` providing a `carry` audio handle automatically suppresses carried score and holds `menuMusic` silent until credits close.
  - `glass_cracks` (`src/render/glassCrack.ts`, `src/world/kit/glassCracks.ts`, `src/world/kit/slice.ts`): currently stamps 3–12 disconnected copies of 2 circular decal textures with plain `MeshStandardMaterial` alpha maps, which reads poorly on large panes (`W5b`) and lacks progressive stress stages for Hale's exterior window breach.

## Goals / Non-Goals

**Goals:**
- Deliver a complete, clean, browser-verified playable scaffolding for Episode 3's final stretch (`B01_skybridge` -> `H01_relay_gallery` / `H02_hale_booth` -> Surface Relay -> ambient-only credits), flipping `ep03/episode.json` to `"status": "playable"`.
- Upgrade `glass_cracks` across the engine so large pressure-glass panes display connected laminated stress fractures with Fresnel internal-reflection edges and progressive damage/breach stages.
- Build a fresh, genuinely different CRT terminal mechanic (oscilloscope frequency/phase lock + 7-packet distress flush) instead of repeating pipe routing.
- Stage the Hale confrontation -> charred Stalker ocean-window breach -> violent contained booth flood -> quiet Relay flush & buoy ascent flow cleanly inside a self-contained `SetPiece` (`src/world/setpieces/relayClimax.ts`, zero room names in `src/world/level.ts`).
- Keep unit tests strictly aligned with `openspec/specs/test-suite/spec.md` (rules, state machines, contracts, bounds, restore/dispose; visuals/motion/audio/pacing verified in browser playtest jumps).

**Non-Goals:**
- Holistic visual/lighting/VO polish across all of Episode 3 (reserved for a dedicated follow-up polish pass once the full playable scaffolding is in place).
- Touching unrelated sibling-agent work (`add-xbox-controller-support`, `lean-test-suite`, `ep01-playthrough-audit`, `ep01`/`ep02` encounters other than the shared `glass_cracks` visual upgrade).
- Spending the Episode 5/6 *Rogue One* flash-forward call card on Hale (`docs/episode-roadmap.md`).
- Adding any vehicle or area-transition ending (Okafor and Giles stay stranded alive in the Relay Dome for Episode 4).

## Decisions

### D1: Flat Deck 9 (`y = 32 m`) North Spine & Split Gallery/Booth Rooms
- **Decision:** Keep the entire post-Conservatory stretch flat on `deck: 8` (`y = 32 m`) extending straight north (`-Z`) from `B01_entry` (`[1, -10]`):
  - `B01_skybridge`: cells `[1, -11]` through `[1, -16]` (`24 m` long x `4 m` wide, height `4.4 m`), built with a dedicated procedural kit piece `skybridge_tube` (`src/world/kit/skybridge.ts`) featuring arched pressure-hull ribs, 270-degree E/W/overhead laminated ocean glass, grated deck plates, low amber deck strip lighting, and open exterior shell faces so the real exterior ocean, floodlights, and fish surround the player.
  - `D_B01_H01`: pressure-slide bulkhead at `[1, 8, -16]` (`rot: 0`) leading into the Relay Dome.
  - `H01_relay_gallery`: `3 x 3` cells (`x: 0..2, z: -19..-17`, `deck: 8`, height `5.0 m`), player & Giles side housing the Surface Relay Oscilloscope Console (`relay_signal_terminal`), station CCTV bank, readable logs, and northern ocean dome viewport (where the distress buoy launches outside).
  - `H02_hale_booth`: `2 x 3` cells (`x: 3..4, z: -19..-17`, `deck: 8`, height `5.0 m`), directly east of `H01_relay_gallery` across a full-length intact observation glass wall (`x = 10.0`, `z = -78..-66`) with large exterior ocean glazing on its north/east outer hull and its own `standing-water` block (`water: { level: 31.85, floor: 32.0 }`, starting hidden beneath the floor grates until breach).
- **Rationale:** Separating `H01` and `H02` into adjacent rooms lets `H02` own a real `WaterBody` that rises violently from `31.85 m` to `35.8 m` (`WaterBody.setLevel(35.8, 3.8)`) with full standing-water murk, reflections, and splashes pressing right against the observation glass while `H01` remains dry and walkable with zero water-bleed hacks.
- **Alternative considered:** Single room with a fake translucent rising water box inside Hale's booth. Rejected because Thalassa's `standing-water` engine already solves reflections, depth murk, ripples, and checkpoint persistence cleanly per room.

### D2: Pane-Wide Procedural Laminated Glass-Crack Shader & Progressive Stages
- **Decision:** Upgrade `src/render/glassCrack.ts`, `src/world/kit/glassCracks.ts`, and `glass_cracks` in `src/world/kit/slice.ts`:
  - Keep `drawCrack()` / `createCrackMaterial()` intact for localized single-impact marks in `src/actors/gore.ts` (`R08` medbay glass).
  - Add a **pane-wide procedural fracture canvas + normal map generator** (`drawPaneFracture(seed, stage, width, height)`) that renders connected impact hubs, jagged primary stress branches propagating across the pane to near the frame mullions (clamped strictly inside `[0, width] x [0, height]` with a 2 cm frame inset), intersecting craze webs, and micro-frosting at impact cores—eliminating repeated circular stamp islands on large panes like `W5b` and `H02`.
  - Upgrade the pane fracture material with a **Fresnel / laminated-refraction edge boost** (`onBeforeCompile` on `MeshStandardMaterial` adding grazing-angle cyan-white internal reflection along crack alpha/normal ridges plus a subtle parallax second laminated layer at `-CRACK_DEPTH`), so cracks catch room lights and exterior ocean floodlights crisply from any angle.
  - Extend `CrackState` to `'intact' | 'hairline' | 'cracked' | 'critical' | 'shattered' | 'breached'`: `glass:set` switches stages cleanly (`breached` hides the intact pane overlay so `relayClimax.ts` can reveal the ruptured frame, shard burst, and pressurized water jet); `level:reset` restores `'intact'`.
- **Rationale:** Directly resolves the visual defect noted on `W5b` while giving Hale's exterior ocean window a cinematic multi-hit crack escalation (`intact` -> `hairline` -> `cracked` -> `critical` -> `breached`) in one unified tech upgrade.
- **Alternative considered:** Hand-authoring static crack PNGs per pane aspect ratio. Rejected because procedural pane-fitted generation works for every pane aspect ratio (`W5b`, `H02`, future episodes) with zero texture bloat.

### D3: Fresh Oscilloscope Signal-Lock Terminal (`src/game/signalLock.ts` + `src/ui/signalTerminal.ts`)
- **Decision:** Build a new full-screen CRT terminal screen sharing Thalassa's `.term-*` phosphor bezel, fade veil, `terminalBoot`/`uiHover`/`uiSelect`/`terminalSolved` SFX, and keyboard/mouse/Xbox controller patterns:
  - **Pure simulation (`src/game/signalLock.ts`):** Target carrier (`1.9 s` Tokyo uplink hold: target frequency + target phase + harmonic modulation) vs. player-tuned `frequency` (`0..100`) and `phase` (`0..100`) controls, tolerance band (`<= 4` units each), live alignment score (`0..100%`), `locked` flag, and sequential `flushNextPacket()` / `flushAll` over `7` queued distress packets (`PACKET 01/07` .. `07/07`).
  - **CRT UI (`src/ui/signalTerminal.ts`):** Live 2D `<canvas>` phosphor oscilloscope plotting the amber Tokyo `1.9 s` hold carrier alongside the player's green live wave (turning bright cyan-white when locked), numeric readouts (`HOLD: TAG HQ // LATENCY 1.9S`, `QUEUED DISTRESS: 7`), interactive Frequency & Phase controls (sliders/buttons, keyboard arrows/`WASD`, Xbox stick/D-pad), and `[SEVER HOLD & FLUSH 7 PACKETS]` button enabled only when locked.
  - **Events:** `signal:open { id, lockId }` -> `game:signal` -> `signal:completed { id, lockId }`, preserving tuning across `Escape`/`B` cancel and clearing on `level:reset`.
- **Rationale:** Distinct tactile gameplay from Episode 1's pipe-rotation grid (`TerminalPuzzleScreen`) and Episode 2's toggle checklist (`TerminalSwitchboardScreen`), directly paying off `wing_tokyo_uplink` (`latency: 1.9 s`, `queued: 7`) from Episode 2.

### D4: `relayClimax.ts` Setpiece Flow, Charred Stalker & Director Hale
- **Decision:** Implement all Skybridge & Relay climax logic inside a self-contained `SetPiece` (`src/world/setpieces/relayClimax.ts`, registered in `src/world/setpieces/index.ts`) and session audio/dialogue adapter (`src/app/relayClimaxWiring.ts`):
  - **State machine:** `skybridge` -> `hale_confrontation` -> `stalker_breach` -> `flooding` -> `relay_ready` -> `buoy_launched` -> `complete`.
  - **Skybridge beat (`skybridge`):** Walking onto `B01_skybridge` triggers deep-sea pressure groans, subtle hull-flex camera micro-shake, Giles/Okafor quiet dialogue, and optional reading of the mid-bridge structural schematic (`ep03_skybridge_map`, `kind: "map"`) + logs in `src/data/episodes/ep03/documents.json`. Saves `cp_skybridge_entry`.
  - **Hale confrontation (`hale_confrontation`):** Entering `H01_relay_gallery` saves `cp_relay_gallery` and stages **Director Hale** (`hale.glb`, `director`, `Rasalgethi`, `gemini-3.1-flash-tts-preview`) inside sealed `H02_hale_booth`. Cold, defensive corporate rationalization over the booth intercom—refusing to drop Tokyo's hold and keeping the Relay Console locked—until Okafor calls out that Topside already abandoned him on *Halcyon*, cracking Hale's composure into panic.
  - **Charred, wounded Stalker & window breach (`stalker_breach` -> `flooding`):**
    - Load `Stalker` (`loadStalker`) and apply a dedicated charred material pass (adapting `CharredMaterials` so its skin reads soot-blackened with dull char sheen and subtle dim ember crevices) plus slower, limping/staggered gait cadence.
    - The Stalker crashes into the rear of `H02_hale_booth`, lunges past/through Hale, and strikes the exterior ocean window in rapid escalating hits (`hairline` -> `cracked` -> `critical` -> `breached` via `glass:set`).
    - On `breached`: fire shard burst + pressurized white-cyan water spray jet cone + shorting electrical sparks + sub-bass water-inrush roar, and call `WaterBody.setLevel(35.8, 3.8)` on `H02_hale_booth`. Both Hale and the Stalker are swept under as turbulent water fills `H02` behind the intact observation glass.
    - Emergency flood interlock trips, dropping Hale's local lock on the Relay Console, saving `cp_relay_post_flood`, and transitioning to `relay_ready` in eerie post-flood stillness.
  - **Surface Relay flush & stranded ending (`relay_ready` -> `buoy_launched` -> `complete`):**
    - Player interacts with the unlocked Signal Lock Console, tunes out Tokyo's `1.9 s` carrier, and flushes all 7 distress packets.
    - `signal:completed` launches an exterior animated distress buoy mesh with blinking beacon ascending outside `H01`'s north ocean glazing, plays faint crackling surface static + Giles & Okafor's quiet stranded-upstairs closing lines, marks Episode 3 complete, and transitions directly into Episode 3's ambient-only credits.
  - **Playtest jumps:** Register `?jump=skybridge` (`cp_skybridge_entry`) and `?jump=relay_climax` (`cp_relay_gallery`) in `src/app/session.ts` for fast browser verification.

### D5: Ambient-Only Credits (`relay_buoy`) & Playable Episode 3 Contracts
- **Decision:**
  - Flip `src/data/episodes/ep03/episode.json` to `"status": "playable"`.
  - Add `src/data/episodes/ep03/credits.json` with `"postCredits": "relay_buoy"`, Episode 3's headline cards, Giles/Okafor/Hale likeness & cast credits, and the exact third-party 3D models & mocap datasets loaded by Episode 3 (matching `CREDITS.md` and `creditsUsage.test.ts`, with `ep03` entries in `LOADED_IN_CODE` and `NOT_SHOWN`).
  - Register `relay_buoy` in `src/app/creditsScenes.ts` and implement `src/cinematic/relayBuoyScene.ts` (lazy-loaded `CreditsScene`):
    - `carry`: plays pure deep-sea hull-flex + Relay Dome ambient noise (zero music; `creditsRun.ts` automatically suppresses carried score and holds `menuMusic` silent until credits close).
    - `prelude` (or `afterCards` stillness shot): a brief, quiet 3D viewport stillness shot of the blinking distress buoy drifting upward into the pitch-black abyssal ocean outside the Relay Dome window before cutting cleanly to the cards/roll—zero music, zero vehicle transition, honoring both `docs/episode-roadmap.md` and `end-credits` ("Every playable episode's ending credits SHALL have a scene of its own and a music treatment of its own").
- **Rationale:** Satisfies `creditsEpisodes.test.ts` and `creditsUsage.test.ts` with zero workarounds while delivering the exact haunting ambient-only credits envisioned for Episode 3.

### D6: Voice Acting Budget & Pinned-Model Recording
- **Decision:** Author `src/data/episodes/ep03/dialogue/skybridge_relay.json` with ~12 tight, high-impact lines split cleanly by speaker (`engineer` = `Algenib` on `gemini-2.5-flash-preview-tts`, `medic` = `Charon` on `gemini-2.5-flash-preview-tts`, `director` = `Rasalgethi` on `gemini-3.1-flash-tts-preview`), recorded via `node --experimental-strip-types scripts/vo-generate.ts --ids ... --apply` (never `--mode all`), keeping requests to 1–2 per model (well under the 10 req/day free-tier cap), verified with `scripts/vo-check.ts`, and logged in `docs/voice-casting-standard.md`.

## Risks / Trade-offs

- **[Risk] `H02_hale_booth`'s standing water could visually bleed through the observation glass seam into `H01_relay_gallery`.** → Mitigation: Rely on `WaterBody.interior(WALL_INSET)` (`0.20 m` inset from non-shared edges) and align the observation glass frame on the `H01`/`H02` boundary (`x = 10.0`), verified visually via `?jump=relay_climax` in headless Chromium.
- **[Risk] Upgrading `glass_cracks` could regress `W5b` or break `glassCracks.test.ts` bounds checks.** → Mitigation: Keep `crackLayout()` / `markCorners()` exports and strict rectangle-containment invariants intact, run `glassCracks.test.ts`, and visually inspect both `H02_hale_booth` and `W5b` in the browser.
- **[Risk] Flipping `ep03` to `"playable"` activates `creditsEpisodes.test.ts` and `creditsUsage.test.ts` for all of Episode 3 (including the 20 Conservatory botanical GLBs).** → Mitigation: Audit every model loaded by `stairwell` and `main_stairwell` against `CREDITS.md` and run `creditsEpisodes.test.ts` + `creditsUsage.test.ts` before finishing.
- **[Risk] Gemini TTS daily quota (10 req/day per model) or pause-splitter misfires on short retakes.** → Mitigation: Batch lines per speaker (`<= 4` lines per `2.5-flash` batch per `docs/voice-casting-standard.md`), keep raw WAVs in `previews/vo-batches/` for zero-API `--resplit` / `vo-recut.ts`, and run `vo-check.ts` on every shipped clip.
