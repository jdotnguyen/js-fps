# Spec Delta

## MODIFIED Requirements

### Requirement: Severed pieces collide with the level
With severed debris on, a severed limb or physical skull-and-flesh fragment SHALL collide with walls, floors, ceilings, props, glass, closed doors and other pieces, and SHALL NOT pass through any of them, including at the highest intensity-scaled launch speed weapons produce.

#### Scenario: Limb shot toward a wall
- **WHEN** an arm is severed by a point-blank shotgun blast toward a wall 1 m away
- **THEN** the arm hits the wall at its elevated launch speed and falls, ending on the room's side of the wall

#### Scenario: Skull fragments from a head burst
- **WHEN** a head burst throws physical skull and tissue fragments inside a room
- **THEN** each fragment collides with nearby walls, ceilings, props, and the floor without tunneling out of the room

#### Scenario: Limb lands on a bench
- **WHEN** a severed leg falls onto a bench top
- **THEN** it comes to rest on the bench top, not at floor height inside the bench

### Requirement: Marks follow the real landing point
Pools, splats and smears made by a piece landing SHALL be placed at the point and on the surface it actually hit, including walls and prop tops, and SHALL respect the existing glass clipping. They SHALL be drawn with the game's photographic blood textures. A severed limb or physical skull fragment SHALL leave a mark on the floor or prop top it lands on, at any landing speed, once per piece, and a piece that comes to rest without having marked a floor or top SHALL leave that mark where it lies. A piece striking a wall at 1 m/s or faster SHALL leave a spatter there, once per piece.

#### Scenario: Splat on a wall
- **WHEN** a severed limb or physical skull fragment strikes a wall at 1 m/s or faster
- **THEN** a photographic blood spatter appears on the wall where it struck

#### Scenario: Slow limb from a door chop
- **WHEN** a closing door severs a forearm that leaves at about 2 m/s and touches the door before it falls to the floor
- **THEN** blood appears on the floor where the forearm lands

#### Scenario: Piece that never reports a floor contact
- **WHEN** a severed piece comes to rest on the floor without any floor contact having been reported for it
- **THEN** a blood mark appears under it where it lies

#### Scenario: One landing mark per piece
- **WHEN** a severed arm bounces twice on the floor and settles
- **THEN** it leaves one landing mark, not one per bounce
