# Spec Delta

## MODIFIED Requirements

### Requirement: Marks follow the real landing point
Pools, splats and smears made by a piece landing SHALL be placed at the point and on the surface it actually hit, including walls and prop tops, and SHALL respect the existing glass clipping. They SHALL be drawn with the game's photographic blood textures. A piece SHALL leave a mark on the floor or prop top it lands on, at any landing speed, once per piece, and a piece that comes to rest without having marked a floor or top SHALL leave that mark where it lies. A piece striking a wall at 1 m/s or faster SHALL leave a spatter there, once per piece.

#### Scenario: Splat on a wall
- **WHEN** a severed head strikes a wall
- **THEN** a splat appears on the wall where it struck

#### Scenario: Slow limb from a door chop
- **WHEN** a closing door severs a forearm that leaves at about 2 m/s and touches the door before it falls to the floor
- **THEN** blood appears on the floor where the forearm lands

#### Scenario: Piece that never reports a floor contact
- **WHEN** a severed piece comes to rest on the floor without any floor contact having been reported for it
- **THEN** a blood mark appears under it where it lies

#### Scenario: One landing mark per piece
- **WHEN** a severed arm bounces twice on the floor and settles
- **THEN** it leaves one landing mark, not one per bounce

#### Scenario: Seen in play
- **WHEN** the tester watches the R10 door sever the flood elite's forearms (`jump=r10_ambush`)
- **THEN** each forearm leaves a dark red puddle and spatter made from the game's blood textures where it lands
