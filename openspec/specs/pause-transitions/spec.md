# pause-transitions Specification

## Purpose

Defines how the pause menu, save station screen and map enter and leave during play, so that pausing reads as the visor taking over and the world stopping, without ever slowing the player down.

## Requirements

### Requirement: The panel enters with a visor entrance
When the pause menu or a save station screen opens from gameplay, its panel SHALL enter with a visor-style entrance: a line drawing down its left border, the panel unfolding from that line, the title resolving from scrambled characters into its text, and the buttons appearing one after another. The entrance SHALL finish within 400 ms.

#### Scenario: Pause from gameplay
- **WHEN** the player presses Esc during play
- **THEN** the pause panel plays the visor entrance and is fully shown within 400 ms

#### Scenario: Save station
- **WHEN** the player uses a save station
- **THEN** the save station panel plays the same entrance

#### Scenario: Title screen is unchanged
- **WHEN** the title screen menu appears
- **THEN** it does not play the visor entrance

### Requirement: Moving between menu screens does not replay the entrance
Opening a sub-screen of the pause menu or going back from one SHALL NOT replay the visor entrance.

#### Scenario: Into Settings and back
- **WHEN** the player opens Settings from the pause menu and then goes back
- **THEN** neither screen change plays the line, unfold, decode or staggered buttons

### Requirement: The menu is usable while it animates
The pause menu and save station screen SHALL accept input from the moment they appear. The first button SHALL have focus at once, and Enter, Space, Esc, arrow keys and clicks SHALL act during the entrance as they do after it.

#### Scenario: Instant resume
- **WHEN** the player presses Esc and then Enter within 100 ms
- **THEN** the game resumes, with the entrance cut short

#### Scenario: Click during the entrance
- **WHEN** the player clicks a button that is still appearing
- **THEN** that button's action happens

### Requirement: The world loses colour while paused
While the pause menu, a save station screen or the map is open, the frozen world behind it SHALL be shown desaturated and dimmed, reached over about 250 ms with a brief colour fringe that settles. A tutorial pop-up SHALL NOT change the world's look.

#### Scenario: Pause during play
- **WHEN** the player pauses
- **THEN** the world behind the menu drains of colour and dims over about 250 ms

#### Scenario: Opening the map
- **WHEN** the player opens the map
- **THEN** the world behind it drains of colour and dims, and the map overlay keeps its own appearance

#### Scenario: Tutorial pop-up
- **WHEN** a tutorial pop-up freezes the scene
- **THEN** the world keeps its normal colour

#### Scenario: Pause menu over a tutorial pop-up
- **WHEN** the player opens the pause menu while a tutorial pop-up is open and then resumes
- **THEN** the world loses colour while the menu is open and regains it when the pop-up returns

### Requirement: Resuming is never delayed
Leaving the pause menu, a save station screen or the map SHALL return control to the player at once. The panel's close and the world's return to full colour SHALL play over the resumed game and finish within 200 ms.

#### Scenario: Resume from the pause menu
- **WHEN** the player chooses Resume
- **THEN** the mouse is captured and the scene runs on the same input, while the panel closes and the colour returns within 200 ms

#### Scenario: Esc closes the open menu
- **WHEN** the pause menu or a save station screen is open with no sub-screen over it, and the player presses Esc
- **THEN** the game resumes, and the same key press does not open the menu again

#### Scenario: Holding Esc
- **WHEN** the player holds Esc down
- **THEN** the menu acts on it once, and does not open and close repeatedly

#### Scenario: Quit to title while paused
- **WHEN** the player quits to title from the pause menu
- **THEN** the title screen shows no left-over paused-world colour change

### Requirement: Reduced motion and reduced flashing are honoured
With Reduced motion on, the panel and the world change SHALL each be a plain fade of at most 200 ms, with no line, unfold, decode or stagger. With Reduced flashing on, the glitch tear and the colour fringe SHALL NOT play.

#### Scenario: Reduced motion
- **WHEN** the player pauses with Reduced motion on
- **THEN** the panel fades in and the world fades to its paused look, with no other motion

#### Scenario: Reduced flashing
- **WHEN** the player pauses with Reduced flashing on and Reduced motion off
- **THEN** the line, unfold, decode and stagger play, and no glitch tear or colour fringe appears

### Requirement: Decoding text stays readable to assistive technology
While the title decodes, assistive technology SHALL read the real title text, and the panel's layout SHALL NOT shift as characters resolve.

#### Scenario: Screen reader on pause
- **WHEN** a screen reader user pauses
- **THEN** the dialog is announced as "Paused", not as scrambled characters

#### Scenario: No layout shift
- **WHEN** the title decodes
- **THEN** the title's width and the buttons' positions stay the same from the first frame to the last

### Requirement: Pausing has its own interface sound
Opening the pause menu or a save station screen from gameplay SHALL play a visor-engage interface sound with the entrance, in place of the general menu-open sound. Resuming from them SHALL play a short disengage sound. The title screen SHALL keep the general menu-open sound, and opening the map SHALL play neither new sound.

#### Scenario: Pause sound
- **WHEN** the player pauses during play
- **THEN** the visor-engage sound plays once and the general menu-open sound does not

#### Scenario: Resume sound
- **WHEN** the player resumes
- **THEN** the disengage sound plays once

#### Scenario: Title sound unchanged
- **WHEN** the title screen appears
- **THEN** the general menu-open sound plays as before

### Requirement: A hidden tab ends in the paused look
If the game opens the pause menu because its tab was hidden, the player SHALL find the panel fully shown and the world in its paused look on return, with no half-finished transition.

#### Scenario: Return to the tab
- **WHEN** the tab is hidden during play and the player returns to it
- **THEN** the pause panel is fully shown and the world is desaturated and dimmed

### Requirement: Every sub-screen has a Back button
Every menu screen opened over another (title menu or pause menu) SHALL end in a Back button that does what Esc does there, so a mouse-only player can always go back. A screen with its own Cancel or Main menu button, which already goes back, SHALL NOT add a second. Esc SHALL still go back while focus is anywhere on the panel, including after a click on its empty space. The panel SHALL NOT show an "Esc to go back" hint.

#### Scenario: Back from a sub-screen
- **WHEN** the player opens Load game, a Settings page, the episode list or the credits list and clicks Back
- **THEN** the screen below shows again, with no entrance replayed

#### Scenario: Esc after clicking the panel
- **WHEN** the player clicks empty space on a sub-screen and presses Esc
- **THEN** the menu goes back one screen

### Requirement: Settings is a list of category pages
Settings SHALL open a list of Controls, Graphics, Audio, HUD and Accessibility, each with a one-line summary. Choosing one SHALL open a page with that category's options only, and Back SHALL return to the list. Changes SHALL apply and save immediately, as before.

#### Scenario: Changing a volume
- **WHEN** the player opens Settings, then Audio, and moves Music volume
- **THEN** the change applies and saves at once, and Back returns to the Settings list
