# Spec Delta

## MODIFIED Requirements

### Requirement: The stage and the lane stay clear
In the medical bay, the first instrument cart and its loose instruments SHALL be the only props within 2.5 m of the centre
pane. A path at least 1.2 m wide from the surgery door along the glass to the west end SHALL be free of props, so the
creature's walk, the carry and its exit do not route around furniture. Loose instruments SHALL NOT count as props for the
path, and SHALL NOT block or delay any walk, standing or fallen.

#### Scenario: Only the cart in front of the pane
- **WHEN** the level loads
- **THEN** no R08 prop other than the first instrument cart and its loose instruments has a collider within 2.5 m of the centre pane's face; the second cart's colliders are all farther than that

#### Scenario: Clear lane
- **WHEN** the creature walks from the surgery door to Priya
- **THEN** its path stays at least 0.6 m from every prop collider and never detours more than 1 m from the straight route

#### Scenario: Fallen instruments in the lane
- **WHEN** instruments lie on the floor after the carts go over
- **THEN** the creature walks back to the surgery on the same path and at the same time as with no instruments there

#### Scenario: Round the fallen cart
- **WHEN** the creature walks back to the surgery after the throw
- **THEN** its path stays clear of the first cart where it lies on its side

### Requirement: The cart carries loose instruments
The first instrument cart SHALL carry at least eight loose instruments: on its top a steel dish, thin tools, a wrapped
pack, vials and a steel bowl, and on its shelf a box and a basin. Each SHALL rest on the surface it stands on, neither
floating above it nor sunk into it, and SHALL stay still until the cart is knocked over.

#### Scenario: At rest before the attack
- **WHEN** the medical bay has been loaded with physical interaction on and the attack has not begun
- **THEN** every loose instrument on both carts is where it was placed, with none sunk, floating, jittering or fallen

#### Scenario: Seen with physics off
- **WHEN** the player looks at the carts through the centre pane with every physics feature switched off
- **THEN** the instruments are on the carts, standing still

### Requirement: Instruments sound where they land
With physical interaction on, each loose instrument SHALL play a landing sound for its material where it strikes
the floor, the glass, a cart or another instrument, louder the faster it strikes. When the steel dish lands hard,
it SHALL be heard spinning down to rest where it landed. The intercom SHALL carry these sounds while it is live.

#### Scenario: Landing on the floor
- **WHEN** a steel tool thrown by a cart going over lands on the floor
- **THEN** a metal landing sound plays from where it landed

#### Scenario: The dish spins down
- **WHEN** the first cart goes over and the steel dish lands on the floor
- **THEN** a spinning-down sound plays from where it landed, once

#### Scenario: Soft landing is quieter
- **WHEN** one instrument lands at 4 m/s and another at 1 m/s
- **THEN** the first one's landing sound is louder

#### Scenario: Heard over the intercom
- **WHEN** the instruments land while the player stands at the far side of the security office with his back to the glass
- **THEN** their landing sounds are heard from the intercom speaker

#### Scenario: Settled instruments are quiet
- **WHEN** every instrument has come to rest
- **THEN** no landing sound plays until something moves them again

### Requirement: Default settings show the scatter
A player who has never changed the physics settings SHALL see the carts' loads scatter, including a player whose saved
settings were stored before physical interaction was switched on by default.

#### Scenario: Fresh player
- **WHEN** the scene plays with no saved settings and no `physics` URL flag
- **THEN** the carts going over throw their instruments

#### Scenario: Settings saved earlier
- **WHEN** the scene plays with settings saved before physical interaction was on by default, and no `physics` URL flag
- **THEN** the carts going over throw their instruments

#### Scenario: Physics off
- **WHEN** the scene plays with `?physics=off`
- **THEN** both carts go over on the same frames to the same poses, their instruments appear at their scattered layout as each cart starts over, and nothing errors

### Requirement: The stab is one loud hit
The stab in her back at the west pane SHALL play one stab impact sound from her body as the blade goes in, louder than any
other sound from her body, including the second stab as she crawls; her impale scream SHALL always be the same take.

#### Scenario: Same scream every time
- **WHEN** the stab plays in two separate runs of the scene
- **THEN** the same impale scream clip plays in both

#### Scenario: The loudest hit
- **WHEN** the stab plays
- **THEN** its impact sound's peak is higher than that of every other sound played from her body, the down-stab's included

### Requirement: The medical bay is heard through its intercom
Giles SHALL switch on the medical bay intercom during the rescue. From then until Okafor switches it off in the aftermath,
Priya's voice, the surgery's sounds and every sound of her death SHALL be heard from the intercom speaker in the security
office, clear anywhere in that room.

#### Scenario: Before and after the switch
- **WHEN** Priya speaks just before Giles switches the intercom on, and again just after
- **THEN** the first line is heard only dull through the glass, and the second clearly from the intercom speaker with crackle

#### Scenario: Her death on the intercom
- **WHEN** the impale, the toss, the carts going over, the stab, the roar and the throw play while the player stands at the far side of the security office with his back to the glass
- **THEN** each of their sounds and her voice are heard clearly from the intercom speaker

#### Scenario: Switched off
- **WHEN** Okafor switches the intercom off
- **THEN** a click plays from the speaker and nothing more is heard from it

## ADDED Requirements

### Requirement: One hand slips off the blade in the carry
During the carry one hand SHALL slip off the blade and hang.

#### Scenario: One slips in the carry
- **WHEN** the carry beat plays
- **THEN** one of her hands leaves the blade, by more than 15 cm, before the carry ends, while the other stays on it

### Requirement: It roars with her on its blade
With Priya still impaled on its blade, the creature SHALL face the glass, raise the blade arm with her on it and scream,
seen and heard, before it throws her at the window. It SHALL scream once in the scene, and not again after the throw.

#### Scenario: The roar on the blade
- **WHEN** the creature's scream sounds
- **THEN** it rears with its jaw open and its blades raised, in view from the security office, and her body hangs limp on its raised blade, higher than when it stabbed her

#### Scenario: Only once
- **WHEN** the scene plays from the creature's entry to the surgery door closing
- **THEN** its scream performance and the far scream sound each play exactly once, before the throw

#### Scenario: Then it leaves
- **WHEN** the still beat begins
- **THEN** the creature walks back to the surgery at the same time after the throw as before

### Requirement: Skip and restore lay out the cart throw's end state
Skipping the scene or restoring a checkpoint after it SHALL leave the end state a played scene leaves, with or without
physics: Priya's corpse at her resting spot, the creature gone, the surgery door closed, the centre pane cracked and marked
and the other panes clean, both carts on their sides with their instruments in a fixed scattered layout, and blood where
she first landed. A restore before the attack SHALL stand both carts loaded where they were placed.

#### Scenario: Skipped mid-crawl
- **WHEN** the player skips the scene during the toss, the crawl, the stab or the roar
- **THEN** Priya lies dead at her resting spot, the creature is not present, and the scene's flags are set as if it had played
- **AND** both carts lie on their sides and their instruments lie in the scattered layout

#### Scenario: Restore after R08
- **WHEN** the player dies later in the action half and restores to a checkpoint after the scene
- **THEN** Priya's corpse lies at her resting spot and the attack does not replay
- **AND** both carts lie on their sides, the instruments lie in the scattered layout with none on the corpse, and blood lies where she first landed

#### Scenario: Restore before the attack
- **WHEN** the player restores to `cp_cover_done`
- **THEN** Priya is hiding in the security office, `D_R07_R08` is sealed, and her run plays when Jay enters the room
- **AND** the instruments are back on both carts and the carts stand where they were placed

#### Scenario: The same resting spot
- **WHEN** the scene is skipped at any beat or restored after it
- **THEN** Priya's body rests at `priya_rest` within 5 cm in the slumped corpse pose, and a played scene leaves her within 15 cm of it, where the unchanged throw has always landed her

### Requirement: Staged in view of the glass
Priya SHALL be thrown into a steel instrument cart about 1.5 m behind the centre pane, crawl from it toward the glass and
be stabbed there, all in straight view from the viewing strip along the glass in the security office. The throw at the
window SHALL be aimed at the centre pane at head height. Okafor and Giles SHALL stand at the ends of the viewing strip, off
the line from its middle to the cart.

#### Scenario: Close enough to see
- **WHEN** the toss lands and the player stands anywhere in the viewing strip
- **THEN** the cart and Priya are no more than 3 m from the player's eyes and in front of the centre pane

#### Scenario: Nothing in the way
- **WHEN** the toss beat plays
- **THEN** a ray from eye height at the middle of the viewing strip to the cart top hits no prop, wall or NPC before the centre pane

#### Scenario: The crawl in view
- **WHEN** she crawls and is stabbed
- **THEN** nothing stands between the centre pane and her body, and the fallen cart lies on the far side of her from the glass

### Requirement: It impales her and lifts her
At the west pane the creature SHALL drive its claw into Priya's back so that it comes out of her belly toward the glass,
with an impact sound, heavy blood from the wound and blood sprayed on the pane. It SHALL then lift her on its arm, turn
toward the instrument cart and take at most a couple of steps with her, leaving blood on the floor, and SHALL NOT carry her
across the room. She SHALL NOT turn round on the blade: she already faces away from it.

#### Scenario: The impale
- **WHEN** the impale beat plays
- **THEN** an impale sound plays from her body, blood sprays and runs from the wound, blood lands on the west pane, and her body is held on the creature's arm

#### Scenario: The blade goes through her
- **WHEN** the creature holds her after the impale
- **THEN** one blade passes through her torso from her back, with its tip showing beyond her belly toward the glass, and her belly on the blade within 10 cm

#### Scenario: No turn on the blade
- **WHEN** the impale beat plays
- **THEN** her heading changes by less than 30 degrees from the frame the stab begins to the start of the carry

#### Scenario: Lifted, not carried away
- **WHEN** the carry beat plays
- **THEN** Priya stays held on its arm with her feet off the floor, blood drips onto the floor, and the creature ends the beat no more than 1.5 m from where the stab began


### Requirement: Thrown into the cart
After the carry, the creature SHALL throw Priya off its blade into the first instrument cart. Her body SHALL fly through the
air and strike the cart, which SHALL go over onto its side toward the back of the room, away from the glass, spilling its
instruments. She SHALL drop to the floor beside it and go limp as she lands, face down, with no flailing, twitching or
jolt, and blood SHALL stay on the floor where she lands.

#### Scenario: The cart goes over
- **WHEN** her body reaches the cart
- **THEN** within 0.2 s the cart starts going over, a crash plays from it as it lands on its side, and it ends on the side away from the glass

#### Scenario: Blood where she lands
- **WHEN** she drops beside the cart
- **THEN** a blood pool appears under her there and is still there after the scene

#### Scenario: Limp on landing
- **WHEN** she lands beside the cart
- **THEN** she settles face down within about 0.3 s and then lies still, with no convulsion or jolt, until she starts to get up

#### Scenario: Never moved instantly
- **WHEN** her body is sampled every frame of the toss
- **THEN** it never moves more than 0.5 m between two frames

### Requirement: A second cart is knocked over
A second instrument cart with a few loose instruments SHALL stand further back in the medical bay, behind the first cart,
more than 2.5 m from the centre pane and outside the creature's approach lane. On its way to Priya after the toss, the
creature SHALL knock it over with a blow of its blade arm; it SHALL fall toward the back of the room, with its own crash,
and SHALL NOT move the first cart.

#### Scenario: Knocked aside
- **WHEN** the creature passes the second cart on its way to her
- **THEN** it strikes the cart, the cart goes over toward the back of the room with a crash, and its instruments spill

#### Scenario: The first cart stays where it fell
- **WHEN** the second cart goes over
- **THEN** the first cart's pose does not change

### Requirement: She crawls toward the glass
After she lands, Priya SHALL lie limp for about a second and a half, then push herself up onto her hands and knees where
she lies, and crawl on her hands and knees toward the centre pane, away from the creature, whimpering. She SHALL stop on
her hands and knees where the crawl ends and stay so until it stabs her. She SHALL move by crawling, never slide or jump,
and SHALL make no words.

#### Scenario: Crawling away
- **WHEN** the crawl beat plays
- **THEN** she moves at least 0.6 m closer to the centre pane in a crawl, and her whimpering plays from her

#### Scenario: She gets up where she lies
- **WHEN** she pushes up onto her hands and knees
- **THEN** her body does not slide along the floor: her spine moves less than 0.1 m across the floor from where she lay until she starts to crawl

#### Scenario: Waiting on hands and knees
- **WHEN** the crawl has ended and the creature has not yet stabbed her
- **THEN** she holds still on her hands and knees

### Requirement: It stabs her down as she crawls
The creature SHALL come up behind her while she crawls, wind up with its blade raised and drive it down into her back,
holding her pinned on it. It SHALL reach her by walking, and the stab SHALL begin only when it stands within reach behind
her. She SHALL scream on the stab, with blood bursting from her back and pooling under her.

#### Scenario: From behind
- **WHEN** the stab beat begins
- **THEN** the creature stands within 1.5 m of her, on the side of her away from the glass

#### Scenario: Pinned on the blade
- **WHEN** the down-stab lands
- **THEN** its right blade is in her back, and her back stays on it until the throw

### Requirement: She goes limp under the blade
Priya SHALL stay on her hands and knees through the creature's wind-up, taking no other pose before the blade goes in. As
the blade goes in she SHALL drop limp to the floor under it, and SHALL stay limp from then on.

#### Scenario: No pose before the blade
- **WHEN** the creature winds up behind her
- **THEN** she keeps the hands-and-knees pose she stopped in until the blade goes in

#### Scenario: Limp under the blade
- **WHEN** the down-stab lands
- **THEN** she drops face down within about 0.2 s and then shows no convulsion

### Requirement: The window throw is unchanged
After the roar the creature SHALL throw her off its blade at the centre pane, as before: she strikes the pane at the same
point, cracks and marks it, and slides to the same resting spot in the same pose, wherever the crawl ended.

#### Scenario: Same spot as before
- **WHEN** the throw beat ends
- **THEN** her body rests on the floor 0.6 m out from the pane at the throw's mark, within 5 cm, as before this change, in the slumped corpse pose

## REMOVED Requirements

### Requirement: The slams scatter the cart's load
**Reason**: The head slams are replaced by the toss into the cart (proposal, design D1).
**Migration**: The load spills when the cart goes over: "Thrown into the cart" and "A second cart is knocked over".

### Requirement: The cart jolts on each slam
**Reason**: There are no slams; the cart goes over instead of jolting.
**Migration**: "Thrown into the cart".

### Requirement: The slams build in rhythm
**Reason**: There are no slams.
**Migration**: None.

### Requirement: Each slam sounds different
**Reason**: There are no slams; the cart crash and the down-stab carry the impacts.
**Migration**: "Thrown into the cart", "It stabs her down as she crawls".

### Requirement: The slams jolt the view
**Reason**: There are no slams; her landing in the toss jolts the view the same way.
**Migration**: The toss's landing is a kill impact (design D2).

### Requirement: Her hands react to each slam
**Reason**: There are no slams.
**Migration**: None.

### Requirement: She screams between the slams, not on them
**Reason**: There are no slams. She screams as she is thrown and at the down-stab, and whimpers as she crawls.
**Migration**: "She crawls toward the glass", "It stabs her down as she crawls".

### Requirement: It impales her
**Reason**: Restated for the cart throw (design D1); its old scenarios described the slams.
**Migration**: "It impales her and lifts her".

### Requirement: Staged in plain sight
**Reason**: Restated for the cart throw (design D1); its old scenarios described the slams.
**Migration**: "Staged in view of the glass".

### Requirement: Skip and restore give the end state
**Reason**: Restated for the cart throw (design D1); its old scenarios described the slams.
**Migration**: "Skip and restore lay out the cart throw's end state".

### Requirement: It screams over her body
**Reason**: Restated for the cart throw (design D1); its old scenarios described the slams.
**Migration**: "It roars with her on its blade".

### Requirement: Her hands let go one at a time
**Reason**: Restated for the cart throw (design D1); its old scenarios described the slams.
**Migration**: "One hand slips off the blade in the carry".
