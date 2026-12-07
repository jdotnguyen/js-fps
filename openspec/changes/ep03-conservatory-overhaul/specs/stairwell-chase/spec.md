# Spec Delta

## MODIFIED Requirements

### Requirement: Vertical stairwell chase and Deck 8 open-grate collapse
Play SHALL hand off from `main_stairwell` with the player as Dr. Tomas Okafor and August Giles as AI squadmate. After a
Deck 1–2 false-relief door hold and a mid-climb skip to Deck 4 (`cp_stairwell_climb`), the Stalker SHALL breach below
and chase them up the grating with a `BodyPusher` capsule until its lunge onto Flight 8B collapses the grate span and
plunges it back into the dark shaft.

#### Scenario: Chase climax collapses the top flight
- **WHEN** Okafor and Giles sprint onto the Deck 9 landing ahead of the Stalker
- **THEN** the Stalker lunges onto Flight 8B, the grated flight shears away beneath it, the Stalker drops into the pitch-black shaft below, and reloading a post-collapse checkpoint preserves the collapsed flight and dark lower decks

#### Scenario: Reduced flashing compliance during blackout cascade
- **WHEN** `reducedFlashing` is enabled during the floor-by-floor blackout
- **THEN** each killed deck's lights ramp smoothly off without rapid strobing (never exceeding 3 brightness changes per second)

#### Scenario: The player sees the collapse
- **WHEN** Flight 8B shears loose
- **THEN** the player's view is turned toward the flight for the fall and handed back afterwards, the falling span and the Stalker are lit by sparks against the dark shaft, and a moment of near-silence follows before Giles speaks (browser check: `?jump=stairwell_climb`, climbing to Deck 9)

## ADDED Requirements

### Requirement: The top of the stairwell has its own jump
A debug jump `stairwell_top` SHALL land the player on the Deck 9 landing in the post-collapse state, with Flight 8B
gone, the lower decks dark and the vestibule door ahead.

#### Scenario: Jumping to the top
- **WHEN** the game is opened with `?level=stairwell&debug&jump=stairwell_top`
- **THEN** the player stands on the Deck 9 landing at `cp_stairwell_top`, the chase is in `collapsed`, and the vestibule door is reachable
