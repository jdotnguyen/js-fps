# Spec Delta

## ADDED Requirements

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
