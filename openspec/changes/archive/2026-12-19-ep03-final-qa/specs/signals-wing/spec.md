# Spec Delta

## MODIFIED Requirements

### Requirement: A ringing telephone draws something overhead

An orange service telephone at the entrance to Signals SHALL draw an unseen threat outside the hull. Its approach SHALL sound like scraping through the duct above the telephone. The approach SHALL be legible before the impact. The scare SHALL occur once on the way into Signals with free movement and view. It SHALL require no interaction, pose no danger and leave all seven board calls intact.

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
