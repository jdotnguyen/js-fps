# Spec Delta

## ADDED Requirements

### Requirement: A tutorial card explains the synthesizer on first use
The first time the player operates a level's synthesizer, once the camera reaches the close-up, a Bio-Synthesizer
spotlight tutorial card SHALL open stating the goal (equalize all three chambers), the pour rule (only into a
neighbouring chamber, until the source empties or the other is full) and the controls, with no move count. It SHALL
follow the tutorial-prompts setting (once under "First time only", always under "Always", never under "Off").

#### Scenario: First operation
- **GIVEN** the tutorial-prompts setting is "First time only" and the card has not been seen
- **WHEN** Josh first presses `E` at the BS-03 and the camera reaches the close-up
- **THEN** the Bio-Synthesizer card opens with the goal, the pour rule and the controls, and closing it leaves him
  operating the machine

#### Scenario: Second operation
- **GIVEN** the card has been seen under "First time only"
- **WHEN** Josh steps back and operates the BS-03 again
- **THEN** no card opens

#### Scenario: Prompts off
- **WHEN** the tutorial-prompts setting is "Off" and Josh operates the BS-03
- **THEN** no card opens
