# morning-briefing Specification

## Purpose

Defines the Observation Gallery morning briefing experience (`briefing_gallery`) and the Commons-to-briefing transition: reliable entry triggering, free-roam staging, talk-while-walking squad catch-up, diegetic door locking, live objective hand-out, and skip parity.

## Requirements

### Requirement: Briefing triggers reliably a few steps into the gallery
Entering the Observation Gallery (R03) after the intro has been seen SHALL start `briefing_gallery` once Jay walks a few steps past `D_R02_R03` across the full width of the room, regardless of whether he hugs the north walkway, the center, or the glass side. Standing in or peeking through the doorway SHALL NOT start it.

#### Scenario: Walking in along the north walkway
- **GIVEN** `introSeen` is set and `briefingSeen` is not set
- **WHEN** Jay walks ~2.5 m into R03 along the back-wall walkway
- **THEN** `briefing_gallery` starts immediately

#### Scenario: Walking in along the glass side
- **GIVEN** `introSeen` is set and `briefingSeen` is not set
- **WHEN** Jay enters R03 and angles south toward the Lab B glass
- **THEN** `briefing_gallery` starts once he is a few steps inside R03

#### Scenario: Peeking at the doorway
- **GIVEN** `introSeen` is set and `briefingSeen` is not set
- **WHEN** Jay opens `D_R02_R03` and stands on the threshold without walking into R03
- **THEN** `briefing_gallery` does not start

### Requirement: Free-roam briefing with no dead wait
`briefing_gallery` SHALL play in free-roam inside R03 without locking Jay's movement, showing letterbox bars, or pausing dialogue for blocking camera pans. Heins SHALL begin speaking her opening line immediately when the briefing starts.

#### Scenario: Entering the gallery starts dialogue immediately
- **WHEN** `briefing_gallery` triggers
- **THEN** Jay retains free movement and free mouse look, no letterbox bars appear, and Heins begins `brief_heins_01` without waiting for Giles or Okafor to reach their marks

#### Scenario: Dialogue flows without blocking camera pauses
- **WHEN** the briefing progresses through Heins, Giles, and Director Hale's screen broadcast
- **THEN** lines follow naturally without multi-second silent camera-framing stalls

### Requirement: Squad walks in while Heins talks with out-of-view catch-up
When `briefing_gallery` starts, Giles and Okafor SHALL walk briskly to their briefing marks in R03 while Heins is speaking. After Heins's opening line, any squadmate still outside R03 SHALL be brought inside out of Jay's sight where possible and continue walking briskly to their mark, without popping in front of Jay if he is looking back into the Commons.

#### Scenario: Squad trails behind in the Commons while Jay faces Heins
- **GIVEN** Jay sprinted ahead into R03 and faces Heins while Giles and Okafor are still in R02
- **WHEN** Heins finishes `brief_heins_01`
- **THEN** Giles and Okafor are brought inside R03 behind Jay's view and walk straight to their marks while the conversation continues

#### Scenario: Jay enters facing back toward the Commons
- **GIVEN** Jay walks into R03 facing back through the open doorway toward Giles and Okafor
- **WHEN** `briefing_gallery` starts
- **THEN** neither squadmate pops visibly in front of Jay; they walk briskly toward R03 and only catch up once out of Jay's view or behind the closing door

### Requirement: Sung and Ruiz wait in the dive pool, not the gallery
Sung and Ruiz SHALL NOT attend the morning briefing and SHALL NOT enter R03. After the intro they walk out past the Commons and, once Jay cannot see them (`npcMoveTo { whenUnseen, settle }`), are placed in the Launch Hall (R13b) at the pilot console: Sung seated in a pilot chair (`dive_crew_sit`, `sit_chair`) and Ruiz leaning on the console's west end (`dive_crew_lean`, `lean_counter`). The briefing SHALL NOT include `brief_sung_01`, and Sung's `dive_moment` scene still moves him from the console to the diver's spot.

#### Scenario: Free time in the Commons
- **WHEN** the intro ends and Jay is still in the Commons
- **THEN** Sung and Ruiz are not in the gallery and never walk into it

#### Scenario: Heins clears the divers' sample run
- **WHEN** Heins says `brief_heins_02`
- **THEN** the briefing goes straight on to `brief_heins_03` with no reply from Sung

### Requirement: Objectives update live during the briefing
The briefing objective (`obj_briefing`) SHALL start as soon as the intro ends and complete when `briefing_gallery` starts. The three morning round objectives (`round_hydro`, `round_dive`, `round_admin`) SHALL activate as Heins assigns them on `brief_heins_05`, rather than waiting until after her dismissal line.

#### Scenario: Heins assigns Jay's morning rounds
- **WHEN** `briefing_gallery` reaches `brief_heins_05`
- **THEN** `round_hydro`, `round_dive`, and `round_admin` become active immediately

### Requirement: Briefing remains skippable with identical end state
`briefing_gallery` SHALL remain skippable via the hold-to-skip control. Skipping at any point SHALL leave the same end state as watching to completion: `briefingSeen` set, `obj_briefing` done, all three round objectives active, `D_R02_R03` unlocked (`closed`), Giles and Okafor at their briefing marks inside R03, remaining lines marked played, and `cp_briefing` saved.

#### Scenario: Skipping mid-briefing while the door is locked
- **WHEN** the player skips `briefing_gallery` while Heins is speaking (the door is never locked now, so a skip at any point counts)
- **THEN** `D_R02_R03` is unlocked, `briefingSeen` is true, all three round objectives are active, and `cp_briefing` is saved

### Requirement: Commons dawdle reminder does not force player onto rails
If Jay lingers in the Commons before entering R03, Giles MAY call out a verbal reminder and walk toward the gallery door, but the game SHALL NOT lock Jay's movement or walk him to the door on rails.

#### Scenario: Lingering in the Commons for over 90 seconds
- **WHEN** Jay stays in R02 for 90 seconds after the intro without entering R03
- **THEN** Giles calls out a reminder, and Jay retains full movement and look control with no letterbox bars

### Requirement: The gallery door stays unlocked during the briefing
`briefing_gallery` SHALL NOT lock `D_R02_R03`, play a lock click, or ask anyone to lock the door. Jay SHALL be able to leave the gallery during the briefing. Heins SHALL give Giles his ring-three pump job in one exchange: her med-checks line ending "Giles...", then his "Let me guess. Ring three pump.", then she goes straight on to Jay's rounds.

#### Scenario: Normal briefing inside R03
- **WHEN** Jay remains in R03 as Giles and Okafor walk in and the briefing plays through
- **THEN** `D_R02_R03` is never locked and no lock-the-door line plays

#### Scenario: The pump job
- **WHEN** Giles has said "Let me guess. Ring three pump."
- **THEN** Heins's next line is Jay's rounds (`brief_heins_05`), with no reply about the pump from either of them

### Requirement: Grab a Wall establishes the closed window

During the first Observation Gallery briefing, Heins SHALL address the group against the closed Lab B blinds. The ordinary walk in from the Commons SHALL offer a view of the chief, the two listeners and a warm lounge landmark together without showing the lab. The crew SHALL respond to their assignments without waiting for Jay to take a mark or adding a first-person gesture.

#### Scenario: The morning assignments

- **WHEN** walking in from the Commons in the slice01 New Game browser check Grab a Wall and watching the uninterrupted briefing
- **THEN** the closed middle bay frames Heins, with the reading lamp or its pool of light and the window surround in view
- **AND** Okafor acknowledges the medical checks and Giles turns to answer about the pump, leaving Heins visible as she addresses Jay
- **AND** Jay can turn towards Hale’s screen or move past the group without an imposed camera move, visible player hands or a pause in the exchange

#### Scenario: Leave during the exchange

- **WHEN** returning to the Commons during Heins’s assignments in the slice01 New Game browser check Grab a Wall
- **THEN** the crew leave the doorway and rear walkway clear and the briefing continues without waiting for Jay to return

#### Scenario: Skip while a listener reacts

- **WHEN** Jay skips the briefing during an assignment and resumes from the briefing checkpoint
- **THEN** no briefing gesture, gaze target or temporary prop remains attached to a listener
- **AND** the rounds are active, the blinds remain shut and the squad is available for the rounds
