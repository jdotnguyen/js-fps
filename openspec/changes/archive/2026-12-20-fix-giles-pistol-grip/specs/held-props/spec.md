# Spec Delta

## REMOVED Requirements

### Requirement: A squad mate's pistol shows only while aiming
**Reason** The old title excludes the existing drawn idle and reload states.
**Migration** Use “Giles keeps the prop visible across drawn poses” below. Existing squad saves and pose names continue to work.

## ADDED Requirements

### Requirement: Giles keeps the prop visible across drawn poses
Giles SHALL show the pistol in his right hand during drawn idle, aim and reload, including blends between them. It SHALL appear or disappear at the midpoint of a blend into or out of this set. It SHALL never appear together with a mug or scanning wand. Okafor SHALL remain unarmed in game.

#### Scenario: Raising the gun
- **WHEN** Giles blends from empty-handed idle to aim
- **THEN** the prop appears at the midpoint and remains visible through the rest of the blend

#### Scenario: Lowered carry and reload
- **WHEN** Giles moves from aim through reload and returns to drawn idle
- **THEN** the same prop remains visible in his right hand throughout

#### Scenario: Back to work
- **WHEN** Giles leaves a drawn pose for empty-handed idle or panel work
- **THEN** the prop disappears at the blend midpoint

#### Scenario: Coffee in hand
- **WHEN** Giles changes from a drawn pose to a mug or wand pose
- **THEN** the two props are never visible together

#### Scenario: Okafor in a fight
- **WHEN** Okafor stands braced while Giles engages an infected
- **THEN** Okafor's hands hold no pistol

### Requirement: Giles's right fingers follow the visible prop
In lowered and raised two-handed poses, Giles's extended right index finger SHALL follow the visible contour of the prop without a conspicuous gap or clipping. It SHALL retain its natural thickness and length as the other fingers curl. The remaining fingers SHALL retain their existing wrap and the palm SHALL stay seated as his arms move.

#### Scenario: Close-up of lowered carry
- **WHEN** the reviewer looks down at Giles's hands and then from either side in Episode 1 at `jump=r06` before the panel approach
- **THEN** the extended finger follows the prop silhouette without hanging below it and no finger emerges through the mesh
- **AND** the index has a continuous outline from knuckle to fingertip, with no sharp kink or stretched web between the fingers

#### Scenario: Raised pose in motion
- **WHEN** the reviewer steps through Giles's aim loop in `/sandbox/cast-motion.html` with hand detail enabled
- **THEN** the index stays aligned as the wrist moves and the other fingers stay wrapped without visible sliding
- **AND** the middle finger's curl does not pull the index finger into a thin or elongated shape
