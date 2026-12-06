# Tasks

## 1. Arrival and wayfinding

- [x] 1.1 `W8.json`: a slotted `pendant_light` over `hale_dock` and its warm `dock_l_hale` light (D1)
- [x] 1.2 `wing_arrival.json`: set `obj_wing_synth_lab` when control returns as Hale walks off (D2)

## 2. Neil's meeting

- [x] 2.1 `wing_lab.json`: no lock, walk or turn; objective and `wing_lab_met` at the start (D3)

## 3. Analysts' office

- [x] 3.1 `wing_office.json`: `room: W4` on the talk; exit locks once the door shuts; drop the old lock sequences (D4)
- [x] 3.2 `wing_breach.json` alarm: lock `D_W2_W4` if Josh is not in the office (D4)

## 4. Kerrigan's chase

- [x] 4.1 `npcMoveTo { chase }`: validator, `NpcActor.moveTo` live re-target, `npcs.ts` wiring (D5)
- [x] 4.2 Unit test: a chasing move re-targets to a moving target and arrives short of it
- [x] 4.3 `wing_vaults.json`: chase the player, lock on arrival (D5)

## 5. No flashlight for Josh

- [x] 5.1 `PlayerAct.flashlight`, schema, player gate, session force-off and tutorial (D6)
- [x] 5.2 Unit test in `playerActs.test.ts` for the act rule; `level.json` Josh act `flashlight: false`

## 6. Lights, models, sounds, dressing

- [x] 6.1 `W7.json`: red emergency flood (D7)
- [x] 6.2 `dropMaterials` on body models; `botanist2` drops `syringe`; unit test that a dropped material's mesh is left out (D8)
- [x] 6.3 Session: stop looping `stalkerIdleBed` (D9)
- [x] 6.4 `W3.json`: move console, freezer, poster; remove gauge; prune `wallClearance.test.ts` accepted list (D10)

## 7. Verify

- [x] 7.1 `npm run typecheck`; touched tests (`wallClearance`, `playerActs`, npc/script tests, `bodyModel`)
- [x] 7.2 Browser (own `playtest:serve`): `josh_dock` (lamp on Hale, objective marker on the decon door), `josh_lab`
      (Neil talks, Josh moves), `josh_vaults` (Kerrigan chases), `josh_spine` → offices (walk out, door locks),
      alarm via `wing:vaults_waiting` (office locked, analysts crouched), `josh_comms` W7 red after the cut,
      `W3` walls, flashlight key does nothing as Josh
- [x] 7.3 `docs/PLAYTEST.md` rows touched by these changes
