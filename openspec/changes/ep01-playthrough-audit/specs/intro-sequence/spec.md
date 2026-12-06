## MODIFIED Requirements

### Requirement: Squad arrival through the checkpoint
After the crew, the airlock SHALL cycle and Okafor and Giles SHALL come through one at a time. Okafor SHALL greet Jay while he is still walking in from the airlock, and Jay answers before Okafor reaches the counter. Giles SHALL NOT speak on the walk in. Each then stops at the counter in front of Jay, then walks through the arch. Both SHALL pass the arch cleanly, with no alarm and no banter about it. Both SHALL then wait on the station side near the booth's open side. Okafor SHALL turn to face Giles for his call to go to the kitchen, because he is saying it to Giles about Jay.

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

#### Scenario: Giles sets off the arch
- **WHEN** Giles walks through the arch
- **THEN** the arch shows a pass with the pass sound, no alarm sounds, no one speaks about it, and Giles walks on to the station side

#### Scenario: Banter on the station side
- **WHEN** both squadmates have passed the arch
- **THEN** the only talk left on the station side is Okafor's call to go to the kitchen, said turned toward Giles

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

### Requirement: End of the intro
When the intro ends, control SHALL return in the Commons, the `cp_intro` checkpoint SHALL save, and these flags SHALL be set: `introSeen`, `priya_met`, and `radio_place` = `commons`. The intro SHALL NOT play the quarantine PA or set `pa_quarantine_played`. The morning briefing is a separate sequence and SHALL NOT start as part of the intro.

#### Scenario: Watched to the end
- **WHEN** the intro finishes
- **THEN** the player has control in the Commons, `cp_intro` is saved, and all of the listed flags are set

#### Scenario: No quarantine PA in the intro
- **WHEN** the intro is watched through or skipped at any point
- **THEN** `pa_quarantine_01` has not played and `pa_quarantine_played` is not set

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

## ADDED Requirements

### Requirement: Jay walks to the Commons himself
Once Okafor has called the squad to the kitchen, the intro SHALL give Jay free movement and free look, with no weapons, no flashlight and no interact, and no letterbox bars. Giles and Okafor SHALL walk ahead to the kitchen counter and talk on the way. When Jay walks into the Commons, the intro SHALL take control back, run the Commons pan and walk him to `kitchen_stand`. The intro SHALL stay skippable throughout.

#### Scenario: Free on the way
- **WHEN** Okafor's kitchen line ends and the squad sets off
- **THEN** Jay can walk and look freely, no letterbox bars show, and he cannot draw a weapon, switch on the flashlight or use anything

#### Scenario: The squad talks as they walk ahead
- **WHEN** Jay follows the squad toward the Commons
- **THEN** Giles's eggs banter with Jay and his ring-three pump line play as Giles and Okafor walk to the counter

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

## REMOVED Requirements

### Requirement: Walk to the kitchen on rails
**Reason**: The user decided Jay walks from the booth to the Commons himself (ep01-playthrough-audit). The quarantine PA no longer plays during the walk.
**Migration**: See "Jay walks to the Commons himself". The blocked-walk fallback now covers the short scripted walk from the Commons door to `kitchen_stand`.

### Requirement: Heading shot on the walk
**Reason**: The look is free on the walk to the Commons, so the intro no longer frames a heading shot.
**Migration**: None. The heading shot (`playerFrame target: "heading"`) stays available to sequences, but the intro no longer uses it.
