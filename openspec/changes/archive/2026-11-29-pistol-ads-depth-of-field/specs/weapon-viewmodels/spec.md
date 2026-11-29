# Spec Delta

## ADDED Requirements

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

- **WHEN** the player switches from an aimed pistol to the shotgun
- **THEN** the shotgun and its hands render without the pistol's foreground blur
