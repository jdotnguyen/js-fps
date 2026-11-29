# Spec Delta

## ADDED Requirements

### Requirement: Opening credits
On a new game, the intro SHALL show the headline credits one at a time, each fading in, holding and fading out, with no
two on screen together. The THALASSA logo SHALL show centred over the dock shot. The rest SHALL show in the lower left,
clear of the subtitles, spaced across the arrivals and the walk. The last SHALL show during the Commons entrance pan.
Skipping the intro SHALL remove any card on screen.

#### Scenario: Spaced across the intro
- **WHEN** the intro plays through
- **THEN** the logo shows during the dock shot, the director, story and engine credits show at the airlock opening for Ruiz, the airlock cycling for the squad and Jay leaving the booth, and the music credit shows during the Commons pan

#### Scenario: Never over a subtitle
- **WHEN** a credit card and a subtitle are on screen together
- **THEN** they do not overlap

#### Scenario: Skipping
- **WHEN** the player skips the intro while a credit card shows
- **THEN** the card is gone at once, and no later card shows

## MODIFIED Requirements

### Requirement: Intro plays once on a new game
Starting a new game on a level that has the intro SHALL play `intro_shift_change` before giving the player control. When the new game is started from the title menu, the intro SHALL start when the cold open hands off. Loading a save, restarting after death, or starting a level without the intro SHALL NOT play it.

#### Scenario: New game
- **WHEN** the player starts a new game on slice01 at any difficulty
- **THEN** the intro plays from the start, after the cold open

#### Scenario: Load or restart
- **WHEN** the player loads a save or restarts after death
- **THEN** the intro does not play

#### Scenario: Level without the intro
- **WHEN** a new game starts on a level that has no `post_front` anchor
- **THEN** play starts directly with the player in control

### Requirement: Kitchen scene
In the kitchen, Bram greets the squad and serves them, then Priya comes in, sends Okafor to sit and teases Giles before she offers Jay a coffee. The squad wait at the counter until Jay walks into the Commons, and Bram's greeting starts then. As Jay comes through the Commons door, the view SHALL stop facing along the route, ease to the left side of the room, pan steadily from left to right across the crew at their tables, then turn back to the left to Bram, in about 5 s. The view SHALL NOT carry on round to the right to reach Bram. Bram's greeting SHALL start once the view is on him. From then on the view SHALL follow each speaker in turn, Priya included, as speaker shots. The TAG FM radio SHALL start when Jay reaches the kitchen.

#### Scenario: Walking in
- **WHEN** Jay comes through the Commons door
- **THEN** the view pans from the left side of the room to the right across the crew, then turns back to the left to Bram
- **AND** a line that starts during the pan does not turn the view away from it

#### Scenario: No full turn to Bram
- **WHEN** the pan has reached the right side of the room, at any point on Jay's walk to `kitchen_stand`
- **THEN** the view turns left to Bram and never turns right past the pan's right end

#### Scenario: Bram greets once he is in view
- **WHEN** the squad reach the counter before Jay is in the Commons
- **THEN** Bram's greeting waits until Jay has walked in and the view has landed on Bram

#### Scenario: From the coffee to Priya
- **WHEN** Giles has his mug
- **THEN** Priya comes in next, with no talk of the kettle or the eggs between

#### Scenario: Priya walks in
- **WHEN** Priya enters the kitchen
- **THEN** the view turns to her, and then follows whoever speaks

#### Scenario: Priya turns to Jay
- **WHEN** Giles has answered Priya about his coffee count
- **THEN** Priya moves to offer Jay a mug, with no other exchange between

#### Scenario: Radio
- **WHEN** Jay arrives at `kitchen_stand`
- **THEN** the TAG FM radio starts playing in the Commons
