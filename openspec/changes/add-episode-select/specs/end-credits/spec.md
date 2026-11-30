# Spec Delta

## ADDED Requirements

### Requirement: Each episode ends on its own credits
The credits that open at the end of an episode SHALL be that episode's own (content-layout spec: credits authored per
episode). Episode 1's credits SHALL look and sound as they do now.

#### Scenario: Finishing Episode 1
- **WHEN** Episode 1 ends
- **THEN** Episode 1's headline cards, post-credits scene and roll play exactly as before episodes existed

### Requirement: Credits on the title menu cover finished episodes
**Credits** on the title menu SHALL offer the credits of finished episodes only. With one finished episode, or none, it
SHALL play Episode 1's credits directly, as now. With more than one, it SHALL show a list of the finished episodes and
play the chosen one's credits, without its post-credits scene.

#### Scenario: Only Episode 1 exists
- **WHEN** the player chooses Credits on the title menu
- **THEN** Episode 1's credits roll with no list first

#### Scenario: Two finished episodes
- **WHEN** the player has finished Episodes 1 and 2 and chooses Credits
- **THEN** a list offers Episode 1 and Episode 2, and an unfinished Episode 3 is not listed

## MODIFIED Requirements

### Requirement: Escape on the closing credits goes to the main menu
Pressing Escape on the credits that end an episode SHALL end the session and show the main menu, at any point after
they open, including while they are still fading in, while the post-credits scene plays and while the next-episode
choice shows. The game world SHALL NOT be shown again. The episode stays recorded as finished.

#### Scenario: Skipping while they fade in
- **WHEN** the player presses Escape before the end credits are fully opaque
- **THEN** the session is gone and the main menu is shown, with no frame of the game world

#### Scenario: Skipping during the roll
- **WHEN** the player presses Escape during the credit roll after the slice
- **THEN** the main menu is shown

#### Scenario: Skipping during the post-credits scene
- **WHEN** the player presses Escape while the post-credits scene plays
- **THEN** the scene stops with its sound, and the main menu is shown

#### Scenario: Escape on the next-episode choice
- **WHEN** the player presses Escape while Continue and Main menu show
- **THEN** the main menu is shown
