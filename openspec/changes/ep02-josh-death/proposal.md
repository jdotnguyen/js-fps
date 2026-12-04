# Proposal

## Why

Episode 2's story (docs/characters.md: 2026-11-30 "The death" and "The cut", 2026-12-03 "The death" and "Jay's pass")
ends Josh's part in `R16c`: out of freight through the service corridor and the decontamination room, he reaches
Arrival Dispatch, where the juggernaut, whose trail led through the lobby to the concourse, kills him by `D_R16b_R16c`.
The death is implied, never a clear look at the creature, which Episode 2 still has to fight. Then the story cuts to
Jay, who starts inside `R16c` with that door shut behind him, and Josh's body lies where the cut left him.

The previous change (`ep02-wing-breach`) sends Josh into freight after the lobby fire (flag `wing_fire`), and freight
storage, untouched, lets him out through its grille into the exit vestibule (freight state `escaped`, flag
`freight_escaped`). From there nothing happens: the service corridor and the decontamination room are plain blockout
rooms, `D_R16c_W0` is locked, `R16c` is lit and empty, no scene uses the level's acts' switch (`act_jay`), and
`jay_r16c` shows the wing's aftermath with no body in it. This change is the fifth of six that build Episode 2's story
(the arrival, the synthesis lab, the vault checkpoint, the breach, **Josh's death**, Jay's pass).

## What Changes

- **Out of freight.** Walking into the service corridor after freight's escape (in Josh's act, after the fire): the
  freight door locks behind him, the corridor and the decontamination room pulse red under turning sirens, the
  decontamination room's door into the burning lobby is sealed, and its door into `R16c` stands forced open. Josh says
  Batch 47 survived and that Lab B is up the train line; the objective becomes "Arrival Dispatch: get to the train
  concourse" (`D_R16b_R16c`); checkpoint `cp_wing_service`. The decontamination room does not cycle: the alarm has
  failed it open.
- **The trail into R16c.** The juggernaut's wide drag trail, which ran north out of the spine into the lobby, now goes
  on through the decontamination room and into `R16c`, where it fades into the dark west end. `R16c`'s lights have
  failed: its west light is out, its east one dying.
- **The door.** The concourse door stays locked (it leads nowhere in this level). Using it gives the locked door's
  buzzer and Josh's whispered, desperate line. Walking into the dark west end, or waiting about 20 s, brings the end
  anyway.
- **The death, heard and felt.** The last light goes out. A heavy step and a knuckle drag in the dark; Josh's breath;
  he backs away towards the corner, the view held on the dark; the light comes back as a strobe; steps closer, the
  strobe blotted out once as something passes in front of it; a roar close by, the camera shaking, Josh's cry cut off
  by a hard cut to black and silence. The creature is never drawn. Player control is taken for these last seconds.
  Flag `wing_josh_dead`. Josh does not "die" in the game's sense: no damage, no death screen, no reload.
- **The cut to Jay.** On black, the act switches (`act_jay`): Jay's body and pistol. Jay stands inside `R16c` with
  `D_R16b_R16c` shut behind him, a card reads "ARRIVAL DISPATCH" / "LATER", and the view fades in on Josh's body
  slumped against the wall (`corpseWallSlump`, bloodied) where the cut left him, in front of Jay and off both
  thresholds. Jay says one line. Checkpoint `cp_wing_jay`. This change ends there; Jay's pass is the next change.
- **Saves.** Reloading `cp_wing_service` replays the death. A save in Jay's act loads Jay's act with the body.
  `jay_r16c` lands in exactly the state the cut leaves (the jump and the cut share one scene for it).
- **Engine, kept small:** the `spawn` step may lay down a body (`pose`, `dead`, `blood`), so a scene can leave a corpse
  that a load puts back.
- **Debug jumps** `josh_service` (just out of freight in the service corridor) and `josh_r16c` (stepping into `R16c`,
  the death about to play).
- **VO** for every new line (Josh 4, Jay 1).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `research-wing`: the route out of freight, the dark `R16c` and the trail into it, the concourse door, Josh's death,
  the cut to Jay with Josh's body, loads, the two jumps; the wide trail reaches `R16c`; Jay's act shows the body; the
  `jay_r16c` jump lands in the cut's state.

## Impact

- Code: `src/script/actions.ts` and `src/ai/npcs.ts` (the `spawn` step's `pose`, `dead`, `blood`), `src/app/session.ts`
  (story flag `wing_service`, objective `obj_wing_dispatch`, jumps `josh_service` and `josh_r16c`, `jay_r16c` without
  its own door opening).
- Data: `research_wing` rooms `W0.json`, `W1.json`, `W6.json`, `R16c.json` (trail decals, sirens, light ids, anchors,
  a trigger); `src/data/episodes/ep02/sequences/wing_death.json` (new), `wing_breach.json` (the restore hands on to
  the new state scenes); `dialogue/wing_death.json` (new); `objectives.json`; VO in `public/assets/vo/`.
- Tests: new `src/world/wingDeath.test.ts`; `src/world/wingBreach.test.ts` (the wide trail now reaches `R16c`).
- Docs: `docs/PLAYTEST.md`.
- Episode 1: untouched. `src/data/episodes/ep02/episode.json` stays `comingSoon`. The freight set piece is unchanged.
