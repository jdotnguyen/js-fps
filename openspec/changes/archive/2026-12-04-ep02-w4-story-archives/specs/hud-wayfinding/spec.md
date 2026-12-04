## ADDED Requirements

### Requirement: Several objects can glow for one objective
An objective MAY name several objects to glow together (`highlights`), alongside or instead of its single `highlight`. Each SHALL glow in the objective's marker colour while Jay is in that object's room, so an optional search glows orange. A readable document among them SHALL stop glowing once it has been read, while the others keep glowing. An object shown by a flag SHALL glow only while it is drawn. The marker's tether SHALL end on the first object that still glows.

#### Scenario: The research offices' archive files glow until each is read
- **GIVEN** Jay's act, `opt_wing_archives` is active, and Jay is in the research offices
- **WHEN** he looks over the spilled archive
- **THEN** the three TAG files glow in the optional-objective colour
- **AND WHEN** he reads one of them
- **THEN** that file stops glowing and the other two keep glowing, until the objective completes with the third

#### Scenario: A hidden object never glows
- **GIVEN** an object named by an active objective that is shown only by a flag
- **WHEN** the flag is unset
- **THEN** the object and its glow are both hidden
