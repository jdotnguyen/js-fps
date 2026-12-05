# Spec Delta

## MODIFIED Requirements

### Requirement: The scene plays only in the credits after the slice
The scene SHALL play once, between the last JUSTIN NGUYEN headline card and the scrolling credits, in the credits that
open when the slice (Episode 1) ends. Credits opened from the title menu SHALL NOT play it. The credits at the end of any
other episode SHALL NOT play it.

#### Scenario: Finishing the slice
- **WHEN** the slice ends and its credits show the four JUSTIN NGUYEN cards
- **THEN** the scene plays after the last card fades out, and the scrolling credits start after it

#### Scenario: Credits from the title menu
- **WHEN** the player opens Credits from the title menu
- **THEN** the headline cards lead straight into the scrolling credits with no scene

#### Scenario: Finishing Episode 2
- **WHEN** Episode 2 ends and its credits play
- **THEN** the Topside call does not play and none of its assets are loaded
