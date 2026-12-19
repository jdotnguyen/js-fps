## MODIFIED Requirements

### Requirement: A direct route through Crew Quarters
Jay SHALL be able to obtain the maintenance key directly from Bunk B before or after the window, with Katie accompanying searches. The key and sighting SHALL permit one use at the passage.

#### Scenario: Try the passage early
- **WHEN** Jay skips all optional clues and tries the passage with either prerequisite missing
- **THEN** he learns what remains and can complete it without a timed hold or waiting for a companion animation

#### Scenario: Skip every side room
- **WHEN** Jay skips all bunks
- **THEN** the locked door identifies the key search

#### Scenario: Katie leads through the hall
- **WHEN** Jay explores at ud_quarters in the browser
- **THEN** Katie accompanies his search, leaves the maintenance notice and Washroom lane clear and regroups at the passage

#### Scenario: Search by clue
- **WHEN** Jay has neither the key nor the sighting
- **THEN** the window has a marker and the key objective gives directions only during a requested navigation pulse

### Requirement: The return walk reflects the earlier visit
The unseen change SHALL affect the curtain, lamp and locker once, with a sound near the Washroom and no Priya attack.

#### Scenario: An interrupted routine
- **WHEN** Jay returns at ud_quarters_return in the browser
- **THEN** the booth stays empty, Jay can tell Katie, and taken supplies remain taken

#### Scenario: No searches
- **WHEN** Jay goes straight to the stairs
- **THEN** a changed locker is visible even without opening curtains

### Requirement: Checkpoint recovery respects the route
Restores SHALL preserve the key, supplies, open passage and separation as earned.

#### Scenario: Resume before latching
- **WHEN** Jay resumes after opening or crossing
- **THEN** he can continue on the correct side with no repeated requirement or duplicate companion

#### Scenario: Resume after separation
- **WHEN** Jay resumes in Laundry
- **THEN** Katie stays behind the sealed door

## ADDED Requirements

### Requirement: The key pays off twice
Marked optional storage SHALL provide one-time supplies with the key. Ordinary infected SHALL threaten searches while the lounge remains safe.

#### Scenario: Search
- **WHEN** Jay checks the bunks, showers and lounge from ud_quarters in the browser
- **THEN** there is an occupied curtain, a threat in Bunk B and two in the Washroom, with a safe opportunity for recovery

## REMOVED Requirements

### Requirement: Two people free the passage
**Reason**: A single keyed action replaces the synchronized hold.
**Migration**: Keep completed progress and use the new route for unfinished visits.
