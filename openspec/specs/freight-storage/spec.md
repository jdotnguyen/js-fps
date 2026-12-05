# freight-storage Specification

## Purpose

Give solo Josh Burrill a tense, physically grounded 4-act horror crossing of the research wing's freight warehouse: blocked Mezzanine access until a rigged scientist-abduction blackout opens a blood-soaked route to the Hopper, true physical rotating fan shadows, safe flashlight search in the dark, a restrained predator tease on power restore, dual Rapier-physics rack knockdowns, echoing heavy-bass Stalker audio, LMB throwable rage-distractions, and a sound-driven escape into a calm exit corridor.

## Requirements

### Requirement: Solo arrival through double doors into a moody clean 4-row warehouse with gated mezzanine access

Josh SHALL enter alone (without Okafor or Giles) from the research wing's spine, through the freight entry hall and its double doors, into a moody, clean `32 × 24 m` 4-row racked hall with spotless TAG signage and an elevated `+2.2 m` Mezzanine reached by a single north stair. On arrival, all 5 West-to-East lanes to the Mezzanine SHALL be physically blocked, including a wide box wedged from the NW rack to the west end of the North Reject Hopper. Compass names in this spec are the hall's own, as it was authored; in the station the hall stands turned 180°.

#### Scenario: Enter and inspect the locked exit with Mezzanine access blocked
- **WHEN** Josh walks through the entry double doors into Freight Storage
- **THEN** he sees the moody clean 4-row racked hall, true rotating overhead fan shadows, locked red Exit Grille, and elevated Mezzanine across blocked east-west aisles (wide box at NW rack to Hopper west end, rolling wire cage in Lane 2, suspended hoist container in Lane 3, cargo barricades in Lanes 4–5)
- **AND** Josh cannot walk directly to the Mezzanine before trying the Exit Grille
- **AND** neither Okafor nor Giles is present

#### Scenario: Lane blockers look shoved aside by the creature
- **WHEN** Josh looks at the objects blocking the lanes on arrival
- **THEN** they sit at irregular angles off the floor grid, some tilted or jammed against racks, with spilled cargo, dents and floor scrape marks, while the racks, walls and signage stay clean
- **AND** Josh's movement is blocked by each object's actual rotated shape

#### Scenario: Reached from the spine
- **WHEN** Josh walks from the research wing's spine into the freight entry hall
- **THEN** the entry hall's double doors lead into the freight hall as before

### Requirement: Industrial freight connectors
The Freight Corridor (`freight_entry_hall`) and Port Transfer Vestibule (`freight_exit_vestibule`) SHALL use panelled
slate walls, painted concrete and exposed ceiling pipes from the `dock` palette. Shadow-casting fixtures SHALL light
the route through each connector. Lockers, cargo and equipment SHALL leave the through routes clear. Freight Storage
and the Port Transfer Vestibule SHALL declare mutual portal visibility across the dispatch gate opening so the lit
vestibule is visible from the warehouse when the gate raises, and the closing gate remains visible from the vestibule.
The Port Transfer Vestibule SHALL carry no directional sign, and lockers SHALL line its south wall from the gate end to
its east end wall.

#### Scenario: Entering freight and continuing through the exit
- **WHEN** Josh follows the Freight Corridor into storage and later crosses the exit grille
- **THEN** both connectors match the research spine, with warm and cool fixtures in the approach and cool fixtures in
  the vestibule
- **AND** looking through the raised Exit Grille from Freight Storage shows the lit Port Transfer Vestibule beyond
- **AND** the freight sign is readable from its approach

#### Scenario: Walking down the vestibule
- **WHEN** Josh walks east down the Port Transfer Vestibule from the grille
- **THEN** a row of lockers runs along the wall on his right to the end wall, no sign points at a wall, and the door
  into the service corridor stays clear

### Requirement: True physical overhead fan shadows synchronized with rotor power state

The overhead center exhaust fan SHALL cast real dynamic shadow-map shadows from a bright warm spotlight mounted above the physical fan assembly—casting shadows of the ceiling support cross-beams, duct ring, compact hub, and 5 spinning blades—rather than using a fake `cookie: "fan"` projector.

#### Scenario: Fan shadows slow and freeze in lockstep with blackout
- **WHEN** warehouse power is on, the overhead fan spotlight rivals the moving hoist light in brightness and casts bold, genuine rotating shadows of the 5 blades and ceiling support beams across the floor and racks
- **AND WHEN** warehouse power dies in Act 2 and the physical fan rotor coasts to a stop
- **THEN** the projected blade shadows slow down and freeze in exact 1:1 lockstep with the physical blades, and both the fan and its spotlight remain off when auxiliary power is restored in Act 3

#### Scenario: Blade shadows read as blades
- **WHEN** the fan turns under its light
- **THEN** each blade's shadow on the floor is a distinct band no wider than about 1.5 m, with lit floor between the blades, and the hub does not throw a large dark blob
- **AND** the ceiling beams and duct ring do not throw enlarged dark bars across the floor

#### Scenario: Nothing passes through the fan
- **WHEN** the hoist is in any pose or moving between poses
- **THEN** no part of the hoist, ceiling structure or other geometry intersects the turning blades

### Requirement: Denied exit triggers rigged crawling scientist cutscene, Hopper abduction, Lane 2 unblock, and 250+ blood trail

Trying the locked Exit Grille SHALL play a Station PA denial, then a loud crash in the hall that takes control and turns the camera, then Cutscene 1: a dying male scientist crawls out from between the North racks, half hidden by a rack end, and is dragged by the unseen Stalker through the smashed Lane 2 cage, over the Hopper's bin lip and up into its chute. The cutscene ends in blackout, leaving a 250+ photographic blood trail on the floor and the Hopper's real surfaces.

#### Scenario: Try the locked grille on arrival
- **WHEN** Josh uses the locked Exit Grille before restoring power
- **THEN** the Station PA announces the interlock lockout, loudly enough to hear across the hall
- **AND** after a couple of seconds a loud crash sounds as the lane cage is thrown aside, the cutscene's black bars come in and the camera turns toward the way out
- **AND** Cutscene 1 shows the blood-soaked scientist crawling face down out of the gap between the North racks, his upper body clearing the rack end while his legs stay hidden behind it
- **AND** he speaks only a weak, wet last breath of a few broken words, then a choked gasp when he is yanked back
- **AND** the warehouse lights die with the station's power-down sound, the Station PA reports the power failure in the dark after its own chime, and only once it has finished do the backup lamps flicker on and hold
- **AND** Lane 2 becomes walkable, revealing no body and at least 250 photographic CC0 blood decals (`public/assets/textures/blood/*.webp`) running from the W/E gap to and up the Hopper

#### Scenario: The drag looks and sounds physical
- **WHEN** the scientist is dragged from the gap to the Hopper
- **THEN** his body stays in contact with the floor, his hands claw at it, and no part of him passes through the floor, racks, cage or Hopper
- **AND** a creature's growl, breathing, steps and wet drag sound move along just ahead of him for the whole drag, followed by metal scraping, a crunch and an echo down the chute at the Hopper
- **AND** at most a forelimb of the Stalker is seen

#### Scenario: Hopper blood lies on the Hopper
- **WHEN** Josh inspects the Hopper after the blackout
- **THEN** every blood mark lies on a real surface (the bin front and lip, its inside, the chute face and lip from where the chute begins, or the wall behind) and none floats in the open gap between the bin and the chute

### Requirement: Searching the darkened hall with a flashlight is safe and atmospheric

After the blackout and before power is restored at the Mezzanine, Josh SHALL be able to navigate through the freshly smashed bloody Lane 2 corridor past the Hopper and climb to the Mezzanine with his flashlight at zero risk of death while quiet eerie tension music and lively ambient warehouse sounds play.

#### Scenario: Search in the dark toward the mezzanine
- **WHEN** Josh explores the darkened racks through the cleared blood-soaked route and climbs to the Mezzanine before restoring power
- **THEN** quiet eerie horror music and warehouse ambience play
- **AND** the Stalker does not attack or kill Josh during the blackout search

### Requirement: Mezzanine power restore brings back essential power only and opens Lane 3 via the hoist

The Mezzanine Control Cabin SHALL carry no interior room light fixture, relying on its glowing control consoles, and its west catwalk SHALL be unrailed. Operating `01 RESTORE POWER / PARK HOIST` SHALL restore only essential power: a Station PA says the supply is at partial capacity, three spotlights along the outer edge of the catwalk angled diagonally down into the hall flicker on and steady while the overhead fan, fan light and the rest of the hall's mains lights stay off, and the hoist lifts the Lane 3 container clear of the center aisle. The noise SHALL draw a roar from the dark. Operating `02 RELEASE GRILLE` afterwards SHALL open the exit, turn its lamp green, wake the live Stalker and save checkpoint `cp_freight_open`.

#### Scenario: Restore power and release the grille from the mezzanine
- **WHEN** Josh uses Restore Power / Park Hoist on the Mezzanine
- **THEN** the Station PA announces partial capacity with essential systems only
- **AND** the three catwalk-edge spotlights flicker on and steady facing diagonally down into the hall, while the overhead fan, fan light and every other mains light stay off
- **AND** two uplights on the catwalk deck outside the window, facing the ceiling and tilted slightly toward the glass, light the Stalker from below without lighting the cabin, and Josh's flashlight goes out when the reveal begins and stays unusable until it ends
- **AND** a creature's roar answers the breaker noise from somewhere in the dark
- **AND** the hoist lifts the Lane 3 container out of the center aisle
- **AND** trying Release Grille before restoring/parking stays locked with interlock feedback
- **AND** activating Release Grille opens the exit, turns its lamp green, wakes the live Stalker, and saves the checkpoint

#### Scenario: The hall stays dark for the hunt
- **WHEN** the grille is open and the live Stalker hunts
- **THEN** the hall is lit only by the diagonal catwalk-edge spotlights, the backup lights and Josh's flashlight

### Requirement: Cutscene 2 shows the blind Stalker at the cabin glass

After `01 RESTORE POWER / PARK HOIST`, the cabin's window shutters SHALL roll up on the Stalker standing on the unrailed catwalk outside the glass, about a metre from Josh, looking straight at him without seeing him, its head never passing through the shutters or the glass. It SHALL leave for the sound of the hoist, jumping cleanly off the open catwalk edge without rail clipping. Nobody dies in this scene, and Josh can look round but not move for about six seconds.

#### Scenario: The shutters roll up on it
- **WHEN** Josh operates Restore Power / Park Hoist in the cabin
- **THEN** a breaker clunk is followed by a distant roar, then the catwalk-edge spotlights flicker on
- **AND** the shutters roll up from the bottom, showing its claws, then its chest, then its face, and a single hit plays as the face clears
- **AND** it stands on the catwalk at the glass for about three seconds, still, breathing, head tilting and sniffing, facing Josh, without touching the glass, with only its breath and purr to be heard

#### Scenario: It goes for the hoist
- **WHEN** the stare ends
- **THEN** the hoist interlock clears and the hoist motor starts across the hall, its head snaps toward the sound, and it jumps cleanly off the unrailed catwalk edge onto the hall floor out of sight
- **AND** the hoist lifts the Lane 3 container out of the center aisle
- **AND** Josh can move again, the PA announces partial capacity, Josh whispers "...It didn't see me.", and then tells himself the next step is the second console to release the grille

#### Scenario: Restored after the reveal
- **WHEN** a checkpoint from after Cutscene 2 is restored
- **THEN** the scene does not replay and the shutters are up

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

### Requirement: Catch cutscene with guttural roar, Death Overlay, and clean checkpoint restores

If the live Stalker catches Josh, the game SHALL play a brief catch cutscene turning toward the creature with `stalkerCatchRoar` before displaying a Death Overlay (`Restart from Checkpoint` and `Return to Title`). Checkpoint restores SHALL reconstruct power, fan motion, barricades, knocked-down racks, Rapier cargo, grille, blood decals, objectives, lures, and Stalker state silently.

#### Scenario: Caught by the live Stalker and restarted cleanly
- **WHEN** the live Stalker catches Josh in unobstructed close contact
- **THEN** the camera whips to the Stalker with `stalkerCatchRoar` before presenting the Death Overlay with `Restart from Checkpoint` and `Return to Title`
- **AND** clicking `Restart from Checkpoint` silently restores the coherent checkpoint state with no duplicate listeners or leftover knocked-down physics debris

### Requirement: The exit vestibule leads back toward R16c
The freight exit vestibule SHALL open onto the research wing's service corridor, which leads to `R16c`, so that leaving
Freight Storage brings Josh back toward the arrival concourse.

#### Scenario: Leaving Freight Storage
- **WHEN** Josh crosses the green-lit Exit Grille into the exit vestibule and walks on
- **THEN** the service corridor takes him north into `R16c`

### Requirement: The encounter works where the hall stands
Every freight scene, light, hoist pose, blood mark, physics spill, Stalker path and checkpoint SHALL keep its place
relative to the hall, so the encounter plays the same in the research wing as it did in its own level.

#### Scenario: Played through in the research wing
- **WHEN** the freight encounter is played from arrival to exit in Episode 2's `research_wing` level
- **THEN** the fan shadows, both cutscenes, the hopper blood, both rack knockdowns, the lures, the chute and the checkpoints behave as this spec describes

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
