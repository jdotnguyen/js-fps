# Spec Delta

## MODIFIED Requirements

### Requirement: Weapon sounds follow the animation
Weapon handling sounds (magazine out and in, slide, pump, a shotgun shell going in) SHALL be triggered by cue points in the weapon animation, not by timers, so sound and motion stay in sync at any frame rate.

#### Scenario: Shotgun shells
- **WHEN** Jay reloads the shotgun from partial or empty
- **THEN** each shell's sound lands as the hand pushes that shell into the tube

#### Scenario: Drawing, shooting and finishing a reload
- **WHEN** Jay draws the shotgun, fires once and completes a reload
- **THEN** each visible pump motion has its own synchronized sound and the shot, shell insertion and dry fire retain their existing samples and mix

### Requirement: Spent casings land after the gun ejects them
Each pistol shot SHALL eject a spent brass casing, and each shotgun shot SHALL eject a spent hull as the pump moves back after firing. The casing SHALL be heard landing 0.35 s to 0.7 s after it leaves the gun, from a point on the floor 0.4 m to 1.5 m to the shooter's right. A dry fire SHALL eject nothing. Inserting shells during a reload SHALL eject nothing.

#### Scenario: Pistol shot
- **WHEN** Jay fires the pistol once while standing on a concrete floor
- **THEN** a single brass casing is heard landing to his right about half a second after the shot

#### Scenario: Shotgun hull as the bolt cycles
- **WHEN** Jay fires the shotgun
- **THEN** the hull leaves the port as the pump moves back and is heard landing after that, not at the moment of the shot

#### Scenario: Dry fire
- **WHEN** Jay pulls the trigger on an empty pistol
- **THEN** no casing sound plays

#### Scenario: Handling without firing
- **WHEN** Jay draws the shotgun or finishes a reload without a spent hull
- **THEN** the pump is audible and no hull lands
