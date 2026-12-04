# scenery-creatures Specification

## Purpose
Creatures that are scenery, not enemies: a room's `pacers` walk a looped route inside a sealed space (a vault behind glass), drawn and animated only while their room is, shown or hidden by event or flag, with optional distant, muffled roars that never play over dialogue. Added by ep02-vault-checkpoint.

## Requirements

### Requirement: A room's scenery creatures pace their route
A room MAY list scenery creatures (`pacers`), each naming a creature (the juggernaut or the stalker) and a route of
points inside that room. With two or more points it SHALL walk its route as a loop on its own gait at a slow pace,
stand for a short random pause at the end of each lap, and walk it again, for as long as it is shown. With one point
it SHALL hold still there, facing that anchor's yaw, breathing and roaring but never walking; one marked `sits` (the
juggernaut only) SHALL sit there low on its haunches, its head bowed, and roar lifting its head without getting up. It
SHALL have no AI, no collider and no navigation, and SHALL never leave its route.

#### Scenario: The stalker in its vault
- **WHEN** the stalker's vault is drawn in `research_wing`
- **THEN** the stalker walks slowly along its loop inside the vault, its feet stepping, and after each lap stands for
  a few seconds before walking on

#### Scenario: The juggernaut in its vault
- **WHEN** the player stands at the Specimen Vault's glass in `research_wing`
- **THEN** the juggernaut sits where it is, facing the glass, its head bowed, its body breathing

#### Scenario: The juggernaut roars sitting
- **WHEN** the seated juggernaut roars
- **THEN** it lifts its head and opens its jaw, then settles back into the same sit, never standing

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
- **WHEN** the stalker walks its loop under the Stalker Vault's hanging lamp
- **THEN** its shadow moves across the vault floor with it, limb for limb

### Requirement: A scenery creature is lit only by lamps
A scenery creature SHALL be lit only by the point and spot lights that reach it. The level's ambient fill, its
directional key, its bounce probe and its reflection environment, which follow the room the camera is in, SHALL NOT
light it, so a creature in a dark vault stays dark when watched from a bright room.

#### Scenario: From the observation room
- **WHEN** the player watches the juggernaut from the lit observation room
- **THEN** it is lit only where the vault's lamp reaches it, and no brighter than when seen from inside its vault

### Requirement: A dark vault is lit only by its own lamps
A room marked `lampsOnly` SHALL be lit by its own lamps alone: its walls, floor, ceiling and props, the faces of its
doors inside it, and any scenery creature in it SHALL take no ambient fill, directional key, bounce or reflections from
the room the camera is in, and no light from a lamp hanging outside its cells, unshadowed pooled lights included. A
light carried at the player's eye (his flashlight, his muzzle flash) is not such a lamp: it SHALL light the room from
outside it as from inside. A door's face in the neighbouring room SHALL stay lit as that room is.

#### Scenario: The Specimen Vault through the glass
- **WHEN** the player looks into the Specimen Vault from the lit observation room
- **THEN** its walls, floor and door are black, and only what its own lamp reaches shows

#### Scenario: The vault door from the spine
- **WHEN** the player looks at the Specimen Vault's door from the spine
- **THEN** the door is lit like the spine around it

#### Scenario: A flashlight from the doorway
- **WHEN** the player stands outside an open dark vault and shines his flashlight in
- **THEN** the flashlight lights the vault's walls, floor and what lies in it, as it does once he steps inside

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
