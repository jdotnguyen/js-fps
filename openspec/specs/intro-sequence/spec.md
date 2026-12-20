# intro-sequence Specification

## Purpose

The new-game intro: a real-time, first-person scene on rails, played once. Jay checks the morning crew through the dock and walks with Giles and Okafor to the Commons kitchen, where Priya hands him a coffee. It exists to make the player like these people, with only a few small hints that something is off.

## Requirements

### Requirement: Intro plays once on a new game
Starting a new game on a level that has the intro SHALL play `intro_shift_change` before giving the player control. When the new game is started from the title menu, the intro SHALL start when the cold open hands off. Loading a save, restarting after death, or starting a level without the intro SHALL NOT play it.

#### Scenario: New game
- **WHEN** the player starts a new game on slice01 at any difficulty
- **THEN** the intro plays from the start, after the cold open

#### Scenario: Load or restart
- **WHEN** the player loads a save or restarts after death
- **THEN** the intro does not play

#### Scenario: Level without the intro
- **WHEN** a new game starts on a level that has no `post_front` anchor
- **THEN** play starts directly with the player in control

### Requirement: Opening on the dock
The intro SHALL fade in from black on the Docking Ring with the main theme playing and a caption naming the station, "Docking Ring" and the 06:40 shift change. The view SHALL be framed on the dock window while the supply sub Halcyon docks at three times its original size, with both station-facing clamps visible against the hull. While it docks, the dark ocean SHALL stay near-black, the hull SHALL catch a subtle hint of light from the dock floodlights alongside its running lights, and the sub's two bow spotlights SHALL project visible beams through the water that light moving pools on the seabed below it, the player's first look at the ocean. The sub's approach and docking clamp sounds SHALL play as muffled underwater recordings heard through the station hull. Both SHALL be loaded before play starts and SHALL be clearly audible, including on speakers that reproduce little sub-bass. The main theme SHALL dip shortly before the clamps close and stay dipped until it stops. The clamp sound SHALL start as the clamp arms begin to close, with its heaviest lock landing as they meet. A PA chime and line SHALL announce the docking after that lock and before the airlock opens. The main theme SHALL stop before the first arrival speaks.

#### Scenario: Sub docks
- **WHEN** the intro starts
- **THEN** the view is framed on `dock_window` while the sub docks and its clamps close within the window's view, then the PA announces the Halcyon and the airlock opens

#### Scenario: Submarine reads subtly in the dark ocean
- **WHEN** the player watches the Halcyon glide into its berth outside the Docking Ring window
- **THEN** the ocean and unlit seabed remain near-black as the bow passes the glass and the striped flank fills the windows

#### Scenario: Headlamps light the seabed
- **WHEN** the sub slides in to dock
- **THEN** both bow spotlights sit in view through the dock window, project visible beams through the dark water, and light two moving pools on the seabed below it alongside the dock floodlights' fixed pools

#### Scenario: Docking audio sounds underwater and muffled
- **WHEN** the sub approaches and clamps onto the dock
- **THEN** `subPass` and `subClamp` play as recorded underwater-muffled clips rather than local procedural synths

#### Scenario: The arms are heard docking
- **WHEN** the clamp arms close on the Halcyon in a new game
- **THEN** the main theme has already dipped, hydraulic hiss and heavy clunks are plainly heard over it, the lock lands as the arms meet, and the PA announcement starts only after it

#### Scenario: Theme gives way
- **WHEN** the PA announcement plays
- **THEN** the main theme stops, and no score plays for the rest of the intro

### Requirement: Opening credits
On a new game, the intro SHALL show the headline credits one at a time, each fading in, holding and fading out, with no
two on screen together. The THALASSA logo SHALL show centred over the dock shot. The rest SHALL show in the lower left,
clear of the subtitles, spaced across the arrivals and the walk. The last SHALL show during the Commons entrance pan.
Skipping the intro SHALL remove any card on screen.

#### Scenario: Spaced across the intro
- **WHEN** the intro plays through
- **THEN** the logo shows during the dock shot, the director, story and engine credits show at the airlock opening for Ruiz, the airlock cycling for the squad and Jay leaving the booth, and the music credit shows during the Commons pan

#### Scenario: Never over a subtitle
- **WHEN** a credit card and a subtitle are on screen together
- **THEN** they do not overlap

#### Scenario: Skipping
- **WHEN** the player skips the intro while a credit card shows
- **THEN** the card is gone at once, and no later card shows

### Requirement: Crew arrivals pass the checkpoint
Ruiz and Sung SHALL come off the sub together. Ruiz goes first and Sung queues behind her. Each SHALL stop at the counter in front of Jay for one exchange, then walk through the arch. Sung steps up and talks while Ruiz is being scanned, and the airlock cycles for the squad as soon as Sung leaves the counter. Ruiz SHALL get a full wand scan and Sung a quick pass. Both SHALL then walk on to their own spots in the Commons.

#### Scenario: Queue order
- **WHEN** the airlock opens for the crew
- **THEN** Ruiz stops at the counter while Sung waits in the queue spot behind her, and Sung steps up only after Ruiz moves on

#### Scenario: Ruiz is scanned
- **WHEN** Ruiz reaches the guard past the arch
- **THEN** she gets a full wand scan with a pass before walking to the Commons

#### Scenario: Sung passes quickly
- **WHEN** Sung walks through the arch
- **THEN** the arch shows a pass and she walks on without a wand scan

### Requirement: Squad arrival through the checkpoint
After the crew, the airlock SHALL cycle and Okafor and Giles SHALL come through one at a time. Okafor SHALL greet Jay while he is still walking in from the airlock, and Jay answers before Okafor reaches the counter. Giles SHALL NOT speak on the walk in. Each then stops at the counter in front of Jay, then walks through the arch. Both SHALL pass the arch cleanly, with no alarm and no banter about it. Okafor SHALL wait near the booth's open side. Giles SHALL turn to Jay at the arch and invite him to the kitchen as soon as the guard clears him.

#### Scenario: One at a time
- **WHEN** Okafor and Giles arrive
- **THEN** they reach the counter and the arch one after the other, never side by side

#### Scenario: Greeting on the walk in
- **WHEN** Okafor walks in from the airlock toward the counter
- **THEN** his greeting to Jay starts about 1.5 s after he sets off, Jay's reply follows, and both play before or as he reaches the counter rather than after he stops there

#### Scenario: Giles speaks as they close in
- **WHEN** Giles follows Okafor in from the airlock
- **THEN** no line of his plays before the guard greets Okafor at the arch

#### Scenario: Straight on to the arch
- **WHEN** the guard has greeted Okafor at the arch
- **THEN** Giles walks into the arch without any banter with Jay first

#### Scenario: Giles clears the arch
- **WHEN** Giles walks through the arch
- **THEN** the arch shows a pass with the pass sound, no alarm sounds and no one speaks about the scan

#### Scenario: Kitchen invitation at the arch
- **WHEN** Giles gets the pass signal
- **THEN** he turns to Jay at the arch and immediately asks “We’re heading to the kitchen, Jay. Wanna tag along?”

### Requirement: Speaker shots at the post and in the kitchen
While Jay stands at his post, and in the Commons once the entrance pan has landed on Bram, the view SHALL ease to each speaker who has a body as their line starts, taking about 0.6–1.0 s. When Jay speaks to someone named as the line's addressee, the view SHALL ease to that person instead. Jay's other lines and speakers without a body SHALL keep the current shot. Two exchanges are exceptions. While Sung talks with Jay at the counter, the view SHALL track Sung, and other speakers' lines SHALL NOT turn it. During the squad's walk in from the airlock to the counter, the view SHALL track Okafor in the same way. The speaker shot SHALL resume after each exception ends.

#### Scenario: Okafor speaks
- **WHEN** Okafor's line starts while Jay is at the post
- **THEN** the view eases to Okafor

#### Scenario: Jay speaks to someone
- **WHEN** a line of Jay's with an addressee starts while a speaker shot is on someone else
- **THEN** the view eases to the addressee

#### Scenario: Jay speaks
- **WHEN** a line of Jay's with no addressee starts
- **THEN** the view stays where it is

#### Scenario: The guard speaks while Sung talks with Jay
- **WHEN** the guard's lines to Ruiz start while Sung is at the counter talking with Jay
- **THEN** the view keeps tracking Sung and does not turn to the guard or Ruiz

#### Scenario: The guard speaks during the squad's walk in
- **WHEN** the guard's line clearing Sung starts after the airlock has opened for the squad
- **THEN** the view keeps tracking Okafor as he walks in and does not turn to the guard

#### Scenario: The guard greets Okafor at the arch
- **WHEN** Okafor has reached the counter and the guard's "Morning, Doctor." line starts
- **THEN** the view eases to the guard

### Requirement: Mouse give on framed shots
During a framed or speaker shot, the mouse SHALL push the view at most 6° off the scripted aim. The view SHALL spring back softly, in about 0.4 s, when the mouse stops.

#### Scenario: Pushing against a shot
- **WHEN** the player moves the mouse hard during a framed shot
- **THEN** the view moves no more than 6° off the aim and returns to it once the mouse is still

### Requirement: Kitchen scene
In the kitchen, Bram serves the squad without speaking, then Priya comes in, sends Okafor to sit and offers Jay a coffee. As Jay comes into the Commons, the view SHALL ease to the left side of the room, pan steadily from left to right across the crew at their tables, then turn back to the left to Bram, in about 5 s. The view SHALL NOT carry on round to the right to reach Bram. From the end of the pan, the view SHALL follow each speaker in turn, Priya included, as speaker shots. The TAG FM radio SHALL start when Jay reaches the kitchen.

#### Scenario: Walking in
- **WHEN** Jay comes through the Commons door
- **THEN** the view pans from the left side of the room to the right across the crew, then turns back to the left to Bram
- **AND** a line that starts during the pan does not turn the view away from it

#### Scenario: No full turn to Bram
- **WHEN** the pan has reached the right side of the room, at any point on Jay's walk to `kitchen_stand`
- **THEN** the view turns left to Bram and never turns right past the pan's right end

#### Scenario: Bram says nothing
- **WHEN** the kitchen scene plays from the pan to the end of the intro
- **THEN** no line of Bram's plays

#### Scenario: Bram greets once he is in view
- **WHEN** the squad reach the counter before Jay is in the Commons
- **THEN** Bram does not start serving until Jay has walked in, and he serves without a greeting or any other line

#### Scenario: From the coffee to Priya
- **WHEN** Giles has his mug
- **THEN** Priya comes in next, with no talk of the kettle or the eggs between

#### Scenario: Priya walks in
- **WHEN** Priya enters the kitchen
- **THEN** the view turns to her, and then follows whoever speaks

#### Scenario: Priya turns to Jay
- **WHEN** Priya has said she has been practising Okafor's line
- **THEN** Priya moves to offer Jay a mug, with no other exchange between

#### Scenario: Radio
- **WHEN** Jay arrives at `kitchen_stand`
- **THEN** the TAG FM radio starts playing in the Commons

### Requirement: Bram serves the squad
Bram SHALL already be making coffee when Giles and Okafor come in. They SHALL walk round him and settle back against the counter, turned toward each other. Bram SHALL hand Okafor a mug beside him, then take a tight route round to Giles's far side, so Jay sees the hand-off side-on, before going back to his station. He SHALL serve without speaking, and his service SHALL run during the Commons pan, so no long silence is left before Priya comes in.

#### Scenario: Coffee for the squad
- **WHEN** the squad are at the counter and Jay has walked into the Commons
- **THEN** Bram hands Okafor a mug, then moves cleanly around to Giles's far side, handing Giles his mug side-on so both hold their mugs leaning back against the counter

#### Scenario: No long silent stall before Giles receives coffee
- **WHEN** the pan lands on Bram
- **THEN** Bram is already serving or has served, and Priya comes in once Giles holds his mug, without an extended silent wait

#### Scenario: Served flag
- **WHEN** Bram hands Giles his mug, or the intro is skipped
- **THEN** `bram_coffee_served` is set

### Requirement: Coffee hand-off
The intro's last beat SHALL be a framed shot of Priya holding out a mug, with a "Take coffee" interact prompt. Taking the mug, or waiting 6 s, SHALL end the hand-off with the mug in Jay's hand. Priya then leaves for the medical bay after a closing exchange. She SHALL walk away from Jay toward the Observation Gallery door, and SHALL be taken off-stage the moment she is out of the player's view, without stopping anywhere first.

#### Scenario: Taking the coffee
- **WHEN** the player presses interact on the prompt
- **THEN** the mug moves to Jay's hand and the closing lines play

#### Scenario: Ignoring the prompt
- **WHEN** the player does nothing for 6 s
- **THEN** the hand-off ends by itself with the mug in Jay's hand

#### Scenario: She walks out
- **WHEN** the closing exchange starts
- **THEN** Priya walks away from Jay toward `D_R02_R03`

#### Scenario: Gone once out of view
- **WHEN** Priya leaves the player's view while walking away, past the edge of the screen or behind a wall or a closing door
- **THEN** she is taken off-stage at once, mid-walk, and is no longer in the Commons, the Observation Gallery or any doorway

### Requirement: End of the intro
When the intro ends, control SHALL return in the Commons, the `cp_intro` checkpoint SHALL save, and these flags SHALL be set: `introSeen`, `priya_met`, and `radio_place` = `commons`. The intro SHALL NOT play the quarantine PA or set `pa_quarantine_played`. The morning briefing is a separate sequence and SHALL NOT start as part of the intro.

#### Scenario: Watched to the end
- **WHEN** the intro finishes
- **THEN** the player has control in the Commons, `cp_intro` is saved, and all of the listed flags are set

#### Scenario: No quarantine PA in the intro
- **WHEN** the intro is watched through or skipped at any point
- **THEN** `pa_quarantine_01` has not played and `pa_quarantine_played` is not set

### Requirement: Letterbox bars while on rails
Black bars SHALL show at the top and bottom of the screen, each 11% of viewport height, whenever a sequence is running and the player is on rails (movement locked, or a scripted walk active). They SHALL fade in and out over 0.6 s, or crossfade in 0.15 s with reduced motion. Saving SHALL be disabled while on rails.

#### Scenario: Scripted walk
- **WHEN** a sequence starts a scripted walk for Jay
- **THEN** the bars fade in, and they fade out when he has control again

#### Scenario: Grabbed by an enemy
- **WHEN** an enemy grab locks Jay's movement outside any sequence
- **THEN** no bars show

#### Scenario: Slow walk is not on rails
- **WHEN** a sequence slows Jay down but leaves him in control of movement
- **THEN** no bars show, because bars mean Jay cannot move

### Requirement: Walk motion and reduced motion
Scripted walks SHALL have head bob and a faint roll sway of about 0.25°. With reduced motion on, bob and sway SHALL be off and scripted turns, including the heading shot's turns, SHALL ease more slowly.

#### Scenario: Reduced motion
- **WHEN** reduced motion is on and Jay walks on rails
- **THEN** the view has no bob or sway, and turns follow the route more slowly

### Requirement: Hold to skip
The intro SHALL be skippable by holding `skipCutscene` (default Space or Enter, remappable) for `skipHoldSeconds` (default 1.5, range 0.75–3, in steps of 0.25; a setting saved before the hold was halved loads halved once). Releasing early SHALL drain the bar at 3x speed. A hint naming the current binding SHALL show for 4 s at the start and again on any input. With skip assist on, one press SHALL start the bar, and a second press or Esc cancels it.

#### Scenario: Hold
- **WHEN** the player holds the skip key for the full hold time
- **THEN** the screen fades to black over 0.4 s, the intro jumps to its end state, and it fades back in over 0.5 s

#### Scenario: Released early
- **WHEN** the player releases the skip key before the bar is full
- **THEN** the bar drains at 3x speed and the intro continues

#### Scenario: Escape and the mouse do not skip
- **WHEN** the player presses Escape or clicks during the intro
- **THEN** the skip bar does not start

#### Scenario: Accessible bar
- **WHEN** the skip bar is filling
- **THEN** it is exposed as a progress bar with its current value, announces "Skipping" when full, and does not rely on colour alone

#### Scenario: A hold time saved before the halving
- **WHEN** the settings were saved before the hold was halved, with a skip hold time of 3 s
- **THEN** the game loads it as 1.5 s, once, and keeps whatever the player sets after that

### Requirement: Skip ends in the watched end state
Skipping at any point SHALL leave the same state as watching to the end: positions, flags, checkpoint, lines marked as played, and the mug in Jay's hand. Skipping the intro SHALL NOT skip the briefing.

#### Scenario: Skip during a scan
- **WHEN** the intro is skipped while the guard is scanning someone
- **THEN** the end state matches a full watch, with the guard back at his post

#### Scenario: Skip mid-walk
- **WHEN** the intro is skipped during the walk to the kitchen
- **THEN** the end state matches a full watch

#### Scenario: Skip during the hand-off
- **WHEN** the intro is skipped while Priya is holding out the mug
- **THEN** the mug ends in Jay's hand, Priya is gone from the Commons as if she had walked out, and the view is released facing where the shot was aimed

#### Scenario: Briefing after a skip
- **WHEN** the intro is skipped
- **THEN** the briefing still plays when it would normally start, and can be skipped on its own

### Requirement: Jay speaks without choices
Jay SHALL speak in the intro, labelled "Jay" in subtitles. The intro SHALL offer no dialogue choices.

#### Scenario: Jay's lines
- **WHEN** one of Jay's lines plays
- **THEN** its subtitle shows the label "Jay" and no choice prompt appears

### Requirement: The Commons after the intro
After the intro, no NPC in the Commons SHALL stand or rest within 1.2 m in front of any of its doors. At the first change and through the second round, Bram SHALL keep his counter routine. On the third completion he SHALL leave the kitchen vacant. Loading a save SHALL place Priya and Bram where the story has left them, never at a doorway.

#### Scenario: No one in a doorway
- **WHEN** the level loads
- **THEN** no anchor that an NPC rests at in the Commons lies within 1.2 m in front of `D_R01_R02`, `D_R02_R03`, `D_R02_R12a`, `D_R02_R13a` or `D_R02_R14a`

#### Scenario: Bram at his station
- **WHEN** the rounds change the Commons (the TV comes on)
- **THEN** Bram stands at his station behind the counter, facing into the room
- **AND** nothing blocks the door to the Wet Vestibule

#### Scenario: The squad waits in the gallery
- **WHEN** the intro ends and Okafor has said the briefing is in the gallery
- **THEN** Giles and Okafor head straight to their briefing spots in the Observation Gallery and wait there for Jay
- **AND** if Giles comes back to call Jay, he stands beside the gallery door, not in it

#### Scenario: Load after the intro
- **WHEN** a save taken after the intro but before the final round completes is loaded
- **THEN** Priya is not in the Commons, the Wet Vestibule or any doorway
- **AND** Bram is at his station

#### Scenario: Return to an empty kitchen

- **WHEN** a save after all three rounds is loaded
- **THEN** Bram is offstage, Priya remains at her story position and all five approaches remain clear

### Requirement: Paced intro beats with addressee-accurate gaze
The intro SHALL avoid multi-second dead-air stalls between docking, checkpoint, walk, and kitchen beats. In multi-person intro exchanges (dock checkpoint, corridor walk, and kitchen banter), each speaking NPC SHALL look toward the person they are addressing in the script rather than staring at whoever happened to speak last on a different thread.

#### Scenario: Sung greets Jay after Ruiz's guard scan
- **WHEN** Sung steps up to the counter and greets Jay (`intro_sung_01`) right after the dock guard clears Ruiz
- **THEN** Sung looks toward Jay rather than toward the dock guard

#### Scenario: Kitchen banter crosses between three or more speakers
- **WHEN** Okafor answers Priya (`intro_okafor_07`), Priya offers coffee to Jay (`intro_priya_05`), or Okafor wraps up with Jay (`intro_okafor_09`)
- **THEN** each speaker looks at their intended addressee rather than at the previous speaker

#### Scenario: Skipped intro keeps exact end state
- **WHEN** the intro is skipped at any point after the pacing and gaze updates
- **THEN** the end state (positions, flags, checkpoint, played lines, and mug in Jay's hand) matches watching to the end

### Requirement: Jay is unarmed until the drop
From a new game until the Lab B drop, Jay's pistol SHALL be out of view entirely, and he cannot fire, reload, aim or switch weapons. The held flashlight is unaffected. The drop SHALL draw the pistol into view on its first duct bang, after the blackout and the creature's disappearance, and not before. Loads and restarts SHALL keep the pistol out of view before the drop and armed from the drop checkpoint onward.

#### Scenario: New game
- **WHEN** the intro ends and Jay takes control in the Commons
- **THEN** no pistol is in view and firing, reloading and aiming do nothing

#### Scenario: Briefing and rounds
- **WHEN** Jay walks the briefing and the rounds
- **THEN** no pistol is in view and no weapon prompt appears

#### Scenario: Blackout reveal
- **WHEN** the lights go out in the Observation Gallery and come back with the creature gone
- **THEN** the pistol is still out of view, and it is drawn into view on the first duct bang, before control returns and before the drop checkpoint is taken

#### Scenario: Control returns armed
- **WHEN** the drop ends and Jay regains control
- **THEN** the pistol is available, and the Fire / Reload prompt, which waits for the first enemy contact, has not yet shown

#### Scenario: Load from before the drop
- **WHEN** the player loads a save or restarts after dying in the Commons, the briefing, the rounds, or the drop itself
- **THEN** no pistol is in view

#### Scenario: Load from the drop or later
- **WHEN** the player loads the drop checkpoint or any later save, including a save made after the drop under the earlier behaviour
- **THEN** Jay comes back armed

#### Scenario: Debug jumps
- **WHEN** a developer jumps into the level with `?jump=drop`
- **THEN** no pistol is in view, and a jump to any later stage starts armed

### Requirement: Jay walks to the Commons himself
After Giles invites Jay along, the intro SHALL give Jay free movement and free look, with no weapons, no flashlight and no interact, and no letterbox bars. Giles and Okafor SHALL walk ahead to the kitchen counter as Jay and Giles talk. When Jay walks into the Commons, the intro SHALL take control back, run the Commons pan and walk him to `kitchen_stand`. The intro SHALL stay skippable throughout.

#### Scenario: Free on the way
- **WHEN** Giles's invitation ends and the squad sets off
- **THEN** Jay can walk and look freely, no letterbox bars show, and he cannot draw a weapon, switch on the flashlight or use anything

#### Scenario: The squad talks as they walk ahead
- **WHEN** Jay follows the squad toward the Commons
- **THEN** Jay accepts the invitation and Giles mentions the ring-three pump as they walk

#### Scenario: Entering the Commons
- **WHEN** Jay walks into the Commons
- **THEN** his movement locks, the last opening credit and the episode card show, the Commons pan plays, and he is walked on to `kitchen_stand`

#### Scenario: Dawdling
- **WHEN** Jay has not walked into the Commons 45 s after being given control
- **THEN** the intro takes control and walks him to `kitchen_stand`, and the Commons pan plays as he comes through the door

#### Scenario: Blocked walk
- **WHEN** Jay's walk to `kitchen_stand` is blocked and he has not arrived within the walk's timeout
- **THEN** he is placed at `kitchen_stand` and the intro continues

#### Scenario: Skip during the free walk
- **WHEN** the intro is skipped while Jay is walking to the Commons on his own
- **THEN** the end state matches watching the intro through

### Requirement: Breakfast throughout the Commons

The Commons SHALL carry the morning atmosphere of The Window Seat from the kitchen to the lounge. A steel serving line, occupied groups of wood tables, upholstered seating and a planted rest area SHALL share a continuous interior of framed skyline displays, overhead acoustic panels, warm pendants and a light speckled floor.

#### Scenario: Cross the breakfast hall

- **WHEN** watching the Episode 1 New Game entrance pan and walking from the serving counter to the window seats and back toward the gallery in the browser
- **THEN** the kitchen reads as a working food service area with hot trays, stacked dishes and a coffee station
- **AND** simulated sun through the slats reaches across the seats and floor, with distinct pools of light over the tables
- **AND** the occupied dining area, softer lounge corner and vacant booth can be distinguished from both ends of the room while the signed exits stay visible

### Requirement: Passenger transfer follows docking

The transfer collar SHALL stay clear of the moving Halcyon, seal against the aligned hull before the first arrivals door cycle and remain attached through both groups of passengers. Skipping or restoring the docked scene SHALL produce the same connected berth as watching the approach.

#### Scenario: Shift change plays through

- **WHEN** watching the uninterrupted Episode 1 New Game dock sequence in the browser
- **THEN** the moving bow lights and the outline of the hull are visible against dark water
- **AND** the collar extends only after the hull aligns and seats before Ruiz steps through
- **AND** it stays seated for Okafor and Giles

#### Scenario: Skip during the approach

- **WHEN** the intro is skipped while the Halcyon is approaching or the docked end state is restored
- **THEN** the sub and transfer collar reach their connected end state without replaying the approach or opening the airlock again

### Requirement: The promised window seat

The Commons SHALL have a recognisable empty booth for two against a simulated morning skyline during breakfast. It SHALL stay available as the place Priya refers to while the surrounding crew use their usual seats.

#### Scenario: Look for the seat after coffee

- **WHEN** playing Episode 1 New Game through the kitchen exchange and looking around R02 on foot
- **THEN** the lit skyline and raised blinds draw the eye to a vacant booth among occupied tables
- **AND** Jay can approach it and continue to the gallery without crossing furniture or displacing crew

### Requirement: Commons dining aisle

The Episode 01 Commons SHALL frame the central walk with closely spaced breakfast groups on both sides. Each seated diner SHALL align with a chair at their table under the corresponding pendant. The crew SHALL remain free to get up and circulate during breakfast. The aisle SHALL keep all five door approaches and the window booth accessible without climbing furniture.

#### Scenario: Breakfast from the kitchen

- **WHEN** playing the unskipped slice01 opening in the browser with scratch saves through Priya's coffee offer
- **THEN** the dining groups frame the walk behind Priya, the crew reach their marks and Jay can take the cup and move freely

#### Scenario: Walk the occupied room

- **WHEN** following The Window Seat browser check in docs/PLAYTEST.md after breakfast and visiting the five door approaches
- **THEN** Jay can walk the centre aisle, reach the booth and return toward the Gallery around occupied chairs without moving a table or changing a door state

### Requirement: A compact breakfast room on Jay’s route

The Episode 01 Commons SHALL open onto a low dining room framed by a staffed serving hatch, round tables for two and four, and a furnished lounge corner. From the normal walk after coffee, Jay SHALL be able to see the serving edge, a group of diners and the empty window booth together. The opening and return visits SHALL retain the existing five connections and story states.

#### Scenario: Breakfast comes into view

- **WHEN** playing the unskipped Episode 01 opening in the browser with scratch saves and following the squad into the Commons
- **THEN** the pan crosses occupied tables under warm pendants and turns back to Bram at the kitchen opening
- **AND** the serving frame leaves the squad’s handoffs and Priya’s offer visible from Jay’s position

#### Scenario: Follow the morning light

- **WHEN** performing The Window Seat browser walk after taking coffee at the normal player field of view
- **THEN** a view on the route includes the serving edge in the foreground, diners within conversation distance and the vacant booth against the simulated skyline
- **AND** slatted light reaches the booth and floor, the lounge reads as a place to sit and Jay can continue to the Observation Gallery

#### Scenario: Return through the same station

- **WHEN** checking the Commons in the browser after an intro skip, a checkpoint reload, the first round and the drop jump
- **THEN** Jay and the crew are clear of the new walls and furniture, the kitchen and lounge reflect the current story state and the five door approaches remain reachable
- **AND** routes and interactions obey their existing availability, including the Gallery seal

### Requirement: Walk from arrivals to breakfast

The Docking Ring walkway SHALL carry the checkpoint’s pressure windows and enamel finish through the bend to the Commons. The player SHALL be able to follow the painted turn and illuminated direction sign at walking height.

#### Scenario: Follow the squad

- **WHEN** starting Thalassa Deep from New Game in a scratch browser session and following Giles and Okafor
- **THEN** the route shows deep water through the pressure windows, warm guarded lights on the inner wall and a continuous turn toward breakfast
- **AND** the squad reach the galley and the entrance pan plays

### Requirement: One Cup stays at the kitchen counter

Jay and Priya SHALL remain at the kitchen counter through the coffee offer and lunch exchange. Priya SHALL deliver the existing window-seat reply to Jay without indicating the booth. The view SHALL follow the conversation without redirecting Jay towards the booth.

#### Scenario: Okafor answers Priya

- **WHEN** watching the unskipped slice01 New Game One Cup browser check from “That’s my line” through “I know. I’ve been practising.”
- **THEN** the view returns to Priya where she was at the counter, with no jump in position or walk into the aisle
- **AND** Jay stays in place while Priya turns to him and offers the cup within reach

#### Scenario: Accept or wait in One Cup

- **WHEN** watching the unskipped slice01 opening in the One Cup browser check, first taking the mug immediately and then letting the six-second offer expire
- **THEN** the mug transfers once in either run and Priya stays beside Jay with her free arm relaxed
- **AND** she answers “Window seat. Don’t be late.” without pointing, then walks towards the gallery and leaves view

#### Scenario: Skip the offer

- **WHEN** the opening is skipped during the offer or the resulting Commons checkpoint is loaded
- **THEN** Jay has the mug at the kitchen counter, Priya has left, the breakfast state is active and the briefing remains available without replaying the offer

### Requirement: Two Places follows the completed rounds

Episode 1 SHALL progressively empty the Commons as distinct errands finish, independent of their order, elapsed time and how often Jay returns. The booth SHALL remain unoccupied. The final state SHALL allow an uninterrupted walk to the gallery from any of the three wings.

#### Scenario: Watch breakfast thin out

- **WHEN** walking back through R02 after each errand in the Two Places browser check from slice01 New Game
- **THEN** the first return has fewer diners, the television on and the existing researcher crossing available once
- **AND** the second leaves more abandoned meals and fewer occupied tables, with the two speaking pairs still present
- **AND** only after the third do the remaining diners and cook leave, with two officers heading out in the distance on the first live return

#### Scenario: Recognise the seat

- **WHEN** looking towards the window from the dining aisle during Two Places on the final walk or using the slice01 drop browser jump
- **THEN** the skyline, pendant and slatted light frame the same empty booth, now set with two opposed plates, folded napkins and two mugs against the dimmer dining room
- **AND** the other tables retain interrupted breakfasts, and Jay can go straight to the raised blinds without watching the officers or approaching the booth

#### Scenario: Reload the last visit

- **WHEN** Jay loads after all three errands or re-enters after seeing the officers leave
- **THEN** the empty room and two settings persist without replaying departures or the breakfast routines
- **AND** the gallery approach, seal and drop retain their existing triggers
