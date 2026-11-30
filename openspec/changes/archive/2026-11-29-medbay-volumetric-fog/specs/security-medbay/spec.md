## ADDED Requirements

### Requirement: Story-beat blood reveals in the medical bay
`R08` (Medical Bay) SHALL keep its clean sterile base architectural and prop materials while placing fresh story-beat blood decals in the Surgery door (`D_R08_R08b`) corner (at least 10 layered wall and floor smears, spatters, leaks, and pools) and smears/drips on the adjacent gurney, bio wash station, `lab_bench` counter/cabinet front, and med bed. None of these decals SHALL add colliders or encroach on walk spines, door clearances, or sightlines.

#### Scenario: Hidden under cyan standby, exposed under clinical white
- **WHEN** `R08` is viewed through the glass under its dim TAG-cyan (`#4fd6d0`) standby under-shelf strips before the overheads turn on
- **THEN** the dark crimson decals in the Surgery corner and on the counters/beds read dimly against the shadows
- **AND** once the clinical white (`#eef8ff`) overheads turn on, the blood pops clearly against the clean sterile tiles and furniture

#### Scenario: Zero collision impact
- **WHEN** `R08` loads with its Surgery-corner and counter/bed blood decals
- **THEN** no new colliders are added and `instrument_cart` remains the only prop collider within `2.5 m` of the centre pane

### Requirement: Lighting and fog fit the 12-light shared pool
`R07`, `R07a`, `R08`, and `R08b` SHALL use clear, low-density distance fog (`<= 0.025`), and their combined simultaneous pooled fill lights across `R07`, `R07a`, and `R08` SHALL not exceed 12 (matching Low's fill-light pool) so no visible light starves even with `R08`'s dynamic cyan under-shelf strips active. Secondary ceiling fixtures SHALL remain glow-only (`pool: false`). `R08` MAY also carry bounded shin-level volumetric floor mist (`volumetric-fog`) clear of eye-level sightlines.

#### Scenario: Shared 12-light pool is never exceeded
- **WHEN** the player stands in `R07` with `R08` visible through the glass and `D_R07_R07a` open into `R07a`
- **THEN** the total count of simultaneously pooled lights across `R07`, `R07a`, and `R08` (including `R08`'s cyan under-shelf strips, the light bar over the surgery door and the light over the far bed; the exam light over the beds is glow-only) is at most 12
- **AND** once `R08`'s overheads are active, `R08` keeps its primary key light focused over the instrument cart while `R07` stays dimmer than `R08` so the medical bay reads clearly through the glass

#### Scenario: Armory is brightly lit and frames the shotgun
- **WHEN** `D_R07_R07a` opens and the player looks into `R07a`
- **THEN** `R07a` is lit by a bright overhead ceiling light and a dedicated rack light illuminating the east shotgun rack so the Breacher stands out immediately

#### Scenario: Clear sight through the glass
- **WHEN** the level loads
- **THEN** `fogDensity` is at most `0.025` in `R07`, `R07a`, `R08`, and `R08b`

## MODIFIED Requirements

### Requirement: The medical bay is the lit room on backup power
Under backup power before Priya enters `R08`, `R08` SHALL sit in standby with its ceiling overheads off and only its dim TAG-cyan (`#4fd6d0`) under-shelf dynamic light strips lit beneath the back-wall overhead shelves, while `R07` stays on backup lights and `R08b` stays dim. Once Priya trips `R08`'s occupancy sensor (or on restore/jump past her entry), `R08`'s white overheads SHALL run at main-power brightness with dynamic shadow casting while the cyan strips remain at low standby, making `R08` the brightest room in view while keeping the player visible from `R08`.

#### Scenario: Standby before Priya enters
- **WHEN** Jay first enters `R07` under backup power before Priya crosses `D_R07_R08`
- **THEN** `R08`'s ceiling overheads are off and only its dim TAG-cyan under-shelf strips illuminate the back counters and shin-level mist, keeping `R07` dim so Priya's panic in the dark feels grounded

#### Scenario: Lit room seen from the dark
- **WHEN** `R08`'s occupancy-triggered overheads are on under backup power and the player stands in the viewing strip looking through the centre pane
- **THEN** the medical bay's average scene brightness is at least twice the security office's
- **AND** on Medium and High, the overhead lights cast live dynamic shadows from the cart, beds, Priya, and the creature

#### Scenario: The surgery stays dark
- **WHEN** the surgery door is open under backup power
- **THEN** the surgery is lit only by its dim, unreliable light, and is much darker than the medical bay

#### Scenario: Jay can be seen
- **WHEN** the player stands in the viewing strip under backup power
- **THEN** a view from the medical bay side at head height toward the strip shows the player lit by the security office's standby beacon and backup lights

## REMOVED Requirements

### Requirement: Lighting and fog fit the shared pool
**Reason**: The Low-tier shared fill-light pool is now 12 lights rather than 8, and `R08` adds dynamic cyan under-counter strips and bounded floor mist.
**Migration**: Replaced by `Lighting and fog fit the 12-light shared pool`.
