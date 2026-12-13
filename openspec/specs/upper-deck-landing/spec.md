# upper-deck-landing Specification

## Purpose

The Upper Deck landing connects Jay and Katie’s return from Operations to the rendezvous before South Line.

## Requirements

### Requirement: The rail walk joins Operations to Lift 01

After Jay restores the lift, Katie SHALL rejoin him through Muster and accompany him along the rail line to Deck 2. A checkpoint on either side of the travel cut SHALL resume with one Katie and the route to the lift available.

#### Scenario: Restoring at the landing

- **WHEN** Jay restores the landing checkpoint
- **THEN** he can call the lift with Katie without repeating the rail walk

#### Scenario: Crossing the station

- **WHEN** the player walks from Operations through the walkway in the browser
- **THEN** the tunnel is visible beside the walk, time passes in a fade, and Jay and Katie reach the landing together

### Requirement: The answer precedes completion

Calling the lift SHALL bring the car down with Giles and Okafor heard over the intercom. The ending SHALL wait for TAG’s answer before handing off once to Episode 4’s own credits, where Nick reviews the seven distress packets.

#### Scenario: Waiting for speech

- **WHEN** the last transmission is still playing
- **THEN** the episode cannot complete until the line has finished

#### Scenario: The landing and the surface

- **WHEN** playing the ud_lift jump through credits
- **THEN** only Jay and Katie are present on the landing, the indicator counts down to Deck 2, TAG refuses evacuation and Nick receives the seven packets
