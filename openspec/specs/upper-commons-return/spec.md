# upper-commons-return Specification

## Purpose

Let players recognise the breakfast booth through the blocked Commons Stair and read the two successive doors on their way to Laundry.

## Requirements

### Requirement: The warm landing window identifies the end of the descent

The stair SHALL offer a clear return route from an observation landing where the failed flight and the illuminated interior pane can be seen together. The landing SHALL prevent entry into the well and the Commons.

#### Scenario: E1 at the last safe treads

- **WHEN** the reviewer descends the stair in the `ud_window` browser jump
- **THEN** a locked scissor gate, failed treads and red light below distinguish the unusable flight from the clear path to the deep bolted window
- **AND** amber light through the pane leads the eye past the handrail to the Commons while the approach and return remain clear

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

### Requirement: The two passage thresholds have distinct roles

The route SHALL keep both linked releases accessible on the crew side and give a clear view down the passage to a separate Laundry bulkhead. The open doorways SHALL remain clear of fittings throughout their travel.

#### Scenario: E3 immediately after the joint release

- **WHEN** the reviewer tries either handle with Katie, releases it, retries and opens the entrance in the `ud_release` browser jump
- **THEN** the two working handles flank a clear route from warm residential finishes through steel ribs to blue-lit coveralls and machines beyond the marked Laundry threshold
- **AND** backing away before crossing leaves the far door open while a full crossing separates Jay from Katie and keeps the first door open
