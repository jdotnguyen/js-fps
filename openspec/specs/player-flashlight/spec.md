# player-flashlight Specification

## Purpose

Defines the flashlight beam the player carries in first person: where it leaves from whatever weapon is drawn, how it follows the view, and the lens pattern it casts. There is no flashlight model on screen.

## Requirements

### Requirement: The beam has a lens pattern
The flashlight beam SHALL project a subtle lens pattern: a brighter hot spot, a faint ring towards the edge, and slight uneven smudging. The pattern SHALL stay faint enough that the lit spot still reads as one even pool of light, and it SHALL appear on every tier.

#### Scenario: Beam on a flat wall
- **WHEN** the flashlight is on and the player faces a flat wall 2 m away
- **THEN** the lit spot is brightest near its centre, shows a faint ring near its edge, and has no hard-edged shapes inside it

#### Scenario: Low tier
- **WHEN** quality is Low and the flashlight is on
- **THEN** the beam shows the same lens pattern as on High

### Requirement: The beam leaves the chest whatever is drawn
The flashlight SHALL be only a beam: no flashlight model SHALL be on screen. The beam SHALL come from a point low and to the left of the camera, as if carried at the chest, with the pistol drawn, the shotgun drawn or no weapon out, and switching weapons SHALL NOT change it.

#### Scenario: Pistol, shotgun and no weapon
- **WHEN** the flashlight is on and the player draws the pistol, then the shotgun, then holsters
- **THEN** the beam stays on and leaves the same chest-left point each time, and no flashlight model is ever on screen

#### Scenario: Switching on and off
- **WHEN** the player presses the flashlight key
- **THEN** the beam fades in over under 0.3 s, and pressing it again fades it out, with nothing rising or lowering on screen

### Requirement: The beam follows the view with no delay
The beam direction SHALL equal the camera's look direction on every frame. It SHALL NOT trail, overshoot or ease behind the view while the player turns, looks up or down, or lands from a jump.

#### Scenario: Fast turn
- **WHEN** the flashlight is on and the player turns 90° in a quarter of a second
- **THEN** on every frame of the turn the beam's direction equals the camera's look direction

#### Scenario: Stopping a turn
- **WHEN** the player stops turning
- **THEN** the beam stops on that frame and does not drift on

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
