## MODIFIED Requirements

### Requirement: Breakfast and the silent return share a recognisable sightline

The view-only Commons SHALL match Episode 1's current booth and two-pane display beside Dive Bay, with the same relative positions of the pass, dining area and planted lounge. Both places at the table SHALL be visible through the pane during the reveal.

#### Scenario: E2 through the glass

- **WHEN** the reviewer approaches the glass in the `ud_window` browser jump
- **THEN** the pass frames the near view, tables lead across the room and Priya alone sits in profile with her left side concealed and the opposite olive bench empty
- **AND** a single lit pendant and bands of simulated city light through the blinds distinguish the booth and its tabletop from the darker dining room
- **AND** after Jay sees Priya and loses sight of her, the lit booth is empty without exposing the transformation or forcing a camera move

#### Scenario: Glance across the table
- **WHEN** Jay inspects the other cushion while Priya is still visible at `ud_window`
- **THEN** Priya stays seated and a visit without seeing her does not consume the sighting

#### Scenario: Inspect the room after the dip

- **WHEN** the reviewer looks away after seeing Priya and returns to the glass in `ud_window` or `ud_quarters_return`, or restores the Commons stairs checkpoint
- **THEN** the booth remains empty, the scene does not repeat and the view stays enclosed from both ends of the landing
