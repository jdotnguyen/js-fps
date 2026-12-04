# scenery-creatures Specification

## Purpose
Creatures that are scenery, not enemies: a room's `pacers` walk a looped route inside a sealed space (a vault behind glass), drawn and animated only while their room is, shown or hidden by event or flag, with optional distant, muffled roars that never play over dialogue. Added by ep02-vault-checkpoint.

## Requirements

### Requirement: A room's scenery creatures pace their route
A room MAY list scenery creatures (`pacers`), each naming a creature (the juggernaut or the stalker) and a route of at
least two points inside that room. Each SHALL walk its route as a loop on its own gait at a slow pace, stand for a
short random pause at the end of each lap, and walk it again, for as long as it is shown. It SHALL have no AI, no
collider and no navigation, and SHALL never leave its route.

#### Scenario: The juggernaut in its vault
- **WHEN** the player stands at the Specimen Vault's glass in `research_wing`
- **THEN** the juggernaut walks slowly along its loop inside the vault, its feet stepping, and after each lap stands for
  a few seconds before walking on

#### Scenario: A route point outside its room
- **WHEN** a level lists a pacer whose route has a point outside its room's cells, or names an anchor that does not exist
- **THEN** the content tests fail naming the pacer

### Requirement: Scenery creatures cost nothing out of view
A scenery creature SHALL be drawn, and its gait and rig updated, only while its room is drawn. Its model SHALL be
loaded and prepared with the session, before the loading screen fades, and only in a level that lists a pacer of that
creature. A model that cannot be loaded SHALL leave the session running with a warning naming it.

#### Scenario: Far end of the wing
- **WHEN** the player stands in the docking bay, where neither vault is drawn
- **THEN** neither vault creature is drawn or animated

#### Scenario: Episode 1
- **WHEN** an Episode 1 session loads
- **THEN** it loads no scenery creature

### Requirement: Scenery creatures cast moving shadows
A drawn scenery creature SHALL cast shadows from the shadow-casting lights that reach it, and its shadow SHALL follow its
gait and rig every frame. A hidden creature, or one whose room is not drawn, SHALL leave no shadow behind.

#### Scenario: Under the vault lamp
- **WHEN** the juggernaut walks its loop under the Specimen Vault's hanging lamp
- **THEN** its shadow moves across the vault floor with it, limb for limb

### Requirement: Scenery creatures can be hidden
A scenery creature SHALL be hidden or shown by the bus event `pacer:show {id, show}`, and SHALL stay hidden while the
flag its data names in `hiddenWhen` is set. A level reset SHALL undo the event's effect. A creature told to hide while
the player can see it (its room drawn and its body inside the view) SHALL stay, walking, until he cannot, then go; one
he cannot see SHALL go at once.

#### Scenario: The vault found empty
- **WHEN** a scene emits `pacer:show` with the juggernaut pacer's id and `show: false` while the player is not looking
  at the Specimen Vault
- **THEN** the Specimen Vault is empty from that frame on

#### Scenario: Hidden while watched
- **WHEN** the juggernaut's `hiddenWhen` flag is set while the player is watching it through the glass
- **THEN** it keeps pacing until he looks away, and is gone when he looks back

### Requirement: A scenery creature can roar behind its glass
A scenery creature MAY roar: every so often, at random within its interval, while it is shown and the player is near
it, it SHALL play one of its roar sounds low-passed and pitched down from where it stands, and act a roar if its rig
has one. It SHALL NOT roar while a line of dialogue is being spoken, nor within three seconds after one.

#### Scenario: Waiting at the vault desk
- **WHEN** Josh waits near the vaults with nobody talking
- **THEN** every half minute or so the juggernaut's roar is heard, deep and muffled, from inside its vault

#### Scenario: During the guards' conversation
- **WHEN** a roar falls due while Kerrigan is talking
- **THEN** it waits until three seconds after the last line ends
