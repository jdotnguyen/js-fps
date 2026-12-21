# mina-prologue Specification

## Purpose

Let players experience Mina Castell’s working morning, help people reach safety and recognise what remains of that effort when Tomas arrives at Signals.

## Requirements

### Requirement: Playable morning in Admin

The player SHALL control unarmed Mina in first person from reception through the Skybridge. She SHALL be able to answer calls, examine personal items and documents, carry the officer’s pass, interact with colleagues and leave the pass on Hale’s desk. Optional desk interactions SHALL NOT block progress or enable weapons.

#### Scenario: Take or leave the coffee

- **WHEN** playing from `mina_desk` with and without the optional sip, photograph, drawer, diary, callback list and interruption of Elias
- **THEN** both routes reach the card errand and the two-sugar joke and optional reaction have a single speaker each, with no duplicated mug or military HUD (browser check)

#### Scenario: The officer collects his card

- **WHEN** playing `mina_card` through the visitor exchange in the browser
- **THEN** Mina leaves the pass within Jay’s reach, the visitor presents a badge, Elias sets down the coffee and Mina directs Jay to the desk using the Episode 1 exchange
- **AND** Jay takes the card only once while Hale is there, and Hale leaves with his case for Research before the departure announcement

### Requirement: The manifest and the final announcement

Mina SHALL compare the two Halcyon passenger lists with Elias, hear his promise of lunch and collect the diary before going upstairs. Her departure SHALL coincide with the senior-staff announcement after the final errand in the depicted timeline, independent of saved Episode 1 progress.

#### Scenario: All three errands

- **WHEN** the browser reviewer compares `mina_manifest` and `mina_staff` with Episode 1’s Two Places walk after completing Admin first and last
- **THEN** the manifest keeps its cargo and loses its passengers, Mina sees the abandoned breakfast on the announcement and Jay’s walk to the gallery remains clear
- **AND** nothing shows or explains Mina’s evidence drive

#### Scenario: No earlier playthrough

- **WHEN** a fresh profile reaches the boardroom or a different slot completed a different order of errands
- **THEN** the same morning is playable without looking up an earlier save and an interrupted optional exchange cannot consume the departure

### Requirement: A working Lift 01

Mina and Elias SHALL travel from Admin via the staff stair, Crew Quarters, Security Hall, Muster, Operations and Rail Walkway to Deck 2. The player SHALL call and board Lift 01 with Elias, select Deck 9, leave the bag inside and reach Signals through the safe Conservatory.

#### Scenario: Two people exit and one bag remains

- **WHEN** playing `mina_lift` and `mina_garden` and then checking CAM 01 from the stairwell start in the browser
- **THEN** Elias brings one bag into the corner, both occupants leave before the car descends, and Tomas later sees that bag in the stalled car
- **AND** no bag retrieval, combat, stair chase, bench conversation or later phone scare starts during Mina’s visit

#### Scenario: Early input or delayed companion

- **WHEN** the player uses the car early, obstructs the doorway, releases a control or repeats a floor selection
- **THEN** the car cannot travel with a missing passenger, duplicate the bag or strand a companion and the interaction can still complete

### Requirement: Office telephone

An incoming Hydroponics call SHALL lead to player-dialled attempts at Operations and Security in either order. Both outcomes SHALL enable Mina to dial Hale’s four digits from memory. Local calls SHALL leave all distress packets unchanged. The desk SHALL support keyboard, pointer and controller input, readable status and a reversible exit.

#### Scenario: Retry a number

- **WHEN** Mina dials an incorrect number, hangs up early or retries a completed department
- **THEN** the player may correct or retry without clearing completed departments or gaining premature access to Hale

#### Scenario: Call the Director

- **WHEN** playing `mina_phone` with captions, both with sound and muted (browser check)
- **THEN** the player can distinguish the failed Hydroponics line, engaged Operations, interrupted Security announcement and Hale’s immediate answer
- **AND** the directory omits Hale’s number, Mina taps it automatically and his request opens the registration task

### Requirement: A list of people waiting

Mina SHALL register Holm, Ferreira, Oyelaran, Duval and Brandt in any order and Abara after rescue. Entries SHALL occupy their original arrival rows exactly once, preserve the six appointment times and reasons, and leave a signed sheet for Tomas. Requested seats SHALL NOT inflate the count of people present.

#### Scenario: Out-of-order registration

- **WHEN** Mina interviews the first five in any order, including repeats and a mid-list restore
- **THEN** only completed rows are filled, in arrival order, and five distinct entries enable the rescue once

#### Scenario: Duval asks about Medbay

- **WHEN** the player tries Medbay after speaking to Duval and returns to her in `mina_list` (browser check)
- **THEN** nobody answers, Mina can report back once and Priya’s held message remains unheard
- **AND** skipping the call or the return never blocks the rescue or the crossing

#### Scenario: Tomas finds the clipboard

- **WHEN** comparing the signed list in `mina_bridge` with `signals_patient` in the browser
- **THEN** the same six rows and M.C. footer can be read at the table and the same chairs, luggage and blinds are recognisable

### Requirement: Open the door for Abara

After the fifth entry the player SHALL be able to inspect the hall and hold the release until Elias can help Abara through. Interrupted holds SHALL be retryable. The rescue SHALL finish with Abara safe, the door secure and one final registration available. No combat or timed failure SHALL be required.

#### Scenario: Safe release

- **WHEN** the player releases early, pauses, resumes or retries the hold at the threshold
- **THEN** door and actors cannot be left in opposing completion states, nobody is trapped by the closing door and the rescue can commit only once

#### Scenario: A surname in the dark

- **WHEN** playing `mina_door` in the browser with normal and reduced flashing
- **THEN** the window, moving shadow, rescue and safe side of the door remain legible, with no creature reveal, and Mina asks Abara for a surname after the danger passes

### Requirement: Nine outside the relay

After signing the list, Mina SHALL accompany Elias, the six arrivals and the guard across the Skybridge behind Hale. She SHALL acknowledge his request to wait. The door sound SHALL cut the scene to black before the injury, call 07, or the fate of the group is shown.

#### Scenario: By lunch

- **WHEN** the reviewer walks slowly or overtakes Elias from `mina_bridge` (browser check)
- **THEN** Hale receives the count of nine excluding himself, Elias finishes the lunch exchange and the group reaches the gallery threshold without blocking Mina
- **AND** acknowledging Hale leads once to the stairwell film and leaves the live knock for Tomas

### Requirement: Returning to work in progress

A restored morning SHALL retain completed actions and the correct actors, carried objects, bag, calls, rows, optional reply and door state. Temporary actions SHALL resume from a safe point. A cancelled visit SHALL release its controls, props, sound and listeners without advancing another visit.

#### Scenario: A stale completion arrives

- **WHEN** a save is restored or a visit ends during dialogue, dialling, the lift ride, a handoff, the rescue or the final gathering
- **THEN** abandoned callbacks cannot change the restored objective, spawn duplicates, write another row, trap input or start another transition

#### Scenario: Accessible delivery

- **WHEN** playing `mina_desk`, `mina_phone`, `mina_door` and `mina_bridge` with captions, reduced motion and a missing voice clip (browser check)
- **THEN** speech and essential sound cues remain understandable, no camera lurch is required and each objective remains completable
