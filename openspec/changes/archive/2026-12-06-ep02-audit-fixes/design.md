# Design

## Context

The user's audit notes (2026-12-06) on Episode 2's research wing, items 3-12 and 18. Items 1-2, 13-17 and the VO,
sounds, R16c dialogue, `wing_death` sequence/dialogue and `cinematic/` belong to two parallel changes
(`ep02-audit-audio-vo`, `ep02-mezzanine-pause`) and are left alone here. The user was asleep; every decision below was
made without them and is marked **[Proposed]** where it is a judgment call they may want to revisit.

## Decisions

### D1. Hale's lamp is a slotted `pendant_light` over `hale_dock` (note 3)
The dock's ceiling fixtures sit on cell centres, none over `hale_dock` (94, 0, 97). A `pendant_light` prop with
`slots: true` hangs there from the 4.5 m ceiling and its `pendant` slot is claimed by a new warm light (`dock_l_hale`,
`#ffb46e`). It stays lit all the time **[Proposed]**: a warm work lamp over the berth reads as dressing after the
arrival, and a light switched off by the scene would need state for loads and jumps.

### D2. The synthesis-lab objective is set when Hale walks off (note 4)
`wing_arrival` sets `obj_wing_synth_lab` as it hands control back (right after Hale reaches decontamination). The
wayfinding already routes a room target through doors, so the marker sits on the dock's decon door, then the spine
door, then the lab. The first decon cycle still sets it (idempotent) and takes the checkpoint. On entering the lab the
meeting completes it and sets `obj_wing_batch47` at once, so the marker leads on to the BS-03 with no gap.

### D3. Neil's meeting never holds Josh; the BS-03 is ready from the start (note 6)
`wing_lab_meet` drops `playerControl`, `playerWalkTo` and `playerLookAt`. It sets `wing_lab_met` (the BS-03's
`readyFlag`) and the objective at its start, before waiting for Voss's call, so Josh can operate the machine while Neil
talks. Neil still walks to `neil_greet`, then `neil_synth`, then back to his bench. If Josh solves the puzzle mid-talk,
`wing_batch47` (same `exclusive` group) waits for the meeting to end, so lines never overlap.

### D4. The office talk is a room scene; leaving locks the door once it shuts (notes 5, 11)
`wing_office_talk` gets `"room": "W4"` (scene-presence: leaving ends it, the current line plays out, its flag lands).
`wing_office_notice` already has it. `wing_office_josh_out` (Josh steps from `W4` into `W2`) now also, in Josh's act and
unless already locked: waits for `door:closed` on `D_W2_W4` (8 s timeout), and if Josh has not come back in, locks the
door with a clunk and sets `wing_office_locked`, `wing_office_banter` and `wing_office_asked` so nothing replays. The two
older lock sequences (`wing_office_lock`, `wing_office_lock_late`) are removed: one path locks the door. At the alarm
(`wing_breach_alarm`, next to the existing cover moves) the door locks at once if Josh is not in `W4`; if he is, his exit
locks it by the same path. The analysts' cover moves already exist; the audit saw them sit only because the office was
left open and they read as at work **[Proposed]**; the browser check confirms they crouch.

### D5. `npcMoveTo { chase }` re-targets a walk to the player live (note 8)
A new optional `chase` (metres to stop short) on `npcMoveTo` with `to: "player"`: the actor's move keeps a getter for
the player's feet, moves its target to a point `chase` m short of him along the line from the NPC whenever he has moved
more than 0.4 m from it, replans the route, and arrives once within `chase + 0.35` m. `wing_vaults_stop` uses it
(`speed` 2.6, a brisk jog) instead of `kerrigan_stop`, and locks movement only after he arrives. The stop already waits
for Voss's call (`exclusive: wing_story`) so it never runs during it; the chase covers a Josh who walked on meanwhile.
`kerrigan_stop` stays as the anchor of the skip/instant landing (an instant chase places him there).

### D6. A per-act `flashlight: false`, Josh's act set to it (note 9)
`PlayerAct` gains `flashlight?: boolean` (default true), validated in the level schema. The player takes a
`flashlightAllowed` dependency: the toggle is ignored when it says no. The session forces the light off each frame
while the act forbids it (loads, jumps, a save with the light on), and the flashlight tutorial counts a forbidden light
as "on" so it never pops. Josh's act in `research_wing` sets it. Heins's "kill your light" line and
`wing_josh_light_lock` stay as they are (another agent owns `wing_death`); they are now harmless. **[Proposed]**: Josh
also has no light in freight storage's backup-power stretch; its lamps are enough in the playtest.

### D7. `W7`'s emergency light is a bright red flood (note 10)
The cut is scripted in `wing_death.json` (not ours). The fix is the light's own data in `W7.json`: `w7_backup` becomes
red `#ff2a1e`, intensity 60, range 10 (the strength of the other emergency lamps in the wing and Episode 1), `backupScale: 1` (the station is on backup at that point, which dimmed it to 60%
of an already weak orange lamp). The sequence's `light ... steady` step then reads as red emergency light.

### D8. Body models may drop materials; `botanist2` drops `syringe` (note 12)
`body-models.json` entries gain `dropMaterials` (material names); prepare leaves out every skinned mesh drawn only with
those materials. `botanist2` (Petrakis, and some Episode 1 crew wearing that body) drops `syringe`: no crew member
should carry a loose syringe **[Proposed]**, so it is dropped for every wearer rather than for Petrakis alone.

### D9. The Stalker's ooze loop is not played (note 18)
The session no longer preloads or loops `stalkerIdleBed`; the purr loop stays. The sound stays registered for the
creature sandbox's toggle.

### D10. Synthesis lab dressing (note 7)
Measured against the wall tiles' keep-outs (`level.debug.keepouts`): the console at x 94.2 straddles the north wall's
pilaster at x 94.0-94.22, so it moves to x 95.2 (between that pilaster and the biosafety cabinet). The freezer at
x 99.6 overlaps the pilaster at 99.89-100.11, so it moves to x 99.05. The TAG poster at x 99.75 crosses the south wall's
pilaster at 99.89-100.11, so it moves to x 100.95 (clear between 100.11 and 101.78). The pressure gauge on the east
wall is removed. Both entries leave `wallClearance.test.ts`'s accepted list.

## Risks / Trade-offs

- The live chase depends on the nav route replanning; a Josh who sprints away could keep Kerrigan jogging. The stop
  only starts at the vault doors, so the spine is short; the walk's stuck/blocked give-ups still end it.
- Ending the office talk on leaving means a player who steps out for a second loses it; that is what the note asks.
