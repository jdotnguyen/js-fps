# Spec Delta

## MODIFIED Requirements

### Requirement: The weapon models are credited and commercially usable
The first-person pistol SHALL be "AnimatedPistol" by JUST (sketchfab.com/teenjust500), the first-person shotgun "Animated Shotgun" by JUST, and the first-person rifle "SCAR" by JUST, all used under CC BY 4.0. Each SHALL be credited in the game's credits with author, link and licence. The game SHALL NOT ship a first-person weapon model under a non-commercial licence.

#### Scenario: Credits list both models
- **WHEN** the player opens the credits
- **THEN** the pistol, shotgun and rifle are listed with "JUST", each with the model page and "CC BY 4.0"

#### Scenario: No non-commercial weapon models
- **WHEN** the shipped weapon assets are checked against `CREDITS.md`
- **THEN** none of the first-person weapon models is listed as CC BY-NC

### Requirement: The shotgun on the armory rack is the gun Jay carries
The shotgun pickup in the `R07a` armory SHALL show the same pump shotgun as the guns racked beside it, standing in one of the rack's slots like them. It SHALL fall back to a simple stand-in only while that model is not loaded.

#### Scenario: Walking into the armory
- **WHEN** the player looks at the armory rack before taking the shotgun
- **THEN** the gun to take stands in the rack's end slot, the same model, height and facing as the four beside it, and glows while the armory objective is open

#### Scenario: Taking it
- **WHEN** the player walks up to it
- **THEN** the gun leaves the rack and Jay carries the shotgun, the other four staying where they are

### Requirement: Fixed foreground focus during shotgun ADS
Aiming down the shotgun sights SHALL soften the nearby hands, receiver and ghost ring into a soft halo, sharpen along the barrel, and gradually soften the peripheral scenery toward the sides. The front post, the crosshair, the world seen through the ring and a broad central area of the world SHALL stay sharp. Softness SHALL follow the raise and lower transition, and stay steady at full aim through strafing and shots.

#### Scenario: Raise and lower the shotgun
- **WHEN** the player raises the shotgun into ADS and releases aim halfway through the transition
- **THEN** softness builds with the raise, reverses smoothly and reaches zero in hipfire

#### Scenario: Ghost ring halo
- **WHEN** the player holds shotgun ADS facing a lit doorway
- **THEN** the ghost ring reads as a soft halo around a sharp front post and a sharp view through the ring, with no dark or bright fringe along the ring's inner edge

#### Scenario: Fire twice while aimed
- **WHEN** the player holds shotgun ADS and fires two shots
- **THEN** the front post remains readable through the recoil and the pump motion, and the softness does not flicker or drop out

#### Scenario: Reload while aimed
- **WHEN** the player reloads the shotgun while holding aim
- **THEN** softness follows the visible aim pose and fades as the weapon leaves the sight line

## REMOVED Requirements

### Requirement: The shotgun fires semi-automatically and reloads shell by shell
**Reason**: Jay carries the previous pump model again.
**Migration**: Existing shotgun ownership, six-round capacity, ammunition, damage and unlocks carry over. Retain the Benelli models and build tools for future use.

## ADDED Requirements

### Requirement: The shotgun fires, pumps and reloads shell by shell
Drawing SHALL play the pump draw animation. Shots SHALL be spaced at least 0.85 seconds apart. Firing the shotgun SHALL play one animation that includes the pump, and the spent hull SHALL leave on the pump motion, not on the shot. Reloading SHALL play an opening motion, then one loading motion per shell with the shell added on each, then a closing motion that racks the pump. Firing SHALL interrupt a reload at once when at least one shell is loaded, and the shells already loaded SHALL stay.

#### Scenario: Firing
- **WHEN** the player fires the shotgun
- **THEN** the recoil and the pump rack play as one motion and the hull is ejected as the pump moves

#### Scenario: Loading three shells
- **WHEN** the player reloads the shotgun with three shells missing and does not interrupt
- **THEN** the opening motion plays, three shells go in one at a time, the pump is racked, and the shotgun is full

#### Scenario: Firing mid-reload
- **WHEN** the shotgun has one or more shells loaded and the player fires while it is reloading
- **THEN** the reload ends at once, the shot is fired, and the shells already loaded stay in the gun

#### Scenario: Firing mid-reload with an empty gun
- **WHEN** the shotgun is empty and the player fires before the first shell is in
- **THEN** the reload continues and no shot is fired

#### Scenario: Repeated fire
- **WHEN** a second shot is requested before the pump returns
- **THEN** the request consumes no shell and plays no second blast

#### Scenario: Empty start with limited reserve
- **WHEN** Jay reloads an empty shotgun with two shells left in reserve
- **THEN** two shells load and the closing animation plays once
