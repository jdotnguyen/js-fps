## ADDED Requirements

### Requirement: The maimed elite escapes into the vents
After the R10 door slams on the elite's arms and Okafor's line about them, the elite SHALL leave the R09 side of the door and be removed once Jay cannot see it. It SHALL never vanish in his view. A short trail of duct bangs and vent-crawl scrabbling SHALL then be heard moving away from R10 through R09's ceiling ducts. The elite SHALL NOT come back for the rest of the episode, through any save, load or restart.

#### Scenario: It gets away
- **WHEN** the ambush's sever has played and Okafor has spoken
- **THEN** the elite moves off out of Jay's view through the porthole, and within a few seconds bangs and scrabbling in the ducts start near the R09–R10 door and fade off toward the far end of R09

#### Scenario: Never seen to vanish
- **WHEN** Jay watches the porthole after the sever
- **THEN** the elite is not removed while he can see it

#### Scenario: Gone for good
- **WHEN** the ambush has finished
- **THEN** the elite is no longer in the level, and nothing of it is drawn, heard or hit-tested in R09 or R10

#### Scenario: Loads and restarts
- **WHEN** a save or checkpoint from the valve onward is loaded, `cp_valve` and `cp_r11_powered` included
- **THEN** the elite is in the level only while the ambush plays and is removed again at its end. If the ambush does not play, the elite is absent from the start
