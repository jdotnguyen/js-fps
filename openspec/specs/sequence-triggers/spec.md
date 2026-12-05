# sequence-triggers Specification

## Purpose

Defines how scripted sequences start from game events and one-shot level triggers when they are gated by `requires` and `unless` flags, so a trigger the player reaches too early is not lost.

## Requirements

### Requirement: A gated sequence starts when its event arrives and its flags allow it
A sequence SHALL start when its trigger event arrives, its `match` fields agree, its `requires` flag is set (when it has one) and its `unless` flag is clear (when it has one).

#### Scenario: Flags already allow it
- **GIVEN** `cover_done` is set and `armory_open` is clear
- **WHEN** Jay enters `trig_r07_enter`
- **THEN** `armory_auto` starts at once

#### Scenario: Unless flag set
- **GIVEN** `armory_open` is set
- **WHEN** Jay enters `trig_r07_enter`
- **THEN** `armory_auto` does not start

### Requirement: An early level trigger is held until its sequence may run
When a one-shot level trigger fires and a sequence listening to it is held back only by a `requires` flag that is not set, the sequence SHALL be held. Once that flag is set, if its `unless` flag is still clear, the sequence SHALL start only if Jay is then inside the room the trigger is in. If he is elsewhere, the sequence SHALL NOT start, and the level trigger SHALL be armed again, so that the next time he enters it the sequence starts under the flags as they then stand. A sequence whose trigger says it may start from anywhere SHALL start once the flag is set, wherever Jay is, as before.

#### Scenario: Jay walks into Security before the cover fight ends
- **GIVEN** D_R06_R07 is open and `cover_done` is not yet set, and `armory_auto` and `sec_glass_near` may start from anywhere
- **WHEN** Jay enters `trig_r07_enter` and `trig_r08_glass`, and later `cover_me` sets `cover_done`
- **THEN** `armory_auto` and `sec_glass_near` each start once, after `cover_done` is set

#### Scenario: Unless flag set while held
- **GIVEN** `armory_auto` is held waiting for `cover_done`
- **WHEN** `armory_open` is set before `cover_done`
- **THEN** `armory_auto` does not start when `cover_done` is set

#### Scenario: The flag is set with the player elsewhere
- **GIVEN** Josh walked through `wing_vault_desk` in the Research Spine before Batch 47, so `wing_vaults_stop` is held
- **WHEN** he makes Batch 47 in the synthesis lab, which sets `wing_batch47_done`
- **THEN** `wing_vaults_stop` does not start in the lab, and it starts when he next walks into `wing_vault_desk`

#### Scenario: The flag is set with the player in the trigger's room
- **GIVEN** a sequence is held on a one-shot trigger in a room
- **WHEN** its `requires` flag is set while the player stands anywhere in that room
- **THEN** the sequence starts at once

### Requirement: Repeatable events are not held
An event that is not a one-shot level trigger SHALL NOT be held when a sequence's flags do not allow it; it SHALL be ignored for that sequence, as now. This includes a level trigger that fires again each time Jay enters it (`once: false`): a sequence it reaches too early SHALL start only when Jay enters that trigger again after its flags allow it, never from wherever he is when the flag is set.

#### Scenario: Med-lab door tried too early
- **GIVEN** `sec_done` is not set
- **WHEN** Jay tries D_R07_R09 and the door answers `door:denied`
- **THEN** `medlab_door` does not start then or later from that try, and a later try after `sec_done` starts it

#### Scenario: The gallery entered for the briefing
- **GIVEN** `rounds_done` is not set
- **WHEN** Jay walks into the Observation Gallery for the morning briefing, and later finishes the last round elsewhere in the station
- **THEN** the drop does not start when the rounds finish, and starts when he next walks into the gallery

### Requirement: A held trigger lasts until it runs or the checkpoint restarts
A held trigger SHALL start its sequence at most once. Restarting from a checkpoint SHALL drop every held trigger, since the level re-arms its triggers on restart.

#### Scenario: Death while held
- **GIVEN** `armory_auto` is held waiting for `cover_done`
- **WHEN** Jay dies and the game restarts from `cp_contact_clear`
- **THEN** nothing is held, and entering `trig_r07_enter` again is handled under the flags as they then stand
