# Spec Delta

## MODIFIED Requirements

### Requirement: Denied exit triggers rigged crawling scientist cutscene, Hopper abduction, Lane 2 unblock, and 250+ blood trail

Trying the locked Exit Grille SHALL play a Station PA denial, then a loud crash in the hall that takes control and turns the camera, then Cutscene 1: a dying male scientist crawls out from between the North racks, half hidden by a rack end, and is dragged by the unseen Stalker through the smashed Lane 2 cage, over the Hopper's bin lip and up into its chute. The cutscene ends in blackout, with a loud station-wide shutdown sound, leaving a 250+ photographic blood trail on the floor and the Hopper's real surfaces.

#### Scenario: Try the locked grille on arrival
- **WHEN** Josh uses the locked Exit Grille before restoring power
- **THEN** the Station PA announces the interlock lockout, loudly enough to hear across the hall
- **AND** after a couple of seconds a loud crash sounds as the lane cage is thrown aside, the cutscene's black bars come in and the camera turns toward the way out
- **AND** Cutscene 1 shows the blood-soaked scientist crawling face down out of the gap between the North racks, his upper body clearing the rack end while his legs stay hidden behind it
- **AND** he speaks only a weak, wet last breath of a few broken words, then a choked gasp when he is yanked back
- **AND** the warehouse lights die with the station's power-down sound, the Station PA reports the power failure in the dark after its own chime, and only once it has finished do the backup lamps flicker on and hold
- **AND** Lane 2 becomes walkable, revealing no body and at least 250 photographic CC0 blood decals (`public/assets/textures/blood/*.webp`) running from the W/E gap to and up the Hopper

#### Scenario: The blackout is loud
- **WHEN** the warehouse lights die at the end of Cutscene 1
- **THEN** a loud mechanical and electrical shutdown plays at the player: a heavy relay slam, a dying electrical whine and a transformer thunk, at least as loud as the Station PA's chime
- **AND** it is heard at the same loudness wherever Josh stands in the hall, not as a sound placed at the ceiling

#### Scenario: The drag looks and sounds physical
- **WHEN** the scientist is dragged from the gap to the Hopper
- **THEN** his body stays in contact with the floor, his hands claw at it, and no part of him passes through the floor, racks, cage or Hopper
- **AND** a creature's growl, breathing, steps and wet drag sound move along just ahead of him for the whole drag, followed by metal scraping, a crunch and an echo down the chute at the Hopper
- **AND** at most a forelimb of the Stalker is seen

#### Scenario: Hopper blood lies on the Hopper
- **WHEN** Josh inspects the Hopper after the blackout
- **THEN** every blood mark lies on a real surface (the bin front and lip, its inside, the chute face and lip from where the chute begins, or the wall behind) and none floats in the open gap between the bin and the chute

### Requirement: Anti-clipping live Stalker, LMB throwable rage-distractions, Reject Chute, and calm exit vestibule

In Act 4, the blind Stalker SHALL resolve per-frame `CollisionWorld` push-out, centerline-buffered pathing, and IK limb clamping so it never clips through racks. Small objects around the hall SHALL be pickable (`[E]`) and throwable with LMB, enraging the Stalker into a loud echoing roar before it charges the impact site, letting Josh escape through the open grille into the Port Transfer Vestibule. The Stalker SHALL stay in the world after the escape: it SHALL NOT be hidden or put to sleep when Josh passes the grille.

#### Scenario: Throw an object with LMB or use the Reject Chute to escape without clipping
- **WHEN** Josh picks up a small object and throws it with LMB (or activates the Reject Chute switch) while the live Stalker hunts the hall
- **THEN** a thrown-object impact enrages the Stalker into a loud echoing roar before it charges the impact site without clipping through any rack
- **AND** Josh can cross safely through the green-lit Exit Grille into the Port Transfer Vestibule, completing the encounter once as the Exit Grille closes and locks behind him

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

### Requirement: Global heavy-bass Stalker audio with heavy footsteps, alert shriek, wing-beat swings, Jurassic-Park purr, wet ooze idle, and warehouse echoes

Keeping `stalkerCatchRoar` unchanged, the Stalker's sounds SHALL be heavy and loud wherever it appears: heavy bass footsteps on concrete with no tick or patter (lighter than the Juggernaut's, no hoof clack), an occasional separate claw scrape, a loud shriek when it is alerted, deep wing-beat swings, and two patrol/idle layers (a wet oozing sound kept well under its steps, and a deep raptor-style purr). In Freight Storage they SHALL carry `large_hall` reverb and wall/rack echo.

#### Scenario: Stalker patrols and hunts with echoing heavy-bass audio
- **WHEN** the live Stalker prowls, bounds, or reacts to a thrown distraction in Freight Storage
- **THEN** its heavy footsteps, wet oozing idle, deep bassy raptor purr, and distraction roar play loudly with heavy sub-bass and audible `large_hall` reverb + wall/rack slapback echo tails

#### Scenario: Its steps carry weight
- **WHEN** the Stalker walks or runs on a concrete floor
- **THEN** each footstep is a deep bass thud of a heavy body, heavier when it runs, and lighter than the Juggernaut's
- **AND** no footstep is a hoof-like clack, and no footstep or hand landing carries a claw tick or a light patter

#### Scenario: Its claws scrape now and then
- **WHEN** the Stalker walks or runs for several steps
- **THEN** a claw scrape on the floor is heard on some steps, not every step, as a separate layer over the thud
- **AND** it is never heard as a fast run of light ticks

#### Scenario: The wet idle sits under it
- **WHEN** the Stalker stands or prowls near Josh
- **THEN** its wet oozing idle is heard under its breathing and purr, quieter than its steps at the same distance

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
- **AND** every Stalker sound, including its idle layers, scrape and hand landings, measured at the same distance and gain, stays within a set range below its distraction roar

## ADDED Requirements

### Requirement: Freight objectives name each step
Freight Storage's objectives SHALL name each thing Josh must do next, each with its own target, in this order: open the freight gate, restore power at the Mezzanine, release the gate, escape through the gate.

#### Scenario: Arriving in the hall
- **WHEN** Josh walks into the freight corridor
- **THEN** the objective reads as opening the freight gate, and its marker points at the gate

#### Scenario: After the blackout
- **WHEN** the backup lamps come on after Cutscene 1
- **THEN** the gate objective completes and the objective reads as restoring power at the Mezzanine, its marker on the first console

#### Scenario: After the hoist parks
- **WHEN** the hoist is parked after Cutscene 2
- **THEN** the power objective completes and a release-the-gate objective is set, its marker on the second console

#### Scenario: Gate open
- **WHEN** Josh releases the gate
- **THEN** the release objective completes and the escape objective points at the gate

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
When Josh crosses the grille into the vestibule and the grille closes behind him, the Stalker SHALL come for the grille and slam into its bars once it reaches them. It SHALL then go back to its hunt. The slam SHALL be seen and heard from the vestibule.

#### Scenario: Watching it come
- **WHEN** Josh crosses the grille and turns to watch the hall while the Stalker is in view
- **THEN** it runs at the grille in plain sight and slams into the bars, which shake with a heavy metal impact

#### Scenario: Backing into the vestibule
- **WHEN** Josh backs through the grille watching it, and the Stalker is out of sight
- **THEN** it comes from the dark along one side of the hall and comes into view from that side before it slams the bars
- **AND** it never appears in the open in front of him

### Requirement: The Stalker never appears in view
The Stalker SHALL never be shown, hidden or moved instantly where Josh can see it. A place counts as seen when it is on Josh's screen, has a clear line of sight from his eyes and is lit by any light or his flashlight. Any instant reposition SHALL happen only at a place that is not seen, and a place that cannot be reached that way SHALL be reached by moving there.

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
