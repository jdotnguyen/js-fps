## MODIFIED Requirements

### Requirement: Finished clean transit train interior and animated boarding door
Episodes 1, 2 and 4 SHALL use the same train component with clean exterior enamel independent of the station finish. Train Car A (`R15a`) and Train Car B (`R16a`) SHALL feature a finished clean transit cabin interior using the `transit` palette with no rusty or dirty textures, including bench seating, overhead grab rails, interior cabin lighting, status strips, wide end windshields, an animated right-side boarding door, a comms/radio terminal centred on the solid rear bulkhead (for incoming radio communication to Heins), and an interior transit infographic / info sign mounted on the solid windowless door-pocket wall at the north-west end of Train Car B.

#### Scenario: Inspecting the boarded train cabin interior
- **WHEN** Jay boards Train Car A in `R15a` or stands inside Train Car B in `R16a`
- **THEN** he sees clean slate/steel cabin walls, non-slip metal flooring, commuter bench seating, overhead grab rails, lit cabin status strips, and clear side and end windows with no rusty or dirty textures, a comms/radio terminal centred on the solid rear bulkhead, and a transit infographic / info sign on the windowless door-pocket wall that does not overlap the doorway, door-leaf travel, or any window glass

#### Scenario: Clean walls throughout the Episode 1 ride
- **WHEN** the player sees the train at departure, in the tunnel or at the arrival dock
- **THEN** the outer panels, door pocket and rear bulkhead are free of corrosion, including under the arrival lights

#### Scenario: Shared coach across episodes
- **WHEN** an episode places `transit_train_shell`, including the Episode 1 ride, Episode 2 Platform B and Episode 4 Departure
- **THEN** the car carries its own clean interior, exterior enamel, windscreen and smooth pendant domes from the first frame, independent of station weathering
- **AND** the room can control the doors, cabin lights and movement without attaching separate trim

#### Scenario: Boarding door seals for departure and opens on arrival
- **WHEN** the departure ride begins, and later Train Car B comes to rest at the `R16a` platform
- **THEN** the boarding door leaf of Train Car A slides closed and engages its doorway collider for departure
- **AND** Train Car B's door stays closed, with its doorway collider engaged, until a scripted `transit:train_door` open event is emitted for it, and then slides open with the collider cleared

#### Scenario: Open door leaf stays inside its pocket
- **WHEN** the boarding door is fully open
- **THEN** the leaf is entirely contained in a solid window-less wall pocket beside the doorway and does not overlap any window glass, mullion, trim post or bench
- **AND** the closed leaf fills the doorway flush with the wall plane

### Requirement: Phased generator startup rumble and progression to R13d
During the `R11` power-up sequence, Giles SHALL throw the Phase 1 breaker with an audible click, react with a confused line while diagnosing the fault at his console, and only then cue Jay; Phase 1 SHALL pause until Giles cues Jay via VO to the small terminal right of his console and Jay solves its circuit-routing puzzle, energizing Bank 1 (`r11_bank_1a`/`1b`) with `generatorPhase1`. Phase 2 SHALL pause until Giles calls out the dead battery via VO, turning toward `platform_trolley` with his arms at his sides (no pointing gesture), while Jay pulls the dock lever to drop the dead battery and inserts the fresh cell (auto-locking the lever), energizing Bank 2 (`r11_bank_2a`/`2b`) with `generatorPhase2`. If Jay inserts the cell while Giles's dead-battery line is still playing, that line SHALL stop at once and his Phase 2 line SHALL follow without waiting for it. `D_R13d_R11` SHALL NOT open before Giles's Phase 3 line has played. Phase 3 SHALL run automatically to energize Bank 3 (`r11_bank_3a`/`3b`) with `generatorPhase3`, set `r11_powered`, open `D_R13d_R11`, save `cp_r11_powered`, and guide the player east through `R13d` toward `R15a` Departure Boarding Bay with no combat spawns.

#### Scenario: Three-phase generator rumble synchronized with light banks
- **WHEN** `r11_power_bay` progresses through Phase 1 (terminal circuit solved), Phase 2 (battery swap locked), and Phase 3 (automatic energization)
- **THEN** phases 1, 2, and 3 each play their dedicated low-rumbling generator startup SFX alongside the west-to-east overhead light banks energizing and turbine rotors spinning up

#### Scenario: Phase 1 gated by the right-side circuit terminal
- **WHEN** Giles diagnoses the phase-relay lockout in `R11` and cues Jay to the small terminal to his right
- **THEN** the right-side terminal becomes interactable, solving its bottom-left to top-right circuit puzzle fades back to `R11`, and Bank 1 energizes alongside `generatorPhase1`

#### Scenario: Giles is puzzled before he calls Jay over
- **WHEN** Giles throws the Phase 1 breaker
- **THEN** the click plays, he voices his confusion and diagnoses the fault, and only after that tells Jay to use the small terminal

#### Scenario: The spare cell rests on the trolley
- **WHEN** Jay looks at the spare power cell before picking it up
- **THEN** it sits on the `platform_trolley` deck without floating above it

#### Scenario: The bulkhead waits for the Phase 3 line
- **WHEN** Jay inserts the fresh cell into the dock
- **THEN** Phase 2 and Phase 3 play out, including Giles's Phase 3 line, before `D_R13d_R11` opens

#### Scenario: Phase 2 gated by Giles pointing and the lever battery swap
- **WHEN** Phase 1 stabilizes and Phase 2 faults on the dead battery
- **THEN** Giles delivers his dead-battery VO, turned toward the south platform trolley, standing with his arms at his sides and making no pointing gesture
- **AND** once Jay pulls the dock lever to drop the dead cell and inserts the fresh cell (automatically locking the lever down), Bank 2 energizes alongside `generatorPhase2`

#### Scenario: The cell goes in mid-line
- **WHEN** Jay inserts the fresh cell while Giles's dead-battery line is still playing
- **THEN** that line and its subtitle stop at once and "Phase two. Rail bus taking load." starts immediately

#### Scenario: Proceeding from energized Power Bay into Maintenance Corridor
- **WHEN** Phase 2 completes and Phase 3 automatically finishes energizing Bank 3
- **THEN** `r11_powered` is set, `D_R13d_R11` opens with no `rusher` or enemy spawns (never sealed behind the squad), a checkpoint (`cp_r11_powered`) saves, and the objective directs Jay through `R13d` to `R15a` Departure Boarding Bay

#### Scenario: Post-power checkpoint restore
- **WHEN** the game loads `cp_r11_powered`
- **THEN** `R11` is energized, the Phase 1 terminal is marked solved, the Phase 2 dock holds the live green cell with lever locked down and dead cell settled on the floor, and no combat enemies are active

### Requirement: The train loses power during Heins's call
When Heins's transmission cuts off, the emergency lights and `r16_pa_01` SHALL establish the power loss. Giles SHALL NOT offer another explanation.

#### Scenario: Reacting to the cut-off
- **WHEN** the train switches to emergency power
- **THEN** the announcement plays without anyone speaking over it, followed by Okafor's warning on arrival
