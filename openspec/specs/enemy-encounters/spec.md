# enemy-encounters Specification

## Purpose

Defines where spawned enemies land, how far their attacks reach and how a scripted fight's group is resolved when one of its enemies can't be reached, so every fight can be won and ends.

## Requirements

### Requirement: Emerging enemies land on the floor below their spawn point
An enemy spawned from a vent or ceiling spawn point SHALL come out on the highest walkable top at or below the spawn point. It SHALL NOT end up on any top above the spawn point, including a ceiling slab within its step height.

#### Scenario: Ceiling spawn just under a ceiling slab
- **GIVEN** `r11_vent_1` at y 3.8 in R11, just under R11's ceiling slab
- **WHEN** the enemy spawns and gets up
- **THEN** it stands on the R11 floor, under the spawn point

#### Scenario: Vent spawn up a wall
- **GIVEN** `r06_duct` in R06's ceiling vent
- **WHEN** the enemy drops
- **THEN** it lands on the R06 floor below the vent, not on the ceiling slab

### Requirement: Attacks reach vertically as well as horizontally
An enemy SHALL start a windup, and its swipe, bite or grab SHALL connect, only when the target is within its attack reach horizontally and the gap between the enemy's feet and the target's feet is at most 1.2 m.

#### Scenario: Enemy above the ceiling
- **GIVEN** an enemy stands on a ceiling slab 4.12 m above Jay and 1 m from him horizontally
- **WHEN** it would attack
- **THEN** it does not wind up, Jay takes no damage and he is not grabbed

#### Scenario: Jay on a crate
- **GIVEN** Jay stands on a crate 1.0 m high and an enemy is within reach beside it
- **WHEN** the enemy attacks
- **THEN** the attack can connect as normal

### Requirement: A group enemy that can't reach anyone is removed
An enemy in a spawn group that has been unable to walk to any target for 10 s SHALL be removed and counted as dead for its group, once Jay can't see it. If it is still in view after 30 s it SHALL be removed anyway.

#### Scenario: The last enemy of a cover fight is stuck out of reach
- **GIVEN** the `r06_cover` creature has had no walking route to Jay or the squad for 10 s and is out of Jay's view
- **WHEN** the encounter updates
- **THEN** it is removed, `r06_cover` is cleared and `cover_me` carries on past `waitGroup`

#### Scenario: An enemy that can still reach a target
- **GIVEN** a group enemy has a walking route to Jay
- **WHEN** 10 s or more pass while it chases him
- **THEN** it is not removed

### Requirement: Dropping enemies fall from their spawn point
A spawn point SHALL be able to make its enemies drop: the enemy appears at the spawn point, falls under gravity to the
floor below, lands with a heard and felt impact, gets up and hunts the player at once. It SHALL NOT appear already lying
on the floor.

#### Scenario: Drop from the R06 vent
- **WHEN** the `r06_duct` creature spawns
- **THEN** it is first seen at the vent, falls to the floor, a landing sound plays with a camera shake, and it then gets up and goes for Jay

#### Scenario: Emerging spawns are unchanged
- **WHEN** an enemy spawns from a vent or ceiling point that does not drop
- **THEN** it comes out as before

### Requirement: A spawn point can set its enemies' health
A spawn point SHALL be able to give its enemies a health value in place of their variant's base health. The difficulty
setting's health multiplier SHALL still apply to it. A spawn point without one SHALL use the variant's base health.

#### Scenario: The escaped creature
- **WHEN** the `r06_duct` creature spawns at normal difficulty
- **THEN** it has 90 health and the blade hunter's moves, attacks and toughness

#### Scenario: No override
- **WHEN** a shambler spawns from a point with no health value
- **THEN** it has the shambler's base health

### Requirement: Rusher enemy variant pursues and slashes aggressively
The enemy roster SHALL include a `rusher` variant that uses the dedicated `rusher` body model, moves significantly faster than a standard shambler with frequent lurch bursts, carries medium-high health (higher than a shambler, lower than a hero), and executes fast, longer-reach close-quarters slashes rather than frequent slow grabs. Spawn points and `?enemies=rusher` debug spawns SHALL accept `rusher` as a valid variant.

#### Scenario: Spawning a rusher
- **WHEN** an encounter or debug command spawns a `rusher`
- **THEN** it spawns with the `rusher` body model, faster base speed and faster attack windup than `shambler`, and base health above `shambler` and below `hero`

#### Scenario: Rusher is validated in level spawn points
- **WHEN** a level spawn point specifies `"variant": "rusher"`
- **THEN** level loading and spawn resolution accept it without error and spawn a `rusher`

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
A blade hunter SHALL keep the 90-health creature's base health and per-part toughness. Light hits never stun-lock it (see "Blade hunter flinches through light hits"). Its health SHALL scale with the difficulty's enemy health multiplier.

#### Scenario: Center mass
- **WHEN** Jay hits a Standard blade hunter only in the torso with the pistol
- **THEN** it dies on the tenth hit

#### Scenario: Taking limbs
- **WHEN** Jay hits its head or one of its arms or legs with the pistol at Standard
- **THEN** it comes off on the same hit as on the 90-health creature

#### Scenario: Difficulty
- **WHEN** the R06 creature spawns on Story, Standard and Survival
- **THEN** it has 67.5, 90 and 112.5 health

### Requirement: Player head and chest hits share a health pool

Player pistol rounds and shotgun pellets SHALL deal their full head or chest damage to the torso health pool on unarmored targets. Head hits SHALL also damage the head toward decapitation. Limb hits SHALL damage the struck part and retain their effects on movement, attacks, and dismemberment. Armored regions, weak spots, and squad sidearms SHALL use their existing damage rules.

#### Scenario: Pistol center mass
- **WHEN** a player pistol round hits an unarmored chest
- **THEN** it deals 18 damage to the torso health pool and five such hits kill a Standard shambler with default health

#### Scenario: Pistol head hit followed by chest hits
- **WHEN** a player pistol round hits a Standard shambler's unarmored head and severs it
- **THEN** the shot also deals 18 damage to the torso health pool, leaving four chest hits to kill a shambler that was at full health

### Requirement: Shotgun pellets retain their damage falloff

Each of the player's eight shotgun pellets SHALL deal 20 damage on a hit to the shared head and chest health pool and 9 part damage on a head or limb hit. Damage SHALL fall linearly from full at 6 m to half at 12 m. Hit regions SHALL be determined for the entire shell before applying damage.

#### Scenario: Close head or chest blast
- **WHEN** five or more pellets from one shell hit the head or chest of a Standard shambler with default health within 6 m
- **THEN** the shambler dies from that shell, even if it severs the head partway through the hit

#### Scenario: Tougher blade hunter
- **WHEN** the player lands two close-range shells with at least five chest pellets each against a full-health Standard blade hunter with default health
- **THEN** it survives the first shell and dies on the second

#### Scenario: Leg shot
- **WHEN** a shotgun pellet hits a leg
- **THEN** it damages the leg and can cause a limp or sever the leg without draining the torso health pool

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

### Requirement: Enemies can grab a squadmate
A standing infected with both arms SHALL be able to grab a squadmate it is attacking, at a lower chance than it grabs Jay. At most one squadmate SHALL be held at a time, and a grab on Jay SHALL be unaffected by a squadmate being held. A downed or scripted squadmate SHALL NOT be grabbed.

#### Scenario: Grab chance
- **WHEN** a shambler's swipe would connect with Giles many times over a simulated fight
- **THEN** some attacks become grabs, and fewer than its grab chance on Jay

#### Scenario: Two squad grabs
- **WHEN** one infected holds Okafor and a second infected's attack on Giles connects
- **THEN** the second infected swipes and does not grab

#### Scenario: Jay and a squadmate
- **WHEN** an infected holds Okafor and another reaches Jay
- **THEN** the one reaching Jay may grab him as before

### Requirement: Legless infected latch onto a squadmate's leg
A crawler or dragger with at least one arm that reaches a squadmate SHALL reach for his ankle or shin and, if it connects, hold on: a crawler bites the calf while it holds, and a dragger claws the shin and pulls him toward one knee. A crawler with no arms SHALL only bite. Crawlers and draggers SHALL still only bite Jay.

#### Scenario: Crawler reaches Okafor
- **WHEN** a crawler with both arms reaches Okafor's feet
- **THEN** it visibly reaches for his ankle, grabs it and bites his calf, and does not just deal damage by being close

#### Scenario: Armless crawler
- **WHEN** a crawler with both arms severed reaches Giles
- **THEN** it bites his leg without latching

#### Scenario: Crawler reaches Jay
- **WHEN** a crawler reaches Jay
- **THEN** it bites low and close and does not grab him, as before

### Requirement: A leg latch is physical and never clips
A crawler or dragger latching a squadmate's leg SHALL stop at reach distance from his feet and SHALL NOT overlap them. Its grabbing hand SHALL be placed on his ankle or shin, at a small contact offset from the bone, and SHALL stay attached while it holds. Its head and torso SHALL stay outside his leg volume. His held foot SHALL be pinned or tugged toward the latcher, never slid through it.

#### Scenario: Crawler holds Okafor's ankle
- **WHEN** a crawler latches Okafor's ankle and holds it for its bites
- **THEN** its hand stays on his ankle, its head and torso stay clear of his legs, and no part of its body passes through his foot, shin or thigh by more than about 3 cm

### Requirement: A leg latch reads as a sequence and releases visibly
A leg latch SHALL play as reach, grip, pull-in, then bite (a crawler) or claw (a dragger). A stomp SHALL break it with a visible release: the hand opens and leaves the leg as the latcher is pushed off.

#### Scenario: The sequence
- **WHEN** a crawler latches Giles's ankle
- **THEN** its arm reaches low, its hand closes on the ankle, it hauls its chest toward the leg, then dips its head to bite the calf

#### Scenario: Okafor stomps it off
- **WHEN** Okafor stomps the crawler holding his ankle
- **THEN** its hand lets go and leaves his leg as it is pushed away, and his foot is free

### Requirement: A crawler or dragger never clips through its target
A crawler or dragger closing on any target (Jay, a squadmate or anyone else) SHALL stop with its root at least a minimum distance from the target's feet, and no part of its body SHALL pass through the target's legs or feet.

#### Scenario: Crawler reaches Jay
- **WHEN** a crawler crawls up to Jay and bites
- **THEN** it stops short of his feet and bites from there, and its body does not pass under or through them

### Requirement: Spawn points can dress enemies as blood-spattered regular crew with white eyes
A level spawn point SHALL accept optional `blood` (`'light' | 'heavy'`) and `whiteEyes` (`boolean`) fields alongside `look` or `model`. Blood SHALL apply seeded photographic spatter, with moderate coverage for `'light'` and corpse-level coverage for `'heavy'`. `whiteEyes: true` SHALL render milky-white eyes on procedural bodies and on imported crew models authored for the effect, and no blood coat SHALL stain eyes that are white.

#### Scenario: Spawning a blood-spattered regular crew worker with white eyes
- **WHEN** a spawn point specifies a crew `model` or `look` with `"blood": "light"` and `"whiteEyes": true`
- **THEN** the spawned enemy wears the regular crew body with moderate blood stains on its materials and milky-white eyes, and behaves as its configured enemy variant

#### Scenario: A drenched worker keeps its white eyes
- **WHEN** a spawn point specifies a crew `model` with `"blood": "heavy"` and `"whiteEyes": true`
- **THEN** the worker's clothing and skin are soaked with irregular spatters, smears, leaks and soaks, and its eyes stay a clouded white with no blood on them

#### Scenario: Omitting blood and whiteEyes preserves existing spawns
- **WHEN** a spawn point omits `blood` and `whiteEyes`
- **THEN** the spawned enemy looks and renders identically to before this change

### Requirement: Spawn points can pre-sever limbs and start enemies alerted
A level spawn point SHALL accept optional `missingLimbs` (an array of severable limb regions such as `upperArm_L` or `foreArm_R`) and `alert` (`boolean`). Pre-severed limbs SHALL be hidden with their stump caps and reflected in the enemy's locomotion and grab capability at spawn without emitting flying debris, blood spurts, or counting toward the limb-loss kill threshold. When `alert` is true, the spawned enemy SHALL immediately sense and pursue the player from spawn.

#### Scenario: Spawning a one-armed alerted rusher
- **WHEN** a spawn point specifies `"variant": "rusher"`, `"missingLimbs": ["upperArm_L"]`, and `"alert": true`
- **THEN** the enemy spawns missing its left arm with a clean stump, no debris or hit-spurt fires at spawn, its full base HP still applies, left-arm grab capability is disabled, and it immediately pursues the player using that spawn's movement settings

#### Scenario: A rusher with an authored opening charge
- **WHEN** a rusher is configured to charge its target on spawn
- **THEN** it rouses at once, without the groaning pause, and its initial unobstructed pursuit sustains a running gait until attack range or interruption, with footsteps and forward motion matching the stride
- **AND** ordinary rushers retain their existing movement tuning

#### Scenario: Invalid severable region fails validation
- **WHEN** a level spawn point specifies an unknown region name in `missingLimbs`
- **THEN** level validation rejects the spawn point with a clear path error

### Requirement: A scene can alert a spawn group at once
A sequence SHALL be able to alert every living member of a spawn group toward the player, as a spawn point's `alert` does at spawn. Members already hunting SHALL carry on, and dead or despawned members SHALL be ignored.

#### Scenario: Opening the door on a waiting group
- **WHEN** a sequence alerts a group whose living members are dormant or idle
- **THEN** each of them turns toward the player with its usual alert sound and begins pursuit

#### Scenario: Alerting a cleared group
- **WHEN** a sequence alerts a group that has no living members
- **THEN** nothing happens and no enemy is spawned

### Requirement: Body blood uses no round drop textures
Blood stamped on a body, an enemy's or a corpse's, light or heavy, SHALL NOT use the round drop textures (`drop_*`), which are floor decals. It SHALL use the spatter, smear, leak and (heavy only) soak textures.

#### Scenario: No round discs on any body
- **WHEN** any enemy or corpse is stained with blood, light or heavy, with any seed
- **THEN** none of its stamps uses a `drop_*` texture
- **AND** a corpse without white eyes is still stained on every surface, eyes included

### Requirement: Injured enemies stay outside solid scenery

A living enemy losing the use of its legs SHALL keep its head, torso and pelvis clear of solid walls, closed doors and props throughout the fall and subsequent crawling or dragging. This SHALL hold during changes of direction, separation from actors and external pushes, including while the feet stay still.

#### Scenario: Hunter falls towards the electrical cabinet

- **WHEN** leg damage drops the R06 hunter facing the solid side of the cabinet from within falling distance
- **THEN** its head, torso and pelvis remain on the accessible side of the cabinet throughout the fall and transition to floor movement
- **AND** the result holds with optional physics disabled

#### Scenario: Turn or shove beside a corner

- **WHEN** a crawler or dragger turns towards a target around a corner, or a shove pushes it against a thin partition
- **THEN** its head, torso and pelvis neither enter the solid nor cross to the far side through it
- **AND** the enemy cannot bite or latch through the obstruction

### Requirement: An injured enemy can resume pursuit around cover

A floor-bound enemy blocked by scenery SHALL resume pursuit when a route with room for its body exists. A reachable enemy SHALL remain in the fight and obey the existing damage, attack reach and separation rules.

#### Scenario: An open route past the box

- **WHEN** the injured hunter faces the cabinet and Jay moves to an accessible position beyond its corner
- **THEN** the hunter clears the obstruction and reaches attack range without being removed or crossing the cabinet
- **AND** it stays clear of Jay’s feet

#### Scenario: Solid cover and exposed shots

- **WHEN** Jay fires at a grounded enemy beside solid cover
- **THEN** a shot with a clear path to an exposed body region damages that region under the existing weapon rules
- **AND** a shot meeting the solid first stops there

#### Scenario: Finish the cover fight

- **WHEN** playing the Episode 1 `jump=r06` cabinet browser check, taking the hunter’s legs beside the box and firing at its exposed body
- **THEN** the hunter falls and turns without disappearing into the box, snapping across it or remaining pinned against it
- **AND** killing it clears the cover group and Giles can finish the bypass without waiting for a stuck enemy to be removed
