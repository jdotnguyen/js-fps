# security-medbay Specification

## Purpose
Defines the visual look, lighting budget, atmosphere, and purposeful room dressing of the security and medical wing (`R07` Security Office, `R07a` Armory, `R08` Medical Bay, and `R08b` Surgery), bringing them up to the clean standard of the rest of Station Thalassa while preserving all gameplay clearances and `medbay-attack` staging.

## Requirements

### Requirement: Clean architectural finish across R07, R07a, R08, and R08b
The walls, ceilings, floors, trim, door surrounds, door panels, and glass partition framing in `R07` (Security Office), `R07a` (Armory), `R08` (Medical Bay), and `R08b` (Surgery) SHALL use clean, rust-free, peeling-paint-free materials. Wear SHALL come only from scripted story beats (such as blood and glass damage during the attack), never from base architectural textures.

#### Scenario: Sterile medical bay and surgery
- **WHEN** `R08` (Medical Bay) and `R08b` (Surgery) are built
- **THEN** their lower walls use clean white wall tiles, their upper wall band above the tiles uses clean clinical teal, their ceilings use the clean office ceiling, their floors use clean lab tile, and no surface uses a worn or peeling-paint material slot

#### Scenario: Clean institutional security office
- **WHEN** `R07` (Security Office) is built
- **THEN** its walls use clean slate with a clean upper band, its ceiling uses the clean office ceiling, its glass partition and door frames use clean slate and brushed steel trim, and no surface uses a worn or peeling-paint material slot

#### Scenario: Brighter armory walls
- **WHEN** `R07a` (Armory) is built
- **THEN** its walls override the security palette with lighter clean wall panels (`cleanWall`) and a clean office ceiling so the armory reads visibly lighter than `R07`

### Requirement: Clean prop finishes in security and medical rooms
Props placed in `R07`, `R07a`, `R08`, and `R08b` SHALL use clean materials consistent with the room's clean palette instead of worn or peeling paint.

#### Scenario: Medical beds read sterile
- **WHEN** a `med_bed` prop is built in a room with a clean palette
- **THEN** its bed frame and monitor housing use clean architectural materials rather than `paintBone` or `paintDark`

#### Scenario: Security console bank and armory racks read clean
- **WHEN** `console_bank` or `armory_rack` is built in a room with a clean palette
- **THEN** its cabinet, bezel, and storage cases use clean materials rather than `paintDark` or `paintTeal`

### Requirement: Purposeful dressing preserves every clearance and sightline
Purposeful room additions in `R07`, `R07a`, `R08`, and `R08b` (such as medical scrub/storage fixtures, security wall boards, wall clocks, and desktop items) SHALL stay inside each room's inner wall faces, stay clear of wall trim keepouts, and preserve every door clearance, walk spine, viewing strip, attack stage, creature lane, and camera sightline required by existing sequences and tests.

#### Scenario: Security office additions keep paths and wall trim clear
- **WHEN** `R07` loads with its security dressing additions
- **THEN** no prop collider enters the central spine (`x: -1.5..1.5`), the glass viewing strip (`z: 44.6..45.75`), or within `1.2 m` of `D_R06_R07`, `D_R07_R07a`, `D_R07_R09`, or `D_R07_R08`
- **AND** no wall-mounted prop overlaps wall pilasters, trim rails, or cable trays

#### Scenario: Medical bay additions keep the stage and creature lane clear
- **WHEN** `R08` loads with its clinical dressing additions (such as a scrub sink, glass-door supply cabinet, and wall clock)
- **THEN** `instrument_cart` remains the only prop collider within `2.5 m` of the centre pane
- **AND** the east creature lane and all `R08`/`R08b` camera sightlines and anchors remain clear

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

### Requirement: A security post overlooking a working ward

Security SHALL form a dim working post around a substantial observation window. Beyond it, the Medical Bay SHALL have a continuous clinical interior with panel lighting, a reflective lab tile floor, curtained bed bays, bedside services, a nurses’ work area and a clear route to Surgery. The clean finishes SHALL remain legible under backup light.

#### Scenario: Inspect the ward across the viewing strip

- **WHEN** walking through Security and along the glass in the `slice01` browser jump `r07`, then comparing the view at `r08_attack`
- **THEN** the desk, communication controls and deep window reveal frame a brighter ward with the surgical entrance visible beyond the beds
- **AND** ceiling tracks, hanging fabric, bed frames, linens, equipment and supply storage give the ward depth from both ends of the window
- **AND** turning back into Security shows the same finished floor, ceiling and wall treatment around the control station and doors

### Requirement: Priya’s interrupted shift is visible from Security

The view from Security SHALL frame Priya against the lit Medical Bay with the personal details of her interrupted shift nearby. Bedside screens and curtains SHALL leave the rescue and the surgical entrance visible from the player’s viewing area.

#### Scenario: Find Priya and the coffee

- **WHEN** playing the `slice01` browser jump `r07` and walking along the Security glass during the rescue
- **THEN** the eye goes first to Priya in the brighter ward
- **AND** the player can find the coffee and cardigan from the viewing strip without entering the ward

#### Scenario: Follow the interruption

- **WHEN** playing the `slice01` browser jump `r08_attack` from the security office
- **THEN** movement at the surgery door and the action around Priya and Okafor remain visible through the panes
- **AND** the dressing leaves the existing glass damage and timed blood reveals readable
