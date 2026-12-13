

## MODIFIED Requirements

### Requirement: The glass crossing reveals the surrounding station

The bridge SHALL frame a continuous overhead ocean view between pressure hoops and show moving fish and distant submerged station structures outside the walking space. Low warm lamps and parallel amber deck markings SHALL lead toward the relay door.

#### Scenario: Crossing the bridge from the airlock

- **WHEN** the player walks north from `?jump=skybridge` and looks through both sides of the tube
- **THEN** the curved glass clears the walking route, fish turn outside the glass in front of the distant structures, and the player can approach the midspan schematic and the gallery door.

### Requirement: Hale receives Okafor at the intercom

The relay gallery SHALL frame Hale at the booth controls in the player's natural view from the skybridge threshold. His hands, gaze and posture SHALL express his command of the override and his reaction to the Halcyon denial.

#### Scenario: Approaching on foot

- **WHEN** the player walks forward from `?jump=skybridge` through the gallery door
- **THEN** the arrival view shows Hale in a speaking pose at the intercom as his first line starts, with his face readable through the partition and the player retaining control of the view.

#### Scenario: Losing control of the booth

- **WHEN** Okafor confronts Hale with the relay audit at `?jump=relay_climax`
- **THEN** Hale looks at the denied departure, reacts to the vent and reaches toward Okafor at the glass when he asks for help.

### Requirement: Story cues follow delivery

The confrontation and ending SHALL advance on completion of their respective dialogue beats, including the subtitle presentation when voice playback is unavailable.

#### Scenario: Halcyon revelation precedes the breach

- **WHEN** the opening exchange is underway
- **THEN** the Stalker enters only after Okafor finishes the Halcyon line, and Hale's panic can be heard and read before the flood overtakes him. Review delivery at `?jump=relay_climax`.

#### Scenario: Restoring while speech is pending

- **WHEN** a checkpoint restore or level reset occurs during a dialogue beat
- **THEN** completion of the earlier beat cannot advance the restored scene or replay its breach or credits.

### Requirement: The player can distinguish the two pressure boundaries

The gallery SHALL give the player a continuous view of the failing ocean pane behind Hale and the intact observation pane that contains the water.

#### Scenario: Witnessing the pressure loss from the gallery

- **WHEN** the Stalker strikes at `?jump=relay_climax`
- **THEN** the player can follow it from the vent to the exterior pane, see water cross the occupied booth and rise past recognizable fixtures at the partition, and see the local interlock release on the dry gallery side.

#### Scenario: Fractures remain on the struck pane

- **WHEN** the strikes open the impact star behind Hale
- **THEN** the star grows only on that ocean pane, disappears on breach, and stays absent on both an intact reset and a flooded restore. The brass lamp goes dark as the rising water reaches it.

### Requirement: The relay becomes a staffed observation post

The operator SHALL be able to follow the buoy from its cradle through the gallery glazing from the Signal Lock operating position. Giles SHALL take up the station camera watch as the crew's final exchange concludes.

#### Scenario: Transmitting the seven calls

- **WHEN** the player solves Signal Lock from `?jump=relay_post_flood`
- **THEN** the player can watch the buoy release and ascend from the controls, see Giles monitoring Jay and Katie's station route, and hear the surface static and closing exchange finish before the ambient credits begin.

#### Scenario: Operating the scope

- **WHEN** the player approaches the powered console after the flood
- **THEN** the scope shows the green trace and held calls alongside the meters, the orange buoy is framed by the blue launch well, and a successful transmission clears the queue on the display.
