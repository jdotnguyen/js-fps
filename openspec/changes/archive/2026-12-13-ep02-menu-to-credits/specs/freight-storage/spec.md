## ADDED Requirements

### Requirement: Entering freight starts its objective and saves once

On the first entry into Freight Storage from the Research Spine before the blackout, the game SHALL activate the gate objective and save the freight entry checkpoint once, even when the camera crosses the doorway before the player's feet. Re-entering the hall SHALL preserve later progress.

#### Scenario: Looking down while crossing the doorway

- **WHEN** the camera enters the freight entry hall from the spine while the player's feet still register in the spine
- **THEN** the gate objective becomes active and cp_freight_entry is saved

#### Scenario: Crossing the same doorway again

- **WHEN** the player returns through the doorway after the freight entry checkpoint
- **THEN** entry does not reset the encounter or take the same checkpoint again
