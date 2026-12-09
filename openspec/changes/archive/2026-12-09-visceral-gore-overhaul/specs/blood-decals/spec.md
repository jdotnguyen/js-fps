# Spec Delta

## Purpose

Photographic blood decals made during play: intensity-scaled splatter thrown onto walls, floors, and ceilings behind shot bodies, radial and directional splatter cones from limb dismemberments and head explosions, running wall drips, and landing marks of severed pieces.

## ADDED Requirements

### Requirement: Player shots spray walls, floors, and ceilings by intensity
When a player shot hits a body, blood decals SHALL project along a spray cone behind the hit onto eligible wall, floor, and ceiling surfaces within a reach that grows with shot intensity (from 1.8 m on light hits up to 4.5 m on heavy blasts). Decal count and size SHALL grow with shot intensity, within a per-shot cap of 14 decals, rising to 44 for a heavy blast (shot intensity 1.0 and over, such as a close shotgun into the chest). Squadmate and enemy shots SHALL NOT spray environment decals.

#### Scenario: Heavy shotgun hit reaches further and sprays floor and wall
- **WHEN** the player blasts an infected with the shotgun 3 m in front of a wall
- **THEN** multiple large blood spatters land on the wall and the floor between the body and the wall, whereas a squadmate shot adds none

#### Scenario: Chest blast paints the wall heavily
- **WHEN** the player fires the shotgun into an infected's chest 2 m in front of a wall
- **THEN** the wall behind it carries at least three times as many decals as a pistol hit on the same body, and no more than 44 are added for the shot

#### Scenario: Wall beyond maximum reach stays clean
- **WHEN** the player shoots a body whose nearest surface behind the hit is 6 m away
- **THEN** no spray decal is placed on that surface

### Requirement: Limb severs and head explosions spray surrounding surfaces
When a limb severs in full gore mode, a directional cone of blood decals SHALL spray onto nearby eligible walls, floors, and ceilings up to 4 m away. When a head bursts in full gore mode, a wide radial and shot-biased burst of blood decals SHALL spray onto nearby walls, floors, and ceilings up to 5 m away, within a per-event cap of 16 decals.

#### Scenario: Head burst in a corridor paints walls, floor, and ceiling
- **WHEN** an infected's head bursts inside a corridor with walls within 2 m and a ceiling within 2.5 m above the head
- **THEN** blood decals appear on the nearby walls, the floor around the body, and the ceiling above

#### Scenario: Corridor bloodbath seen in play
- **WHEN** the tester severs limbs and blows off heads with the pistol and shotgun in `jump=r10_ambush`
- **THEN** walls, floors, and low ceilings around the fights carry photographic blood spatters and downward wall drips aligned with the blasts

### Requirement: Close heavy wall hits include downward wall drips
When high-intensity gunshot spray, a limb sever, or a head burst strikes a vertical wall face within 2.2 m of the wound, at least one decal on that face SHALL be an upright downward-running blood drip or leak decal oriented along gravity rather than rolled at random.

#### Scenario: Point-blank wall spray orientation
- **WHEN** a head burst or heavy shotgun blast hits a body 1 m in front of a wall
- **THEN** at least one wall decal placed on that face is a drip decal whose vertical axis aligns with world down

### Requirement: Spray skips doors, glass, and low hollow obstacles
Environment blood spray SHALL land on level floors, level ceilings, and vertical faces of static wall-height solids (at least 2 m tall). It SHALL NOT land on doors, glass partitions, or low colliders under 2 m tall such as railings and counters, and every decal on a box face SHALL be clamped or shrunk so none hangs past the face's edges.

#### Scenario: Body at a handrail or doorway
- **WHEN** a shot or sever sprays toward a handrail or a closed door, or lands 5 cm from a wall edge beside an open doorway
- **THEN** no decal lands on the handrail or door, and any wall-edge decal stays wholly inside the wall face

### Requirement: Wall decals stand in front of wall relief
A runtime blood decal placed on a wall face SHALL stand in front of the wall kit's panels, plates, trim, and skirting so that it remains visible without sinking behind wall relief as the player approaches.

#### Scenario: Panelled wall approach
- **WHEN** spatter and drip decals land on a panelled wall and the player walks up to it
- **THEN** the decals remain in front of the wall relief the entire way

### Requirement: Blood decals have a 512-slot instanced budget
At most 512 runtime photographic blood decals SHALL exist at once in a single instanced layer. Placing a 513th decal SHALL recycle the oldest slot first without replacing authored level decals, glass marks, or tiny droplet marks.

#### Scenario: Extended fight recycles oldest slot
- **WHEN** combat produces 516 runtime blood decals in one level
- **THEN** total live runtime blood decals stay at 512 and the first 4 slots have been recycled

### Requirement: Reduced gore draws decals without red
In reduced gore mode, runtime blood decals SHALL keep their photographic alpha shapes and drip orientations but draw in a neutral near-black shade with equal red, green, and blue.

#### Scenario: Reduced gore wall spray
- **WHEN** the player shoots an infected in front of a wall with reduced gore on
- **THEN** the placed decals use equal red, green, and blue channels with no red tint

### Requirement: Blood decals clear and dispose cleanly
Clearing gore SHALL hide and reset every runtime blood decal, and disposing gore on leaving a session SHALL dispose the decal geometry, material, and atlas texture.

#### Scenario: Session teardown
- **WHEN** the player sprays walls and floors and the session's gore system is cleared and then disposed
- **THEN** clearing removes all active decals and disposing frees their geometry, material, and atlas texture

### Requirement: Runtime blood dries on play time
Runtime blood decals and drop marks SHALL start glossy dark crimson and dry toward a matte brown-red over about 20 to 120 seconds after they are placed, counted on play time only, so drying stops while paused. Reduced-gore decals stay neutral grey.

#### Scenario: Drying stops while paused
- **WHEN** a decal is 30 s old and the game stays paused for 60 s
- **THEN** its dryness is unchanged when play resumes

#### Scenario: Old blood after a fight
- **WHEN** the tester waits two minutes after a fight in `jump=r10_ambush`
- **THEN** the sprayed blood has gone matte and brown-red, while new spray beside it is glossy crimson

### Requirement: Wall drips run downward
A drip decal SHALL appear from its top and extend downward over 1.5 to 3 seconds, slowing as it runs, instead of growing from its centre.

#### Scenario: Drip reveal
- **WHEN** a drip decal is placed on a wall
- **THEN** its top shows first and the visible part lengthens downward until the whole drip shows

### Requirement: Liquid blood shows a wet rim
Puddle, smear and drip decals SHALL bend their lighting at the liquid's edge so it catches room light like a raised rim, fading as the blood dries, without extra draw calls or textures.

#### Scenario: Pool under a lamp
- **WHEN** the flashlight sweeps over a fresh landing puddle
- **THEN** its edge shows a thin highlight that is gone once the puddle has dried
