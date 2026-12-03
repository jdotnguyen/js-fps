## MODIFIED Requirements

### Requirement: A spawn point can set its enemies' health
A spawn point SHALL be able to give its enemies a health value in place of their variant's base health. The difficulty
setting's health multiplier SHALL still apply to it. A spawn point without one SHALL use the variant's base health.

#### Scenario: The escaped creature
- **WHEN** the `r06_duct` creature spawns at normal difficulty
- **THEN** it has 90 health and the blade hunter's moves, attacks and toughness

#### Scenario: No override
- **WHEN** a shambler spawns from a point with no health value
- **THEN** it has the shambler's base health

## ADDED Requirements

### Requirement: Blade hunter variant hunts in bursts
The roster SHALL include a `bladeHunter` variant. It SHALL close on its target by weaving side to side at a stalking pace, then by bursts of 3.5 to 4.5 m/s lasting 1 to 2 s. A burst MAY be preceded by a freeze of 0.3 to 0.6 s in which it faces its target and does not move. Spawn points SHALL accept it.

#### Scenario: Closing from across the room
- **WHEN** a blade hunter notices Jay 10 m away with a clear route
- **THEN** within 3 s it has run at 3.5 m/s or faster for at least 1 s, and reaches attack range sooner than a shambler would

#### Scenario: Freeze then dash
- **WHEN** a blade hunter freezes before a burst
- **THEN** it stays within 5 cm of one spot for 0.3 to 0.6 s, then goes straight into a burst

#### Scenario: Weave stays on the floor
- **WHEN** a blade hunter weaves in a corridor too narrow to step aside
- **THEN** it follows its route without walking into walls or props

#### Scenario: Spawn validation
- **WHEN** a level spawn point specifies `"variant": "bladeHunter"`
- **THEN** level loading and spawn resolution accept it and spawn a blade hunter

### Requirement: Blade hunter lunges that can be dodged
A blade hunter 1.6 to 2.5 m from its target with its lunge ready SHALL be able to lunge. It coils for at least 0.35 s, then leaps on the heading it fixed when it began to coil, covering up to 2.5 m in at most 0.5 s, and ends in an overhead blade strike. The strike SHALL hit only a target near the landing point, within vertical reach.

#### Scenario: Standing still
- **WHEN** a blade hunter lunges at Jay from 2 m and Jay does not move
- **THEN** the strike lands within 0.9 s of the coil starting and Jay takes the lunge's damage

#### Scenario: Sidestepping
- **WHEN** Jay moves 1.5 m sideways during the coil
- **THEN** the leap does not turn to follow him and the strike misses

### Requirement: Blade hunter flinches through light hits
A light hit SHALL make a blade hunter flinch for at most 0.2 s without stopping its stalk, burst, windup or lunge. A heavy hit, hits adding up to a heavy hit within 0.4 s of each other, a severed limb or a broken grab SHALL still stagger it and cancel a windup; after a stagger, further hits SHALL NOT stagger it again for 2 s (a broken or escaped grab always does).

#### Scenario: Pistol round mid-burst
- **WHEN** a pistol round hits a bursting blade hunter in the torso
- **THEN** it flinches and is still running toward its target within 0.2 s

#### Scenario: Shotgun blast at close range
- **WHEN** a hit at or above its heavy-hit damage lands
- **THEN** it staggers as a variant stagger does

#### Scenario: Sustained pistol fire
- **WHEN** Jay empties a pistol magazine into a blade hunter at the pistol's fastest rate
- **THEN** it staggers at most once in any 2 s, and between staggers keeps coming

#### Scenario: Pistol round during a windup
- **WHEN** a single pistol round hits a blade hunter that is winding up
- **THEN** the windup carries on and the swipe lands on time

### Requirement: Blade hunter keeps the original creature's health
A blade hunter SHALL keep the 90-health creature's health and per-part toughness: at Standard it has 90 health, its torso takes 20 pistol rounds, and its head and limbs come off on the same round as before. Light hits never stun-lock it (see "Blade hunter flinches through light hits"). Its health SHALL scale with the difficulty's enemy health multiplier. Bodies without its profile SHALL take damage as before.

#### Scenario: Center mass
- **WHEN** Jay hits a Standard blade hunter only in the torso with the pistol
- **THEN** it dies on the 20th hit, not before

#### Scenario: Taking limbs
- **WHEN** Jay hits its head or one of its arms or legs with the pistol at Standard
- **THEN** it comes off on the same hit as on the 90-health creature

#### Scenario: Difficulty
- **WHEN** the R06 creature spawns on Story, Standard and Survival
- **THEN** it has 67.5, 90 and 112.5 health

#### Scenario: Others unchanged
- **WHEN** a shambler, rusher, play-dead or hero takes a hit
- **THEN** it loses the same health and staggers as before this change

### Requirement: Only the R06 creature is a blade hunter
In Episode 1, only the `r06_duct` spawn SHALL use the `bladeHunter` variant. Its tuning SHALL NOT change the shambler, hero, play-dead or rusher variants, or creatures driven by sequences.

#### Scenario: Episode 1 spawn points
- **WHEN** Episode 1's levels are read
- **THEN** `r06_duct` is the only spawn point naming `bladeHunter`

#### Scenario: Other variants unchanged
- **WHEN** the enemy table loads
- **THEN** the shambler, hero, play-dead and rusher rows are the same as before this change

### Requirement: Blade hunter keeps the R06 fight winnable
The R06 cover fight with the blade hunter SHALL be one the squad and Jay can win on every difficulty. Difficulty SHALL scale how often it bursts and lunges, not its windup or lunge warning.

#### Scenario: Simulated cover fight
- **WHEN** the R06 cover fight is simulated at Standard difficulty, with the squad, and Jay not shooting
- **THEN** `r06_cover` clears and `cover_me` carries on past `waitGroup`

#### Scenario: Winnable with Jay's ammo
- **WHEN** the fight is simulated on each difficulty with Jay firing the pistol from the ammo he carries into R06, missing some shots, and Giles firing by his own rules once his bypass is done or paused
- **THEN** on Story and Standard the creature dies before Jay runs out of rounds, on Survival it does so in most fights, the fight lasts no more than 1.4 times as long as the 90-health creature's did, and a Jay who sidesteps its windups and coils survives

#### Scenario: The bypass keeps its timing
- **WHEN** the R06 cover fight plays
- **THEN** Giles's bypass takes as long as before and pauses for the creature by the same rule

#### Scenario: Warnings on every difficulty
- **WHEN** a blade hunter winds up or coils on Story, Standard or Survival
- **THEN** its windup lasts at least 0.45 s and its coil at least 0.35 s
