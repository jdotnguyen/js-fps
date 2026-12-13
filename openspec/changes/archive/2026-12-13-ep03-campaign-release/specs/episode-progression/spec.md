

## MODIFIED Requirements

### Requirement: Surface Relay is playable from New Game and Continue

Episode 3, Surface Relay, SHALL be playable on a fresh profile. New Game SHALL play the Meridian call and Main Stairwell cinematic before handing control to Dr. Okafor with Giles on Deck 1. Continue from Episode 2 SHALL enter the same investigation directly. Both routes SHALL save the initial investigation, show the episode title once over live play, and allow progression through The Conservatory, Signals Exchange and the skybridge to the Surface Relay ending.

#### Scenario: Starting or skipping the opening

- **WHEN** the player chooses Episode 3, a slot and a difficulty in New Game at `?slot=scratch`
- **THEN** the call leads into Main Stairwell, skipping the call leaves the cinematic available, and finishing or skipping the cinematic leads to the lift inspection
- **AND** the player sees EPISODE 3 and SURFACE RELAY once while free to move, with the episode's stock equipment carried and Okafor unarmed

#### Scenario: Continuing into the inspection

- **WHEN** the player continues after the Episode 2 roll or resumes its end save
- **THEN** the call and cinematic are omitted, the slot, difficulty, health, equipment and items carry over, and Episode 2 story flags are cleared
- **AND** the first live inspection saves `cp_stairwell_start` in that slot before the player has to secure the door

#### Scenario: Restarting before the door is secured

- **WHEN** the player restarts or loads that first checkpoint after the card has played
- **THEN** the lift inspection is active in Episode 3 and neither opening scene nor the title card plays again

#### Scenario: Completing Surface Relay

- **WHEN** the distress packets have been sent and the closing conversation ends, as in `?debug&slot=scratch&level=stairwell&jump=relay_post_flood`
- **THEN** the profile marks Episode 3 complete and the slot records Episode 4 as next before the ambient credits begin
- **AND** the game releases the session under the credits, closing them early preserves progress, and the ambience fades as the title music returns
