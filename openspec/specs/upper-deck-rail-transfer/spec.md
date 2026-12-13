# upper-deck-rail-transfer Specification

## Purpose

Connect the restored lift power in Operations to Jay and Katie's ride from the Deck 02 north landing, keeping the rail journey playable and the rescue audible.

## Requirements

### Requirement: The bridge and landing share a view of the railway

Jay SHALL have a clear route from Operations along the glazed footbridge to the lift call panel. Both spaces SHALL show the same enclosed rail line, with the sealed pair of doors and mechanical deck indicator as the focus at the landing.

#### Scenario: The long view

- **WHEN** walking and looking sideways in the browser from `ud_rail` before and after the travel fade
- **THEN** the track runs below the glass beneath receding trusses, past lit service decks and distant station lights, with a continuous handrail and guide stripe leading toward the landing

#### Scenario: The end of the walk

- **WHEN** entering the hall and looking back from the call button in the browser from `ud_lift`
- **THEN** the wide landing shows the rail bore through side glazing, a clear path between the doorway and the button, and legible Lift 01 and Deck 02 North signs

### Requirement: The contact is repaired during free movement

The powered return to 09 SHALL be visible along the walk. Jay and Katie SHALL finish the existing Commons exchange before the intercom contact repair plays. The repair SHALL leave Jay free to move and look around.

#### Scenario: The return to Nine

- **WHEN** playing from `ud_lock` through the duty desk and along the railway in the browser
- **THEN** Katie rejoins Jay, a powered indicator shows the car returning to 09, and the complete exchange beginning “She saved me a seat” precedes the existing fault, hold, tool and clearance lines
- **AND** only Jay and Katie travel in person and the other speakers remain remote

#### Scenario: Early call

- **WHEN** Jay calls the lift before the repair speech has finished
- **THEN** the call registers once, movement remains available and the descent waits for clearance and Jay's presence on the landing
- **AND** returning to the panel after clearance requires no second press

### Requirement: The final hold covers the descent and transmission

A cleared call with Jay at the landing SHALL start the descent from 09 to 02 without replaying the repair. Only the descent and concluding conversation through TAG's answer and fade SHALL take control at the landing. The lift SHALL stay closed through the single handoff to credits.

#### Scenario: The short ending

- **WHEN** calling from the `ud_lift` browser jump
- **THEN** the indicator descends from 09 to 02, Katie asks how many are coming down, the reply confirms both, and the surface exchange plays with no visible occupants

#### Scenario: Delayed answer

- **WHEN** a long final transmission is still playing
- **THEN** the episode stays active until it finishes and hands off exactly once after the fade

### Requirement: Rail progress survives a restart

Restoring a rail or landing save SHALL recover a playable route with one Katie and the appropriate lift state. Completed exchanges SHALL stay complete. An interrupted exchange MAY restart from its beginning. Abandoning a run SHALL release its controls, speech, interaction and camera effects without triggering a later handoff.

#### Scenario: Interrupted walk

- **WHEN** a player restores before clearance on either side of the travel cut
- **THEN** unfinished dialogue can finish once, the crossing only occurs if still needed and the player can reach and call the lift

#### Scenario: Landing checkpoint or prior landing save

- **WHEN** the landing checkpoint or a legacy landing save is loaded
- **THEN** the sealed car is ready at 09, the button works immediately and the walk and repair do not replay

#### Scenario: Restart during a pending call or fade

- **WHEN** the ending is torn down before completion and a new run starts
- **THEN** no previous callback can move the player, change the new run's progress, retain a control lock or complete the episode
