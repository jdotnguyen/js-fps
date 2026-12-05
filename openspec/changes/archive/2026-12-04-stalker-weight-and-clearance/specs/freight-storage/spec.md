## ADDED Requirements

### Requirement: The Stalker fits every way it can go round the Mezzanine
The Mezzanine's north stair SHALL be 1.2 m wide, keeping its hall-side edge where it was, so that the gap between the stair's wall-side rail and the hall wall behind it is at least 1.85 m. The Stalker SHALL be able to pass through that gap and under the Mezzanine without any part of its body entering the stair, the wall, the deck or the columns.

#### Scenario: Running behind the stair
- **WHEN** the live Stalker's route takes it between the north stair and the wall behind it
- **THEN** it passes through upright without touching the stair rail or the wall
- **AND** Josh can still climb and descend the narrower stair

#### Scenario: Running under the Mezzanine
- **WHEN** the live Stalker's route takes it under the Mezzanine deck or catwalk
- **THEN** it crouches beneath them and no part of it passes through the deck, the catwalk or the columns

### Requirement: The aisle in front of the cabin window is clear
No prop SHALL stand on the Stalker's prowl route in the centre aisle in front of the cabin window, or where `rack_b` falls. The cart and the throwable canister on it SHALL stand clear of both, and the Stalker's patrol point SHALL lie on open floor.

#### Scenario: Prowling to the patrol point
- **WHEN** the live Stalker prowls between its home and its patrol point
- **THEN** it reaches the patrol point and turns back without stopping against any prop

#### Scenario: The canister is still there to throw
- **WHEN** Josh looks for the canister that stood on the cart
- **THEN** it lies on the cart in its new place and can be picked up and thrown as before

### Requirement: The Stalker never takes a gap narrower than its body
The live Stalker SHALL plan every route with its body's width, so that it never sets out through a gap between racks, walls, props or the Mezzanine that its body cannot pass without clipping. A noise it cannot reach that way SHALL be searched for from the nearest point it can reach.

#### Scenario: A narrow gap is in the way
- **WHEN** a thrown object lands beyond a gap narrower than the Stalker's body
- **THEN** the Stalker goes round by a wider way, or searches from the nearest point it can reach, and never pushes through the gap

## RENAMED Requirements

- FROM: `### Requirement: Global heavy-bass Stalker audio overhaul with hoof footsteps, Jurassic-Park purr, wet ooze idle, and warehouse echoes`
- TO: `### Requirement: Global heavy-bass Stalker audio with heavy footsteps, alert shriek, wing-beat swings, Jurassic-Park purr, wet ooze idle, and warehouse echoes`

## MODIFIED Requirements

### Requirement: Dual scripted rack knockdowns with Rapier physics cargo spill and North stair jump-scare

The Stalker SHALL topple two racks using ElevenLabs collapse SFX and Rapier rigid-body physics cargo spills: Knockdown #1 right after `02 RELEASE GRILLE` (watched from the Mezzanine) and Knockdown #2 as Josh descends the north stair, after the stair lamp falls and the Stalker lunges at the crash and flails into the rack beside it.

#### Scenario: Release grille and descend North Mezzanine stairs
- **WHEN** Josh activates `02 RELEASE GRILLE` and then descends the North Mezzanine staircase
- **THEN** Rack Knockdown #1 collapses with a loud ElevenLabs crash, tipping the rack mesh and collider across a return lane while Rapier dynamic crates and drums tumble out across the floor
- **AND** going down the north stair, the stair lamp's chain snaps and the lamp crashes to the floor below him, clear of the stair, still glowing where it lies, and the stair goes dark
- **AND** the Stalker lunges out of the dark onto the crash with the jump-scare stinger and finds nothing
- **AND** it flails, sweeping both claws wide in a rage, and its claws strike `rack_b` from the north lane where it stands, Knockdown #2: the rack falls south, away from it, into the centre aisle, and its cargo spills south across the aisle
- **AND** Josh whispers "It went for the noise."
- **AND** checkpoint restores cleanly reset both racks and all spilled Rapier bodies without stray debris or duplicate listeners

#### Scenario: The Stalker is the one that knocks each rack down
- **WHEN** either rack knockdown happens
- **THEN** the Stalker is seen charging into `rack_a` or flailing into `rack_b`, and the rack falls at the moment it hits (the stinger for Knockdown #2 plays on the lunge at the fallen lamp, before it)
- **AND** no rack falls while the Stalker is away from it; if it cannot reach the rack in time, that rack stays standing and the route past it stays open

#### Scenario: The flail throws the shelf cargo
- **WHEN** the Stalker's claws strike `rack_b` with physical interaction on
- **THEN** loose cargo near each claw is thrown off the shelves in the direction of that swing before the rack has fallen
- **AND** with physical interaction off, the rack still falls at the same moment and the scene plays the same without the thrown cargo

### Requirement: Anti-clipping live Stalker, LMB throwable rage-distractions, Reject Chute, and calm exit vestibule

In Act 4, the blind Stalker SHALL resolve per-frame `CollisionWorld` push-out, centerline-buffered pathing, and IK limb clamping so it never clips through racks. Small objects around the hall SHALL be pickable (`[E]`) and throwable with LMB, enraging the Stalker into a loud echoing roar before it charges the impact site, letting Josh escape through the open grille into the calm Port Transfer Vestibule.

#### Scenario: Throw an object with LMB or use the Reject Chute to escape without clipping
- **WHEN** Josh picks up a small object and throws it with LMB (or activates the Reject Chute switch) while the live Stalker hunts the hall
- **THEN** a thrown-object impact enrages the Stalker into a loud echoing roar before it charges the impact site without clipping through any rack
- **AND** Josh can cross safely through the green-lit Exit Grille into the calm Port Transfer Vestibule, completing the encounter once as the Exit Grille closes and locks behind him

#### Scenario: The Stalker never stands frozen
- **WHEN** the Stalker finishes a claw sweep or stops anywhere during the hunt
- **THEN** it keeps moving: it searches around the noise, sniffing and turning its head, and breathes and shifts while standing, until it moves on

#### Scenario: Charges are upright and hit hard
- **WHEN** the Stalker charges toward a noise with clear headroom above it
- **THEN** it runs upright at its full height rather than dropping into a low crouch
- **AND** when it strikes a rack, wall or object at speed, a loud metal impact sounds and sparks fly from the point of contact

#### Scenario: Spilled cargo does not stop it
- **WHEN** the Stalker runs through cargo spilled by a knockdown, or past a dropped spool or canister, with physical interaction on
- **THEN** the objects are shoved aside from its path and clatter as they go, and the Stalker neither slows nor passes through them

### Requirement: Global heavy-bass Stalker audio with heavy footsteps, alert shriek, wing-beat swings, Jurassic-Park purr, wet ooze idle, and warehouse echoes

Keeping `stalkerCatchRoar` unchanged, the Stalker's sounds SHALL be heavy and loud wherever it appears: heavy fleshy footsteps on concrete (lighter than the Juggernaut's, no hoof clack), a loud shriek when it is alerted, deep wing-beat swings, and two patrol/idle layers (a wet oozing sound and a deep raptor-style purr). In Freight Storage they SHALL carry `large_hall` reverb and wall/rack echo.

#### Scenario: Stalker patrols and hunts with echoing heavy-bass audio
- **WHEN** the live Stalker prowls, bounds, or reacts to a thrown distraction in Freight Storage
- **THEN** its heavy footsteps, wet oozing idle, deep bassy raptor purr, and distraction roar play loudly with heavy sub-bass and audible `large_hall` reverb + wall/rack slapback echo tails

#### Scenario: Its steps carry weight
- **WHEN** the Stalker walks or runs on a concrete floor
- **THEN** each footstep is a deep, fleshy thud of a heavy body with a short claw tick, heavier when it runs, and lighter than the Juggernaut's
- **AND** no footstep is a hoof-like clack

#### Scenario: It shrieks when alerted
- **WHEN** the Stalker hears a sound and turns toward it
- **THEN** it lets out a loud, piercing shriek from where it stands
- **AND** it shrieks no more often than once every few seconds, however many sounds it hears in that time

#### Scenario: Its swings sound huge
- **WHEN** the Stalker swings a claw wide in a sweep or a flail
- **THEN** the swing sounds like the beat of a huge dragon's wing: a deep whump of displaced air with a leathery snap
- **AND** no swing sounds like a thin whoosh or whistle

#### Scenario: It is heard across the hall
- **WHEN** the Stalker walks, runs, shrieks or swings 10 m from Josh
- **THEN** each sound is clearly audible over the hall's ambience and music
- **AND** its steps, shriek and swings, measured at the same distance and gain, stay within a set range below its distraction roar
