# Design

## Context

See proposal.md for why. What the level and the engine do today (as of aa0221f):

- Grid: a cell `[x, z]` is centred on `(4x, 4z)` and spans 2 m each way. `R16c` is cells `[16,12]`, `[17,12]`
  (x 62-70, z 46-50, 3.6 m high); `W0` (decontamination) is `[18,12]` (x 70-74, z 46-50); the service corridor `W6`
  is `[18,13..15]` (x 70-74, z 50-62, 3.2 m high); the freight exit vestibule `[18..19,16]` (x 70-78, z 62-66); the
  lobby `W1` x 74-82, z 46-54. Doors: `D_W6_freight` (72, 62), `D_W0_W6` (72, 50), `D_W0_W1` (74, 48),
  `D_R16c_W0` (70, 48, locked, script), `D_R16b_R16c` (68, 46, `R16c`'s north wall, locked, script; behind it the
  one-cell stub `W16b`). Only `D_R16c_W0` leads into `R16c`.
- Freight storage ends with its grille open and Josh walking out of the hall into the exit vestibule: freight state
  `escaped`, flag `freight_escaped`, objective `obj_freight_escape` done. The vestibule's only other door is
  `D_W6_freight` (closed, an auto door). Nothing in the freight set piece looks at the service corridor.
- `ep02-wing-breach` leaves, after the fire: flags through `wing_fire`, the lobby burning behind the sealed fire door
  `D_W1_W2`, the wide drag trail (`blood_decal`, `shownWhen: wing_trails`, `swapUnseen`) from the Specimen Vault's door
  into the lobby towards `D_W0_W1`, sirens (`wing:sirens`: twelve beacons in the spine; no siren sound loop, the alarm
  is the `lockdownAlarm` one-shot and red `alarm` light). `wing_breach_restore` (on `game:mode` playing from the title,
  requires `wing_breach`) puts all of it back after a load; story jumps may start it (`then`).
- Acts: `level.json` `acts` (Josh's by default, Jay's when `act_jay` is set); the session follows the flag every frame
  (body and arms swap, pistol drawn only in Jay's act). Both bodies are pinned, so the swap never waits for a download.
- `jay_r16c` sets every story flag through `act_jay`, opens every wing door (`doors: true`) and starts
  `wing_breach_restore`. Jay lands on `jay_act_start`.
- A locked door already answers a use with its buzzer (`doorDenied`), a toast and the bus event `door:denied {id}`.
- `spawn` creates a scene NPC by look at a target, standing; scripted spawns go at a level reset (a load), so a scene
  must spawn them again.
- No step damages the player unless a scene asks (`playerDamage`); the death screen comes only from the player's
  health reaching zero.
- Episode 1's room remark for `R16c` (Jay: "Dispatch desk is dead...", `room_comm_r16c_01`, phase post-drop) would
  play in this level's `R16c` too: the jumps set `drop_started`.

## Goals / Non-Goals

**Goals:**
- Josh's last minute as decided: out of freight, the trail, the locked concourse door, the juggernaut heard and felt
  but not seen, a hard cut.
- The cut to Jay in the same room, the body where the cut left it, and a save on either side of the cut that restores
  correctly; `jay_r16c` identical to the cut's end state.
- Jumps to the service corridor and into `R16c`.

**Non-Goals:**
- Jay's pass beyond his first line (`ep02-jay-pass`): what Jay does next, how he crosses the wing, papers on the body.
- Showing the juggernaut. The model is 5.1 m tall and `R16c` is 3.6 m high; it would clip the ceiling.
- Changing the freight set piece, its scenes, flags or objectives, or the freight jumps.
- A new sound or a new light pattern.

## Decisions

### D1. Out of freight (`wing_service_enter`)

`src/data/episodes/ep02/sequences/wing_death.json`. Trigger: the enter trigger `wing_service_in` (`W6` north of z 59.6, so the freight door is
not closing on him when it locks; event `wing:service_in`), requires `freight_escaped`, unless
`wing_service`. Everything inside `if wing_fire`, so the freight jumps (which set no wing story flag) still end at the
vestibule as before.

1. Flag `wing_service`. `D_W6_freight` locks behind him (`locked`): freight is left as its set piece left it, and Josh
   cannot walk back into a hall that would no longer match a load.
2. `wing:route_state` (D3): the corridor and decontamination room red, the doors as the breach left them.
3. `lockdownAlarm` at the corridor's north end; objective `obj_wing_dispatch` ("Arrival Dispatch: get to the train
   concourse", target `door:D_R16b_R16c`, area `transit`); checkpoint `cp_wing_service` ("Research Wing · Service
   Corridor").
4. 1.5 s, then Josh (whispered, shaky): "Batch 47's still in one piece. Okay. Lab B... find the trains."

[Proposed] The decontamination room does not cycle: the breach alarm has failed it open (red light, both its doors
free). A cycle would hold Josh for seconds in a box with the trail at his feet, which slows the run to the end; noted
in Open Questions.

### D2. The trail into `R16c`

The wide trail goes on: one `drag` decal in the lobby at `D_W0_W1`, two across `W0` from `D_W0_W1` to `D_R16c_W0`, and
in `R16c` a drag from the door west, thinning to smears and drops that end in the dark west end (x 62-65). All
`shownWhen: wing_trails`, `swapUnseen: true`, like the rest of it. The trail says where the juggernaut went: into the
dark end of a dead-end room, where it still is.

### D3. The state of the way out (`wing_route_state`)

Trigger `wing:route_state`, requires `wing_fire`, unless `act_jay`; instant and idempotent:
- `W6` and `W0` lights `alarm`, tinted `#ff3a2a`; `wing:sirens {on: true}` (two new beacons in `W6`, one in `W0`, on
  the same event as the spine's).
- `D_W0_W1` `sealed` (the burning lobby is behind it; the fire door drill sealed it).
- `D_R16c_W0` `jammed` and pried 70% (`doorPry`, 0 s): forced by the juggernaut, wide enough to walk through (a door's
  collider is off once it is 60% open).
- `R16c`: its two lights get ids, `r16c_west` (slot 0, the west cell) and `r16c_east` (slot 1). West `off`; east
  `dying` with a cold tint (`#9fb4c8`), so the concourse door is faintly lit and the trail runs into black.
- With `wing_service`: `D_W6_freight` `locked`.

`wing_service_enter` emits it; `wing_breach_restore` emits it at its end when `wing_fire` is set (a load, a death
restart, a jump). Episode 1's `R16c` remark is kept out of this level's `R16c` by setting its heard flag
(`heard_room_comm_r16c_01`) here and in D6's state: it is Jay's Episode 1 line about another moment.

### D4. Trying the door

- `wing_r16c_enter`: trigger `room:entered` `R16c`, requires `wing_service`, unless `wing_josh_dead`, bound to the room
  `R16c` (walking out ends it; walking back in starts it again). It waits up to 20 s for `wing:josh_cornered` and, if
  nothing has come by then, emits it.
- `wing_r16c_door`: trigger `door:denied` `{id: D_R16b_R16c}`, requires `wing_service`, unless `wing_josh_dead`. The
  door's own buzzer and toast ("Locked. Lockdown override required.") play as for any script-locked door; Josh
  (urgent whisper): "Come on... come on, open. Please." Then it emits `wing:josh_cornered`.
- A trigger in `R16c`'s dark west end (`r16c_west_dark`, x 62.3-64.8, `once: false`) emits `wing:josh_cornered`.

Three ways in, one scene: whichever comes first starts it, and the others find it running.

### D5. The death (`wing_josh_death`)

Trigger `wing:josh_cornered`, requires `wing_service`, unless `wing_josh_dead`. About 10 s:

1. Movement locked, look free, no interact. The east light goes `off` with `powerDown`: black but for the red spill
   through the forced door.
2. 1.2 s. A heavy step in the dark west end (`juggernautStep` at `r16c_jugg_far`), then a knuckle drag
   (`juggernautKnuckle`). Josh's breath line, whispered: "Oh god. Oh god, oh god..."
3. The view is held on the dark (`playerFrame` on `r16c_jugg_near`, 8° of give) while Josh backs off along the south
   wall towards the forced door (`playerWalkTo` `josh_death`, slow, 3 s timeout), as if for the way out.
4. The east light comes back as a `strobe`, cold. A step at `r16c_jugg_near`, a small shake.
5. A knuckle drag; the strobe is blotted out for 0.35 s (east light `off`, then `strobe` again): something has passed
   between Josh and the light. The look is locked.
6. The roar, close (`r16MonsterRoar` at `r16c_jugg_near`, loud), a heavy shake, Josh's cry ("No— no, no, n—",
   `scream`, not waited on).
7. 0.9 s later: hard cut (`fade` to 1 in 0 s), everything hushed but music (`hush`, 0.05 s), flags `wing_josh_dead`
   and `act_jay` at once (the body swaps under black; a load can never find one without the other).

[Proposed] No model is shown (Non-Goals); the "shape" is the strobe blotted out once, and everything else is sound,
shake and Josh's voice. The player is not damaged, so no death screen and no reload: the death is the story's, not the
player's.

### D6. The cut to Jay, and Jay's act in `R16c` (`wing_jay_state`)

Still in `wing_josh_death`, on black:

1. 2 s of black and silence. Jay is placed on `jay_act_start` facing south, looking a little down (pitch -0.3), `D_R16b_R16c`
   shut behind him; `obj_wing_dispatch` completes (it is Josh's, not Jay's).
2. `wing:jay_state` (below). Hush lifted.
3. Card "ARRIVAL DISPATCH" / "LATER" (`titleCard`, 3.5 s, the same black card Episode 1 uses for its title: upper case,
   no episode number; [Proposed]).
4. Fade in over 2 s; control back. 1.2 s later Jay: "Ah, hell... Poor bastard." (`player`, quiet, sober). Checkpoint
   `cp_wing_jay` ("Arrival Dispatch").

`wing_jay_state`: trigger `wing:jay_state`, requires `wing_josh_dead`; instant and idempotent. Emitted by the cut and at
the end of `wing_breach_restore` (so a load in Jay's act and `jay_r16c` get it):
- Josh's body: `spawn` `josh_body`, look `josh`, at `anchor:josh_death`, pose `corpseWallSlump`, dead, bloodied.
- `R16c`: the east light `steady` tinted a dim cold `#8796a6` (a flicker hid the body in its dips in the browser
  check), the west `dying` (power half back; enough to see the body).
  `heard_room_comm_r16c_01` set.
- `W6`, `W0` red `alarm`; `D_R16c_W0` forced as in D3.
- The other wing doors opened as the `jay_r16c` jump opened them until now (`D_W0_W1`, `D_W0_W6`, `D_W1_W2`,
  `D_W2_W4`, `D_W2_W3`, `D_W2_W9`, `D_W9_W8`, `D_W2_freight`, `D_freight_entry`, `D_W6_freight`), so the cut and the jump
  give Jay the same wing; Jay's pass decides which of them should stay shut. `jay_r16c` drops its own `doors: true`.

### D7. A scene lays down a body (`spawn` with `pose`, `dead`, `blood`)

The `spawn` step gains optional `pose` (a pose name), `dead` and `blood` (booleans), passed to the NPC factory as a
room NPC's are: a dead body is built as a corpse (no idle life, no talk), held in its pose. It faces the anchor's yaw.
Like any scripted spawn it goes at a level reset, so the state scene (D6) spawns it again after a load. Spawning an id
that exists replaces it, so the state scene is idempotent.

### D8. One anchor for the cut and the body

`josh_death` (68.6, 0, 49.35) in `R16c` against the south wall, about 1.4 m west of the forced door into `W0` and 3 m from the concourse
door, facing north into the room (the body's back to the wall): off both thresholds, in front of Jay's start. Josh is
walked onto it before the hit (D5.3), and the body lies on it. Sound anchors `r16c_jugg_far` (the dark west end) and
`r16c_jugg_near` (the room's middle, west of Josh). Exact positions are fixed in the browser check (task 6.2) and
recorded in the level.

### D9. Story flags, jumps and loads

Story flags (play order): `... wing_trails, wing_fire, wing_service, wing_josh_dead, act_jay` (`wing_service` new).
Objective `obj_wing_dispatch` joins the cleared list.

| Jump | Lands | Flags | Also |
| --- | --- | --- | --- |
| `josh_service` | the service corridor just north of the freight door, facing north (`wing_service_jump`) | through `wing_fire`, and freight's four (`freight_blackout`, `freight_hoist_parked`, `freight_grille_open`, `freight_escaped`) | `station_radio`, `batch47`; `then` `wing_breach_restore`; walking in starts D1 as he lands |
| `josh_r16c` | just inside `R16c` from `W0`, facing west (`josh_r16c_jump`) | through `wing_service`, and freight's four | the same items; `obj_wing_dispatch`; the door and the death play as in D4-D5 |
| `jay_r16c` | `jay_act_start` | through `act_jay` | no longer opens doors itself: the restore's `wing:jay_state` does, as the cut does |

Loads: from `cp_wing_service` the restore puts the way out back (D3, freight door locked) and walking into `R16c` plays
the death again; from `cp_wing_jay` the restore's `wing:jay_state` puts the body back in Jay's act. No checkpoint is
taken between the two, and `wing_josh_dead` and `act_jay` are set in one step, so no save falls inside the death.

`jay_act_start` keeps its role (Jay's start, the door behind him). The browser check found it on the `R16c`/`W0` wall
line (70, 49.6) facing a corner, with Episode 1's remark playing: it moves to (67.6, 0, 47.3), 1.3 m inside the concourse
door, facing south (180), the body 26° left of straight ahead. Was: moves if the browser check finds him not inside
the room facing the body (task 6.2).

### D10. Lines [Proposed]

`src/data/episodes/ep02/dialogue/wing_death.json`, all `local`, `story`:
- Josh, `wing_josh_service`: "Batch 47's still in one piece. Okay. Lab B... find the trains." (whisper; shaky relief,
  touching his pocket)
- Josh, `wing_josh_door`: "Come on... come on, open. Please." (urgent; whispered, pulling at a dead door)
- Josh, `wing_josh_breath`: "Oh god. Oh god, oh god..." (whisper; fast ragged breathing between the words)
- Josh, `wing_josh_cry`: "No— no, no, n—" (scream; cut off)
- Jay (`player`), `wing_jay_josh`: "Ah, hell... Poor bastard." (dread; quiet, sober, to himself)

Josh never names the creature or says what he carries beyond "Batch 47"; Jay does not know him. Voices: Josh Iapetus
(`gemini-3.1-flash-tts-preview`), Jay as cast; both models are in quota.

## Risks / Trade-offs

- [Nothing is seen] → the death could read as weak. The light dying, the steps coming closer, the strobe blotted out,
  the roar and the shake carry it; a silhouette is left as an open question.
- [The player walks into the dark end before trying the door] → the west trigger starts the death there; he is walked
  back towards the corner and the sounds come from the end he just left. Accepted.
- [The 20 s fallback could fire while he is reading the objective] → it only runs while he stands in `R16c`.
- [`playerWalkTo` blocked by geometry] → its 3 s timeout places him on the anchor under the dark.
- [The body swap compiles Jay's materials on the cut frame] → under black and silence, as `ep02-josh-arrival` D2
  planned.
- [Opening the wing doors in Jay's act through freight] → it is what `jay_r16c` already did; Jay's pass decides.

## Open Questions

- Should something be seen: a silhouette in the strobe, or a shadow across the wall? (Built: nothing but the light
  blotted out once.)
- Should the decontamination room cycle (and be broken by the alarm on screen)? (Built: failed open, red.)
- Where did the juggernaut go after the kill, with the concourse door shut? (Built: not shown; Jay finds the door shut
  behind him.)
- The card's wording: "ARRIVAL DISPATCH" / "LATER". Should it name the time, or Jay?
- Jay's first line, and whether he should search the body now or in Jay's pass (Josh's transfer papers, 2026-11-30).
