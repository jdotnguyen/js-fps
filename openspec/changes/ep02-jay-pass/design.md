# Design

## Context

See proposal.md for why. What the level and the engine do today (as of 52e94e7):

- Grid: a cell `[x, z]` is centred on `(4x, 4z)` and spans 2 m each way. `R16c` is x 62-70, z 46-50; `W0` x 70-74,
  z 46-50; the lobby `W1` x 74-82, z 46-54; the spine `W2` x 82-90, z 50-86 (a padded tube, walkable x 82.35-89.65);
  the Specimen Vault `W5b` x 90-102, z 54-66, 8 m tall, its observation glass on the spine at z 54-58 and its door
  `D_W2_W5b` (bulkhead) at z 58-62; the guard desk at (87.95, 64); the dock decontamination room `W9` x 82-90, z 86-90;
  the docking bay `W8` x 74-98, z 90-102, the sub stand-in a `blockout_box` at (86, 0, 96). Cells (23,13) and (24,13)
  (x 90-98, z 50-54, north of the Specimen Vault, east of the spine's north end) belong to no room.
- After the cut to Jay (`ep02-josh-death` D6): flags through `act_jay`; `wing_jay_state` (on `wing:jay_state`, emitted
  by the cut and by `wing_breach_restore` on a load) spawns Josh's body on `josh_death` (68.6, 0, 49.35, against
  `R16c`'s south wall, facing north), lights `R16c` dimly, keeps `W0`/`W6` red, forces `D_R16c_W0` 70%, and opens
  `D_W0_W1`, `D_W0_W6`, `D_W1_W2` (the fire door), `D_W2_W4`, `D_W2_W3`, `D_W2_W9`, `D_W9_W8`, `D_freight_entry` and
  `D_W6_freight`. The restore adds, in Jay's act: sirens, `W2`/`W3`/`W4` red `alarm`, the guards and Neil despawned,
  `D_W2_W5a` pried 32%, `D_W2_W5b` pried 55% (jammed), the freight door unlocked, `W1` `dying` brown. The lobby's
  `fire` props are `hiddenWhen: act_jay`, its three floor `scorch_mark`s stay. The cut itself does not relight `W1`
  (it keeps its `fire` pattern until a load).
- `jay_r16c` (`STORY_JUMPS`) sets the flags through `act_jay` and starts `wing_breach_restore`.
- Readables (`ep02-vault-checkpoint` D4): a `document` prop (`clipboard`, `sheet`, `papers`) with an `[E]` interaction
  emits `document:open {id}`; the page pauses the game; closing it sets `read:<id>` and emits `document:read {id}`.
  Pieces' interactions are registered once and are not gated: a `document` prop with `shownWhen` is drawn only in its
  act but can be used in both.
- A `console_bank` prop draws a live canvas screen and can show a notice (`params.notice`, lines split by `|`, the
  first blinking red). `glass_cracks` is a crack overlay shown by `glass:set {id, state}` and reset to intact at a level
  reset. No case prop exists (the arrival hands over `tag_case` as an item only).
- The `fire` prop always draws flames. The `chair` has no fallen form. No sprinkler or drip effect exists.
- Jay is speaker `player` (voice `Orus`, `gemini-3.1-flash-tts-preview`, in quota tonight).

## Goals / Non-Goals

**Goals:**
- Jay's pass as decided: from `R16c` through the burnt lobby and the bloodied spine, the case and Hale's directive found
  in the vault observation room, the dock found empty.
- A reason to go on, a few dry lines, the body searchable, the guards' fates settled, and a clear end point.
- Saves and jumps for each part of the pass; every earlier jump working as before.

**Non-Goals:**
- Episode 2's ending, a way off the wing, or anything after the dock. No `endEpisode`; `episode.json` stays
  `comingSoon` (Open Questions).
- Saying what was in the case. Nothing names it (writing rule 5).
- Combat or a creature in Jay's pass. Neither creature is seen; the juggernaut's whereabouts stay open.
- The lab and offices in an after-state beyond what the breach already leaves (red light, Neil gone), sprinklers, a
  docking-clamp model.
- Changing the freight set piece or Episode 1.

## Decisions

### D1. The goal (`wing_jay_goal`) [Proposed]

The story gives Jay no goal here. [Proposed] The concourse door is locked down behind him; the wing has its own dock;
Jay goes to look. Trigger `wing:jay_goal`, requires `act_jay`, unless `wing_jay_goal`: 2.5 s, Jay: "Concourse door's
locked down. Research wing's got its own dock, last I heard."; flag `wing_jay_goal`; objective `obj_wing_jay_dock`
("Docking Bay: find the research wing's dock", target `room:W8`, area `research`). The cut emits `wing:jay_goal` as its
last step (after `cp_wing_jay`), and `wing_breach_restore` emits it after `wing:jay_state`, so a load at `cp_wing_jay`
(taken before the goal) and `jay_r16c` play the goal as the cut does, and a load after it does nothing (the flag and the
objective are saved).

### D2. Josh's body: the badge and the vial

Two `document` props in `R16c`, `shownWhen: wing_josh_dead`, on the floor at the body's hands (Josh faces north, so his
right is +x):
- the badge, look `badge` (D9), prompt "Search the body", page `wing_josh_badge` (a `form`): THALASSA DEEP ·
  PROVISIONAL PASS, BURRILL, J., LAB B, a dashed PHOTO PENDING box, issued 14 MAR, "If found, it is to be returned to
  Security." It lies by his right hand, its lanyard pulled loose;
- the vial, look `vial` (D9: a small glass vial cracked through, its cap and a shard beside it, a dried stain), prompt
  "Look at the vial", page `wing_batch47_label`: BATCH 47 · BS-03 · Synthesis Lab · prepared 14 MAR · J. Burrill ·
  for Lab B, Dr L. Voss · Keep upright. Keep cold. It lies by his left hand.

[Proposed] The vial is **broken**: Josh's last relieved line was "Batch 47's still in one piece"; Jay finds it cracked
by his hand. It also leaves no item for later episodes to account for (Open Questions).

`wing_jay_badge`: trigger `document:read` `{id: wing_josh_badge}`, requires `act_jay`, unless `wing_jay_badge`. Flag
`wing_jay_badge`; 0.5 s; Jay: "Burrill. Lab B. Didn't even get his photo taken." The vial has no line.

A prop shown by a flag is used only while it is shown (D10), so in Josh's act neither prompt exists.

### D3. The burnt lobby and the fire door

`W1` in Jay's act (`wing_jay_pass_state`, D7, and props by flag):
- The three `fire` props stay hidden (`hiddenWhen: act_jay`) and the floor scorch stays. Two wall `scorch_mark`s
  (`surface: wall`) on the east wall either side of the fire door and on the north wall, `shownWhen: wing_fire`.
- Two smouldering heaps: `fire` with `flames: false` (D10), `roar: false`, `shownWhen: act_jay`: an ember glow on the
  floor and thin dark smoke rising to the ceiling and spreading, where the fire burned hottest. This is the "smoke
  haze": [Proposed] no volumetric fog volume, which would switch the fog pass on for the whole level.
- `W1`'s lights `dying`, tinted `#6a4a36` (as the restore already does after a load; the cut path now gets it too).
- The fire door `D_W1_W2`: `jammed`, pried 75% (`doorPry`, 0 s): its leaf stuck three-quarters up, so Jay walks in
  under it (a door's collider is off from 60% open). `wing_jay_state` no longer opens it.
- No sprinkler drip (Non-Goals).

### D4. The spine and the guard desk

The spine keeps the breach's state: sirens turning, red `alarm` light, the trails (dried: they are the same decals).
The desk is wrecked: the two chairs (`hiddenWhen: act_jay`) give way to two tipped chairs (`chair` with `tipped: true`,
D10, `shownWhen: act_jay`), one on its back behind the desk, one on its side in the spine; the mug is gone
(`hiddenWhen: act_jay`). The sign-in sheet and the specimen record stay where they were, readable.

### D5. The guards [Proposed]

- **Kerrigan** went in after Theo, through the keeper's hatch, against his own advice; the juggernaut, back in its
  vault, killed him there before it smashed out through the spine door. His body lies inside the Specimen Vault, slumped
  against its west wall just south of the forced door (`spawn` `kerrigan_body`, look `jay` like his living self, pose
  `corpseWallSlump`, dead, bloodied, on anchor `kerrigan_body`), seen from the spine door with a flashlight. Spawned by
  `wing_jay_pass_state` only, so no body shows in Josh's act (research-wing "Two blood trails in the spine").
- **Pruitt** is never found. His drag trail ends in `R16c`'s dark west end, as it does now.

No line for either: the uniform he shares with Jay says enough.

### D6. The vault observation room (`W5c`) and the open vault

**The room.** [Proposed] The guards' "observation room" is a new room, `W5c` "Vault Observation", cells (23,13) and
(24,13): x 90-98, z 50-54, 4 m high, white (`research` palette), off the spine's north-east corner, directly opposite
the lobby door, so Jay sees its door as he comes in under the fire door. Its south wall is sealed observation glass
(`wall_glass_partition`, `acoustic: sealed`) looking down into the Specimen Vault; the vault opens those two edges and
closes the 4 m above the glass with `wall_plain` on deck 1, as it does over its spine glass. The spine's tube gets a door
opening in cell (22,13). Door `D_W2_W5c` (`pressure_slide`, cell (22,13), east edge), authored `locked`
(`unlockBy: script`): the Director had it cleared that morning, so in Josh's act it stays shut; the wing jumps do not
open it. In Jay's act it is open (D7). One ceiling light, dim and steady in Jay's act.

**Inside:** a `console_bank` (`mode: lab`) along the glass facing it, its screen showing the message header
(`notice`: "TAG · SECURE MESSAGE | TO: DIRECTOR D. HALE | RE: DELIVERY, RESEARCH WING | MESSAGE OPEN"); on its desk the
`tag_case` (D10) open and empty, its tamper seal cut; a `document` (look `screen`, prompt "Read the screen", page
`wing_hale_directive`) over the screen; a chair pushed back; a wall clock.

**The directive** (`wing_hale_directive`, a `memo`), TAG's passive voice throughout (writing rule 4), the company's
sign-off kept as the one active line it has always been:

```
TO:    Director D. Hale
FROM:
RE:    Delivery, Research Wing
SENT:  14 MAR · 05:52

A sealed case will be carried down on PS-2 this
morning by a new member of staff. It is to be
received at the wing dock by the Director in person.

The contents are to be introduced to both
specimens on receipt.

Staff are not to be informed.

PS-2 is to be recalled once the case has been
received. Observation records for the morning
are to be withheld.

TAG appreciates you.
```

Nothing names the contents (writing rule 5). The recall explains the empty dock (D8).

**The reveal** (`wing_case_found`): trigger `document:read` `{id: wing_hale_directive}`, requires `act_jay`, unless
`wing_case_found`. Flag `wing_case_found`; 0.6 s; Jay: "Hale did this. On orders." (quiet, flat); checkpoint
`cp_wing_jay_case` ("Research Wing · Vault Observation"). The objective is unchanged (the dock).

**The open vault.** In Jay's act `D_W2_W5b` is pried to 80% (from the breach's 55%: [Proposed] the juggernaut came
back through it) so Jay can walk in. The vault's light goes `dying` (cold, dimmer than in Josh's act: it reads empty and
dark; the juggernaut's pacer is already hidden by `wing_vaults_done`). A `glass_cracks` overlay (id `w5b_glass`) on its
spine glass is set `cracked` by `wing_jay_pass_state`: cracked from inside.

### D7. Jay's pass state (`wing_jay_pass_state`)

Trigger `wing:jay_state` (the cut and every load in Jay's act emit it), requires `act_jay`; instant and idempotent:
`D_W1_W2` jammed and pried 0.75; `W1` `dying` `#6a4a36`; `D_W2_W5b` jammed and pried 0.8; `D_W2_W5c` open; the vault
light `dying`; `glass:set {id: w5b_glass, state: cracked}`; spawn `kerrigan_body`. It sits beside `wing_jay_state`
(Josh's body, the other doors) and touches none of its doors, so their order does not matter.

### D8. The dock (`wing_jay_dock`)

The sub stand-in is `hiddenWhen: act_jay`: the moon pool is open water with nothing in it. Trigger `room:entered`
`{id: W8}`, requires `act_jay`, unless `wing_jay_dock`. Flag `wing_jay_dock`; 1.2 s; Jay: "Sub's gone. Course it is.";
`obj_wing_jay_dock` completes; checkpoint `cp_wing_jay_dock` ("Research Wing · Docking Bay"). No new objective, no
`endEpisode`: this is where the built part of Episode 2 ends (Open Questions). The arrival (`wing_arrival`, unless
`wing_case_given`) cannot start in Jay's act. The clamps are not modelled (Non-Goals).

The reveal is not required to reach the dock: the observation room's open door faces Jay as he enters the spine, and
the vault stands open beside it. [Proposed]; Open Questions.

### D9. Readable looks (`readable-documents`)

`document` gains three looks: `badge` (a plastic card on a loose lanyard, a blank photo box, lying flat), `vial` (a
small glass vial lying on its side, cracked through, with its cap and a shard beside it and a dried stain; params
`broken`, default true) and `screen` (nothing drawn: the page shows on another prop's screen; its interaction box stands
upright, 0.5 m tall). Each keeps the `[E]` interaction and its `prompt`.

### D10. Kit and engine (`level-kit`)

- **A prop shown by a flag is used only while shown.** The level wraps the interactions of a gated prop so that their
  `enabled` also needs the prop's group to be drawn. (`level.ts` names no room or scene.)
- **`tag_case`** (`src/world/kit/tagCase.ts`): a small hard case 0.46 x 0.13 x 0.34 m, dark grey shell, a white TAG
  plate on the lid, two latches. Params `open` (lid hinged back about 105°, grey foam inside), `empty` (the foam's
  cut-out bare: no object in it), `seal` (`intact`: a red tamper strip across the front latch; `cut`: its two ends
  hanging apart). No interaction. Collider on the closed shell only.
- **Smouldering fire:** `fire` with `flames: false` draws no flames: only the smoke (rising from the floor, thinner)
  and a dimmer ember glow. Same shader, same cost or less.
- **Tipped chair:** `chair` with `tipped: true` lies on its back (rotated about its seat), a low collider.

### D11. Story flags, jumps and loads

Story flags (play order, appended): `... act_jay, wing_jay_goal, wing_jay_badge, wing_case_found, wing_jay_dock`.
`obj_wing_jay_dock` joins the cleared objectives; `wing_josh_badge`, `wing_batch47_label` and `wing_hale_directive` the
cleared `read:` flags.

| Jump | Lands | Flags | Also |
| --- | --- | --- | --- |
| `jay_r16c` | `jay_act_start` (as before) | through `act_jay` | the restore emits `wing:jay_goal`: the goal plays as after the cut |
| `jay_lobby` | the burnt lobby just inside from decontamination, facing the jammed fire door (`jay_lobby_jump`) | through `wing_jay_goal` | `obj_wing_jay_dock`; restore |
| `jay_vaults` | the spine outside the open Specimen Vault, facing its door, the observation room's door behind his left shoulder (`jay_vaults_jump`) | through `wing_jay_badge` | `obj_wing_jay_dock`; restore |
| `jay_dock` | the dock decontamination room facing the bay (`jay_dock_jump`) | through `wing_case_found` | `obj_wing_jay_dock`, `read:wing_hale_directive`; restore; walking into the bay plays D8 |

Loads: `cp_wing_jay` (before the goal) replays the goal; `cp_wing_jay_case` and `cp_wing_jay_dock` restore Jay's act
(D7) with nothing replayed. Every checkpoint of Jay's act is at a settled moment.

### D12. Lines [Proposed]

`src/data/episodes/ep02/dialogue/wing_jay_pass.json`, all Jay (`player`), `local`, `story`; few, steady and dry (the
2026-11-16 amendment: steady, attentive, remembers details):
- `wing_jay_dock`: "Concourse door's locked down. Research wing's got its own dock, last I heard." (neutral; thinking
  aloud, matter-of-fact)
- `wing_jay_badge`: "Burrill. Lab B. Didn't even get his photo taken." (neutral; quiet, reading the badge, a flat
  sadness he does not dwell on)
- `wing_jay_hale`: "Hale did this. On orders." (dread; quiet and flat, putting it together, anger held down)
- `wing_jay_sub`: "Sub's gone. Course it is." (neutral; dry, tired, unsurprised)

Nobody explains the creatures or names the contents.

## Risks / Trade-offs

- [A new room in a finished blockout] → two cells no room uses; the room tests (cells, doors, windows, the tube's
  openings) are extended to it. The spine's two east-wall sirens nearest it are checked in the browser.
- [The reveal can be skipped] → the observation room door faces the lobby door and is the only lit open door there;
  accepted as [Proposed] (Open Questions).
- [Walking into the vault] → an empty 12 m room with Kerrigan's body; the pacer is hidden by a saved flag and has no
  collider.
- [Gated interactions] → only gated props change; every other prop keeps its own `enabled`.
- [Smoke without flames] → if it reads poorly the haze is a later polish item.

Checked in the browser (headless, private build): every jump lands with no console errors; the goal line and
objective follow the cut; the badge and vial lie at Josh's hands with their pages; the walk under the jammed fire door
reaches the spine; the observation room's door stands open opposite the lobby door, the console shows the header, the
case (turned to face the room, rot 16, so its open foam reads) sits on the desk with its seal cut, and reading the
screen sets the flag and plays the line; the cracked glass shows from the spine; Kerrigan's body lies inside the
vault behind its west wall, seen on stepping in; the bay is empty and completes the objective. The lobby reads more
white haze than brown (the breach's fire fog stays); the east spine siren at z 53 (x 91.12, outside the spine like all its east sirens) sweeps its red beam into
`W5c`'s north-west corner, as the one at z 59 already does into the Specimen Vault: left as it is (Open Questions). A wall
clock hangs on the north wall, east of the panel seam.

## Open Questions

- Episode 2's ending: what happens after the empty dock? (Built: the objective completes, Jay's line, a checkpoint;
  nothing after.)
- Jay's goal: is "the wing has its own dock" right, or should he be after something else (Lab B, Voss, the squad)?
- Should the reveal be required before the dock (for example the dock door on a lockdown the observation console
  lifts)? (Built: optional, signposted.)
- The Batch 47 vial: broken (built), or intact and taken by Jay as an item for later?
- Kerrigan dead in the vault and Pruitt never found: right? (Built.)
- Where is the juggernaut, and where is Hale? (Built: neither seen.)
- The east spine sirens sit outside the spine (x 91.12): their beams show inside `W5c` and `W5b`. Move them in, or
  leave them?
- VO for Jay's four lines: not recorded (the TTS quota ran out); they play on the synth voice until regenerated.
- Sprinklers dripping in the lobby, the docking clamps open, the lab and offices in an after-state: not built.
