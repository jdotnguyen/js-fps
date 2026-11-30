## ADDED Requirements

### Requirement: Occupancy lights come on as Priya runs in
When Priya runs through `D_R07_R08` into `R08`, an occupancy relay SHALL click, the lights-on swell SHALL start, and all of `R08`'s white ceiling overheads SHALL stutter on together and settle to steady white within about 2 s. The cyan under-shelf strips SHALL stay at low standby.

#### Scenario: Lights come on together
- **WHEN** Priya crosses into `R08` during `sec_glass`
- **THEN** a relay click plays, every `R08` ceiling overhead stutters and then holds steady white, and they come on together, not one bank after another

#### Scenario: Restore or mid-scene jump starts lit
- **WHEN** the scene is skipped, restored past Priya's entry, or started from a mid-scene debug jump (such as `r08_attack`)
- **THEN** all `R08` ceiling overheads are already steady on, the cyan strips are at low standby, the mist is already at its thinned density, and the swell does not play

### Requirement: The light over the surgery door breaks loose
As the overheads first stutter on, the light bar over the surgery door SHALL snap loose at one end with sparks and an electrical snap, drop, and keep swinging on its cable for the rest of the scene. Its light and shadows SHALL move with it across the surgery corner's walls, floor and mist.

#### Scenario: It snaps at lights-on
- **WHEN** the `R08` overheads first stutter on
- **THEN** the bar over the surgery door snaps loose with sparks and a snap sound, and its pool of light swings across the surgery corner

#### Scenario: Already hanging after a restore
- **WHEN** the scene is restored or jumped to past Priya's entry
- **THEN** the bar already hangs and swings, with no sparks or snap sound

### Requirement: A broken light never shines through the glass
A light bar that has broken loose in `R08` SHALL light the floor and the wall beside it as it swings. Its beam SHALL NOT be tilted back through the glass partition into the security office by the bar's drop or swing.

#### Scenario: Viewed from every pane
- **WHEN** a broken bar swings and the player walks along the viewing strip from the door to the west pane
- **THEN** the medical bay's brightness seen through the glass changes only with the swing, not with where along the strip the player stands
- **AND** the security office side of the glass is not lit by the bar's beam

### Requirement: Her head breaks the exam light
A low-hung exam light SHALL hang over the beds by the west pane, lit with the overheads from lights-on. When the creature lifts Priya on its blade, her head SHALL hit the light. On that hit, a heavy impact sound SHALL play from the light, the light SHALL snap loose and swing for the rest of the scene, and its housing SHALL show a blood mark where her head struck. The impact SHALL be clearly quieter than the stab.

#### Scenario: The hit
- **WHEN** the creature lifts Priya on its blade after the impale
- **THEN** her head meets the exam light, a heavy impact plays from it, the light snaps loose with sparks, and blood shows on its housing as it swings

#### Scenario: Intact before the kill
- **WHEN** the scene is restored or jumped to at any point before the impale (including `r08_attack`)
- **THEN** the exam light hangs intact over the beds and is lit with the overheads

#### Scenario: Broken after the kill
- **WHEN** the scene is skipped, or restored to a checkpoint after it
- **THEN** the exam light already hangs loose and bloodied and swings, with no impact sound, sparks or snap

#### Scenario: Clear of the lane
- **WHEN** the creature walks from the surgery door to the west pane and back
- **THEN** the intact exam light does not touch the creature or block its path

### Requirement: Mist thins and reacts to movement
Throughout the medical bay scene on Medium and High, `R08`'s shin-level floor mist SHALL react to Priya's run, pacing and landing, the cart shove, and the creature's walk. After the overheads come on, the mist SHALL gradually thin over about 20 to 25 s to roughly half its standby density, so the cart's instruments and Priya at the glass stay readable.

#### Scenario: Wake during her run and the attack
- **WHEN** Priya runs into `R08`, and later when the creature walks from the surgery to the west pane
- **THEN** the shin-level mist parts and eddies along their paths without hiding eye-level sightlines or the instruments on the floor

#### Scenario: Gradual thinning after lights-on
- **WHEN** 25 s have passed since `R08`'s overheads came on
- **THEN** the floor mist has eased to a visible but translucent veil at roughly half its standby density

## MODIFIED Requirements

### Requirement: Okafor checks her over and talks her down
Through the glass, Okafor SHALL ask Priya to show her hands and turn around, ask if anything scratched or bit her, and tell
her she is fine. After the surgery noise frightens her, her panicked breathing SHALL play with its caption, and Okafor SHALL
cut in over it within about a second with "Look at me. Not the door. Me.", then talk her down with "Sit down by the beds.
Breathe with me. In... and out.", and she SHALL answer "...Okay. Okay." on a shaky breath.

#### Scenario: Her own words back
- **WHEN** the tray falls in the surgery and her panicked breathing has started
- **THEN** Okafor's "Look at me. Not the door. Me." and "Sit down by the beds. Breathe with me. In... and out." play, then Priya's "...Okay. Okay."

#### Scenario: Her panic shows
- **WHEN** the tray falls in the surgery and she turns toward the surgery door
- **THEN** her panicked breathing plays from her and the subtitle "[fast, panicked breathing, a whimper]" shows

#### Scenario: He takes over quickly
- **WHEN** her panicked breathing starts
- **THEN** Okafor's "Look at me. Not the door. Me." starts within 1.2 s, while her breathing is still playing, and she turns to face him during that line

#### Scenario: No medical advice
- **WHEN** the scene plays from Priya's run to the creature coming out
- **THEN** no line contains "medical advice" or "That's my line"

#### Scenario: She sits
- **WHEN** Okafor tells her to sit
- **THEN** she walks to the west wall by the beds and sits there until the creature comes out

#### Scenario: The rescue is tight
- **WHEN** the scene plays from Priya's first line to the armory opening
- **THEN** no pause inside a line is longer than 0.6 s, except written beats, which are at most 1.0 s
- **AND** Giles walks to the console while Priya is speaking, and the span is no more than 80 s (about 78 s with no lines cut; accepted 2026-11-23)

### Requirement: The surgery is heard before the creature is seen
Sounds from the dark surgery SHALL build through the rescue, at least one per section from the start until Priya sits by
the beds. One of them SHALL be a loud fall that silences the music. Priya SHALL react to each. From when she sits until the
door handle, the surgery SHALL stay silent, and it SHALL then end with the door handle and the door. The creature SHALL NOT
be visible before the surgery door opens.

#### Scenario: The tray
- **WHEN** Priya has said the creature has been moving things
- **THEN** a metal tray falls in the surgery, the music cuts to the monitor alone for about 2 s, and her panicked breathing plays

#### Scenario: She reacts
- **WHEN** a surgery sound plays while Priya is speaking
- **THEN** her line cuts or pauses and she turns toward the surgery door

#### Scenario: A quiet coffee scene
- **WHEN** Priya sits by the beds and talks with Okafor about the coffee
- **THEN** no creature breathing, claw scrape or other surgery sound plays until the door handle

#### Scenario: Not seen
- **WHEN** the player looks into the medical bay at any time before the surgery door opens
- **THEN** no part of the creature is visible
