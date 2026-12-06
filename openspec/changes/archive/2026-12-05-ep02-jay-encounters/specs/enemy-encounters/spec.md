## ADDED Requirements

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
- **THEN** its initial unobstructed pursuit sustains a running gait until attack range or interruption, with footsteps and forward motion matching the stride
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
