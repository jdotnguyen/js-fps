# Spec Delta

## MODIFIED Requirements

### Requirement: A squad mate's pistol shows only while aiming
Giles SHALL hold a pistol in the right hand while in the aim pose (`aim_pistol`), and SHALL show no pistol in any other pose. During his reload he SHALL keep the pistol in hand. The pistol SHALL appear once the blend into the aim pose is at least half done, and disappear once the blend out of it is at least half done. It SHALL never show at the same time as a mug or the scanning wand. Okafor is unarmed (squad-sidearm) and SHALL never show a pistol in game.

#### Scenario: Raising the gun
- **WHEN** Giles goes from idle into the aim pose because an infected appears
- **THEN** the pistol is in his right hand by the time the aim pose is reached

#### Scenario: Back to work
- **WHEN** combat ends and Giles blends from the aim pose back to idle
- **THEN** the pistol is gone from his hand by the end of the blend

#### Scenario: Coffee in hand
- **WHEN** Giles is in a mug pose
- **THEN** he holds the mug and no pistol

#### Scenario: Okafor in a fight
- **WHEN** Okafor stands braced while Giles fires at an infected
- **THEN** Okafor's hands hold no pistol

### Requirement: The pistol points along the aim
While a mate aims at a target, the pistol's barrel SHALL point within 5 degrees of the line from the muzzle to the target's aim point. The pistol SHALL stay steady in the hand while the body breathes and shifts.

#### Scenario: Aiming at an infected
- **WHEN** Giles aims at an infected 6 m away
- **THEN** the line from the pistol's muzzle along its barrel passes within 5 degrees of that infected's aim point

### Requirement: The pistol flashes and lights its surroundings on each shot
Each squad shot SHALL show a muzzle flash at the shooting mate's pistol muzzle and SHALL light the surroundings near the muzzle, as the player's own muzzle flash does. The flash and its light SHALL be gone within 0.06 s of the shot. The light SHALL NOT cast shadows, and firing SHALL NOT change the number of lights in the scene.

#### Scenario: Covering fire in a dark corridor
- **WHEN** Giles fires in a dark corridor
- **THEN** a flash shows at his pistol's muzzle and the walls and bodies near it light up for an instant

#### Scenario: Back to dark
- **WHEN** 0.06 s have passed since Giles's last shot
- **THEN** his pistol shows no flash and the squad muzzle light is dark
