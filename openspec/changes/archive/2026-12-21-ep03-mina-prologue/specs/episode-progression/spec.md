## MODIFIED Requirements

### Requirement: Surface Relay is playable from New Game and Continue

Episode 3, Surface Relay, SHALL be playable on a fresh profile. New Game SHALL start Mina after Meridian. Continue from Episode 2 SHALL start Mina without Meridian. Both routes SHALL pass through Main Stairwell to Dr. Okafor with Giles on Deck 1, save the initial investigation, show the title once over live play and allow progression through the Conservatory, Signals and Skybridge to the Surface Relay ending.

#### Scenario: Starting or skipping the opening

- **WHEN** the player chooses Episode 3, a slot and a difficulty in New Game at `?slot=scratch` (browser check)
- **THEN** finishing or skipping Meridian leads to playable Mina at reception, with no opening film or title over her morning
- **AND** after the crossing, finishing or skipping Main Stairwell leads to the lift inspection with Okafor unarmed, stock equipment carried and EPISODE 3 and SURFACE RELAY shown once over free movement

#### Scenario: Continuing into the inspection

- **WHEN** the player continues after the Episode 2 roll or resumes its end save
- **THEN** Mina starts at reception without the cold open, the slot, difficulty, health, equipment and items carry over, and Episode 2 story flags are cleared
- **AND** Mina has no usable weapons, her temporary belongings stay behind and the first live inspection after the film saves `cp_stairwell_start` in that slot before the player has to secure the door

#### Scenario: Restarting before the door is secured

- **WHEN** the player restarts or loads that first checkpoint after the card has played
- **THEN** the lift inspection is active in Episode 3 and neither the morning, film, cold open nor the title card plays again

#### Scenario: Completing Surface Relay

- **WHEN** the distress packets have been sent and the closing conversation ends, as in `?debug&slot=scratch&level=stairwell&jump=relay_post_flood`
- **THEN** the profile marks Episode 3 complete and the slot records Episode 4 as next before the ambient credits begin
- **AND** the game releases the session under the credits, closing them early preserves progress, and the ambience fades as the title music returns

## ADDED Requirements

### Requirement: Surface Relay restores the saved visit

Both visits SHALL belong to Episode 3 in full and scoped builds. Loads and direct starts SHALL resolve the requested level independently of the default episode start. The change of viewpoint SHALL preserve the playthrough without ending an episode or unlocking another.

#### Scenario: Existing stairwell save

- **WHEN** the player loads a pre-prologue Episode 3 checkpoint or manual save
- **THEN** the saved Tomas location, objective, inventory and title state resume without the new morning or any opening playback

#### Scenario: Continue during the prologue

- **WHEN** a slot has already begun Mina’s morning and the player continues or restarts
- **THEN** Mina resumes at the appropriate point with carried equipment protected and the film remains available when she reaches the end

#### Scenario: Developer entry and recovery

- **WHEN** a direct URL selects either level or a transition is interrupted before Tomas’s level is ready
- **THEN** direct entry honours the requested level without an automatic cinematic, and an interrupted normal transition leaves a valid save from which play can proceed
