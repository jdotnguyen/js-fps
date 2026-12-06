# Spec Delta

## Purpose

Photographic blood decals made during play: spatter thrown onto a wall behind a body the player shoots, and the puddles and spatters severed pieces leave where they land. Covers their budget, placement on the surface, reduced-gore look and freeing.

## ADDED Requirements

### Requirement: Shots spray blood onto a wall behind the body
When a player shot hits a body and the shot's line, continued past the hit, meets a wall face within 2 m of the hit, blood spatter SHALL appear on that face around the point where the line meets it. A face further than 2 m behind the hit SHALL get none.

#### Scenario: Body in front of a wall
- **WHEN** the player shoots an infected standing 1 m in front of a wall and hits it
- **THEN** blood spatter appears on the wall around the point behind the hit

#### Scenario: Wall too far behind
- **WHEN** the player hits a body whose nearest wall along the shot is 3 m behind it
- **THEN** no spatter appears on that wall

#### Scenario: Seen in play
- **WHEN** the tester fires the pistol and the shotgun at infected near walls in the R10 ambush (`jump=r10_ambush`)
- **THEN** the walls behind them carry dark red spatter in the shot's direction that reads as the game's blood decals, not as square or round blobs

### Requirement: Only the player's shots spray walls
Wall spray SHALL come only from shots the player fires. Squadmate and enemy shots SHALL NOT spray walls.

#### Scenario: Squad shot
- **WHEN** a squadmate's shot hits an infected standing in front of a wall
- **THEN** no spatter appears on the wall

### Requirement: Spray is capped per shot
One shot SHALL add at most 6 spatter decals, however many pellets hit bodies in front of walls.

#### Scenario: Shotgun blast at point blank
- **WHEN** all 8 shotgun pellets hit a body standing against a wall
- **THEN** at most 6 spatter decals are added for that shot

### Requirement: Spray stays on the wall face
Spray SHALL land only on a vertical face of a static, wall-height solid (at least 2 m tall). It SHALL NOT land on a door, a glass pane, a railing or other low solid, a floor or a ceiling. A spatter decal SHALL NOT hang past the edge of the face it is on.

#### Scenario: Body at a railing
- **WHEN** the player shoots an infected standing in front of a handrail with the room's wall further behind
- **THEN** no spatter hangs in the air at the railing

#### Scenario: Body in a doorway
- **WHEN** the player shoots a body standing in front of a closed door
- **THEN** no spatter appears on the door

#### Scenario: Spray near a wall's edge
- **WHEN** the point behind a hit is 5 cm from the end of a wall beside an open doorway
- **THEN** the spatter is moved or shrunk so it lies on the wall and none of it hangs in the doorway

### Requirement: Decals stand in front of the wall relief
A blood decal made during play on a wall SHALL stand in front of the wall's panels, plates, trim and skirting, so that it does not sink behind them as the player walks up.

#### Scenario: Spray on a panelled wall
- **WHEN** spatter lands on a `wall_panel` wall and the player walks up to it
- **THEN** the spatter stays visible in front of the panels the whole way

### Requirement: Blood decals have a fixed budget
At most 48 blood decals made during play SHALL exist at once. The next one SHALL replace the oldest. Authored level decals, glass marks and drop marks SHALL NOT be replaced by them.

#### Scenario: Long fight
- **WHEN** a fight produces a 49th spatter or landing decal
- **THEN** the oldest decal made during play is replaced and the total stays 48

### Requirement: Reduced gore spatter has no red
In reduced gore mode, blood decals SHALL keep their shapes but be drawn dark and without any red.

#### Scenario: Wall spray in reduced gore
- **WHEN** the player shoots an infected in front of a wall in reduced gore mode
- **THEN** the spatter on the wall is near-black with equal red, green and blue

### Requirement: Blood decals are freed
Blood decals made during play SHALL last exactly as long as the other gore marks: clearing gore SHALL remove every one of them, and disposing gore (leaving the session) SHALL free their geometry, material and texture.

#### Scenario: Gore cleared after a fight
- **WHEN** gore is cleared after the player sprayed several walls and severed limbs landed
- **THEN** no blood decal made during play remains

#### Scenario: Leaving to the title
- **WHEN** the session's gore is disposed
- **THEN** the decal geometry, material and atlas texture are disposed
