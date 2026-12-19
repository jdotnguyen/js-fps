## ADDED Requirements

### Requirement: A ringing telephone draws something overhead

An orange service telephone at the entrance to Signals SHALL draw a second, unseen threat through the duct. The approach SHALL be legible before the impact. The scare SHALL occur once on the way into Signals with free movement and view. It SHALL require no interaction, pose no danger and leave all seven board calls intact.

#### Scenario: Walking in with August
- **WHEN** Tomas approaches the Signals doorway from `skybridge_airlock` (browser check)
- **THEN** the phone is in view and rings first, August stops clear of the path, tension music rises and a heavy scrape travels toward the phone before the ceiling buckles above it
- **AND** the receiver drops, the ring cuts out, quiet returns and August follows again without a creature reveal

#### Scenario: Muted approach
- **WHEN** the player repeats `skybridge_airlock` with muted audio, captions and reduced effects (browser check)
- **THEN** the handset, indicator, August's gaze, travelling dust and bending panel communicate the same order without strobing or camera motion

#### Scenario: Passing quickly
- **WHEN** the player sprints through, doubles back or approaches the board before the cue ends
- **THEN** the encounter fires at most once, the board is immediately usable and the scare yields to playback without patching, skipping or masking a call

#### Scenario: The warning
- **WHEN** the player hears Hydroponics at the board from `signals` (browser check)
- **THEN** the caller's warning that it hears the phone remains audible and captioned

#### Scenario: Interrupting the ring
- **WHEN** the game pauses, reloads or disposes the scene during the approach
- **THEN** pause freezes progress and scene teardown cancels pending sound, movement and impact
- **AND** the airlock checkpoint arms one approach while Signals entry and later saves restore a damaged, silent phone without replay

## MODIFIED Requirements

### Requirement: Signals lies on the way to the bridge

The north airlock SHALL open into a compact Signals Exchange. The waiting room SHALL face the board across an interior window. The front office SHALL lead onward to the bridge. No required step SHALL send the player back to the north airlock.

#### Scenario: Entering the Exchange
- **WHEN** the player enters with Giles from `skybridge_airlock`
- **THEN** the switchboard, waiting room and direction to the bridge are legible together, with a glimpse of the relay across open water (browser check against plate 07)

#### Scenario: Crossing the wing
- **WHEN** the intended doors are open
- **THEN** a walker of radius 0.4 m can reach the board, both patients, transfer, office and bridge in sequence
- **AND** neither entering the airlock nor patching alone unlocks the bridge

### Requirement: The wing is saved and put back exactly
The wing SHALL save a checkpoint on entry, before the stitching, after it, after Elias's death and when the power returns.
Each, and its debug jump, SHALL put back the lines, the operator, Mina, Elias, the staff, the doors, the transfer and the
pistol's rounds as they were. No checkpoint in the wing or after it SHALL bring the stairwell pursuer back or replay the phone.

#### Scenario: Dying to Elias
- **WHEN** the player dies in the fight with Elias and restarts
- **THEN** the stitching is done, Elias is on his feet, and the pistol has the rounds it had

#### Scenario: Dying at the breakers
- **WHEN** the player dies after the outage before the office exit
- **THEN** the restart has the transfer still to engage, the staff lying where they were, and Elias dead

#### Scenario: The bridge crossing is finished inside the relay
- **WHEN** the player loads the gallery or post-flood checkpoint
- **THEN** the bridge crossing objective is complete and the restore does not replay the gallery entry trigger
- **AND** the objective remains active when loading outside Hale's door before entering

#### Scenario: The dome stays cleared
- **WHEN** any checkpoint of the wing is loaded
- **THEN** the Conservatory is lit and safe with both men already through the north exit
