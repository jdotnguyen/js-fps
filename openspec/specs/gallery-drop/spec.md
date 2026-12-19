# gallery-drop Specification

## Purpose
Defines how the Observation Gallery drop opens and plays: Voss waits, silent, as Jay comes back from the rounds, the drop starts as he walks into the gallery to a Voss who is already distressed, he stays free while she changes, and a brief hold covers the ambush.

## Requirements

### Requirement: Voss is silent until Jay walks in
From the moment the rounds are done until the drop starts, no breathing or other sound of Voss SHALL play, and the Lab B intercom SHALL stay off. Loading a save from after the rounds and before the drop SHALL keep her silent. When the drop starts, its own intercom and the kill's breathing SHALL take over.

#### Scenario: Coming back through the Commons
- **WHEN** Jay walks through the Commons toward the gallery after the last round, with the return objective active
- **THEN** no breathing of Voss is heard, near the gallery or anywhere else

#### Scenario: A load before the drop
- **WHEN** Jay loads a save taken after the rounds and before the drop
- **THEN** Voss is silent and the Lab B intercom is off until he walks into the gallery

### Requirement: The drop starts as Jay walks into the gallery
After the rounds are done and before the drop has played, the drop SHALL start the moment Jay walks into the Observation Gallery. Standing in the open doorway SHALL NOT start it. The return objective SHALL lead him to the gallery. The drop SHALL NOT walk Jay, turn his view or show letterbox bars as it starts.

#### Scenario: Jay walks in
- **WHEN** Jay steps from the doorway into the gallery after the rounds
- **THEN** the drop starts at once, with no bars, and his movement and view stay his own

#### Scenario: Jay stands in the doorway
- **WHEN** Jay stands in the open doorway after the rounds
- **THEN** nothing starts and Voss stays silent

#### Scenario: Before the rounds are done
- **WHEN** Jay walks into the gallery with the rounds unfinished
- **THEN** the drop does not start

### Requirement: Giles and Okafor join Jay in the gallery
When the drop starts, and again once Jay has walked a few steps in, a squadmate not already in the gallery SHALL be brought inside out of Jay's sight where possible, and both squadmates SHALL walk to stand by the middle of the gallery, near Jay. The drop SHALL NOT depend on them having walked there unaided, and SHALL NOT bring them in after those two attempts.

#### Scenario: Squadmates are far behind
- **WHEN** Jay walks into the gallery while Giles and Okafor are still in the Commons
- **THEN** both are brought in or walk in without ever appearing in front of him, and take their places near him

#### Scenario: Squadmates are right behind Jay
- **WHEN** the drop starts with both following close behind
- **THEN** they walk naturally to their places and are not moved instantly

### Requirement: The door seals behind the group and the blinds are already up
`D_R02_R03` SHALL seal only once Jay and both squadmates are inside the gallery: after Voss's plea and before Okafor asks who is in there, or, if anyone was still outside, right after Okafor's line or at the lockdown announcement. The Lab B blinds SHALL already be up when Jay arrives, raised unseen when the rounds finish, and Heins SHALL NOT announce them.

#### Scenario: Jay arrives to open blinds
- **WHEN** Jay walks in after the rounds
- **THEN** the Lab B blinds are already up and Voss is visible behind the glass

#### Scenario: The door seals once all three are in
- **WHEN** Voss has made her plea and Jay, Giles and Okafor are all inside the gallery
- **THEN** the door seals

### Requirement: Voss is already distressed as the drop starts
From the end of the rounds until the drop starts, Voss SHALL have stopped typing and stand hunched, holding her arm, also after a load. As Jay walks in, Voss SHALL be scratching at her arm and saying she has something under her skin, then keep up her stressed, laboured breathing and scratching until Okafor's line asking who is in there has ended. While she waits, her hands SHALL scratch fast but the rest of her SHALL move slowly: laboured breathing, weight shifts, and glances at the people behind the glass. Okafor SHALL ask only after her plea has ended. She SHALL then start her staged run to the glass and the kill SHALL go on from there.

#### Scenario: Hunched before Jay arrives
- **WHEN** Jay walks into the gallery after the rounds, or loads a save taken after the rounds and before the drop
- **THEN** Voss is already standing hunched behind the glass, holding her arm, and not typing

#### Scenario: Okafor waits for her plea
- **WHEN** the drop starts
- **THEN** Voss says it is under her skin, Okafor asks who is in there after she finishes, and she keeps scratching and breathing hard until his line ends

#### Scenario: Only her hands are fast
- **WHEN** Voss scratches while waiting for Okafor's question
- **THEN** her scratching hand moves back and forth at least three times a second, while her head and hips move no faster than 0.3 m/s and do not jitter with the scratching

#### Scenario: She looks at them
- **WHEN** she waits for more than 4 s
- **THEN** she glances at least once at Jay or a squadmate in the gallery

#### Scenario: Okafor's line ends
- **WHEN** Okafor finishes asking who is in there
- **THEN** Voss is thrown forward into the bench beside her and starts her staged run, and Okafor says she is seizing as it starts

### Requirement: Jay is free during the Voss kill
From the start of the drop until the ambush, Jay SHALL be able to move and look freely while Voss changes behind the glass. The camera SHALL NOT be turned toward Voss by the scene. Weapons and interaction SHALL stay off until the ambush. The kill, alarm, lights and spoken lines SHALL keep their timing.

#### Scenario: Jay looks away
- **WHEN** Voss runs to the glass while Jay faces the north wall
- **THEN** his view is not moved, and her lines and the lights still play

#### Scenario: Jay tries to shoot or interact
- **WHEN** Jay presses fire or interact during the kill
- **THEN** nothing happens

### Requirement: A short hold covers the blackout and ambush
At the lights-out, vent and ambush beat the scene SHALL hold Jay's controls for about 3 seconds without bars, then give him the pistol and return full control as before, with the drop checkpoint taken at the end.

#### Scenario: Jay is looking away when the lights go out
- **WHEN** the lights go off while Jay faces the north wall
- **THEN** controls are held for the beat, the pistol is drawn on the first duct bang, then control returns

### Requirement: Loads and skips reach the same end state
Loading a save from before the drop SHALL replay the whole drop. Loading any save after the rounds are done SHALL have the Lab B blinds up. Loading the drop checkpoint or later SHALL leave Giles and Okafor following Jay and the door and blinds in their post-drop state, as today.

#### Scenario: Dying during the drop
- **WHEN** Jay dies during the drop and reloads
- **THEN** the drop starts again from the beginning when he next walks into the gallery

### Requirement: The drop's lines and lights follow her clock
The drop's lines, lights and alarm that wait on a kill beat SHALL start when that beat begins. A wait that gives up SHALL
be counted from the end of Okafor's question, not from the start of the drop, so a long wait for the squad never starts
a line, light or alarm before its beat.

#### Scenario: Squad far behind
- **WHEN** Okafor's question ends 12 s after the drop started
- **THEN** "She's seizing", the flicker, the alarm and the lines after the burst each start with their own beat, not earlier

#### Scenario: Same timing every run
- **WHEN** the drop runs twice with different squad arrivals
- **THEN** each of those lines, lights and alarms starts at the same time after Okafor's question ends, to within one frame

### Requirement: Two complete interiors across the observation glass

The gallery SHALL read as a warm furnished lounge looking through deeply framed windows into a working laboratory. Upholstery, wood, a rug and shaded lighting SHALL distinguish the lounge from the brighter lab’s clean metal workstations, specimen vessels and instruments. Both rooms SHALL retain their identity across the full viewing wall and on the walk away from it.

#### Scenario: Walk from the briefing area to the glass

- **WHEN** inspecting R03 during the New Game briefing and returning with the `slice01` browser jump `drop`
- **THEN** the ceiling, flooring, seating and sideboard make a complete lounge around the briefing area, with clear access to the observation wall
- **AND** with the blinds up, the view through successive panes shows work surfaces, equipment and storage at different depths around Voss
- **AND** walking along the glazing and turning back reveals finished side walls, furniture backs and transitions to the adjacent rooms

### Requirement: A clear view into Lab B on the return walk

The gallery SHALL frame Voss against a cool, brighter Lab B from the normal entrance approach. Warm lounge lighting and personal effects SHALL remain on Jay’s side of the glass. The window treatment SHALL preserve visibility of her arm and movement without forcing the player’s view.

#### Scenario: Notice Voss before crossing the gallery

- **WHEN** using the `slice01` browser jump `drop` and walking from the Commons toward the observation glass
- **THEN** Voss’s hunched silhouette and the arm she holds are distinguishable through the open blinds before she runs
- **AND** reflections, trim and foreground props leave her movement legible as Jay walks toward the centre pane
- **AND** Jay remains free to turn away during the existing scene

### Requirement: The same window carries the return

The window that framed Heins SHALL frame the change in Lab B on the return walk. The lounge landmarks SHALL retain their positions. The new staging SHALL work from ordinary player viewpoints, without a forced camera, a required inspection or any added first-person limbs.

#### Scenario: The Blinds Are Up

- **WHEN** comparing the Grab a Wall New Game view with the same position and bearing on the slice01 `drop` browser check The Blinds Are Up
- **THEN** the lamp, chairs and window surround place the raised blinds in the same room, and the cool lab draws attention to Voss holding her arm
- **AND** Jay can first see her in silence from the open doorway and then follow her past the bench and cart from the aisle without a squadmate settling in the centre of the view

### Requirement: Voss and Okafor meet at the sealed pane

As Voss reaches the glass, Okafor SHALL attend to her from one side of the centre view. Her face, breath and palm contacts SHALL be legible together through the glass. A blocked approach SHALL allow him to react from where he stands without holding up the scene or displacing Jay.

#### Scenario: The Other Side

- **WHEN** following Voss from the aisle to the centre window during the slice01 `drop` browser check The Other Side
- **THEN** Okafor leans towards Voss and their sightlines meet across the pane before the alarm
- **AND** her breath clouds a small area and clears, leaving palm impressions where she touched the lab face of the pane
- **AND** the contact sounds coincide with her strikes and the view of her face and chest stays clear through the change

#### Scenario: Jay occupies the doctor's approach

- **WHEN** standing in Okafor’s path or facing away with the squad late during the slice01 `drop` browser check The Other Side
- **THEN** Okafor turns towards Voss without pushing through Jay, teleporting into view or delaying the kill
- **AND** the spoken exchange, impacts and alarm still follow Voss’s actions while Jay moves and looks freely

### Requirement: The pane responds to the creature’s blows

The lab side of the centre pane SHALL shed moisture at the creature’s wrist impacts. The silhouette, both upright blades and the sealed boundary SHALL remain readable during the alarm. The impact response SHALL stay local to the struck pane and leave the glass intact.

#### Scenario: The Glass Holds

- **WHEN** watching the first and subsequent flurries from the centre and side bays in the slice01 `drop` browser check The Glass Holds
- **THEN** the red light and mist separate the creature from the workstations and the reading lamp still identifies the lounge
- **AND** each blow displaces droplets at the wrists with the existing thud, with no splash during a windup or rest, no break in the pane and no spray reaching Jay
- **AND** the blackout extinguishes the effect along with the room lights

### Requirement: The escape leaves evidence overhead and on the glass

When light returns, Giles SHALL track the overhead escape while Okafor remains focused on Voss. The open vent, the fallen cart and her remaining palm marks SHALL connect the sound to what happened in the lab. The reactions SHALL end in time for the existing handoff to Heins and squad follow.

#### Scenario: Above Us

- **WHEN** listening through the blackout and looking back towards Lab B in the slice01 `drop` browser check Above Us
- **THEN** the escape is heard in darkness, and after the lights return Giles looks up towards the receding duct sounds while Okafor looks down towards Voss
- **AND** the creature is gone, the hanging grille is visible above the cart and the palm marks remain on the glass
- **AND** Heins can reach her position and Jay can leave towards Lab Junction without a new lock or input

#### Scenario: Restore the aftermath

- **WHEN** loading `cp_drop` or a later save in slice01, including a save made before this change
- **THEN** the remaining pane marks are present once alongside the existing fallen victim, overturned cart and open vent
- **AND** no breath, impact, sound, temporary squad reaction or escape replays and both squadmates follow normally

#### Scenario: Restart before the drop

- **WHEN** reloading a pre-drop checkpoint during the encounter or starting a fresh game
- **THEN** the pane has no marks from the previous run and no temporary reaction or effect remains active
- **AND** a subsequent return after rounds can play the complete encounter once
