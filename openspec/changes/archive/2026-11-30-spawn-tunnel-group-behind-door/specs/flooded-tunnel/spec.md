# Spec Delta

## ADDED Requirements

### Requirement: The tunnel's enemies are in place before its door opens
The R09 tunnel group SHALL spawn before the R07–R09 door first opens, so no enemy of the group appears in Jay's view
when he looks or walks into the tunnel. A restart or load after the door opened and before the valve is turned SHALL
spawn the group as play resumes, unless the saved game records it as cleared. When the group has not spawned in the
current run, entering R09 for the first time SHALL spawn it, so a debug jump into the tunnel still meets it.

#### Scenario: First time through the door
- **WHEN** Okafor opens the R07–R09 door with the biometric panel
- **THEN** the tunnel group's enemies are already standing in the water before the door starts to open
- **AND** looking down the stairs from the doorway shows the first zombie where it stays as Jay walks in

#### Scenario: Walking into the tunnel after the door opened
- **WHEN** Jay crosses into R09 after the door was opened in the same run
- **THEN** no further tunnel-group enemies appear and nothing is warned about

#### Scenario: A restart at the tunnel checkpoint
- **WHEN** Jay dies after reaching `cp_flooded` and before turning the valve, and the game restarts there
- **THEN** the tunnel group is spawned again as play resumes and Jay meets it in the tunnel
- **AND** this holds whether he died on the landing or further in, early or late in the visit

#### Scenario: A debug jump to the tunnel
- **WHEN** the game is opened with the `r09` debug jump
- **THEN** the tunnel group spawns when Jay is placed in R09
