# Spec Delta

## ADDED Requirements

### Requirement: One Cup stays at the kitchen counter

Jay and Priya SHALL remain at the kitchen counter through the coffee offer and lunch exchange. Priya SHALL deliver the existing window-seat reply to Jay without indicating the booth. The view SHALL follow the conversation without redirecting Jay towards the booth.

#### Scenario: Okafor answers Priya

- **WHEN** watching the unskipped slice01 New Game One Cup browser check from “That’s my line” through “I know. I’ve been practising.”
- **THEN** the view returns to Priya where she was at the counter, with no jump in position or walk into the aisle
- **AND** Jay stays in place while Priya turns to him and offers the cup within reach

#### Scenario: Accept or wait in One Cup

- **WHEN** watching the unskipped slice01 opening in the One Cup browser check, first taking the mug immediately and then letting the six-second offer expire
- **THEN** the mug transfers once in either run and Priya stays beside Jay with her free arm relaxed
- **AND** she answers “Window seat. Don’t be late.” without pointing, then walks towards the gallery and leaves view

#### Scenario: Skip the offer

- **WHEN** the opening is skipped during the offer or the resulting Commons checkpoint is loaded
- **THEN** Jay has the mug at the kitchen counter, Priya has left, the breakfast state is active and the briefing remains available without replaying the offer

### Requirement: Two Places follows the completed rounds

Episode 1 SHALL progressively empty the Commons as distinct errands finish, independent of their order, elapsed time and how often Jay returns. The booth SHALL remain unoccupied. The final state SHALL allow an uninterrupted walk to the gallery from any of the three wings.

#### Scenario: Watch breakfast thin out

- **WHEN** walking back through R02 after each errand in the Two Places browser check from slice01 New Game
- **THEN** the first return has fewer diners, the television on and the existing researcher crossing available once
- **AND** the second leaves more abandoned meals and fewer occupied tables, with the two speaking pairs still present
- **AND** only after the third do the remaining diners and cook leave, with two officers heading out in the distance on the first live return

#### Scenario: Recognise the seat

- **WHEN** looking towards the window from the dining aisle during Two Places on the final walk or using the slice01 drop browser jump
- **THEN** the skyline, pendant and slatted light frame the same empty booth, now set with two opposed plates, folded napkins and two mugs against the dimmer dining room
- **AND** the other tables retain interrupted breakfasts, and Jay can go straight to the raised blinds without watching the officers or approaching the booth

#### Scenario: Reload the last visit

- **WHEN** Jay loads after all three errands or re-enters after seeing the officers leave
- **THEN** the empty room and two settings persist without replaying departures or the breakfast routines
- **AND** the gallery approach, seal and drop retain their existing triggers

## MODIFIED Requirements

### Requirement: The Commons after the intro
After the intro, no NPC in the Commons SHALL stand or rest within 1.2 m in front of any of its doors. At the first change and through the second round, Bram SHALL keep his counter routine. On the third completion he SHALL leave the kitchen vacant. Loading a save SHALL place Priya and Bram where the story has left them, never at a doorway.

#### Scenario: No one in a doorway
- **WHEN** the level loads
- **THEN** no anchor that an NPC rests at in the Commons lies within 1.2 m in front of `D_R01_R02`, `D_R02_R03`, `D_R02_R12a`, `D_R02_R13a` or `D_R02_R14a`

#### Scenario: Bram at his station
- **WHEN** the rounds change the Commons (the TV comes on)
- **THEN** Bram stands at his station behind the counter, facing into the room
- **AND** nothing blocks the door to the Wet Vestibule

#### Scenario: The squad waits in the gallery
- **WHEN** the intro ends and Okafor has said the briefing is in the gallery
- **THEN** Giles and Okafor head straight to their briefing spots in the Observation Gallery and wait there for Jay
- **AND** if Giles comes back to call Jay, he stands beside the gallery door, not in it

#### Scenario: Load after the intro
- **WHEN** a save taken after the intro but before the final round completes is loaded
- **THEN** Priya is not in the Commons, the Wet Vestibule or any doorway
- **AND** Bram is at his station

#### Scenario: Return to an empty kitchen

- **WHEN** a save after all three rounds is loaded
- **THEN** Bram is offstage, Priya remains at her story position and all five approaches remain clear
