# test-suite Specification

## Purpose

Defines the resource ceiling of the project's test suite, so several agents or terminals can run it on the same machine at once without exhausting memory.

## Requirements

### Requirement: Bounded test concurrency
`npm test` SHALL run at most 4 test files at once by default, whatever the machine's CPU count. A developer SHALL be able to change the limit for one run with an environment variable.

#### Scenario: Many-core machine
- **WHEN** `npm test` runs on a 24-thread PC with no override
- **THEN** no more than 4 test files run at the same time

#### Scenario: Override for a quick run
- **WHEN** a developer runs `npm test` with the concurrency variable set to 8
- **THEN** up to 8 test files run at once

### Requirement: Unit tests protect rules, not choices
A unit test SHALL guard a rule any edit could break and a playtest would miss or find late: logic, data-to-code contracts, validators, budgets, reachability and clearance, freeing on dispose, save/skip/restore correctness, or a hard-to-find bug. It SHALL NOT restate authored data or pin a looks, motion, sound, pacing or tuning value.

#### Scenario: A rule is kept
- **WHEN** a test fails because a sequence names an anchor the level no longer has
- **THEN** the test is in scope and stays

#### Scenario: An authored value is not tested
- **WHEN** a change adds a prop to a room, retunes a light or a gait, or re-times a shot
- **THEN** no unit test needs editing for it, and none is added for it

#### Scenario: A bound stands in for a value
- **WHEN** a value matters only as a limit (a light pool, a draw-call budget, a door clearance)
- **THEN** the test asserts the limit, not the value the content happens to have

### Requirement: Looks and motion are checked in the browser
Visual, motion, audio, pacing and authored-content work SHALL be verified by a browser check (a playtest of the affected path or the relevant sandbox), and the change's tasks SHALL say which check, instead of a unit test.

#### Scenario: A motion change
- **WHEN** a task retunes how a character walks
- **THEN** its verification names the cast motion sandbox (and the smoke check), not a new unit test

#### Scenario: A scene change
- **WHEN** a task re-stages a cinematic or a scripted beat
- **THEN** its verification names the playtest jump or sandbox that shows it

### Requirement: Spec scenarios that name a test failure keep their test
A test that a spec scenario names (for example "the level tests fail and name the room") SHALL stay while the scenario does.

#### Scenario: Cleaning up a level test file
- **WHEN** a level test file is trimmed under the rules above
- **THEN** every assertion a spec scenario relies on is still in it

### Requirement: Heavy level tests build once per file
A test file that builds a whole level SHALL build it once and share it among the tests that only read it; only a test that changes the level (doors, power, events, updates) SHALL get a fresh build.

#### Scenario: Read-only level tests
- **WHEN** a level test file runs twenty tests that only read the built level
- **THEN** the level is built once for that file
