# Proposal

## Why

The user's 2026-12-06 audit playthrough of Episode 2's research wing turned up a set of staging, wayfinding, dressing and
sound problems in Josh's act: Hale's arrival is unlit, the way from the dock to the synthesis lab is unmarked while Hale
cycles through decontamination, Neil's and the guards' scenes hold Josh still or walk to fixed spots, the analysts'
office talk cannot be cut short, the synthesis lab's wall dressing clips its pilasters, Josh carries a flashlight he
should not have, the Sector Comms Post goes pitch black instead of red, the office is left open in the lockdown, the
male analyst holds a syringe, and the Stalker's idle sounds like a leak.

## What Changes

- A warm pendant lamp hangs over Director Hale's spot on the dock, so the arrival is lit on him.
- The objective to find the synthesis lab is set as soon as Hale walks off (control returns), so the marker leads from
  the dock through decontamination to the lab; on walking into the lab the objective moves straight on to the BS-03.
- Neil's meeting no longer locks movement or walks Josh: entering the lab starts it, Neil greets and explains while Josh
  is free, and the BS-03 is ready from the start of the meeting.
- The analysts' office talk belongs to the office: leaving ends it, and the office door locks behind Josh once it shuts,
  whether or not he was asked to leave.
- Kerrigan's stop chases Josh's live position (re-targeted as he moves) instead of a fixed spot, and Josh is held only
  once Kerrigan reaches him.
- Josh's act has no flashlight at all (a new per-act `flashlight: false`), in the whole level; Jay's act keeps his.
- `W7`'s emergency light after Heins's call is a strong red that lights the room, not a dim orange glow.
- At the containment-breach alarm the office door locks (once Josh is not inside), with the analysts in cover.
- Petrakis's body model no longer draws its syringe (a body-model `dropMaterials` option).
- The Stalker's wet "ooze" idle loop is removed; its purr stays.
- The synthesis lab's console and freezer stand clear of the north wall's pilasters, the TAG poster moves off the south
  wall's pilaster, and the cut-off pressure gauge on the east wall is removed.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `research-wing`: Hale's arrival lighting, the synthesis-lab objective timing, Neil's meeting without a lock, the
  analysts' talk ending on leaving and the office locking at the alarm, Kerrigan's live chase, no flashlight in Josh's
  act, the red `W7` emergency light, no syringe on Petrakis, the synthesis lab's wall dressing.
- `freight-storage`: the Stalker's idle layers lose the wet ooze; only its purr stays.

## Impact

- Data: `src/data/episodes/ep02/sequences/wing_arrival.json`, `wing_lab.json`, `wing_office.json`, `wing_vaults.json`,
  `wing_breach.json` (alarm step only); rooms `W3`, `W7`, `W8`; `level.json` (acts); `src/data/body-models.json`.
- Code: `src/game/playerActs.ts`, `src/data/types/level.ts` (act field), `src/actors/player.ts` and `src/app/session.ts`
  (flashlight gate, Stalker idle loop), `src/ai/npcActor.ts` / `src/ai/npcs.ts` / `src/script/actions.ts`
  (`npcMoveTo { chase }`), `src/actors/bodyModel.ts` / `bodyModelLibrary.ts` (`dropMaterials`).
- Tests: `src/world/wallClearance.test.ts` (accepted overlaps removed), small unit tests for the new rules.
- Not touched: `wing_death.json` (sequence and dialogue), `cinematic/`, VO and sound files (other agents' work).
