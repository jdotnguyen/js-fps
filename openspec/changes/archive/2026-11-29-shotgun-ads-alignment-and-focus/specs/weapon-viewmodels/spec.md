# Spec Delta

## ADDED Requirements

### Requirement: Aimed sights sit on the crosshair
At full aim with either weapon, at rest, the weapon's rear and front sights SHALL both appear at the centre of the view, where the crosshair is, at every supported aspect ratio and field of view. For the shotgun, the front post SHALL sit inside the ghost ring.

#### Scenario: Aim the shotgun
- **WHEN** the player aims the shotgun fully and stands still
- **THEN** the front post sits inside the ghost ring with both centred on the crosshair, not below it or to one side

#### Scenario: Aim the pistol
- **WHEN** the player aims the pistol fully and stands still
- **THEN** the rear notch and front sight line up on the crosshair

#### Scenario: Aspect and field of view
- **WHEN** the player aims either weapon in a 16:9, 4:3 or 21:9 window with the field of view slider at 70 or 95
- **THEN** the sights stay centred on the crosshair

### Requirement: Fixed foreground focus during shotgun ADS
Aiming down the shotgun sights SHALL soften the nearby hands, receiver and ghost ring into a soft halo, sharpen along the barrel, and gradually soften the peripheral scenery toward the sides. The front post, the crosshair, the world seen through the ring and a broad central area of the world SHALL stay sharp. Softness SHALL follow the raise and lower transition, and stay steady at full aim through strafing, shots and the pump.

#### Scenario: Raise and lower the shotgun
- **WHEN** the player raises the shotgun into ADS and releases aim halfway through the transition
- **THEN** softness builds with the raise, reverses smoothly and reaches zero in hipfire

#### Scenario: Ghost ring halo
- **WHEN** the player holds shotgun ADS facing a lit doorway
- **THEN** the ghost ring reads as a soft halo around a sharp front post and a sharp view through the ring, with no dark or bright fringe along the ring's inner edge

#### Scenario: Fire and pump while aimed
- **WHEN** the player holds shotgun ADS and fires two shots, pumping between them
- **THEN** the front post remains readable through the recoil and the pump, and the softness does not flicker or drop out

#### Scenario: Reload while aimed
- **WHEN** the player reloads the shotgun while holding aim
- **THEN** softness follows the visible aim pose and fades as the weapon leaves the sight line

## MODIFIED Requirements

### Requirement: Fixed foreground focus during pistol ADS
Aiming down the pistol sights SHALL soften the nearby hands and rear slide, and gradually soften the peripheral scenery toward the sides. The front sight, crosshair and a broad central area of the world SHALL stay sharp. Softness SHALL follow the raise and lower transition and stay steady at full aim through strafing and successive shots.

#### Scenario: Raise and lower the pistol
- **WHEN** the player raises the pistol into ADS and releases aim halfway through the transition
- **THEN** softness builds with the raise, reverses smoothly and reaches zero in hipfire

#### Scenario: Strafe across a doorway and fire twice
- **WHEN** the player holds pistol ADS, strafes so the crosshair crosses a near doorframe and the distant room, and fires two quick shots
- **THEN** details crossing the central sight picture stay sharp, peripheral scenery softens smoothly toward the sides, and the front sight remains readable through recoil

#### Scenario: Track a target across the central sight picture
- **WHEN** a target moves across the middle half of the viewport at crosshair height during pistol ADS
- **THEN** the target stays sharp across that span and softens gradually as it moves farther toward either side

#### Scenario: Switch away while aiming
- **WHEN** the player switches from an aimed pistol to the shotgun, or back
- **THEN** the outgoing weapon's foreground blur clears as it leaves, the incoming weapon never shows the outgoing weapon's blur, and its own focus builds only as it rises into aim
