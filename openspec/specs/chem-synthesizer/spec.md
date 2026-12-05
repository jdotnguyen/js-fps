# chem-synthesizer Specification

## Purpose

Defines Josh Burrill's 3-vial chemical synthesizer puzzle, its three playthrough variants, its 3D interactive benchtop presentation and sandbox, and its registered laboratory audio cues.

## Requirements

### Requirement: Three unequal vials equalize via adjacent transfers
The chemical synthesizer SHALL present three graduated cylinders with distinct capacities and distinct non-zero starting liquid volumes whose total is divisible by three. Liquid SHALL transfer only between adjacent vials (left to middle, middle to left or right, right to middle), pouring until either the source vial empties or the destination vial reaches capacity. Reaching equal volume across all three vials SHALL solve the calibration and trigger synthesis.

#### Scenario: Pouring transfers until source empties or neighbor fills
- **WHEN** the player triggers a pour from an adjacent vial with liquid toward a neighbor with free capacity
- **THEN** the minimum of the source volume and the destination's remaining capacity moves across the bridge
- **AND** non-adjacent transfers (left directly to right or right directly to left) are disallowed

#### Scenario: Equalizing all three vials triggers synthesis
- **WHEN** a transfer brings all three vials to the exact target volume (`total / 3`)
- **THEN** further pour controls lock, the three vials drain simultaneously into the lower synthesis chamber, and synthesis completes

### Requirement: Three distinct 5-move playthrough variants with zero dead ends
The `ep02_josh_synth` puzzle pool SHALL provide three distinct calibration batches (`47-A: 30/50/80 mL` starting `20/10/60`, `47-B: 90/50/40 mL` starting `60/20/40`, and `47-C: 50/30/70 mL` starting `10/30/50`). Every variant SHALL be solvable in exactly five optimal adjacent transfers and SHALL have zero reachable dead-end states.

#### Scenario: Selecting a variant deterministically or per playthrough
- **WHEN** a batch is resolved by variant index `0`, `1`, or `2` (or randomly from the pool)
- **THEN** the matching distinct cylinder capacities and starting levels load with a verified 5-move optimal path

#### Scenario: Player cannot softlock in any reachable state
- **WHEN** the player makes arbitrary valid pours within any registered batch
- **THEN** a path to the equalized target remains reachable without requiring a reset, while a Reset control remains available to restore starting levels

### Requirement: 3D benchtop synthesizer operates in-world with readable target cues
Interacting (`E`) with the benchtop TAG Bio-Synthesizer BS-03 SHALL glide the 3D camera into close-up operation without replacing the 3D scene with a flat modal. The machine SHALL render proportionally scaled glass cylinders, etched mL graduations, a horizontal 3D target sightline, live numeric volume readouts, clickable 3D switches, and an exposed lower synthesis reactor that fills and shifts color on completion.

#### Scenario: Operating and stepping back in the 3D sandbox
- **WHEN** the player presses `E` facing the synthesizer in `/sandbox/chem-puzzle.html`
- **THEN** the camera glides smoothly into close-up framing of the 3D machine with mouse cursor free to click the 3D switches (or use keys `1`-`4`, `R`, `Esc`)
- **AND** pressing `Escape` or clicking the 3D Back switch glides back to first-person movement

#### Scenario: Visual cues confirm calibration and synthesis in 3D
- **WHEN** a chamber reaches the target volume and later all three vials equalize
- **THEN** that chamber's readout and collar indicator lock emerald against the horizontal target sightline
- **AND** on equalization all three columns drain through curved tubes into the lower glass reactor, which fills and transitions from hydrothermal amber to marine cyan

### Requirement: Registered ElevenLabs laboratory foley and ambience
The synthesizer SHALL register recorded ElevenLabs audio assets in its own `chemSynth` sound area (`chemHover`, `chemPour` with two variants, `chemReset`, `chemEqualized`, `chemSynthesize`, `chemComplete`, and looping `chemAmbience`) under `public/assets/audio/chem/` and play them through grouped Web Audio buses (`ui`, `sfx`, `ambience`) unlocked on user gesture.

#### Scenario: Actions trigger grouped synthesizer audio and ambience
- **WHEN** the player interacts with the 3D synthesizer in the sandbox
- **THEN** all registered audio buffers decode and play on their matching events (hover tick, glass pour variants, reset latch, equalization chime, bubbling synthesis, completion chime, and seamless lab room ambience)
- **AND** `npm run audio:audit` reports zero unused specs, unused samples, or unregistered files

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

### Requirement: A tutorial card explains the synthesizer on first use
The first time the player operates a level's synthesizer, once the camera reaches the close-up, a Bio-Synthesizer
spotlight tutorial card SHALL open stating the goal (equalize all three chambers), the pour rule (only into a
neighbouring chamber, until the source empties or the other is full) and the controls, with no move count. It SHALL
follow the tutorial-prompts setting (once under "First time only", always under "Always", never under "Off").

#### Scenario: First operation
- **GIVEN** the tutorial-prompts setting is "First time only" and the card has not been seen
- **WHEN** Josh first presses `E` at the BS-03 and the camera reaches the close-up
- **THEN** the Bio-Synthesizer card opens with the goal, the pour rule and the controls, and closing it leaves him
  operating the machine

#### Scenario: Second operation
- **GIVEN** the card has been seen under "First time only"
- **WHEN** Josh steps back and operates the BS-03 again
- **THEN** no card opens

#### Scenario: Prompts off
- **WHEN** the tutorial-prompts setting is "Off" and Josh operates the BS-03
- **THEN** no card opens
