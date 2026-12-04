# Spec Delta

## ADDED Requirements

### Requirement: The synthesizer is played in the level
A level's TAG Bio-Synthesizer SHALL be playable in play, not only in the sandbox. It SHALL show an `[E]` prompt only
while it is ready, which a level gives as a story flag; once its done flag is set it SHALL show its finished batch and
no prompt. Using it SHALL glide the camera from the player's eye into a close-up of the machine without pausing and
without a flat screen; the crosshair SHALL aim at its 3D switches, which light when aimed at and are pressed with the
fire button, and keys `1`-`4` and `R` SHALL pour and reset as in the sandbox. `E` or the Back switch SHALL glide back
out, unless liquid is moving. While operating, the player SHALL not move, fire or be drawn. Its sounds SHALL play from
the machine.

#### Scenario: Operating the machine in the level
- **WHEN** the machine is ready and the player presses `E` at it
- **THEN** the camera glides into the close-up, and aiming at a pour switch lights it and clicking pours

#### Scenario: Not ready yet
- **WHEN** the machine's ready flag is not set
- **THEN** it shows no prompt and cannot be used

#### Scenario: Stepping back
- **WHEN** the player presses `E` in the close-up with no liquid moving
- **THEN** the camera glides back to the player's eye and control returns

### Requirement: Solving it in the level
When the batch equalizes in play, the machine SHALL drain into its reactor with the synthesis sounds, set its done
flag, emit `chem:solved` with its id, its variant and the moves made, and glide the camera back out after the
synthesis has finished.

#### Scenario: Synthesis
- **WHEN** the last pour equalizes the three chambers
- **THEN** the chambers drain into the reactor, which turns cyan, the done flag is set and `chem:solved` fires, and
  the camera glides back about 1.6 s later

### Requirement: One batch per playthrough
The machine SHALL load one of its pool's batches, picked once per playthrough and kept in the story flags
(`chem_variant_<id>`), so a checkpoint reload, a death restart or a loaded save brings back the same batch, and a new
playthrough may pick another.

#### Scenario: Reloading a checkpoint
- **WHEN** the player reloads a checkpoint taken before solving the machine
- **THEN** the machine shows the same batch as before the reload
