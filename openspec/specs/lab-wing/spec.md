# lab-wing Specification

## Purpose
Defines the lab wing (R04 Lab B, R05 Lab Junction, R06 Pressure Door Hall) as a place: a clean, working lab wing that went bad an hour ago. Covers each room's role, the coolant line the bloom follows, what Lab B shows before and after the drop, the wing's look, and the two fight spaces with what they must keep for their sequences.

## Requirements

### Requirement: Room roles
The lab wing SHALL keep three rooms with these names and roles:
- R04 "Lab B": Voss's culture lab, with a culture column, a biosafety cabinet, a −80 freezer, an incubator stack, a storage cabinet and a ceiling vent the creature escapes through
- R05 "Lab Junction": the wing's decon junction, with an emergency shower and eyewash, PPE lockers, a hazmat suit rack and a directory sign
- R06 "Pressure Door Hall": a compartment boundary, with a watertight bulkhead, a dogging wheel, a pressure manifold and a status board

#### Scenario: Lab B through the gallery glass
- **WHEN** the blinds go up during the drop
- **THEN** the player sees the culture column behind Voss, and lab equipment against the walls

#### Scenario: Entering R05 after the drop
- **WHEN** Jay enters R05 after the drop
- **THEN** the emergency shower, the PPE lockers and the directory sign are visible from the doorway

#### Scenario: Lab B's vent from the gallery
- **WHEN** the player looks into Lab B from the gallery after the escape
- **THEN** the open ceiling vent and its hanging grate are in view

### Requirement: The coolant line
A single, continuous coolant line SHALL run from Lab B's culture column, through Lab B's service wall, along R05's ceiling and down R06 to Giles's bypass panel beside the south bulkhead. Every place it passes through a wall SHALL show a wall collar. The line SHALL carry a warped service panel on Lab B's service wall.

#### Scenario: Following the line
- **WHEN** the player walks from R05 into R06
- **THEN** the same line seen on R05's ceiling continues through the wall into R06 and ends at the panel where Giles works

### Requirement: The bloom follows the line
Bloom growth SHALL sit only on or beside the coolant line:
- R04: two or more growth masses and spreads
- R05: between one and three growths
- R06: at most two growths, including one at Giles's panel

Bloom outside the culture column SHALL be hidden until the drop's burst. It SHALL be shown on any load after the drop.

#### Scenario: Before the drop
- **WHEN** the player looks into Lab B from the gallery during the briefing
- **THEN** bloom shows only inside the culture column

#### Scenario: After the drop
- **WHEN** a save made after the drop is loaded
- **THEN** the bloom outside the column is visible in R04, R05 and R06

### Requirement: Clean finish, placed wear
The wing's walls, floors and ceilings SHALL use clean, rust-free materials. Wear SHALL come only from placed decals (at most 8 grime or stain decals per room), blood placed by the drop, and the bloom.

#### Scenario: No rust materials
- **WHEN** slice01 is built
- **THEN** no wall, floor or ceiling piece in R04, R05 or R06 uses a rust material slot

### Requirement: Lockdown light that keeps fights readable
After the drop, R05 and R06 SHALL be lit by red lockdown light plus one steady white work light over each fight's focus: the middle of R05, and Giles's panel in R06. Lab B SHALL keep neutral white light. Each wing room's distance fog density (its atmosphere's fog, not Lab B's floor mist) SHALL be at most 0.03.

#### Scenario: Cover-me under lockdown
- **WHEN** the cover-me fight runs
- **THEN** a steady white light falls on Giles and the floor around his panel

### Requirement: Lab B floor mist
Lab B SHALL read as cold: a volumetric floor mist (`volumetric-fog`) with a faint blue-white tint SHALL cover its floor from the start of the level, on any load, inside Lab B's walls and glass. It SHALL have the medical bay's shape and standby density (up to about `0.6 m` above the deck, at full density), and no sequence SHALL thin or thicken it. It SHALL take the room's live light, as any floor mist does. It veils blood and bodies on the floor and SHALL NOT be made opaque to hide them.

#### Scenario: The briefing view
- **WHEN** quality is High or Medium and the player looks into Lab B from the gallery once the blinds are up
- **THEN** shin-level mist lies over Lab B's floor behind the glass, and none appears in the gallery

#### Scenario: Under the red alarm
- **WHEN** the drop turns Lab B's lights to the red alarm
- **THEN** the mist takes the same colour as the light, and Voss can still be made out through it, though it veils her and the floor pool

#### Scenario: After the drop
- **WHEN** a save made after the drop is loaded
- **THEN** Lab B's mist is at the same full density as before the drop

### Requirement: Every Lab B light is a shadowed room light
Lab B SHALL claim all six of its ceiling fixtures as pooled room lights, each with its own id and opted in to shadows: the three nearest the gallery glass (`r04_ceil_glass_w`, `r04_ceil_glass_mid`, `r04_ceil_glass_e`), the two back corners (`r04_ceil_back_w`, `r04_ceil_back_e`) and Voss's key light (`r04_ceil_key`), the flickering fixture nearest her bench. All six SHALL share one neutral white. The `drop` sequence's room-wide light states (flicker, the red alarm, the blackout) SHALL reach all six.

#### Scenario: Voss's death on High
- **WHEN** quality is High and the player watches Voss die from the gallery
- **THEN** Voss, the gurney, the cart and the creature cast shadows from every Lab B fixture onto the floor, the benches and the walls, through the red alarm and the flicker

#### Scenario: Lab B on Low
- **WHEN** quality is Low and the player is in the gallery
- **THEN** the three Lab B lights nearest the glass light the room, and the other three fixtures still glow

### Requirement: R05 fight space
R05 SHALL have no fight. No enemy SHALL spawn in R05. The creature's passage SHALL be heard above R05's ceiling, along the
coolant line, moving from Lab B toward R06. `D_R04_R05` SHALL stay sealed for the rest of the level.

#### Scenario: Floor spawn has a source
- **WHEN** Jay enters R05 after the drop
- **THEN** bangs and scrapes are heard above the ceiling, each one nearer R06 than the last, and no enemy appears in R05

#### Scenario: The Lab B door stays shut
- **WHEN** the contact scene runs and when any later save is loaded
- **THEN** `D_R04_R05` is sealed

### Requirement: R06 fight space
R06 SHALL give the cover-me fight one enemy source and one enemy: a ceiling vent grate with bloom above the room, which
bursts open and drops the escaped Lab B creature. Before it bursts, the creature SHALL be heard crossing the ceiling
toward it. Giles's panel SHALL be beside the south bulkhead, on the coolant line. The hold point SHALL see the vent grate.
A 1.2 m clear lane SHALL run from the north door to Giles's spot.

#### Scenario: Every source in view but one
- **WHEN** Jay stands at the hold point facing south
- **THEN** the ceiling vent grate is in view

#### Scenario: The fight still resolves
- **WHEN** the creature is simulated against Giles and Jay
- **THEN** it reaches a target or is resolved by the enemy-encounters rules, and the group completes

### Requirement: What the wing keeps
The rebuild SHALL keep:
- every door id in the wing
- the sequences `drop`, `contact` and `cover_me` with their flags, objectives and checkpoints
- the lines of those sequences, apart from these: `contact_giles_01` and `contact_okafor_01` move to the Lab B escape in `drop`; `contact_okafor_03` and `contact_after_01` move to `cover_me`; `contact_okafor_02` is removed
- the anchor `labb_victim`, Voss's benches and her key light (`r04_ceil_key`)
- a clear sight line from the gallery glass to Voss's chest

The Lab Junction SHALL have no radio: the R05 console radio, its `r05_radio` anchor and the `ruined_radio_off` sequence are removed.

#### Scenario: Voss stays visible
- **WHEN** slice01 is built
- **THEN** no new prop in Lab B blocks the straight line from the gallery glass to `labb_victim` at chest height

#### Scenario: No radio after the contact fight
- **WHEN** the contact scene ends and the `cp_contact_clear` checkpoint saves
- **THEN** no radio music plays in the Lab Junction, and the level has no `r05_radio` anchor

#### Scenario: The legs lesson in R06
- **WHEN** the creature lands in R06
- **THEN** Okafor says "Legs! Take its legs!", and after it dies Okafor says "The legs. Did you see? It kept coming until it couldn't stand."

### Requirement: R06 entry threshold ceiling-grate ambush
Inside `R06` above the `D_R05_R06` entry threshold (`trig_r06_enter`), a recessed duct and breakable grate (`r06_entry_vent`) SHALL trigger a one-time ambush when Jay enters `R06` after `contact_done`. The grate SHALL blast onto the floor while a clawed arm lunges from the dark duct, deals non-lethal swipe damage (floor `>= 15 HP`) with a jolt and shriek, and retracts — keeping Jay's controls unlocked and `R05` enemy-free.

#### Scenario: Stepping into R06 after the contact blackout
- **WHEN** Jay walks through `D_R05_R06` into `R06` for the first time after `contact_done`
- **THEN** the threshold ceiling grate blasts loose onto the floor, a clawed arm lunges out of the recessed duct cavity and swipes across view, Jay takes non-lethal damage (remaining at >= 15 HP), and Jay retains full movement, look, and weapon control throughout

#### Scenario: Looking up after the ambush
- **WHEN** Jay looks up at the `R06` entry ceiling after the ambush
- **THEN** he sees a torn-open recessed dark duct cavity above him and the detached grate lying on the floor below

#### Scenario: Only once and restored cleanly
- **WHEN** Jay walks back over `trig_r06_enter`, or loads a save made after the ambush
- **THEN** the ambush does not replay, and on a post-ambush reload the entry grate rests already fallen on the floor
