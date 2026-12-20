# Spec Delta

## MODIFIED Requirements

### Requirement: One command checks the character sandboxes
A single npm script SHALL open the cast motion, actors, poses, blade creature, creature rig and examine objects sandboxes in a headless browser, one after another, and exit non-zero if any of them fails. It SHALL start and stop its own dev server on a port outside the player's (5173, 4300) and the playtest server's (4180-4183), and close its browser when done.

#### Scenario: All sandboxes load
- **WHEN** a developer runs the smoke check on a working tree where every sandbox loads
- **THEN** it prints one pass line per sandbox and exits with code 0
- **AND** no dev server or browser it started is left running

#### Scenario: Run beside other agents
- **WHEN** the player's dev server is on 5173 and a playtest server is on 4181
- **THEN** the smoke check uses neither port and does not reload their pages

#### Scenario: The examine sandbox is checked
- **WHEN** the smoke check runs on a working tree where an examine object's builder throws
- **THEN** the check fails for the examine sandbox, printing the error, and still checks the rest
