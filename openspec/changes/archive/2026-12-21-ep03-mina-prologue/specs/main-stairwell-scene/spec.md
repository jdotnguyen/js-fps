## MODIFIED Requirements

### Requirement: It is Episode 3's opening cinematic

Episode 3 SHALL name `main_stairwell` as the opening film of Tomas’s act. It SHALL follow Mina’s acknowledgement on both campaign paths, run about 30–35 seconds from first picture to cut and fade into the lift investigation. It SHALL use the shared opening film’s playback safeguards without starting automatically after Meridian.

#### Scenario: Episode 3 new game

- **WHEN** Episode 3’s cold open ends on New Game in the scratch title browser check
- **THEN** Mina’s visit comes first, and Main Stairwell plays after the door cut and hands control to Okafor in the quiet lobby with the surveillance desk ready

#### Scenario: Continue into the crossing

- **WHEN** the player enters from Episode 2 or resumes a prologue save and acknowledges Hale in the `mina_bridge` browser check
- **THEN** the door sound leads into the original R16a exchange once and playback preserves the handheld radio, caption settings, reduced effects and cut to the powered desk
- **AND** arriving directly in a saved investigation never initiates that exchange

#### Scenario: Handoff and cancellation

- **WHEN** the target level is loading, the film is playing or a skip, playback failure or abandoned transition occurs
- **THEN** no gameplay simulation, sounds or controls run under the film, previous held input cannot skip it, and film-only resources and pending callbacks are released on exit
- **AND** finishing, deliberately skipping or losing the film after the level is ready releases the same investigation without a consumed threat beat or duplicate title
