# Design

## Context

See [proposal.md](./proposal.md) for motivation and [specs/research-wing/spec.md](./specs/research-wing/spec.md) for behavioral requirements. Current codebase constraints shaping this design:

- **Grid & neighbours:** `W6` ("Service Corridor") occupies `[18, 13..15]` (`x = 70..74, z = 50..62`), with `18,13,e` open behind `W1`'s glass (`19,13,w`). Cells `[15..17, 13]` (`x = 58..70, z = 50..54`) between `R16c` (`[16..17, 12]`) and `freight_hall` (`[10..17, 14..19]`) are currently unoccupied. `R16b` (`[15..19, 7..11]`) and `R16a` (`[20..22, 8..10]`, `floorY: -0.6`) sit entirely north of `z = 12` and overlap no `research_wing` cell (`W16b` currently occupies `[17, 11]` solely as a 1-cell door stub for `D_R16b_R16c`).
- **Voice & audio manifest:** Shipped VO files in `public/assets/vo/` (`r15a_heins_01..04.mp3`, `r15a_jay_01..02.mp3`, `r15a_okafor_02.mp3`) are clean, dry recordings; `local` spatialization vs. `radio` bandpass/squelch is applied at runtime (`voice-playback` spec). `manifestAudio` in `scripts/lib/voManifest.ts` preserves any dialogue line whose `audio` points to an existing shared file under `assets/vo/`.
- **Flashlight & sequence control stack:** `playerFlashlight` (`{ on: false }`) switches the beam off (`src/script/actions.ts`), and `playerControl` (`{ flashlight: false }`) blocks the `F` toggle (`src/actors/player.ts`). However, `ActionContext.pushControl` pops a sequence's control layer as soon as that sequence finishes—so a sequence that ends in `W7` cannot by itself keep `flashlight: false` while Josh walks free from `W7` to `R16c`.
- **Cast streaming:** `heins` (`CAST.heins`, model `heins`, speaker `chief`) is already registered in `src/actors/castLooks.ts` and `src/data/dialogue/speakers.json`. Placing an NPC in a room's `npcs` array lets `BodyModelLibrary` stream its body model ahead of entry.

## Goals / Non-Goals

**Goals:**
- Seamless spatial and audio crossover with Episode 1's `r15a_train_ride` radio call, reusing Episode 1's exact voice takes with inverted channels and zero edits to Episode 1 files.
- Keep Josh's flashlight reliably off and un-toggleable across sequence boundaries, checkpoint reloads, and `josh_r16c` debug jumps, then restore full control cleanly when `act_jay` begins.
- Ensure `R16c` is genuinely pitch black—only `D_R16b_R16c`'s self-lit door panel visible—and keep `research_wing`'s memory footprint lean when adding `R16b` and `R16a`.

**Non-Goals:**
- Making `R16b` or `R16a` walkable gameplay spaces yet (left for a separate escape change; `D_R16b_R16c` opens during the locked `R16c` death cutscene and relocks for Jay's act).
- Adding new rooms or story documents in `W4`, `W5c`, or the track tunnel (left out of scope per user selection).
- Modifying any Episode 1 (`slice01`) room, sequence, or dialogue file.

## Decisions

### D1. `W7` ("Sector Comms Post") and `W7a` stub layout

```text
           R16b ARRIVAL CONCOURSE (15..19, 7..11)
  +-----------------------[D_R16b_R16c]---+---------+
  |          R16c ARRIVAL DISPATCH        |   W0    | z=12
  |              (16..17, 12)             | (18,12) |
  +---------+-----------------------------+-[D_W0_W6]
  |   W7a   |    W7 SECTOR COMMS POST     |         | z=13
  | (15,13) |        (16..17, 13)         |[D_W6_W7]|
  |  stub   |<-[D_W7_perim]  Heins + Desk |   W6    |
  +---------+-----------------------------+ (18,    | z=14..15
            |    FREIGHT HALL (10..17,    | 13..15) |
            |         14..19)             +---------+
```

- **`W7`:** Cells `[16, 13]` and `[17, 13]` (`x = 62..70, z = 50..54`), height `3.6 m`, `area: "research"`, `palette: "dock"` (matching `W2`, `W3`, `W4`, `W5c` in `WING` so `researchWing.test.ts` palette invariants hold). Joined to `W6` by `D_W6_W7` (`pressure_slide`, `between: ["W6", "W7"]`, `cell: [18, 0, 13]`, `rot: 90`, `state: "closed"`).
  - *Siren clearance in `W6`:* `W6` currently mounts a `transit_rotating_beacon` on its west wall at `[70.27, 2.8, 53]` (cell `18,13`, where `D_W6_W7` removes the wall tile). Move that beacon south onto solid wall in cell `18,14` (`[70.27, 2.8, 56]`).
- **`W7a`:** Single-cell sealed stub `[15, 13]` (`area: "transit"`, height `3.6 m`), joined to `W7` by `D_W7_perim` (`pressure_slide`, `between: ["W7a", "W7"]`, `cell: [16, 0, 13]`, `rot: 90`, `state: "locked"`, `unlockBy: "script"`). Satisfies the two-room door validator rule (same pattern as the former `W16b` stub) and gives Heins a real doorway to step into before despawning out of view.
- **Dressing & lighting in `W7`:** North wall `console_bank` (`width: 2.8, mode: "control"`, notice `TRANSIT LINE 01 · SECTOR B|R16 CAMERAS: OFFLINE|CONCOURSE LOCKDOWN: ENGAGED`), `office_desk` + `chair`, `locker` (`SECURITY`), `wall_clock`, two main ceiling lights (`w7_l_east`, `w7_l_west`) and a dim red/amber emergency light (`w7_backup`) so dropping `w7_l_east` and `w7_l_west` `off` on the power trip leaves `W7` dimly readable without illuminating `W6`/`W0`.
- **Heins placement:** Authored in `W7.npcs` (`{ id: "heins", look: "heins", at: "heins_comms" }`) so `BodyModelLibrary` streams her model naturally; despawned whenever `wing_comms_done` or `act_jay` is set, and on non-comms wing debug jumps (matching `hale` and `kerrigan`/`pruitt`).

### D2. Lean copies of `R16b` and `R16a` in `research_wing`

- Copy `slice01`'s `R16b.json` and `R16a.json` into `src/data/episodes/ep02/levels/research_wing/rooms/`, remove `rooms/W16b.json`, and point `D_R16b_R16c` to `between: ["R16b", "R16c"]`.
- **Memory & test hygiene:** Strip Episode 1's sequence-only `anchors` (`r16_cam09_*`, `r16_window_stand`, `r16_train_back`, etc.) and Episode 1's ~10 dead crew `npcs` (`office1..3`, `botanist2..3`, `assistant`) from `research_wing`'s copies of `R16a` and `R16b`.
  - *Rationale:* In this change `R16b` is seen only as a pitch-black void beyond `D_R16b_R16c` (`lightState` `off`, `tint: 'black'`). Omitting unseen corpse NPCs avoids streaming six extra cast GLBs (~hundreds of MB in headless level tests and browser tabs) and preserves the `research-wing` invariant that no corpses appear in Josh's act apart from the two analysts behind `W4`'s glass. Architectural geometry, stairs, train shell, and blood decals stay intact for future changes.

### D3. Channel-inverted Episode 1 train call (`wing_comms_call`)

- **Routing Josh into `W7`:** In `wing_route_state` (after `wing_fire` and before `wing_comms_done`), `D_W0_W6` is `locked` (`unlockBy: "script"`), while `D_W6_W7` stands `closed` (unlocked). Entering `W6` (`wing_service_enter`) locks `D_W6_freight`, saves `cp_wing_service`, plays `wing_josh_service`, and sets `obj_wing_comms` ("Sector Comms Post: find a way through to Dispatch", target `room:W7`).
- **The call:** Entering `W7` (`room:entered` `{ id: "W7" }`, requires `wing_service`, unless `wing_comms_done`) locks movement (`look: "free"`), plays Heins's challenge and Josh's identification (`wing_heins_halt`, `wing_josh_who`), rings the rail console (`trainCommsRing`) and hands movement back at the ring (playtest 2026-12-04: Josh is held only while she stops him), plays `wing_heins_rail`, and runs the 7-line Episode 1 exchange with Episode 1's exact inter-line pauses (`0.25 s`, `0.5 s`, `0.4 s` from `action_climax.json`):
  - `wing_call_heins_01..04` → `speaker: "chief"`, `channel: "local"`, `audio: "assets/vo/r15a_heins_01..04.mp3"` (positioned at `npc:heins` in `W7`).
  - `wing_call_jay_01..02` (`speaker: "player"`) and `wing_call_okafor_02` (`speaker: "medic"`) → `channel: "radio"`, `audio: "assets/vo/r15a_jay_01..02.mp3"` / `"assets/vo/r15a_okafor_02.mp3"` (band-limited with squelch).
  - *Alternative considered:* Using `intercom` on a prop speaker for Jay/Okafor. `radio` is preferred because it needs no new intercom registration, matches Episode 1's comms filter, and guarantees `player` lines never check local earshot against a missing Jay NPC (`dialogue-channels` spec).
- **Power drop & split:** Right after `wing_call_heins_04`, `intercomStatic` and `trainPowerDown` fire; `w7_l_east` and `w7_l_west` turn `off` (leaving dim `w7_backup`), `r16c_west` and `r16c_east` turn `off` (`tint: 'black'`), and `R16b`/`R16a` turn `off` (`tint: 'black'`). Heins delivers `wing_heins_split_01` and `wing_heins_split_02` (*"kill your light... wait by the door till I unseal it"*), `wing:no_light` fires (`playerFlashlight` `off`), Josh replies (`wing_josh_split`), Heins runs out through `D_W7_perim` to `W7a` (`npcMoveTo` speed `5.2` with a new optional `accel` of `9` m/s², turning to the door while Josh repeats her orders, since the walking default of `2.4` never reaches a run in a room this size; `D_W7_perim` locks behind her and Heins despawns), `wing_comms_done` is set, `D_W0_W6` unlocks (`closed` + `doorUnlocked` SFX), `obj_wing_comms` completes, `obj_wing_dispatch` activates, and `cp_wing_comms` saves.

- **Following her out (playtest 2026-12-04):** With Josh free during the call he can step through `D_W7_perim` behind her. `wing_perim_follow` (on `room:entered` `W7a`) waits for him to come back into `W7`, then locks the door if she is through (`wing_heins_out`) and emits `wing:perim_clear`; `wing_comms_call` waits for that instead of locking the door itself while `wing_perim_follow` runs, so the door never shuts on him and `cp_wing_comms` never saves with him in `W7a`.

### D4. Persistent sequence-owned flashlight lock (`wing_josh_light_lock`)

- Instead of hardcoding Episode 2 flag names in `src/app/session.ts` or `src/actors/player.ts`, add a lightweight background sequence `wing_josh_light_lock` in `sequences/wing_death.json`:
  - Trigger: `{ "event": "wing:no_light", "requires": "wing_fire", "unless": "act_jay" }`.
  - Guarded with `{ "do": "if", "flag": "running:wing_josh_light_lock" ... }` (or `unless` a transient flag / single-instance check): runs `{ "do": "playerFlashlight", "on": false }`, `{ "do": "playerControl", "flashlight": false }`, and `{ "do": "waitFor", "event": "wing:jay_state" }`.
- Because `wing_josh_light_lock` leaves `move` and `look` unset on its control layer, Josh walks and looks freely from `W7` through `W6` and `W0` into `R16c` while `control.state.flashlight` stays `false`.
- On a load at `cp_wing_comms` or `jump=josh_r16c`, `wing_route_state` re-emits `wing:no_light`, re-establishing `flashlight: false` and `flashlight.on = false`. On the cut to Jay, `wing:jay_state` resolves `waitFor`, ending `wing_josh_light_lock` and popping its control layer automatically—and works identically in headless `SequenceManager` tests (`wingDeath.test.ts`).

### D5. Pitch-black `R16c` and the door-open unseen kill (`wing_josh_death`)

- **True pitch black in `R16c`:** Once `wing_comms_done` is set, `r16c_west`, `r16c_east`, `R16b`, and `R16a` are `off` (`tint: 'black'`). When Josh enters `R16c` (`wing_r16c_enter` on `room:entered` `{ id: "R16c" }`), `W0`'s lights (`lightState` `room: "W0"`, `pattern: "off"`, `tint: "black"`) and `W0`'s siren light `decon_siren` (`light` `pattern: "off"`) switch off behind him so zero red light spills through the pried `D_R16c_W0` doorway. `pressure_slide` doors render an emissive status canvas on both faces (`src/world/kit/doors.ts`), so `D_R16b_R16c` stands out alone in the dark with no extra room light.
- **Starting the end:** A proximity trigger `r16c_door_near` (`[[66.5, 0, 46.2], [69.5, 2.5, 48.0]]`, emitting `wing:josh_at_door`) or interacting with `D_R16b_R16c` (`door:denied`) starts `wing_josh_death`. There is no timeout (playtest 2026-12-04): the end comes when he walks to the door. `wing_r16c_enter` stays running until then, so a reload in `R16c` keeps `W0` dark (`running:wing_r16c_enter`).
- **Choreography & single body/cut anchor:**
  1. Lock controls (`move: "locked", look: "locked", weapons: false, interact: false, flashlight: false`), turn his view to `door:D_R16b_R16c` (`0.6 s`) where he stands, with no walk (playtest 2026-12-04; locking movement brings the cutscene bars), as the heavy concourse latch clunks (`doorUnlocked` SFX at `door:D_R16b_R16c`). The body still lies at `anchor:josh_death` for Jay (the single-anchor rule, `research-wing` "The cut to Jay").
  2. Set `D_R16b_R16c` `state: "open"`. Its leaves slide apart onto pitch-black `R16b`.
  3. Play `wing_josh_relief` (*"Oh, thank God... she got it—"*).
  4. The moment the line ends, cutting him off, play the low growl `stalkerLowGrowl` (2.5 s; not a roar) at `anchor:r16c_jugg_near` `[64.6, 1.5, 47.2]`, in the dark west of the door, which is on his left as he faces it; turn his view to it (`0.45 s`) and hold `1.5 s`.
  5. Hard cut to black (`fade` `to: 1, s: 0`), let the growl finish (`0.8 s`) before the `hush`, set `wing_josh_dead` and `act_jay`, re-lock `D_R16b_R16c` (`doorState` `id: "D_R16b_R16c"`, `state: "locked"`), place Jay at `anchor:jay_act_start`, emit `wing:jay_state` (spawning `josh_body` at `anchor:josh_death`, opening `D_W6_W7`, restoring `R16c` dim lights and `W0` red alarm, and releasing `wing_josh_light_lock`), show `"ARRIVAL DISPATCH / LATER"`, fade in, reset control, play `wing_jay_josh`, save `cp_wing_jay`, and emit `wing:jay_goal`.

### D6. Story flags and debug jumps (`src/app/session.ts`)

- **`WING_STORY_FLAGS` order:** `... 'wing_fire', 'wing_service', 'wing_comms_done', 'wing_josh_dead', 'act_jay', ...`
- **`WING_OBJECTIVES`:** Add `'obj_wing_comms'` before `'obj_wing_dispatch'`.
- **`WING_DOORS` (opened on non-story `wing_*` jumps):** Add `'D_W6_W7'`; keep `'D_W7_perim'` and `'D_R16b_R16c'` out of `WING_DOORS` so both stay locked. Despawn `'heins'` alongside `'hale'` in the debug-jump cleanup when not running `josh_comms`.
- **`WING_JUMPS`:** Add `wing_comms: 'wing_comms_jump'` (inside `W7` facing the console).
- **`STORY_JUMPS`:**
  - `josh_service`: unchanged landing (`wing_service_jump` in `W6`, flags `upTo('wing_fire')` + `FREIGHT_DONE`, `then: 'wing_breach_restore'`), now routes into `W7`.
  - `josh_comms`: `{ anchor: 'josh_comms_jump', flags: { ...upTo('wing_service'), ...FREIGHT_DONE }, items: ['station_radio', 'batch47'], objectives: ['obj_wing_comms'], then: 'wing_breach_restore' }` — lands just inside `W7` so `wing_comms_call` triggers.
  - `josh_r16c`: `{ anchor: 'josh_r16c_jump', flags: { ...upTo('wing_comms_done'), ...FREIGHT_DONE }, items: ['station_radio', 'batch47'], objectives: ['obj_wing_dispatch'], then: 'wing_breach_restore' }` — lands inside pitch-black `R16c` facing `D_R16b_R16c` (`yaw: 0`), `W0` darkened and `wing_josh_light_lock` active.

## Risks / Trade-offs

- **[Light bleed from `W0` into pitch-black `R16c`]** → `D_R16c_W0` stands 70% pried open, so `W0`'s ceiling light and `decon_siren` would wash `R16c`'s east half in red if left on. Turning `W0`'s lights and `decon_siren` off when Josh steps into `R16c` (and restoring them on `wing:jay_state`) guarantees `R16c` is completely black except for `D_R16b_R16c`'s emissive panel.
- **[`D_R16b_R16c` visibility in pitch darkness]** → `pressure_slide` draws an emissive status screen on the leaf/frame; verify in the headless browser on `jump=josh_r16c` that the door panel reads clearly from `josh_r16c_jump` (`~2 m` south of it) with zero room lights on.
- **[Shared Episode 1 VO files in `ep02`]** → `content-layout` requires unique line IDs across episodes (`wing_call_*`), while `voManifest.ts` explicitly keeps non-matching `assets/vo/*.mp3` paths that exist on disk. Do not move `slice01_action.json`.
- **[Extra room count from `R16a` + `R16b`]** → Stripping Episode 1's ~10 corpse NPCs from `research_wing`'s copies avoids extra character GLB streaming while keeping the concourse shell ready for later Episode 2 changes.

## Open Questions

- New VO clips for Heins's 3 short lines (`wing_heins_halt`, `wing_heins_rail`, `wing_heins_split_01..02`) and Josh's 3 short lines (`wing_josh_who`, `wing_josh_split`, `wing_josh_relief`): generate with TTS if quota is available during apply, otherwise wire `"audio": null` for procedural emote fallback until the next VO batch.
