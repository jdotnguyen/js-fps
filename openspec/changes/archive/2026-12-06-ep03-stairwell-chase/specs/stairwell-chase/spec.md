# Spec Delta

## ADDED Requirements

### Requirement: Playable 8-deck open-grate switchback stairwell
Episode 3's playable Main Stairwell SHALL mount the canonical `12 m x 12 m`, 8-deck open metal-grate switchback tower
(`src/world/stairwellTower.ts`) with walkable collision across all 16 flights, always-closed `LIFT 01` doors on every
deck, a `7 m x 9 m` open vertical shaft, and a Deck 9 exit bulkhead (`y = 32 m`). Step rise SHALL stay within `0.35 m`
and vertical headroom SHALL stay at least `2.0 m`.

#### Scenario: Seamless climb across all 8 decks
- **WHEN** the player walks and sprints from Deck 1 (`y = 0 m`) up all 16 open-grate flights to Deck 9 (`y = 32 m`)
- **THEN** the player climbs continuously without snagging on step ledges, clipping overhead structures, or falling through open railings, while seeing straight down through the metal grating into the lower decks

#### Scenario: Lift 01 stays permanently sealed
- **WHEN** the player approaches `LIFT 01` on Deck 1 or any upper deck landing
- **THEN** its brushed-steel double doors remain tightly closed and non-enterable

### Requirement: Per-deck angled down-and-across dynamic lighting
Each of the 8 stairwell decks SHALL be lit by its own switchable circuit of angled down-and-across dynamic spotlights
mounted on the shaft walls with tight distance falloff, integrated with `ShadowAtlas` on High so lit decks cast crisp
open-grate shadows while shut-off lower decks drop genuinely dark beneath the player's boots.

#### Scenario: Lower decks plunge into darkness when cut
- **WHEN** Decks 1 through 3 lose power while Decks 4 through 8 remain energized
- **THEN** Decks 1 through 3 fall dark beneath the open metal grates without being washed out by upper-deck lights, while Decks 4 through 8 stay crisply lit

### Requirement: Rapier power-appliance destruction triggers floor-by-floor blackout
Each deck's hairpin landing SHALL mount a power appliance with separable parts. When the chasing Stalker smashes a deck's
appliance, its parts SHALL detach as `loose` Rapier bodies (`PhysicsProps.release`) falling down the open shaft with
`ImpactAudio`, and that deck's lighting circuit SHALL shut off (or ramp smoothly under `reducedFlashing`). With
`?physics=off`, parts SHALL follow a deterministic `planTip` fallback with identical lighting shutdown.

#### Scenario: Stalker smashes a deck transformer during the chase
- **WHEN** the Stalker rounds Deck 4's hairpin corner with physics enabled
- **THEN** Deck 4's mounted transformer shears apart into falling Rapier rigid bodies that clang down the vertical shaft without blocking the player's or Stalker's feet, sparks burst from the wall frame, and Deck 4's lights go dark

#### Scenario: Physics-off parity
- **WHEN** the same chase beat runs with `?physics=off`
- **THEN** the appliance still breaks away visually on a deterministic track, Deck 4's lights still shut off on cue, and the chase completes without errors

### Requirement: Vertical stairwell chase and Deck 8 open-grate collapse
Play SHALL hand off from `main_stairwell` with the player as Dr. Tomas Okafor and August Giles as AI squadmate. After a
Deck 1–2 false-relief door hold and a mid-climb skip to Deck 4 (`cp_stairwell_climb`), the Stalker SHALL breach below
and chase them up the grating with a `BodyPusher` capsule until its lunge onto Flight 8B collapses the grate span and
plunges it back into the dark shaft.

#### Scenario: Chase climax collapses the top flight
- **WHEN** Okafor and Giles sprint onto the Deck 9 landing ahead of the Stalker
- **THEN** the Stalker lunges onto Flight 8B, the grated flight shears away beneath it, the Stalker drops into the pitch-black shaft below, and reloading a post-collapse checkpoint preserves the collapsed flight and dark lower decks

#### Scenario: Reduced flashing compliance during blackout cascade
- **WHEN** `reducedFlashing` is enabled during the floor-by-floor blackout
- **THEN** each killed deck's lights ramp smoothly off without rapid strobing (never exceeding 3 brightness changes per second)
