# Design

## Context

See proposal.md for why. What the engine and the level do today (as of c94c6e5):

- The spine `W2` is x 82-90, z 50-86 (cells centred on `cell * 4`; the padded tube leaves x 82.35-89.65 walkable). On
  its west wall, north to south: `D_W1_W2` (z 50-54, into the security lobby `W1`), `D_W2_W5a` (z 54-58, bulkhead,
  locked), `W5a`'s glass (z 58-62), `D_W2_freight` (z 70-74, into the freight entry hall). On its east wall: `W5b`'s
  glass (z 54-58), `D_W2_W5b` (z 58-62, bulkhead, locked), the guard desk (87.95, 64), `D_W2_W4` (z 66-70, glass door,
  the research offices `W4`, x 90-102, z 66-74, empty), `W4`'s glass (z 70-74), `D_W2_W3` (z 74-78, the lab's glass door),
  `W3`'s glass (z 78-82). `W1` is x 74-82, z 46-54, 3.6 m high, empty; `D_W0_W1` is on its west wall at z 46-50.
- `ep02-vault-checkpoint` leaves Josh at the desk: flags through `wing_vaults_stopped`, objective `obj_wing_vault_wait`,
  checkpoint `cp_wing_vaults`, the bus event `wing:vaults_waiting` (again on a load from the title, unless
  `wing_breach`), `D_W1_W2` a locked pressure door (script only). Kerrigan (`kerrigan`, standing at `kerrigan_post`) and
  Pruitt (`pruitt`, seated) are room NPCs of `W2`; Neil (`freight_sci_a`) a room NPC of `W3`. Pacers
  `vault_a_stalker` (`W5a`) and `vault_b_juggernaut` (`W5b`) walk while shown; `pacer:show` and `hiddenWhen` hide them,
  at once.
- `D_W2_freight` is `closed`: the freight entry hall is open from the start. Entering it starts `freight_storage_enter`,
  which needs no wing flag.
- The spine has twelve unlit `transit_rotating_beacon`s on the event `wing:sirens` (`{on: true}`); nothing emits it.
- A `blood_decal` prop is always drawn: props merge into their room's static meshes at build, and nothing hides one.
- No fire, smoke, scorch or fire door exists. A pressure door can have a porthole (`params.porthole`), which makes the
  far room drawn through the shut door; a bulkhead's leaf rises 2.35 m in 1.8 s and drops back the same way.
- Light patterns: steady, flicker (broken tube), dying, strobe, alarm (slow pulse), off, failing.
- A prop may own looping sounds with an `active()` gate (`PropAudioController`), and per-frame ticks (run while its room
  is drawn).
- Room NPCs come back at a level reset (a load); scenes despawn them again from a `game:mode` restore sequence, which
  also runs after a death restart and must be idempotent.
- Story jumps (`STORY_JUMPS` in `src/app/session.ts`) clear the wing story flags, items, objectives and read flags, set
  those before their landing and place Josh; `restart` starts a sequence from its first step instead of placing him.

## Goals / Non-Goals

**Goals:**
- The breach as decided: Pruitt killed on the radio, sirens and PA, Josh hidden in the offices, Neil's radio, two blood
  trails, the lobby fire seen through a dropped fire door, the freight door unlocking into the untouched freight scenes.
- Small generic mechanisms where the engine lacks one (props by flag, hide when unseen, a fire prop and light pattern, a
  bulkhead window), each tested.
- Loads at each checkpoint put the wing back as it was; jumps to the offices and to the trails.
- Jay's act shows the aftermath sensibly until Jay's pass is built.

**Non-Goals:**
- Josh's death and the cut to Jay (`ep02-josh-death`); Jay's pass and how the fire door opens for him (`ep02-jay-pass`).
- Seeing either creature out of its vault. Nothing in this change shows a creature outside the glass: the breach is
  heard, and found afterwards.
- Changing the freight set piece, its scenes, flags or objectives.
- Fire as a hazard (damage, spreading, extinguishing), or fire anywhere but behind the fire door.

## Decisions

### D1. The beat order, and why the juggernaut drags Pruitt (not Kerrigan) north

The orchestrator's beats are kept: Pruitt leaves north through the lobby door, dies on the radio; Kerrigan sends Josh to
the offices and leaves north the same way. That puts both guards north of the lobby door before the trails exist, so a
wide trail in the spine needs something to come back through the spine. [Proposed] The juggernaut goes back into its
vault through the keeper's hatch, smashes out through the vault's spine door (`D_W2_W5b`, found forced), drags what is
left of Pruitt north up the spine, forces the lobby door open and goes on through the lobby (towards `R16c`, where the
death change has it waiting: "whose trail led through the lobby to the concourse"). Kerrigan's last radio call, from the
keeper's passage, says Pruitt is gone, that "it went back in through the vault", and tells Josh to keep quiet; he is not
heard again (his fate is left for Jay's pass, Open Questions). The stalker forces its own vault door (`D_W2_W5a`, found
pried open), goes into the lab, takes Neil's leg and follows him into freight, where freight's Stalker already is.
Josh hears all of it from the offices and sees none of it: the spine's lights fail to a flicker while it happens.

### D2. The alarm at the desk (`wing_breach_alarm`)

`src/data/episodes/ep02/sequences/wing_breach.json`. Trigger `wing:vaults_waiting`, requires `wing_vaults_stopped`,
unless `wing_vaults_done`.

1. `waitFor document:read` (timeout 18 s), then 2 s: the alarm comes 2 s after Josh puts a paper down, or 20 s after the
   wait began, whichever is first. (Reading pauses the game, so the clock does not run under the page.)
2. Flag `wing_vaults_done` (the juggernaut's pacer has `hiddenWhen: "wing_vaults_done"`: from now its vault is empty,
   going the moment Josh is not looking, D6). Three monitor beeps at the desk (`monitorBeep`).
3. Movement locks (look free). Pruitt: Vault B has gone flat. Kerrigan: sensor fault, go round by the keeper's hatch and
   look. Pruitt walks up the spine (walk `guard_north`) to `guard_door` in front of the lobby door; the door opens; he
   walks through to `guard_lobby` in `W1`; the door locks behind him; he is despawned. Control returns.
4. On the radio: Pruitt at the keeper's hatch (open, its seal cut); Kerrigan, into his radio: don't go in, he is calling
   it in; Pruitt: already in, the vault is empty; Pruitt's scream, cut off. The roar plays with it, unpositioned, as
   heard through Kerrigan's radio.
5. Movement locks again. Kerrigan shouts for Theo. The alarm: `wing:sirens {on: true}`, `W2`, `W3` and `W4` lights to
   `alarm` tinted red, `lockdownAlarm`, flag `wing_breach`, the PA's breach line from a new `pa_speaker`
   (`pa_wing_spine`, the spine's north end wall). Josh: "What was that?" Kerrigan: into the offices, lock the door, stay
   there. He runs north the same way (the lobby door opens and locks behind him) and is despawned. Control returns;
   `obj_wing_vault_wait` completes, `obj_wing_hide` ("Research Offices: get inside and stay out of sight", target
   `room:W4`) is set; checkpoint `cp_wing_breach` ("Research Wing · Containment Breach").

Movement is locked only while a guard goes through the lobby door (so Josh cannot slip through it) and from the scream
to Kerrigan's exit; everything else plays with control.

### D3. Hiding in the offices (`wing_breach_hide`)

Trigger `room:entered` `W4`, requires `wing_breach`, unless `wing_hid`. Josh walks there himself (no walk-to).

1. Flag `wing_hid` (the stalker's pacer has `hiddenWhen: "wing_hid"`; `W5a` cannot be seen from `W4`). The glass door
   `D_W2_W4` locks behind him (he cannot go back out until it is over). Neil is despawned (`W3` cannot be seen from
   `W4`: both rooms' windows are in the same wall line, x = 90). `obj_wing_hide` completes, `obj_wing_stay` ("Research
   Offices: stay out of sight") is set.
2. The spine's lights go to `dying` (red). A smash at the Stalker Vault's door (`freightCageSmash`); the door goes
   `jammed` and is pried 32% open; the stalker's snarl there, then at the lab door.
3. Neil on the radio: something got out, it came into the lab, it got his leg. Josh, on the radio: where are you? Neil:
   don't come out, he is going for freight storage, there are places to hide there. A growl at the freight door.
4. Kerrigan on the radio (D1). Then a heavy smash at the Specimen Vault's door, which goes `jammed` and pried 55% open,
   the camera shakes a little, the juggernaut's roar there, its steps and a body dragged north (`juggernautStep`,
   `freightBodyDrag` at two anchors up the spine), a smash at the lobby door, which opens, and a roar beyond it in the
   lobby. Flag `wing_trails` (both trails, D5).
5. Quiet for 6 s. The spine's lights back to `alarm`. `obj_wing_stay` completes, the office door unlocks (`closed`,
   `doorUnlocked`), `obj_wing_trail` ("Research Spine: follow the blood north", target `anchor:wing_trail_north` in front
   of the lobby door) is set, checkpoint `cp_wing_trails` ("Research Wing · Research Offices").

`W4` gets three white office desks and chairs along its east half, so the room reads as offices (blockout).

### D4. The fire and the shutter (`wing_lobby_fire`)

`D_W1_W2` becomes a **fire door**: kit `bulkhead` with a wire-glass window (`params.window: "wire"`, D8), still
`locked` (script only) as authored. The bulkhead's leaf drops 2.35 m in 1.8 s: as it shuts, it reads as a fire shutter
coming down. Through its window the lobby can be seen whenever it is shut.

A `W2` enter trigger across the tunnel north of the vault doors' middle (`wing_lobby_approach`, x 82.2-89.8, z 55.5-58.5)
emits `wing:lobby_approach`, 4.5 m or more from the door. The scene triggers on it, requires `wing_trails`, unless
`wing_fire`:

1. Movement locks (look free), the view turns to the lobby door, which stands open (D3).
2. The fire's ignition (`wingFireIgnite`) in the lobby; flag `wing_fire` (the fire props appear at once, D5); `W1`'s
   lights to the new `fire` pattern tinted orange (D7); a small camera shake.
3. The door goes `sealed`: its leaf drops. 2.2 s later the PA reports the fire in TAG's voice; Josh: "It's all on
   fire... Freight. Neil said freight."
4. Control returns. `obj_wing_trail` completes; `D_W2_freight`, authored `locked` (script only) from now on, unlocks
   (`closed`, `doorUnlocked`); `obj_wing_freight` ("Freight Storage: find another way out", target
   `door:D_W2_freight`, `completeOn` `room:entered` `freight_entry_hall`) is set; checkpoint `cp_wing_fire`
   ("Research Wing · Lobby Fire"). Walking into the freight entry hall starts `freight_storage_enter` as before.

**The fire** (`W1`): three `fire` props (D7) between the door and the lobby's middle, the nearest 2.4 m inside the door
so it fills the window, each `shownWhen: "wing_fire"`, `hiddenWhen: "act_jay"`; three `scorch_mark` props under and
beside them, `shownWhen: "wing_fire"` (they stay for Jay). The flames' roar plays from the props, low-passed, only while
they are shown.

### D5. Props by flag (`level-kit`), and the trails

A room prop MAY carry `shownWhen` (a flag: drawn only while it is set), `hiddenWhen` (not drawn while it is set), and
`swapUnseen: true` (a change of either waits until the prop is out of the player's view: its room is not drawn, or its
bounds are outside the camera's frustum). The level keeps such a prop out of its room's merge as its own group, as it
does a physics prop, reads the flags each frame (a flag source the session sets: `level.setFlagSource(() =>
game.flags)`), and gates the prop's sound loops on the same visibility. Its collision boxes are on only while it is
drawn. Because the flags are saved, a load needs no restore step for these props, and a story jump that sets the flags
gets them too. With no flag source (tests, tools) every gated prop is drawn as if no flag were set.

**The trails** (`blood_decal` props, `shownWhen: "wing_trails"`, `swapUnseen: true`, so they never appear in front of
Josh at the office window):
- Neil's: drops and narrow smears from the lab door (89.3, 76) across the spine to the freight door (82.7, 72), then on
  through the freight entry hall to its far door (71, 72), between the locker and the pallets. It stops at
  `D_freight_entry`: freight storage keeps its own blood (`freight:blood`), untouched.
- The wide one: a pool and spatter at the Specimen Vault's forced door (89, 60), then `drag` smears 1.4 m wide north-west
  to the lobby door (82.7, 52), and on into the lobby towards `D_W0_W1`.
- No bodies, nothing of Pruitt but the drag.

### D6. A scenery creature hides once unseen (`scenery-creatures`)

When a pacer that is being drawn is told to hide (by `pacer:show` or by its `hiddenWhen` flag), it stays drawn, still
walking, until it is out of the player's view (its room not drawn, or its bounds outside the camera's frustum), then
goes. A pacer that is not being drawn hides at once. `Pacers.update` takes the camera to test the frustum. The
juggernaut pacer gets `hiddenWhen: "wing_vaults_done"`, the stalker `hiddenWhen: "wing_hid"`. A hidden pacer does not
roar (as before).

### D7. Fire: the `fire` prop, the `scorch_mark` prop and the `fire` light pattern

`src/world/kit/fire.ts`, registered as props:
- `fire`: params `width` (m, default 1.2), `depth` (default 0.8), `height` (flame height, default 1.4), `smoke` (default
  true), `roar` (default true), `gain` (default 0.9), `seed`. GPU points, as the coffee steam plume: about 70 flame
  particles that rise, sway, shrink and cool from white-yellow through orange to deep red, drawn additively; about 24
  smoke particles, dark grey, rising to the ceiling (the prop's `ceiling` param) and spreading; a low ember glow disc on
  the floor. No collider, no light of its own (the room's lights carry the glow, `fire` pattern). With `roar`, a sound
  loop `wingFireRoar` at the prop, low-passed at 900 Hz (heard as through the door), audible within 14 m. Animated in
  the shader from one time uniform; costs nothing while its room is not drawn.
- `scorch_mark`: a dark, ragged, radial soot decal on the floor (`surface: floor`, default) or a wall, `width`,
  `height`, `seed`; drawn before fog like the blood decals; no collider.
- Light pattern `fire` (`src/render/lights.ts`): an uneven warm flicker between about 0.55 and 1.0 from three summed
  sines and a slow wander (no hard cuts); with reduced flashing it moves at under 3 changes a second within 0.8-1.0.
  Its steady value (room captures) is 0.8.

### D8. The bulkhead's wire-glass window (`level-kit`)

A bulkhead door with `params.window: "wire"` builds its leaf with a 0.62 x 0.6 m window, its centre 1.65 m above the
floor (where the wheel would be: the windowed leaf has no wheel), framed on both faces, glazed (`m.glass`) with a wire
grid drawn over the glass (a small canvas texture of a square wire mesh; without a DOM the plain glass). Like a
porthole, the window makes the far room drawn through the shut door; it blocks sound like any door.

### D9. Loads, restarts and jumps

`wing_breach_restore`: on `game:mode` playing from the title, requires `wing_breach` (it also runs after a death restart
and from the breach jumps; every step is idempotent and instant):
- sirens on; Kerrigan and Pruitt despawned; `W2`, `W3`, `W4` lights `alarm` red.
- `wing_hid`: Neil despawned; `D_W2_W5a` jammed and pried 32%.
- `wing_trails`: `D_W2_W5b` jammed and pried 55%; unless `wing_fire`, `D_W1_W2` open.
- `wing_fire`: `D_W2_freight` unlocked; in Josh's act `D_W1_W2` sealed and `W1` lit `fire`; in Jay's act (`act_jay`)
  `W1` lit `dying` with a brown tint (burnt out), and `D_W1_W2` left as the jump opened it.

Checkpoints are only at the three settled moments (`cp_wing_breach`, `cp_wing_trails`, `cp_wing_fire`), so a load never
lands mid-scene: from `cp_wing_breach` walking into the offices plays the hiding again; from `cp_wing_trails` the lobby
door stands open and the fire is still to come; from `cp_wing_fire` the shutter is down and freight is open.

Story flags (shared vocabulary, play order): `... wing_vaults_stopped, wing_vaults_done, wing_breach, wing_hid,
wing_trails, wing_fire, wing_josh_dead, act_jay` (`wing_hid` and `wing_trails` are new). Story jumps also clear the new
objectives. `STORY_JUMPS` gets an optional `then` (a sequence started after the landing): the two new jumps and
`jay_r16c` start `wing_breach_restore`.

| Jump | Lands | Flags | Also |
| --- | --- | --- | --- |
| `josh_breach` | just inside the offices facing in (`josh_breach_jump`, (91.6, 0, 68.4)) | through `wing_breach` | `station_radio`, `batch47`; `obj_wing_hide`; the hiding starts as he lands |
| `josh_trails` | the spine outside the office door facing north-west (`josh_trails_jump`, (88, 0, 68)) | through `wing_trails` | the same items; `obj_wing_trail`; walking north starts the fire |
| `jay_r16c` | as before | through `act_jay` | now also the after-state (sirens, trails, forced vault doors, the lobby burnt out) |

The freight jumps are unchanged (they set no wing story flag; the freight door does not matter there, as they land
inside freight). The wing jumps open `D_W2_freight` and `D_W1_W2` as before.

### D10. Lines [Proposed]

`src/data/episodes/ep02/dialogue/wing_breach.json`. Radio lines are on channel `radio` (heard on Josh's station radio
wherever he is); the PA on `pa` from `pa_wing_spine`.
- Pruitt (local): "Dale. Vault B's gone flat. No heat, no movement. Nothing." (`wing_pruitt_readings`)
- Kerrigan (local): "Sensor's playing up again. Go round by the keeper's hatch and eyeball it." (`wing_kerrigan_check`)
- Pruitt (radio): "Dale, the keeper's hatch is open. The seal's been cut." (`wing_pruitt_hatch`)
- Kerrigan (local, into his radio): "Cut? Don't go in. Stay there, I'm calling it in." (`wing_kerrigan_cut`)
- Pruitt (radio): "Already in. Lights are down. Dale... it's not in here. The vault's empty." (`wing_pruitt_empty`)
- Pruitt (radio, scream, cut off): "Wait. There's something on the... no. No, no—" (`wing_pruitt_scream`)
- Kerrigan (local, shouting into his radio): "Theo? Theo! Pruitt, answer me!" (`wing_kerrigan_theo_call`)
- PA: "Attention. A containment breach has been reported in the Research Wing. Staff are to remain in their assigned
  areas." (`wing_pa_breach`)
- Josh (local): "What was that? What's happening?" (`wing_josh_what`)
- Kerrigan (local): "Doctor, into the offices. Lock the door and stay there till I come for you. Go!"
  (`wing_kerrigan_offices`)
- Neil (radio, hurt, whispering): "Is anyone on this channel? Something got out. It came into the lab. It got my leg."
  (`wing_neil_radio_hurt`)
- Josh (radio, whispering): "Neil? It's Josh. I'm in the offices. Where are you?" (`wing_josh_radio_neil`)
- Neil (radio): "Don't come out. I'm going for freight storage. There's places to hide in there."
  (`wing_neil_radio_freight`)
- Kerrigan (radio): "Theo's gone. There's just blood back here. It went back in through the vault. Doctor, stay put.
  Don't make a sound." (`wing_kerrigan_radio_gone`)
- PA: "Fire has been detected in the Security Lobby. Fire doors have been sealed. Staff are to evacuate by the nearest
  safe route." (`wing_pa_fire`)
- Josh (local): "It's all on fire... Freight. Neil said freight." (`wing_josh_fire`)

Kerrigan 5, Pruitt 4, Neil 2, Josh 3, PA 2. Writing rules: TAG's PA is passive ("has been reported", "are to remain",
"have been sealed"); nobody names or explains the creatures; Josh hears the cut seal and says nothing about the case.
The cut seal on the keeper's hatch is the only trace of Hale here (he is never named).

### D11. Sounds

Two ElevenLabs sounds in the ambience generator's manifest, registered in a new area file `src/audio/sounds/wing.ts`
(Episode 2's research wing): `wingFireRoar` (a seamless loop of a large fire roaring behind a heavy door, mono) and
`wingFireIgnite` (a one-shot flashover whoosh with a crackle tail). Everything else reuses existing sounds:
`monitorBeep`, `lockdownAlarm`, `r16MonsterRoar`, `r16MonsterRoarBlackout`, `freightCageSmash`, `stalkerSnarl`,
`stalkerLowGrowl`, `juggernautStep`, `freightBodyDrag`, `doorUnlocked`.

## Risks / Trade-offs

- [Two creatures loose a few metres from Josh and never seen] → the spine's lights fail to a red flicker while it
  happens, the sounds come muffled through the offices' sealed glass, and the trails appear only out of his view.
  Doors move on their own (the vault doors pried, the lobby door forced) at a grazing angle from the offices; accepted.
- [A guard's door left open long enough for Josh to slip north] → movement is locked while either guard goes through.
- [The pacer hide waits while Josh stares at the vault] → intended; with the alarm's beeps and lines most players look
  at the desk. A pacer could in principle stay forever under a fixed stare; nothing breaks if it does.
- [Fire particles' cost] → about 100 points per prop, three props, in one room drawn only when seen through the door
  window or from inside; the shader is compiled at load with the hidden group (the session warms rooms' groups).
- [`D_W2_freight` locked in Josh's act before the fire] → it was open before; nothing in Josh's story needs it earlier,
  and the freight jumps land past it.
- [`D_W1_W2` a bulkhead now] → the player opens a bulkhead with `E`, not by walking up; in Josh's act it never opens
  for him, and the jumps open it.
- [VO screams] → TTS screams can come out thin; the clip is checked and, if weak, the roar is laid over its end.

## Open Questions

- Does Kerrigan die, and where does Jay find him? (Built: last heard on the radio from the keeper's passage.)
- How does Jay get past the fire door in his act? (Built: the `jay_r16c` jump opens it with the other wing doors; the
  restore leaves it as the jump put it, and the lobby reads burnt out.)
- Should the hiding be skippable by walking out early? (Built: the office door locks behind him until it is over,
  about 50 s.)
- Should the alarm wait longer, or until Josh reads both papers? (Built: 20 s, or 2 s after he reads either.)
- Should the fire door be painted as one (red, signage)? (Built: the wing's white door with a wire-glass window.)
- Blood on the spine's padded walls, the desk or the lobby door is not dressed; only the floor trails.
