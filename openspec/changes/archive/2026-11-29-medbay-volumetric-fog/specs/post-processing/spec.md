## ADDED Requirements

### Requirement: Volumetric floor fog renders behind glass and over room blood
On Medium and High, any active bounded volumetric floor-mist pass (`volumetric-fog`) SHALL run in linear HDR against solid scene depth, before bloom, eye adaptation and tone mapping, and SHALL NOT be darkened by ambient occlusion. Blood marks on a room's floor and walls SHALL be drawn before the mist, so the mist veils them where it lies in front of them. Glass panes, glass cracks, blood on the glass and light shafts SHALL be drawn after the mist, so it never covers or washes them out.

#### Scenario: Viewed through the medbay glass
- **WHEN** quality is High or Medium and the player looks through the `R07`–`R08` glass partition while blood or cracks are on the glass
- **THEN** the shin-level mist appears behind the glass panes, cracks and blood marks, clipped against solid furniture and characters inside `R08`

#### Scenario: Blood on the floor sits in the mist
- **WHEN** quality is High or Medium and the player looks at blood on `R08`'s floor or low on its walls through the mist
- **THEN** the mist lies over the blood and softens it, rather than the blood showing crisply on top of the mist

## MODIFIED Requirements

### Requirement: Post effects follow a tier switch without a reload
Switching quality SHALL turn ambient occlusion, volumetric floor fog, bloom and anti-aliasing on or off (and update volumetric quality settings) to match the new tier, during play and without reloading the level.

#### Scenario: High to Low during play
- **WHEN** the player changes quality from High to Low in the pause menu
- **THEN** ambient occlusion, volumetric floor fog, bloom and anti-aliasing are all off when play resumes, and the level was not reloaded

#### Scenario: Low to High during play
- **WHEN** the player changes quality from Low to High in the pause menu
- **THEN** ambient occlusion, volumetric floor fog, bloom and anti-aliasing turn back on cleanly without reloading the level
