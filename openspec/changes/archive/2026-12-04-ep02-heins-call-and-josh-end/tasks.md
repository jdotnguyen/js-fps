# Tasks

## 1. Level Geometry & Room Copies (`W7`, `W7a`, `R16b`, `R16a`)

- [x] 1.1 Create `src/data/episodes/ep02/levels/research_wing/rooms/W7.json` ("Sector Comms Post", cells `16,13` and `17,13`, `palette: "dock"`, rail-comms `console_bank`, desk, chair, security locker, `w7_l_east`/`w7_l_west`/`w7_backup` lights, `heins` NPC, and anchors `heins_comms`, `heins_exit`, `wing_comms_jump`, `josh_comms_jump`) and sealed stub `W7a.json` (cell `15,13`), move `W6`'s west-wall beacon out of cell `18,13` onto solid wall in `18,14`, and verify level validation passes via `npm run typecheck`.
- [x] 1.2 Copy `R16b.json` and `R16a.json` into `src/data/episodes/ep02/levels/research_wing/rooms/` (stripped of Episode 1 sequence-only anchors and corpse NPCs), remove `rooms/W16b.json`, update `level.json` (`rooms` and `cp_wing_comms`) and `doors.json` (`D_W6_W7`, `D_W7_perim`, `D_R16b_R16c` between `["R16b", "R16c"]`), add the `r16c_door_near` proximity trigger and `josh_r16c_jump` facing `D_R16b_R16c` in `R16c.json`, and update `src/world/researchWing.test.ts` so `npm test -- src/world/researchWing.test.ts` passes with Episode 1's `slice01` untouched.

## 2. Dialogue, VO & Objectives

- [x] 2.1 Add `obj_wing_comms` to `src/data/episodes/ep02/objectives.json` and update `src/data/episodes/ep02/dialogue/wing_death.json` with Heins's and Josh's `W7` lines, the seven channel-inverted shared-audio entries (`wing_call_heins_01..04` on `local`, `wing_call_jay_01..02` and `wing_call_okafor_02` on `radio` pointing to `assets/vo/r15a_*.mp3`), and `wing_josh_relief` (removing superseded `R16c` locked-door lines), verifying content validation tests pass (`npm test -- src/data/`).
- [x] 2.2 Generate TTS VO files into `public/assets/vo/` for the new `wing_heins_*` and `wing_josh_*` lines following `docs/voice-casting-standard.md` (or set `"audio": null` if TTS quota is unavailable) and verify VO manifest tests keep every shared `assets/vo/r15a_*.mp3` path intact (`npm test -- scripts/`).

## 3. Sequences, Flashlight Lock & Pitch-Black `R16c` Death

- [x] 3.1 Rework `src/data/episodes/ep02/sequences/wing_death.json` (`wing_service_enter`, `wing_comms_call`, `wing_josh_light_lock`, `wing_route_state`, `wing_r16c_enter`, `wing_josh_death`, `wing_jay_state`) so `D_W0_W6` stays locked until Heins's call and power drop finish, `wing:no_light` turns Josh's flashlight off and holds `flashlight: false` until `wing:jay_state`, `R16c` and `R16b` (plus `W0` once inside `R16c`) go pitch black leaving only `D_R16b_R16c` visible, `D_R16b_R16c` opens onto dark `R16b` before Josh's relief and the Juggernaut's close growl inside `R16c` cut hard to black, and the cut to Jay relocks `D_R16b_R16c` and restores lights and flashlight control; update `src/world/wingDeath.test.ts` and verify `npm test -- src/world/wingDeath.test.ts src/world/wingJayPass.test.ts` passes.

## 4. Session Jumps, Docs & Playtest Verification

- [x] 4.1 Update `WING_STORY_FLAGS` (`wing_comms_done`), `WING_OBJECTIVES` (`obj_wing_comms`), `WING_DOORS` (`D_W6_W7`), `WING_JUMPS` (`wing_comms`), `STORY_JUMPS` (`josh_comms`, updated `josh_r16c`), and debug-jump NPC cleanup (`heins`) in `src/app/session.ts`, document `wing_comms` and `josh_comms` in `docs/PLAYTEST.md`, and verify `npm run typecheck` passes.
- [x] 4.2 Run a private build via `npm run playtest:serve` in an isolated headless browser (`?level=research_wing&debug&slot=scratch`), verify `jump=josh_service`, `jump=josh_comms`, `jump=josh_r16c`, `jump=jay_r16c`, and checkpoint reloads (`cp_wing_service`, `cp_wing_comms`, `cp_wing_jay`) run with zero console errors, confirm `R16c` is pitch black with `D_R16b_R16c`'s panel visible and Josh's flashlight disabled while Jay's works after the cut, and stop the playtest server (`npm run playtest:serve -- stop <port>`).
