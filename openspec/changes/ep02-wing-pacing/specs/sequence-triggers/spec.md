# Spec Delta

## MODIFIED Requirements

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
