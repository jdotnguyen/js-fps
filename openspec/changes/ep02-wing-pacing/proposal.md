# Proposal

## Why

The 2026-12-05 playtest of Episode 2 (Josh's act, from the synthesis lab to the lobby fire) found the story beats
paced badly and in places wrong. The player was locked in place for 20–26 s at a time while guards walked slowly away,
then vanished in view. A held level trigger started the guards' stop while Josh was still in the lab, so it played
over Neil and Voss with the camera fixed on a guard behind a wall. Neil's intro reads like a game hint ("five moves… I
usually take nine"), and it is wrong for two of the three random batches. The guards go west through the lobby, but the
keeper's hatch they are sent to is east. The analysts sit calmly through the breach alarm. Their deaths are barely
audible while the effects beside them play at full level. The fire locks the player in place with no cue. See
`openspec/changes/ep02-wing-pacing/design.md` for the traced causes.

## What Changes

**The synthesis lab**

- **Neil's intro.** His two "how it works" lines are rewritten as research context: he has been chasing this batch's
  equilibrium for weeks. Nothing says how many moves to take. Both lines are re-recorded in his pinned voice.
- **A "Bio-Synthesizer" card.** It opens the first time Josh operates the BS-03 and explains the goal and the controls.
  It is a spotlight tutorial card, like the Wayfinding card, and follows the tutorial-prompts setting.

**Scenes and the guards**

- **Held triggers wait for the player (engine).** A one-shot level trigger that was held for a `requires` flag starts
  its scene only if the player is still in the trigger's room when the flag is set. Otherwise the trigger re-arms and
  fires the next time he walks into it. A sequence can opt out to keep today's start-from-anywhere behaviour; Episode
  1's two held scenes do. **BREAKING** for any other held scene, all of which are Episode 2's.
- **Josh's story scenes never talk over each other.** Episode 2's scenes that lock the player or speak story lines
  share an exclusive group, so a second one waits for the first to end.
- **The guards' stop is shorter.** Movement is locked only for the conversation. Kerrigan's walk back to his post and
  his radio call play with control returned.
- **The guards go east to the keeper's hatch.** At the vault alarm the Specimen Vault's telemetry screen in the spine
  shows a fault: its trace goes flat and red. Pruitt jogs east through the vault observation room to the keeper's
  hatch. Kerrigan follows the same way after the alarm. An invisible wall stops Josh going in after them. Each guard is
  taken off stage only once Josh cannot see him. Movement is never locked while a guard leaves. The alarm's lock is
  shortened to the scream and Kerrigan's order.
- **Kerrigan dies too.** His last radio call breaks off mid-line, cut by the juggernaut. In Jay's act, Pruitt's blood
  is at the keeper's hatch in the Keeper's Service Hall. Kerrigan's body stays in the Specimen Vault.

**The breach and the fire**

- **The juggernaut starts the fire.** As it smashes through the lobby, Josh hears the screening desk wrecked with an
  electrical crack. When he reaches the lobby door, that desk is where the fire flares up.
- **The analysts react to the alarm.** At the breach PA, Hartley and Petrakis leave their chairs in a panic and take
  cover crouched behind their desks, in a new shared cower pose.
- **The analysts' deaths are horrifying and audible.** Their voices and the kill's effects are played as one layer,
  heard through the wall: louder, low-passed and muffled. A new ElevenLabs one-shot of the office being torn apart plays
  under both analysts screaming. Petrakis screams with a man-screaming clip the user supplied (Pixabay), and Hartley with two of Priya's existing screams.
- **The lobby fire no longer locks movement.** The objective tells Josh to get out north through the lobby. As he nears
  the open fire door, the fire flares at the desk in front of him, the fire shutter drops, the PA announces the fire,
  and the objective switches to freight.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `research-wing`:
  - Neil's intro and the card.
  - The guards' stop length.
  - The guards' route east, the vault screen fault, the invisible wall, and leaving unseen.
  - Kerrigan's death and the guards' remains.
  - The analysts' cover at the alarm, and their deaths heard through the wall with the thrash.
  - The juggernaut-started fire, with no lock.
  - Scenes that never overlap.
- `sequence-triggers`: a held one-shot trigger starts its scene only with the player in the trigger's room, and
  otherwise re-arms; a sequence may opt out.
- `chem-synthesizer`: the first operation shows a Bio-Synthesizer tutorial card.
- `in-world-audio`: a scene can play a sound or a voice "through a wall", one muffle for voices and effects alike.

## Impact

- **Data:**
  - `src/data/episodes/ep02/sequences/` (`wing_lab.json`, `wing_vaults.json`, `wing_breach.json`, `wing_jay_pass.json`
    for the W10 blood state)
  - `src/data/episodes/ep02/dialogue/` (`wing_lab.json`, `wing_breach.json`; the latter has uncommitted edits from
    another agent, so work on top of them)
  - `objectives.json`
  - Rooms `W1`, `W2`, `W4`, `W5c`, `W10`
  - `src/data/poses/` (a new `cower` family) and `src/data/poseFiles.ts`
- **Engine:**
  - `src/script/runtime.ts` (held triggers), `src/script/schema.ts` and `src/script/types.ts` (trigger opt-out field,
    the `through` option)
  - `src/world/level.ts` (re-arming a level trigger)
  - `src/script/gameHost.ts` and the voice path (`through: "wall"`)
  - `src/world/kit/specimenScreen.ts` (a fault state)
  - `src/ui/tutorials.ts` and `src/app/chemOperate.ts` (the card)
- **Audio:**
  - A new `wingOfficeThrash` and `wingLobbyDeskSmash` in `src/audio/sounds/wing.ts`, generated with
    `npm run ambience:generate`
  - `public/assets/vo/react_petrakis_scream_01.mp3`, from the user-supplied Pixabay clip, plus its `CREDITS.md` row
  - Re-recorded VO for `wing_neil_machine`, `wing_neil_valves` and `wing_kerrigan_radio_gone`
  - `scripts/vo-takes.json` and `docs/voice-casting-standard.md`
- **Tests:**
  - `src/script/script.test.ts` (held triggers)
  - `src/world/wingVaults.test.ts`, `src/world/researchWing.test.ts`, `src/world/wingBreach*.test.ts`
  - The chem and tutorial tests
- **Overlaps:**
  - `ep02-playtest-fixes` (W4 blood decals; Josh's corpse) and `ep02-freight-followups` (freight sounds) touch
    neighbouring files but no step of these sequences.
  - `ep02-ending-and-credits` edits `wing_jay_pass.json`'s ending only.
