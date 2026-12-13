# upper-deck-watch-office Specification

## Purpose

Let players recognise the security post from Episode 2 and trace the break-in from the watch desk to the empty safe during Episode 4.

## Requirements

### Requirement: The Security Hall leads to the same watch office

The approach from Muster SHALL preserve the hall's three doorways and clear walking route. The open office hatch and Crew Quarters exit SHALL be distinguishable from the approach by their signs, pressure frames and lighting.

#### Scenario: B1 on arrival and departure
- **WHEN** the player walks north from the Muster end in the `ud_security` browser check
- **THEN** the open Security Room is on the left under a cream TAG sign with a red light inside, the cool Crew Quarters exit is ahead and the high teal pipe and brass rail follow the right wall
- **AND** in the `ud_quarters` browser check the player can cross the open north threshold without any trim or dressing obstructing the route

### Requirement: The watch desk shows the aftermath

The office SHALL retain the Episode 2 workstation and surveillance cabinet on the north wall facing the later break-in at the south wall. The display states SHALL show the loss of signal without replaying Priya's appearance.

#### Scenario: B2 looking east to the hall
- **WHEN** the player looks toward the hatch from the locker end of the office in the `ud_security` browser check
- **THEN** the desk, radio, watch sheets, clock, task light and signed six-screen cabinet are on the left, the open safe is on the right and the red-lit hatch shows the hall beyond
- **AND** the desk CRT shows static, the top right and bottom middle bank screens show static and the other four show empty corridor views

### Requirement: The original investigation stays accessible

Jay SHALL retain clear approaches to the open safe and locker, with the reader, open leaf, inspection target and space for Novak's encounter in their original positions.

#### Scenario: Inspecting the break-in
- **WHEN** the player follows the marks from the desk to the safe in the `ud_security` browser check and faces the recess
- **THEN** the door is hinged on the left, the marked reader is on the right and the empty card clip is visible inside
- **AND** the player can inspect the safe from the aisle, complete the encounter, reach the locker and return through the same hatch with Katie
