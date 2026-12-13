# freight-storage Specification

## Purpose

Josh Burrill enters the Research Wing's freight warehouse alone to find Neil. After Neil's abduction and the blackout, Josh follows the blood trail and emergency lights to the Mezzanine without a flashlight. Restoring power brings the Stalker to the cabin glass. Its charge can bring down one rack. Josh must listen for the creature and use noise to draw it away from his route to dispatch and the exit corridor.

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
- **AND** the Freight Storage sign above the spine's freight door is readable from the spine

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

Trying the locked Exit Grille SHALL play a Station PA denial, then a loud crash in the hall that takes control and turns the camera, then Cutscene 1: Neil Ashby crawls out from between the North racks, half hidden by a rack end, and is dragged by the unseen Stalker through the smashed Lane 2 cage, over the Hopper's bin lip and up into its chute. The cutscene ends in blackout, with a loud station-wide shutdown sound, leaving a 250+ photographic blood trail on the floor and the Hopper's real surfaces.

#### Scenario: Try the locked grille on arrival
- **WHEN** Josh uses the locked Exit Grille before restoring power
- **THEN** the Station PA announces the interlock lockout, loudly enough to hear across the hall
- **AND** after the denial ends and a brief quiet beat a loud crash sounds as the lane cage is thrown aside, the cutscene's black bars come in and the camera turns toward the way out
- **AND** Cutscene 1 shows the blood-soaked scientist crawling face down out of the gap between the North racks, his upper body clearing the rack end while his legs stay hidden behind it
- **AND** Josh recognizes him by name. Neil looks toward him and pleads weakly for Josh’s help, gasping as a shadow crosses the floor and he is yanked back. Their voices and captions are clear of the PA
- **AND** the warehouse lights die with the station's power-down sound, the fan coasts down, motors die and relays drop away. After the unseen drag reaches the chute the Station PA reports the power failure in the dark after its own chime, and only once it has finished do the backup lamps flicker on and hold
- **AND** Lane 2 becomes walkable, revealing no body and at least 250 photographic CC0 blood decals (`public/assets/textures/blood/*.webp`) running from the W/E gap to and up the Hopper

#### Scenario: The blackout is loud
- **WHEN** the warehouse lights die at the end of Cutscene 1
- **THEN** a loud mechanical and electrical shutdown plays at the player: a heavy relay slam, a dying electrical whine and a transformer thunk, at least as loud as the Station PA's chime
- **AND** it is heard at the same loudness wherever Josh stands in the hall, not as a sound placed at the ceiling

#### Scenario: The drag looks and sounds physical
- **WHEN** the scientist is dragged from the gap to the Hopper
- **THEN** while visible his body stays in contact with the floor, his hands claw at it, and no part of him passes through the floor, racks, cage or Hopper
- **AND** a creature's growl, breathing, steps and wet drag sound move along just ahead of him for the whole drag, followed by metal scraping, a crunch and an echo down the chute at the Hopper
- **AND** the Stalker remains hidden apart from its shadow. Neil disappears behind the rack before the blackout. Josh regains control and hears the journey to the chute in darkness

#### Scenario: Hopper blood lies on the Hopper
- **WHEN** Josh inspects the Hopper after the blackout
- **THEN** every blood mark lies on a real surface (the bin front and lip, its inside, the chute face and lip from where the chute begins, or the wall behind) and none floats in the open gap between the bin and the chute

### Requirement: Mezzanine power restore brings back essential power only and opens Lane 3 via the hoist

The Mezzanine Control Cabin SHALL carry no interior room light fixture, relying on its glowing control consoles, and its west catwalk SHALL be unrailed. Operating `01 RESTORE POWER / PARK HOIST` SHALL restore only essential power, with no Station PA announcement: three spotlights along the outer edge of the catwalk angled diagonally down into the hall flicker on and steady while the overhead fan, fan light and the rest of the hall's mains lights stay off, and the hoist lifts the Lane 3 container clear of the center aisle. The noise SHALL draw a roar from the dark. Operating `02 RELEASE GRILLE` afterwards SHALL open the exit, turn its lamp green, wake the live Stalker and save checkpoint `cp_freight_open`.

#### Scenario: Restore power and release the grille from the mezzanine
- **WHEN** Josh uses Restore Power / Park Hoist on the Mezzanine
- **THEN** no Station PA announcement plays
- **AND** the three catwalk-edge spotlights flicker on and steady facing diagonally down into the hall, while the overhead fan, fan light and every other mains light stay off
- **AND** two uplights on the catwalk deck outside the window, facing the ceiling and tilted slightly toward the glass, light the Stalker from below without lighting the cabin, and Josh remains without a flashlight
- **AND** a creature's roar answers the breaker noise from somewhere in the dark
- **AND** the hoist lifts the Lane 3 container out of the center aisle
- **AND** trying Release Grille before restoring/parking stays locked with interlock feedback
- **AND** activating Release Grille opens the exit, turns its lamp green, wakes the live Stalker, and saves the checkpoint

#### Scenario: The hall stays dark for the hunt
- **WHEN** the grille is open and the live Stalker hunts
- **THEN** the hall is lit only by the diagonal catwalk-edge spotlights, the backup lamps, reveal uplights where active and local equipment indicators. Josh has no flashlight

### Requirement: Cutscene 2 shows the blind Stalker at the cabin glass

After `01 RESTORE POWER / PARK HOIST`, the cabin's window shutters SHALL roll up on the Stalker standing on the unrailed catwalk outside the glass, about a metre from Josh, looking straight at him without seeing him, its head never passing through the shutters or the glass. Josh SHALL startle when the shutters are fully up. It SHALL leave for the sound of the hoist, jumping cleanly off the open catwalk edge without rail clipping. Nobody dies in this scene, and Josh can look round but not move until the creature drops away.

#### Scenario: The shutters roll up on it
- **WHEN** Josh operates Restore Power / Park Hoist in the cabin
- **THEN** a breaker clunk is followed by a distant roar, then the catwalk-edge spotlights flicker on
- **AND** the shutters roll up from the bottom, showing its claws, then its chest, then its face, and a single hit plays as the face clears
- **AND** it stands on the catwalk at the glass for about four seconds after the shutters rise, facing Josh without touching the glass. Its breath and purr dominate the quiet after his startle

#### Scenario: Josh jumps when the shutters are up
- **WHEN** the shutters finish rolling up on the Stalker
- **THEN** Josh's view jolts back as he jumps, and his aim is where it was once the jolt settles
- **AND** he says a short, stifled startled line in his own voice, under his breath, finished before the hoist motor starts
- **AND** the Stalker does not react to it
- **AND** with reduced motion on, the jolt is smaller and the line plays the same

#### Scenario: It goes for the hoist
- **WHEN** the stare ends
- **THEN** the hoist motor starts across the hall, its head snaps toward the sound, and it jumps cleanly off the unrailed catwalk edge onto the hall floor out of sight
- **AND** the hoist lifts the Lane 3 container out of the center aisle
- **AND** Josh can move again, and within about half a second he whispers "...It didn't see me.", then falls quiet without narrating the second console
- **AND** no Station PA line plays between his freedom and that whisper

#### Scenario: Restored after the reveal
- **WHEN** a checkpoint from after Cutscene 2 is restored
- **THEN** the scene does not replay, the shutters are up, and neither the startle nor his lines play again

### Requirement: Anti-clipping live Stalker, LMB throwable rage-distractions, Reject Chute, and calm exit vestibule

In Act 4, the blind Stalker SHALL resolve per-frame `CollisionWorld` push-out, centerline-buffered pathing, and IK limb clamping so it never clips through racks. Small objects around the hall SHALL be pickable (`[E]`) and throwable with LMB, drawing the Stalker to a reachable point by the impact, letting Josh escape through the open grille into the Port Transfer Vestibule. The Stalker SHALL stay in the world after the escape: it SHALL NOT be hidden or put to sleep when Josh passes the grille.

#### Scenario: Throw an object with LMB or use the Reject Chute to escape without clipping
- **WHEN** Josh picks up a small object and throws it with LMB (or activates the Reject Chute switch) while the live Stalker hunts the hall
- **THEN** it orients to the thrown impact or the falling bin, gives a distinct charge cue and pursues that noise around the racks. A committed throw response can include a loud echoing roar
- **AND** if he takes the opening Josh can cross safely through the green-lit Exit Grille into the Port Transfer Vestibule, completing the encounter once as the Exit Grille closes and locks behind him

#### Scenario: The Stalker is still there after the escape
- **WHEN** Josh has crossed the grille and looks back through it from the vestibule
- **THEN** the Stalker is still in the hall, seen where it is, and is never made to vanish while Josh can see it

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

### Requirement: Global heavy-bass Stalker audio with heavy footsteps, alert shriek, wing-beat swings, Jurassic-Park purr, and warehouse echoes

The Stalker SHALL retain its catch roar, weighty steps, deep swings and raptor-like purr. Freight SHALL use warehouse reverb, clear direct footsteps, selective reflections and distinct, restrained hunting calls. Distance and intervening walls outside the hall SHALL contain it.

#### Scenario: Stalker patrols and hunts with echoing heavy-bass audio
- **WHEN** the live Stalker prowls, bounds, or reacts to a thrown distraction in Freight Storage
- **THEN** its heavy footsteps, deep bassy raptor purr, and distraction roar play loudly with heavy sub-bass and audible `freight_hall` reverb
- **AND** its roar and major impacts carry wall reflections while the breath and step direction stay distinct

#### Scenario: Its steps carry weight
- **WHEN** the Stalker walks or runs on a concrete floor
- **THEN** each footstep is a heavy body's thud with a sharp, distinct attack ahead of its low body and a short tail, heavier when it runs, and lighter than the Juggernaut's
- **AND** its walking and running steps are one family of sounds: a walking step is a softer, slightly deeper version of a running one
- **AND** no footstep is a hoof-like clack, and no footstep or hand landing carries a claw tick, a scrape, a light patter, or a burst of high hiss at its start
- **AND** successive steps vary, drawn from several takes in several treatments

#### Scenario: Its claws scrape now and then
- **WHEN** the Stalker walks or runs for several steps
- **THEN** no claw scrape is heard on any step; its steps are the bass thuds alone (the scrape layer was removed after
  playtest, since its claws are not seen touching the floor)

#### Scenario: In the same room it is heard clean
- **WHEN** Josh is in Freight Storage while the Stalker walks or runs there
- **THEN** each step is heard unmuffled and once, with the room's reverb, and no delayed, filtered or detuned copy of it follows

#### Scenario: The wet idle sits under it
- **WHEN** the Stalker stands or prowls near Josh
- **THEN** only its breathing and purr are heard from it between steps, and no wet oozing or dripping loop plays

#### Scenario: It shrieks when alerted
- **WHEN** the Stalker gives a full alert on committing to a threat
- **THEN** it lets out a loud, piercing shriek from where it stands
- **AND** it shrieks no more often than once every few seconds, however many sounds it hears in that time. Suspicion and routine reorientation need no shriek

#### Scenario: Its swings sound huge
- **WHEN** the Stalker swings a claw wide in a sweep or a flail
- **THEN** the swing sounds like the beat of a huge dragon's wing: a deep whump of displaced air with a leathery snap
- **AND** no swing sounds like a thin whoosh or whistle

#### Scenario: It is heard across the hall
- **WHEN** the Stalker walks, runs, shrieks or swings 10 m from Josh
- **THEN** each sound is clearly audible over the hall's ambience and music
- **AND** the existing loudness bounds for movement, purr and hand landings relative to the distraction roar are preserved. Intentional listening pauses are quiet

#### Scenario: Heard from beyond the hall
- **WHEN** the Stalker moves in Freight Storage while Josh is in the service corridor or the Sector Comms Post
- **THEN** its sounds are muffled and faint, never louder than the room's own speech and ambience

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
- **THEN** the fan shadows, both cutscenes, the hopper blood, the single rack impact when reached, the stair investigation, the lures, the chute and the checkpoints behave as this spec describes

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
No prop SHALL stand on the Stalker's prowl route in the centre aisle in front of the cabin window, or block the route to dispatch. The cart and the throwable canister on it SHALL stand clear of both, and the Stalker's patrol point SHALL lie on open floor.

#### Scenario: Prowling to the patrol point
- **WHEN** the live Stalker prowls between its home and its patrol point
- **THEN** it reaches the patrol point and turns back without stopping against any prop

#### Scenario: The canister is still there to throw
- **WHEN** Josh looks for the canister that stood on the cart
- **THEN** it lies on the cart clear of these routes and can be picked up and thrown as before

### Requirement: The Stalker never takes a gap narrower than its body
The live Stalker SHALL plan every route with its body's width, so that it never sets out through a gap between racks, walls, props or the Mezzanine that its body cannot pass without clipping. A noise it cannot reach that way SHALL be searched for from the nearest point it can reach.

#### Scenario: A narrow gap is in the way
- **WHEN** a thrown object lands beyond a gap narrower than the Stalker's body
- **THEN** the Stalker goes round by a wider way, or searches from the nearest point it can reach, and never pushes through the gap

### Requirement: Freight objectives name each step
Freight Storage's objectives SHALL name each thing Josh must do next, each with its own target, in this order: open the freight gate, restore power at the Mezzanine, release the gate, escape through the gate.

#### Scenario: Arriving in the hall
- **WHEN** Josh walks into the freight corridor
- **THEN** the objective reads as opening the freight gate, and its marker points at the gate

#### Scenario: After the blackout
- **WHEN** the backup lamps come on after Cutscene 1
- **THEN** the gate objective completes and the objective reads as restoring power at the Mezzanine, its marker on the first console

#### Scenario: Looking at the second control early
- **WHEN** the shutters are up and the hoist is still moving
- **THEN** the release control stays visibly interlocked and the objective does not direct Josh to use it

#### Scenario: After the hoist parks
- **WHEN** the hoist is parked after Cutscene 2
- **THEN** the power objective completes and a release-the-gate objective is set, its marker on the second console

#### Scenario: Gate open
- **WHEN** Josh releases the gate
- **THEN** the release objective completes and the escape objective points at the gate without requiring a diversion

#### Scenario: Loading a checkpoint
- **WHEN** a freight checkpoint is restored
- **THEN** the objective shown is the one for the step the checkpoint stands at

### Requirement: The spine door locks at the blackout
When the power dies at the end of Cutscene 1, the door between the research spine and the freight corridor SHALL lock. The corridor's inner door into the hall SHALL stand jammed open from then on, so the hall and the corridor are one space for Josh and the Stalker.

#### Scenario: Trying to leave the way he came
- **WHEN** Josh walks back up the freight corridor after the blackout
- **THEN** the inner door stands jammed open and the spine door is locked, with locked feedback when used

#### Scenario: Loading a checkpoint after the blackout
- **WHEN** a checkpoint from after the blackout is restored
- **THEN** the spine door is locked and the inner door is jammed open

### Requirement: The Stalker can hunt into the freight corridor
During the live hunt the Stalker SHALL be able to follow a noise or Josh out of the hall into the freight corridor through the jammed-open inner door, and catch him there.

#### Scenario: Hiding in the corridor
- **WHEN** Josh runs into the freight corridor and makes a noise the Stalker hears
- **THEN** the Stalker comes through the inner door into the corridor toward the noise, without clipping the door frame

#### Scenario: Coming back into the corridor
- **WHEN** Josh walks into the freight corridor again during the hunt
- **THEN** the Stalker stays where it is and is not moved back to its home

### Requirement: The Stalker charges the closing gate
When Josh crosses the grille into the vestibule and the grille closes behind him, the Stalker SHALL come for the grille and slam into its bars once it reaches them. It SHALL then turn back into the hall, and once it is out of Josh's view it SHALL be put to rest for the rest of Josh's act: silent, never shown again, and never moved while seen. The slam SHALL be seen and heard from the vestibule.

#### Scenario: Watching it come
- **WHEN** Josh crosses the grille and turns to watch the hall while the Stalker is in view
- **THEN** it runs at the grille in plain sight and slams into the bars, which shake with a distinct heavy metal impact after the gate has shut. Closing, locking and the body strike are distinguishable. Vibration reaches the vestibule without turning Josh or presenting a clearance toast

#### Scenario: Backing into the vestibule
- **WHEN** Josh backs through the grille watching it, and the Stalker is out of sight
- **THEN** it comes from the dark along one side of the hall and comes into view from that side before it slams the bars
- **AND** it never appears in the open in front of him

#### Scenario: After the slam
- **WHEN** the Stalker has slammed the grille and Josh walks on to the service corridor and the Sector Comms Post
- **THEN** it has turned away into the dark and is no longer heard

### Requirement: The Stalker never appears in view
The Stalker SHALL never be shown, hidden or moved instantly where Josh can see it. A place counts as seen when it is on Josh's screen, has a clear line of sight from his eyes and is lit by any available light. Any instant reposition SHALL happen only at a place that is not seen, and a place that cannot be reached that way SHALL be reached by moving there.

#### Scenario: A reposition while watched
- **WHEN** the Stalker's next move would be an instant reposition to a place Josh can see
- **THEN** it moves there through the hall instead, or waits until the place is out of sight

#### Scenario: A load or restore
- **WHEN** a checkpoint is restored while the hall is in view
- **THEN** the Stalker is already at its restored place on the first frame, and does not pop in afterwards

### Requirement: Echoes come off the hall's own walls
Every echo copy of a Freight Storage sound SHALL play from a point on or just inside the hall's real walls in the level it stands in, on the side nearest the sound.

#### Scenario: A roar near the Hopper
- **WHEN** the Stalker roars in the hall
- **THEN** its echo copies play from the hall's walls, within the hall, not from points outside it

### Requirement: The hoist's start draws the Stalker's roar
In Cutscene 2, when the stare at the cabin glass ends, the hoist SHALL start with a loud industrial noise from across
the hall (a heavy motor and gearbox lurching into motion, steel grinding and clanking), loud enough to be what draws
the Stalker. As its head snaps toward the sound it SHALL roar toward the hoist, not snarl, before it jumps off the
catwalk.

#### Scenario: The hoist starts
- **WHEN** the Stalker has stood at the cabin glass for its stare
- **THEN** the hoist lurches into motion with a loud industrial grind and clank across the hall, clearly heard before the responding roar. The Stalker's head
  snaps toward it and it roars that way, then it jumps off the catwalk out of sight

### Requirement: Entering freight starts its objective and saves once

On the first entry into Freight Storage from the Research Spine before the blackout, the game SHALL activate the gate objective and save the freight entry checkpoint once, even when the camera crosses the doorway before the player's feet. Re-entering the hall SHALL preserve later progress.

#### Scenario: Looking down while crossing the doorway

- **WHEN** the camera enters the freight entry hall from the spine while the player's feet still register in the spine
- **THEN** the gate objective becomes active and cp_freight_entry is saved

#### Scenario: Crossing the same doorway again

- **WHEN** the player returns through the doorway after the freight entry checkpoint
- **THEN** entry does not reset the encounter or take the same checkpoint again

### Requirement: A readable disturbance across the storage floor
Freight Storage SHALL frame the suspended load against the depth of the rack rows. Individual cargo silhouettes, the skewed cage and local scrape marks SHALL distinguish disturbed lanes from the working warehouse. The dispatch grille and raised control booth SHALL remain distinct destinations as the player moves through the hall.

#### Scenario: First look from the entry hall
- **WHEN** Josh walks through the double doors from `freight_entry` and looks across the lanes
- **THEN** the low hanging load stands out beneath the bridge, the displaced cage has a visible path of disturbance and the raised booth is distinguishable from the red dispatch grille
- **AND** adjacent racks show different loading patterns and gaps, with no repeated damage stamp or apparent clear shortcut through blocked lanes

#### Scenario: The same hall under essential power
- **WHEN** Josh searches from `freight_dark`, restores power from `freight_booth` and returns to the floor
- **THEN** the swinging lamp, blood trail and booth lights reveal the route through the dark hall, then the parked load clears the correct lane and the essential lights leave the remaining obstructions legible

#### Scenario: Through the gate
- **WHEN** Josh escapes from `freight_open` and looks back from the transfer vestibule
- **THEN** the open grille frames the changing light between hall and vestibule, with the pursuing creature and closing gate visible through the opening until it shuts

### Requirement: Josh enters looking for Neil
Josh SHALL have time to explore the running warehouse before the denial. A solitary distant object falls and Josh quietly calls for Neil without an answer. An immediate grille attempt SHALL take priority over any unfinished arrival cues.

#### Scenario: Pausing among the racks
- **WHEN** Josh lingers on entry
- **THEN** the call and isolated clatter happen once, the fan and moving shadows continue and the abduction waits for the grille

#### Scenario: Going straight to dispatch
- **WHEN** Josh tries the gate immediately
- **THEN** no late entrance call interrupts the denial or Neil’s plea

### Requirement: The dark crossing is safe and readable without a flashlight
Josh SHALL be safe from attack until he restores power. After the blackout the disturbed cage, blood, swinging hopper light, stair silhouette and distant control booth SHALL guide him through Lane 2 without a flashlight. The hall SHALL stay dark with a quiet tension bed, sparse warehouse sounds and a single heavy shift overhead.

#### Scenario: Searching in the dark
- **WHEN** Josh follows the opened route past the hopper with the marker out of view
- **THEN** the lamp intermittently reveals blood and Neil’s dropped radio, which emits occasional static without requiring interaction. Josh struggles to steady his breathing and can reach the stairs and booth unhurt

#### Scenario: Taking time or returning after a load
- **WHEN** Josh waits, backtracks or reloads the dark checkpoint
- **THEN** the trail remains readable under backup lighting, the flashlight remains unavailable and the abduction, shutdown and opening dialogue do not replay

### Requirement: The breath at the window belongs to the creature
The reveal SHALL feature a repeatable close breathing performance tied to the Stalker’s movements. After the single reveal hit, a deep inhalation, throat vibration, paired sniffs and textured exhalation SHALL give way to silence before the hoist. Josh SHALL hold his breath after his flinch.

#### Scenario: Looking through the raised shutters
- **WHEN** the creature stands at the glass
- **THEN** its chest, shoulders, throat, nostrils and head move with the breath and a faint patch of condensation forms on the exhale. Ambient incidents and overlapping idle sounds do not obscure the performance

### Requirement: One physical rack collapse and a listening predator on the stairs
The grille noise SHALL draw the Stalker toward dispatch via the first rack. Only a real strike can topple that rack. The stair lamp SHALL fall on descent, leaving the stair dark and the lamp glowing clear of the steps. The creature SHALL investigate the crash, fall quiet to listen and resume the hunt. The second rack SHALL remain upright.

#### Scenario: Watching from the mezzanine
- **WHEN** the creature reaches the first rack on its charge
- **THEN** the mesh and collision tip together on contact, a heavy crash carries to the booth and loose crates and drums spill with physical interaction enabled
- **AND** without physical interaction the same passage changes without dynamic debris

#### Scenario: A missed impact
- **WHEN** the Stalker cannot reach the rack in time
- **THEN** the rack stays up, its lane stays open and the hunt continues

#### Scenario: Descending after release
- **WHEN** the chain gives way on Josh’s first descent
- **THEN** the Stalker lunges at the glowing wreckage if in position or approaches the sound from where it is. Its empty search settles into listening, leaving Josh free to wait, move or throw
- **AND** no second collapse or automatic escape follows. The creature can return to dispatch after investigating

### Requirement: Sound determines the route back to dispatch
Opening the grille SHALL draw the blind hunter to search around the exit. It SHALL leave openings while patrolling. The lamp, an ongoing impact and a missed rack SHALL NOT grant a protected run across the floor or silently discard an effective distraction. Escape SHALL depend on crossing the gate alive, with no required item use.

#### Scenario: Turning onto the catwalk and throwing over the rail
- **WHEN** Josh leaves the cabin, turns past the stair head and throws from the stair
- **THEN** he can walk the visible opening to the catwalk. A throw above the sloping rail clears it and a direct hit on the tube is blocked

#### Scenario: The lamp draws a short investigation
- **WHEN** Josh waits quietly on the upper stairs after the lamp falls
- **THEN** the hunter investigates on its feet, listens and moves off toward dispatch without blocking the foot of the stairs for a full patrol. It keeps its usual prowl height in the open and ducks for low overhead clearance

#### Scenario: Running straight back
- **WHEN** Josh runs out of stair protection within hearing and no stronger lure holds the hunter
- **THEN** it can investigate his steps and catch him in unobstructed contact. A well-timed sprint can still succeed
- **AND** successive audible running steps can draw it ahead of Josh along clear floor. It cannot predict through shelving or update that estimate from silent movement

#### Scenario: Exploiting a noise
- **WHEN** a canister or spool lands away from Josh during pursuit or the stair investigation
- **THEN** it draws the hunter as soon as a committed movement permits. The player can hear the turn and receding steps and walk through before the search ends

#### Scenario: Trying the chute twice
- **WHEN** Josh works the switch from cover and misses his first opportunity
- **THEN** the warning, remote bin crash and charge are distinguishable. The switch rearms and can create another opening

#### Scenario: Passing silently
- **WHEN** Josh waits for the patrol to move away and crouches through the gap without a diversion
- **THEN** his crouched steps do not alert it, physical contact remains dangerous and crossing completes the same objective

### Requirement: The warehouse communicates mass and intent
The player SHALL be able to distinguish patrol, suspicion, listening, localization, charge, search and withdrawal by ear. The room SHALL respond visibly and audibly to nearby weight. Machinery and lures SHALL be identifiable at the positions where Josh makes decisions.

#### Scenario: Waiting behind a shelf
- **WHEN** the Stalker passes close on the other side
- **THEN** measured steps and shelf vibration give way to a sniff, stillness, then a sharp breath and acceleration or irregular searching steps followed by an exhale and retreat. A glimpse through stock gaps agrees with the sound

#### Scenario: Heavy contact
- **WHEN** the Stalker lands, strikes the rack or hits the grille
- **THEN** the low impact, local tremor, swinging fittings, disturbed dust and settling cargo fit the contact. Reduced motion limits camera response without removing the audible information

#### Scenario: Working the machinery
- **WHEN** Josh operates the controls at the booth or the chute switch at dispatch
- **THEN** motor strain, cable and container resonance, distant grille movement and the reject bin impact can each be located over nearby voices, machinery and reflections

### Requirement: A retry restores a fair hunt
A restored open grille SHALL lead to a live, escapable hunt with coherent rack, lamp, throwable, chute and objective states. Resets and exits SHALL cancel stale audio, queued reactions, physical debris and callbacks.

#### Scenario: Restarting after a catch or during a diversion
- **WHEN** the player restores the open checkpoint repeatedly
- **THEN** there is one live hunter and a clear route, no old lure, duplicate reaction, lingering breath or repeated cabin performance, and the stair event can occur once on the new attempt
