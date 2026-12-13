# crew-quarters Specification

## Purpose

Defines the stretch of Episode 4 where Jay explores the residential wing with Katie, returns from the Commons window and helps her open the way to Laundry.

## Requirements

### Requirement: A direct route through Crew Quarters
Jay SHALL be able to reach the Commons landing, return to Katie and enter Laundry without searching any berth, operating electrical panels or collecting items. The two-person manual release SHALL be the only required mechanism in this stretch.

#### Scenario: Skip every side room
- **WHEN** a player starting at `ud_quarters` follows only the route guidance
- **THEN** the hail, window sighting, first attack, joint release and separation can occur in order with no discovery quota, breaker objective or waiting for an exploration timer

#### Scenario: Try the passage early
- **WHEN** Jay approaches the jammed passage before the landing
- **THEN** he learns where to check for another way through and can return to the manual release after the first encounter without restarting

### Requirement: Residential rooms respond to the player
Jay SHALL be able to draw bunk and shower curtains, operate individual lockers and bedside drawers, switch reading lamps and turn the television off and back on. Each control SHALL affect its own visible or audible source.

#### Scenario: Check the bunks
- **WHEN** the reviewer at `ud_quarters` opens a curtain hiding an infected occupant, searches a supply drawer and revisits both
- **THEN** the occupant is revealed once, collected supplies remain taken and nearby closed storage stays closed

#### Scenario: Follow the movement
- **WHEN** Jay investigates the shower curtains at `ud_quarters`
- **THEN** he can discover the service entrance and hear movement behind it but cannot bypass the passage through the Washroom

### Requirement: The crew’s belongings are optional
Jay SHALL be able to examine personal objects in his and Priya’s bunk rooms, Katie’s cabin and the safe recreation lounge. Katie SHALL be able to investigate nearby and respond to selected objects. No collectible meter or set reward SHALL appear.

#### Scenario: Spend time in the lounge
- **WHEN** Jay inspects a crew photograph in the lounge at `ud_quarters`
- **THEN** he can rotate it and put it back without an attack in the lounge, and Katie can rejoin him when he leaves

#### Scenario: Hear a comment once
- **WHEN** Jay examines the same commented object twice with Katie nearby
- **THEN** she can respond once, without repeating the exchange or preventing Jay from moving on

### Requirement: The return walk reflects the earlier visit
After the silent Commons sighting, a change outside Jay’s view SHALL reflect what he previously observed or operated. The first arm encounter SHALL occur once on the return, even if the player searched nothing.

#### Scenario: An interrupted routine
- **WHEN** Jay leaves a marked curtain open and its bedside light on, visits the window and returns at `ud_quarters_return` or during the full walk
- **THEN** he can notice the curtain closed and the light out without a marker, while unrelated interactions and taken supplies retain their state

#### Scenario: No searches
- **WHEN** Jay returns directly from the window without entering any optional room at `ud_quarters`
- **THEN** a swinging locker door or ajar service entrance is visible from his route before Priya strikes and retreats
- **AND** Priya says nothing between the window and the attack, and the Plant Room fight remains dormant

### Requirement: Two people free the passage
The jammed entrance to U11 SHALL open only while Jay operates one manual control and Katie physically operates the other. Either can start first. Jay SHALL be able to release, reposition and try again without a timed input sequence.

#### Scenario: One control alone
- **WHEN** Jay lets go before Katie engages her side or Katie is interrupted
- **THEN** the door stays shut, input returns to Jay and another attempt remains possible

#### Scenario: Work together
- **WHEN** Jay and Katie operate the two controls together at `ud_release`
- **THEN** the mechanism visibly moves under their hands, the door latches open once and both can walk into the passage

### Requirement: The next bulkhead separates the pair
The Laundry bulkhead SHALL close only after Jay clears it with Katie on the passage side. Katie SHALL head back toward Muster and remain separated. Okafor’s first opportunity to help SHALL be over the Laundry intercom after the relay handoff.

#### Scenario: Stop in the threshold
- **WHEN** Jay waits or backs up in the Laundry doorway at `ud_release`
- **THEN** the door waits until he is clear, then separates them without trapping either actor
- **AND** both finish their exchange before contact falls silent, without a mid-sentence radio cut

### Requirement: Checkpoint recovery respects the route
A restore SHALL rebuild the saved exploration and story state, release transient inputs and put the two characters on the correct sides of both doors.

#### Scenario: Resume before latching
- **WHEN** a checkpoint from before the latch is restored after a partial attempt
- **THEN** neither control is held, Katie can reach hers again and saved discoveries, supplies and encounters match the checkpoint

#### Scenario: Resume after separation
- **WHEN** a post-separation checkpoint is restored by death or title load
- **THEN** the manual door remains open, the Laundry bulkhead stays closed, Katie does not regroup with Jay and the sighting, attack and farewell do not replay
