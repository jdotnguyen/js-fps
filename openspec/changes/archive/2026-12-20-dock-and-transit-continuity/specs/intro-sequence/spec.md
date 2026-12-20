## MODIFIED Requirements

### Requirement: Opening on the dock
The intro SHALL fade in from black on the Docking Ring with the main theme playing and a caption naming the station, "Docking Ring" and the 06:40 shift change. The view SHALL be framed on the dock window while the supply sub Halcyon docks at three times its original size, with both station-facing clamps visible against the hull. While it docks, the dark ocean SHALL stay near-black, the hull SHALL catch a subtle hint of light from the dock floodlights alongside its running lights, and the sub's two bow spotlights SHALL project visible beams through the water that light moving pools on the seabed below it, the player's first look at the ocean. The sub's approach and docking clamp sounds SHALL play as muffled underwater recordings heard through the station hull. Both SHALL be loaded before play starts and SHALL be clearly audible, including on speakers that reproduce little sub-bass. The main theme SHALL dip shortly before the clamps close and stay dipped until it stops. The clamp sound SHALL start as the clamp arms begin to close, with its heaviest lock landing as they meet. A PA chime and line SHALL announce the docking after that lock and before the airlock opens. The main theme SHALL stop before the first arrival speaks.

#### Scenario: Sub docks
- **WHEN** the intro starts
- **THEN** the view is framed on `dock_window` while the sub docks and its clamps close within the window's view, then the PA announces the Halcyon and the airlock opens

#### Scenario: Submarine reads subtly in the dark ocean
- **WHEN** the player watches the Halcyon glide into its berth outside the Docking Ring window
- **THEN** the ocean and unlit seabed remain near-black as the bow passes the glass and the striped flank fills the windows

#### Scenario: Headlamps light the seabed
- **WHEN** the sub slides in to dock
- **THEN** both bow spotlights sit in view through the dock window, project visible beams through the dark water, and light two moving pools on the seabed below it alongside the dock floodlights' fixed pools

#### Scenario: Docking audio sounds underwater and muffled
- **WHEN** the sub approaches and clamps onto the dock
- **THEN** `subPass` and `subClamp` play as recorded underwater-muffled clips rather than local procedural synths

#### Scenario: The arms are heard docking
- **WHEN** the clamp arms close on the Halcyon in a new game
- **THEN** the main theme has already dipped, hydraulic hiss and heavy clunks are plainly heard over it, the lock lands as the arms meet, and the PA announcement starts only after it

#### Scenario: Theme gives way
- **WHEN** the PA announcement plays
- **THEN** the main theme stops, and no score plays for the rest of the intro

### Requirement: Squad arrival through the checkpoint
After the crew, the airlock SHALL cycle and Okafor and Giles SHALL come through one at a time. Okafor SHALL greet Jay while he is still walking in from the airlock, and Jay answers before Okafor reaches the counter. Giles SHALL NOT speak on the walk in. Each then stops at the counter in front of Jay, then walks through the arch. Both SHALL pass the arch cleanly, with no alarm and no banter about it. Okafor SHALL wait near the booth's open side. Giles SHALL turn to Jay at the arch and invite him to the kitchen as soon as the guard clears him.

#### Scenario: One at a time
- **WHEN** Okafor and Giles arrive
- **THEN** they reach the counter and the arch one after the other, never side by side

#### Scenario: Greeting on the walk in
- **WHEN** Okafor walks in from the airlock toward the counter
- **THEN** his greeting to Jay starts about 1.5 s after he sets off, Jay's reply follows, and both play before or as he reaches the counter rather than after he stops there

#### Scenario: Giles speaks as they close in
- **WHEN** Giles follows Okafor in from the airlock
- **THEN** no line of his plays before the guard greets Okafor at the arch

#### Scenario: Straight on to the arch
- **WHEN** the guard has greeted Okafor at the arch
- **THEN** Giles walks into the arch without any banter with Jay first

#### Scenario: Giles clears the arch
- **WHEN** Giles walks through the arch
- **THEN** the arch shows a pass with the pass sound, no alarm sounds and no one speaks about the scan

#### Scenario: Kitchen invitation at the arch
- **WHEN** Giles gets the pass signal
- **THEN** he turns to Jay at the arch and immediately asks “We’re heading to the kitchen, Jay. Wanna tag along?”

### Requirement: Jay walks to the Commons himself
After Giles invites Jay along, the intro SHALL give Jay free movement and free look, with no weapons, no flashlight and no interact, and no letterbox bars. Giles and Okafor SHALL walk ahead to the kitchen counter as Jay and Giles talk. When Jay walks into the Commons, the intro SHALL take control back, run the Commons pan and walk him to `kitchen_stand`. The intro SHALL stay skippable throughout.

#### Scenario: Free on the way
- **WHEN** Giles's invitation ends and the squad sets off
- **THEN** Jay can walk and look freely, no letterbox bars show, and he cannot draw a weapon, switch on the flashlight or use anything

#### Scenario: The squad talks as they walk ahead
- **WHEN** Jay follows the squad toward the Commons
- **THEN** Jay accepts the invitation and Giles mentions the ring-three pump as they walk

#### Scenario: Entering the Commons
- **WHEN** Jay walks into the Commons
- **THEN** his movement locks, the last opening credit and the episode card show, the Commons pan plays, and he is walked on to `kitchen_stand`

#### Scenario: Dawdling
- **WHEN** Jay has not walked into the Commons 45 s after being given control
- **THEN** the intro takes control and walks him to `kitchen_stand`, and the Commons pan plays as he comes through the door

#### Scenario: Blocked walk
- **WHEN** Jay's walk to `kitchen_stand` is blocked and he has not arrived within the walk's timeout
- **THEN** he is placed at `kitchen_stand` and the intro continues

#### Scenario: Skip during the free walk
- **WHEN** the intro is skipped while Jay is walking to the Commons on his own
- **THEN** the end state matches watching the intro through
