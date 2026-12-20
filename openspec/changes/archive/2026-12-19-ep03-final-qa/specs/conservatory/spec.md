# Spec Delta

## MODIFIED Requirements

### Requirement: Conservatory jumps and checkpoints restore the encounter

Entry and exit saves SHALL restore the correct goal, Giles, doors, light and radio on restart, title load or jump. Existing jumps SHALL remain usable. A load SHALL discard obsolete positions, objectives and gardener prompts without overwriting the save.

#### Scenario: Restoring to before the climb
- **WHEN** `conservatory` or `cp_conservatory_entry` loads
- **THEN** the pressure cycle is complete, Giles is present, the lift closed, grow lights on, radio available and garden safe
- **AND** `conservatory_lift` remains a calm garden jump with retry at entry

#### Scenario: Restoring to a stealth step
- **WHEN** a former conservatory_stealth, conservatory_dark, rootworks, rootworks_filter or conservatory_tank jump or its corresponding checkpoint loads
- **THEN** both men stand in the Signals airlock with the approach objective active and the phone scare ahead

#### Scenario: Restoring to after the blast
- **WHEN** conservatory_clear or cp_conservatory_clear loads
- **THEN** the same safe airlock state applies without a blast, reunion, stale goals or pending garden dialogue

#### Scenario: Loading without leaving the entrance
- **WHEN** the player loads the Conservatory entry autosave while still standing inside the entrance trigger in the `conservatory` browser check
- **THEN** Giles starts the walk once, the follow objective is active and the Skybridge Airlock is unlocked without first having to leave and return
