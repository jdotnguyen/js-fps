# Design

## Context

See proposal.md for why. Today `wing_josh_death` (`src/data/episodes/ep02/sequences/wing_death.json`) runs Josh's end
and the cut as one sequence: hard black (tag `black`), set `wing_josh_dead` and `act_jay`, lock `D_R16b_R16c`, hush,
place Jay at `jay_act_start`, emit `wing:jay_state`, the card "ARRIVAL DISPATCH / LATER", fade in, reset control, the line
`wing_jay_josh`, `cp_wing_jay`, then `wing:jay_goal`. The platform scene is `wing_jay_heins` in `wing_jay_pass.json`:
Heins's three lines around Jay's answer, then `obj_wing_jay_train` and `cp_wing_jay_train`.

Sequences can be `skippable`, or `skippableAfter: <id>` (skippable once watched to the end in the slot). On a skip the
runner skips every remaining step, applying state steps and dropping waits and lines. Giles's and Okafor's ambient chatter
already plays only in Episode 1 (spec `dialogue-channels`). Their voices are the `engineer` and `medic` speakers.

## Goals / Non-Goals

**Goals:**
- Make the split heard and understood in about 30 s of black, without drawing anything.
- Close the squad's thread for Episode 2 on the platform, leaving one clear hook: the stairwell and the surface relay.

**Non-Goals:**
- Building the stairwell, the lift or the relay, or showing Giles and Okafor again in Episode 2.
- Changing Josh's end before the black, or Episode 1.

## Decisions

### D1. The dark scene is its own sequence, started from the cut

`wing_josh_death` keeps everything up to and including the state switch (flags, door lock, `playerPlace`,
`wing:jay_state`), then emits `wing:jay_cut_off`. A new sequence `wing_jay_cut_off` (same file) holds the dark scene and
has `skippableAfter: "wing_jay_cut_off"`. When it ends it emits `wing:jay_fade_in`, and a third, unskippable sequence
`wing_jay_fade_in` plays the card, the fade, the control reset, `wing_jay_josh`, `cp_wing_jay` and `wing:jay_goal`.

- *Why:* a skip drops lines, so the card and "Ah, hell..." must sit outside the skippable part, or a skip would lose
  them. Splitting also leaves Josh's end unskippable, which the spec asks for.
- *Alternative:* `skippableAfter` on the whole of `wing_josh_death`. Rejected: it would make Josh's end skippable too, and
  skip the card and Jay's first line.
- The existing `requires`/`unless` flags guard each sequence, so a load at `cp_wing_jay` never replays the cut-off
  (the checkpoint is taken after it). The jump `jay_r16c` keeps landing after the cut.

### D2. The script (lines Proposed; the user may reword)

```
[black]  hush (the existing 0.8 s + 0.3 s hush stays)
~1 s silence
SFX   Jay running on concrete, breathing hard (one generated cue)
SFX   Giles's pistol shots behind, 3-4, spaced; juggernaut steps
OKAFOR   local, shouting          "Jay, MOVE! Off the platform!"            wing_cut_okafor_01
GILES    local, shouting          "It's coming towards you, Jay!"           wing_cut_giles_01
SFX   heavy impact + metal tearing (concourse railing / pillar cladding), roar
JAY      local, shouting back     "Giles! Okafor! It's between us!"         wing_cut_jay_01
OKAFOR   local, farther, fading   "Don't stop! Find a door!"                wing_cut_okafor_02
SFX   steps from concrete to plating, door slides, slams, lock clunk
SFX   one heavy blow on the far side of the door, then quiet
SFX   Jay panting against the door (jayBreath)
JAY      radio                    "Okafor. Giles. Talk to me."              wing_cut_jay_02
GILES    radio, winded            "Here... we're up the concourse stairs. It's not following. Yet."   wing_cut_giles_02
OKAFOR   radio                    "Jay, where are you?"                     wing_cut_okafor_03
JAY      radio                    "Dispatch. Door's sealed behind me. I can't get back to you."       wing_cut_jay_03
OKAFOR   radio, cut off           "Then don't try. We'll find another way round—"                     wing_cut_okafor_04
SFX   static burst, then dead air
--> wing:jay_fade_in  (card "ARRIVAL DISPATCH", no sub)
```

Platform (inserted in `wing_jay_heins` between `wing_jay_heins` and `wing_heins_train_03`):

```
SFX   radio squelch (intercomStatic or a radio-chirp cue)
OKAFOR   radio          "...Jay? Jay, come in."                                              wing_train_okafor_01
JAY                     "Okafor! Where are you two?"                                         wing_train_jay_01
GILES    radio          "Main stairwell. Lift's dead—car's hung up between decks. We're climbing."   wing_train_giles_01
HEINS    local          "Climbing to where, August?"                                         wing_train_heins_01
GILES    radio          "The surface relay. Get above the rock, get a call out."             wing_train_giles_02
JAY                     "It's not broken. TAG's holding it—it was on a console in the offices."      wing_train_jay_02
OKAFOR   radio          "Then we'll un-hold it. Katie, keep him alive."                      wing_train_okafor_02
HEINS    (existing)     "Then we stop waiting. Car B's lit and its doors are open. Move."
```

- Jay's relay line doesn't depend on reading the `wing_tokyo_uplink` document. The offices' console face already shows
  "DISTRESS RELAY · HELD" to anyone walking past, so no branch is needed.
- Giles has a pistol, not a rifle. The metal tearing is on the concourse, never the train car, which Jay boards later.
- The radio lines use `channel: "radio"` like Episode 1's train call. The shouted lines are `local`. Okafor's fading
  line uses a lower `gain` and a direction saying she is farther off.

### D3. Sound

Following `docs/audio-assets.md`, the sounds are added to `src/audio/sounds/wing.ts`:
- **New, generated:** `jayRunCutOff`, one cue of the run from the first steps to the door (concrete, then plating, the
  door's slide and slam, the lock clunk), about 12-16 s. A step sequence would sound mechanical, and one cue keeps the
  timing in one place. The lines are cued with `wait` steps against it. Also `concourseMetalTear` (railing torn off by
  something huge) and `doorHeavyBlow` (one blow on a closed steel door from the far side), unless a fitting existing
  sound turns up while implementing.
- **Existing:** `jayBreath`, `juggernautStep`, `squadPistolShot` (Giles's pistol), `r16MonsterRoarBlackout` or a
  quieter juggernaut roar, `intercomStatic`.
- No positional audio is needed in the black. Distance is carried by gain and by the mix in each cue.

### D4. VO

Sixteen new lines (nine `wing_cut_*`, seven `wing_train_*`) are generated by `docs/voice-casting-standard.md` with the existing voices for `player`, `engineer`,
`medic` and `chief`. `wing_cut_*` lines go in `dialogue/wing_death.json`, `wing_train_*` in `dialogue/wing_jay_pass.json`.
Each line's `direction` carries the delivery (shouting while running, winded, cut off).

## Risks / Trade-offs

- [The black runs long, about 30 s plus the card] → Keep the gaps tight. Only a replay can skip it, and the first
  viewing is the whole point of it.
- [TTS shouting over a run sounds flat] → Generate shouted lines with the directions above and duck the run cue under
  them. Re-cut any line that doesn't land, as done for `wing_heins_rail`.
- [Splitting `wing_josh_death` breaks the scene-jump tags `black`/`cut` used by tests and jumps] → Keep the tags on
  the steps that stay in `wing_josh_death`. Update `wingDeath.test.ts` order checks to follow the event across the
  three sequences.
- [Heins's "not the last one breathing" now sits beside a radio call from two more survivors] → She says it before
  the call, about the train waking, so it still reads as surprise. The call then answers her.

## Open Questions

- Whether `concourseMetalTear` and `doorHeavyBlow` need generating, or can come from existing impact sounds. This is
  decided when implementing and doesn't change the specs.
