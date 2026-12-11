# Spec Delta

## MODIFIED Requirements

### Requirement: Priya rises with captured motion
In the slice's ending stinger, Priya's converted body SHALL get up from where she sits with a captured get-up that starts from a sitting position, played near its own speed with dead stops, without convulsion and with at most one lurch, then face the camera. Her rise SHALL NOT step through held poses.

#### Scenario: The stinger rise
- **WHEN** the ending stinger reaches Priya's rise (`?debug&slot=scratch&jump=stinger_priya`)
- **THEN** she gets up in one captured motion over at least 3 s, stopping partway, and then turns her head to face CAM 04

#### Scenario: Clear of the window
- **WHEN** the rise plays from her resting spot against the centre pane
- **THEN** no joint of her body goes nearer the pane than it was in her slump

## ADDED Requirements

### Requirement: The infection can come on gradually in a kill
A kill beat SHALL be able to bring the victim's infection to a stage over an authored time, rising smoothly from the stage she is at. Without a time, the stage SHALL apply at once, as before. A skipped or restored kill SHALL leave her at the final stage.

#### Scenario: Over time
- **WHEN** a beat brings an uninfected victim to stage 3 over 6 s
- **THEN** her stage rises without a jump and reaches 3 after 6 s

#### Scenario: Skipped partway
- **WHEN** the kill is skipped while the infection is still coming on
- **THEN** she is left at stage 3

### Requirement: A kill can keep an infected body calm
A kill style SHALL be able to keep its victim's infected body calm: the crooked posture and slack jaw still show, with no random head jerks, spasms, jaw chatter or restless hands. Every other infected body SHALL move as before, and the calm SHALL end with the kill.

#### Scenario: Calm while the kill plays
- **WHEN** a calm kill holds its victim at stage 3 with no authored movement
- **THEN** her joints stay still in the crooked posture

#### Scenario: Others unchanged
- **WHEN** an infected enemy or a kill without this setting plays
- **THEN** its head jerks and spasms happen as they do today
