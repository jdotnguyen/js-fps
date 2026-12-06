## MODIFIED Requirements

### Requirement: A conversation keeps its own order
Lines on one channel SHALL play one after another in the order the sequence says them, with the natural pause between consecutive lines that voice-playback defines. A line written to play over its own conversation, such as a PA notice the squad talks over, SHALL still play beside it.

#### Scenario: Back-and-forth in one scene
- **WHEN** a scene says Sung, Jay, then Sung
- **THEN** the three lines play in that order with a brief pause between them and never overlap

#### Scenario: PA over the banter
- **WHEN** the gallery lockdown PA plays during the drop while the squad are talking
- **THEN** it starts at once over their lines, as before
