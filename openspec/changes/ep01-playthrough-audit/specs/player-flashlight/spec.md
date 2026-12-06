## ADDED Requirements

### Requirement: The beam dims on close surfaces
The flashlight SHALL measure how far away the surface at the centre of its beam is, a few times a second. While that surface, a wall, a door or a person included, is closer than a reference distance, the beam SHALL dim so the light falling on it is no brighter than it would be at that distance. Beyond that distance the beam SHALL be at full strength. The change SHALL be smoothed so the beam never visibly pops, and the beam's colour SHALL stay the same.

#### Scenario: Shining on a squadmate up close
- **WHEN** the flashlight is on and the player stands about 0.7 m from Okafor and aims at his chest (playtest jump `r08_attack` or `r11`)
- **THEN** his clothing and skin keep their texture and colour, with no patch clipped to flat white

#### Scenario: Far surfaces are unchanged
- **WHEN** the centre of the beam lands on a surface farther away than the reference distance
- **THEN** the beam is at its full intensity

#### Scenario: Near light is capped
- **WHEN** the dimming is evaluated for any distance from 0.5 m out to the beam's range
- **THEN** the light it puts on the surface at the beam's centre is no greater than an undimmed beam puts on a surface at the reference distance, and the dimming never rises as the surface comes closer

#### Scenario: Sweeping past a doorframe
- **WHEN** the player sweeps the beam quickly from a far wall past a near doorframe and back
- **THEN** the beam's brightness eases down and back up with no single-frame jump

### Requirement: The switch clicks on and off
Switching the flashlight on SHALL play a recorded "on" click, and switching it off SHALL play a different recorded "off" click. Both SHALL sound like a rubberised push-button pressed in the hand. Until the recordings have loaded, the synthesized click SHALL play in their place.

#### Scenario: On and off
- **WHEN** the player presses the flashlight key twice
- **THEN** the first press plays the on click and the second plays the off click, and the two are audibly different

#### Scenario: Before the recordings load
- **WHEN** the flashlight is switched before its recordings have decoded
- **THEN** the synthesized click plays, so the switch is never silent
