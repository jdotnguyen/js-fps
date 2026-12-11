# controller-input Specification

## Purpose

Players can use a supported controller for Thalassa gameplay, menus, and tutorials alongside keyboard and mouse.

## Requirements

### Requirement: Standard Xbox controller support

Thalassa SHALL accept one Xbox controller exposed with the standard gamepad mapping on Windows in Edge and Chrome. Keyboard and mouse SHALL remain available when a controller is connected, absent, or unavailable to the page.

#### Scenario: A controller becomes available after page load
- **WHEN** the player connects a supported Xbox controller over USB or Bluetooth and presses a button with the game tab focused
- **THEN** the player can use that controller without reloading the page

#### Scenario: Input is interrupted
- **WHEN** the active controller disconnects or the tab loses focus while buttons or sticks are held
- **THEN** controller actions and analog movement clear
- **AND** a held input on reconnect or refocus must return to neutral before it can act again

### Requirement: Analog movement and look

The left stick SHALL control movement with proportional speed below full tilt. The right stick SHALL control look at a rate based on stick tilt and elapsed time. Both sticks SHALL have a dead zone. Existing restrictions on player movement and look SHALL apply.

#### Scenario: Partial input and neutral input
- **WHEN** the player walks with partial left-stick tilt and then centers both sticks
- **THEN** walking intent at partial tilt is slower than at full tilt and centered sticks contribute no movement or look

### Requirement: Default controller gameplay bindings

Thalassa SHALL provide dedicated Xbox gameplay actions. Actions that use held input SHALL continue to recognize the hold. Gameplay prompts that identify one of these controls SHALL use the same binding as gameplay.

#### Scenario: Default controls in gameplay
- **WHEN** the player uses the default Xbox layout during gameplay
- **THEN** each control invokes the corresponding action below

| Xbox control | Action |
| --- | --- |
| LT | Hold to aim |
| RT | Fire or use the held object |
| LB | Shove |
| RB | Interact, including hold interactions |
| A | Jump or stand from crouch |
| B | Toggle crouch |
| X | Reload |
| Y | Recall the current objective |
| Left stick click | Toggle sprint |
| D-pad Up | Toggle flashlight |
| D-pad Down | Navigation pulse |
| D-pad Left | Equip weapon slot 1 |
| D-pad Right | Equip the next long gun carried (shotgun, then rifle) |
| View | Open map |
| Menu | Pause |

#### Scenario: Interact and reload remain distinct
- **WHEN** an interaction is available and the player presses X
- **THEN** the reload action is issued and the interaction is untouched
- **AND** pressing or holding RB uses the interaction as it does on keyboard

#### Scenario: Sprint ends
- **WHEN** the player toggles sprint on and then stops moving or an existing gameplay restriction ends the sprint
- **THEN** the controller sprint toggle clears and a fresh click is required to sprint again

#### Scenario: Switching long guns
- **WHEN** Jay carries the pistol, the shotgun and the rifle, holds the pistol, and the player presses D-pad Right twice
- **THEN** the first press equips the shotgun and the second the rifle
- **AND** with only the shotgun carried, D-pad Right equips the shotgun as before

### Requirement: Controller play and pause work without a captured mouse

Controller gameplay SHALL work without mouse pointer lock. Menu SHALL pause gameplay and resume it from the pause menu. Leaving an overlay SHALL return control using the input method used to exit it. Existing mouse capture and pause behavior SHALL continue during mouse play.

#### Scenario: Pause and resume with a controller
- **WHEN** the controller player presses Menu during gameplay and presses it again after releasing it
- **THEN** the game pauses and resumes without requesting pointer lock

### Requirement: Controller operation of game screens

The title, episode, save, difficulty, and pause menus SHALL support focus movement with the D-pad or left stick, activation with A, and back with B. In-game overlays SHALL accept their own controller commands and consume them before gameplay. Focus SHALL be visible on selectable controls.

#### Scenario: Start from the title
- **WHEN** a player navigates New Game, selects an episode and save slot, and chooses a difficulty using the controller
- **THEN** the episode starts and the player can proceed with the controller

#### Scenario: Use the map and readable documents
- **WHEN** the map is open
- **THEN** the left stick pans, LT and RT zoom out and in respectively, Y recenters, and View or B closes it
- **AND** when reading a document, the controller can scroll its content and B closes it

#### Scenario: Use the Bio-Synthesizer
- **WHEN** the player operates the Bio-Synthesizer with the controller
- **THEN** the D-pad can select a transfer control, A activates it, X resets the vials, and B exits while preserving the station's usual exit behavior

### Requirement: Cutscene input respects scene boundaries

Holding A in a skippable scene SHALL use the existing skip progress and skip-assist behavior. A held confirmation, dismissal, or skip input SHALL have to be released before it can trigger an action in the next context.

#### Scenario: A remains held across a transition
- **WHEN** a player holds A through a confirmation or skip that returns them to gameplay
- **THEN** gameplay receives no jump until the player releases and presses A again

### Requirement: Tutorials show both sets of controls

Tutorial cards and hints SHALL show readable keyboard/mouse and Xbox bindings together, including when no controller is connected. Accessible announcements SHALL convey both input methods. A tutorial SHALL accept either input method for its taught action while the tutorial is active.

#### Scenario: Complete Move and Look with the sticks
- **WHEN** Move or Look is blocking gameplay
- **THEN** it shows the keyboard/mouse control and the corresponding stick
- **AND** deliberate stick movement completes the tutorial without moving the player or camera underneath it
- **AND** stick drift within the dead zone leaves the tutorial open

#### Scenario: Sprint hint explains each gesture
- **WHEN** the sprint hint appears
- **THEN** it describes holding the current keyboard binding and clicking the left stick

#### Scenario: Controller input does not carry through a tutorial
- **WHEN** the player dismisses the Bio-Synthesizer tutorial with the controller
- **THEN** the close-up remains open and the dismissal input does not operate a transfer control
