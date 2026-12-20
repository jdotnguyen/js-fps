# sandbox-smoke Specification

## Purpose

A scripted headless browser check that the character sandboxes still load and show every cast member and creature without errors, standing in for motion and pose unit tests whose only real catch was a model or clip that no longer loads.

## Requirements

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

### Requirement: A sandbox fails on errors or a missing cast member
A sandbox SHALL fail the check when its page throws, logs a console error, fails to fetch an asset, or does not report ready within a time limit. The cast motion sandbox SHALL also fail when any row in its cast list has no loaded body.

#### Scenario: A model is missing
- **WHEN** a named character's body model file is renamed so it no longer loads
- **THEN** the check fails, naming the sandbox and the asset URL or the cast member

#### Scenario: A runtime error
- **WHEN** a sandbox module throws while building its scene
- **THEN** the check fails and prints the error message

#### Scenario: A sandbox hangs
- **WHEN** a sandbox never reports ready
- **THEN** the check fails for that sandbox after its time limit and still checks the rest

### Requirement: The check judges loading, not looks
The smoke check SHALL NOT compare pixels, poses, timings or positions; how motion looks stays a human judgement in the sandbox.

#### Scenario: Retuned motion
- **WHEN** a character's gait or pose values are retuned and every sandbox still loads cleanly
- **THEN** the smoke check passes
