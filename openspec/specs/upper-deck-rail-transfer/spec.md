# upper-deck-rail-transfer Specification

## Purpose

Connect the restored lift power in Operations to Jay and Katie's ride from the Deck 02 north landing, keeping the rail journey playable and the rescue audible.

## Requirements

### Requirement: The bridge and landing share a view of the railway

Jay SHALL have one continuous walk from Operations along the glazed footbridge to the lift call panel without a travel fade, repositioning or loss of control. Both spaces SHALL show the same enclosed rail line, with sealed doors and the mechanical deck indicator as the focus at the landing.

#### Scenario: The long view
- **WHEN** walking, running and looking sideways from `ud_rail` in the browser
- **THEN** the track runs below recognizable glass beneath receding trusses, past legible service decks and distant lights, without repeated diagonal braces across the opposite platforms
- **AND** the handrail, distance signs and stable blue and yellow floor markings guide the player to the landing under full and emergency power

#### Scenario: The end of the walk
- **WHEN** entering the hall and looking back from the call button at `ud_lift` in the browser
- **THEN** the side glazing shows the same railway and a detailed walkway with depth, without flat amber rectangles, overlapping scenery or clipping through the room
- **AND** the route to the button and the Lift 01 and Deck 02 North signs remain clear

### Requirement: The contact is repaired during free movement

The powered return to 09 SHALL be visible along the walk. Jay and Katie SHALL finish the Commons exchange and have a quiet interval before the intercom contact repair. The repair SHALL leave Jay free to move and look around.

#### Scenario: The return to Nine
- **WHEN** playing from `ud_lock` through the duty desk and along the railway in the browser
- **THEN** Katie rejoins in person and stays within conversational reach when Jay walks, pauses or turns back, and the indicator shows the car returning to 09
- **AND** “She saved me a seat” leads through the lunch promise, Katie moving seats and Jay’s “I was late” before the open intercom reveals the damaged contact, Okafor’s offer to stay, Giles’s taped multitool and their clearance
- **AND** only Jay and Katie travel in person and the other speakers remain remote

#### Scenario: Early call
- **WHEN** Jay calls the lift before the repair speech has finished
- **THEN** the call registers once, movement remains available and the descent waits for clearance and Jay's presence on the landing
- **AND** returning to the panel after clearance requires no second press

### Requirement: The final hold covers the descent and transmission

A cleared call with Jay at the landing SHALL start the descent from 09 to 02 without replaying the repair. Jay SHALL remain free to move and look through the final exchange. The lift SHALL stay closed until the single final fade to credits after the response and reactions.

#### Scenario: The short ending
- **WHEN** calling from the `ud_lift` browser jump
- **THEN** the indicator descends from 09 to 02 with audible machinery, Katie checks that both are riding, Okafor answers with relief and Jay greets him over the grille
- **AND** the surface exchange follows without visible occupants

#### Scenario: Delayed answer
- **WHEN** a long final transmission is still playing
- **THEN** the episode stays active until it and the survivors’ reactions finish and hands off exactly once after the fade

### Requirement: Rail progress survives a restart

Restoring a rail or landing save SHALL recover a playable route with one Katie and the appropriate lift and power state. Completed exchanges SHALL stay complete. An interrupted exchange MAY restart from its beginning. Abandoning a run SHALL release its controls, speech, interaction and camera effects without triggering a later handoff.

#### Scenario: Interrupted walk
- **WHEN** restoring before clearance on the continuous walk or from a legacy save on either side of the old travel cut
- **THEN** Jay resumes on a valid stretch with a route to the panel, unfinished dialogue can finish once and no travel fade or reset of position occurs during play

#### Scenario: Landing checkpoint or prior landing save
- **WHEN** the landing checkpoint or a legacy landing save is loaded
- **THEN** the sealed car is ready at 09, the button works immediately and the walk and repair do not replay

#### Scenario: Restart during a pending call or fade
- **WHEN** the ending is torn down before completion and a new run starts
- **THEN** no previous callback can move the player, change the new run's progress, retain a control lock or complete the episode
