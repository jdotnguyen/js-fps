# apartment-darts Specification

## Purpose

Give Josh and Nick a fair, repeatable game whose result remains on their living room scoreboard.

## Requirements

### Requirement: A game by invitation
The player SHALL be able to practise, decline, return later, play, suspend, resume, abandon and rematch until leaving the flat. Only a completed match SHALL add one win to the house record. Story exchanges SHALL play only on the first applicable occasion.

#### Scenario: No forfeit
- **WHEN** Josh declines, practises or abandons an incomplete match
- **THEN** neither total changes and another game can start

### Requirement: The throw belongs to the player
Normal look SHALL aim. Timed release SHALL favour the smallest ring, with early throws falling short and late throws rising. Direct throw SHALL remove timing error. Both modes SHALL launch an already airborne dart from below the frame and score its actual hit. Nick SHALL use the same scoring rules with variable accuracy and no forced winner.

#### Scenario: Throw from the tape
- **WHEN** playing `road_darts` in the browser using both modes
- **THEN** each dart travels to the scored impact, the board and sound identify the result, and Nick gives the player a clear lane and takes his own visible turns

#### Scenario: Obstructed lane
- **WHEN** the thrower crosses the line or another person occupies the lane
- **THEN** the throw waits without spending a dart or damaging either person

### Requirement: High score and closest dart
Each of three rounds SHALL give Josh and then Nick three throws each. Singles, doubles, trebles, outer bull 25, centre 50 and zero for a miss or bounce-out SHALL determine the higher total. A draw SHALL use paired single throws, closest to centre winning. Equal distances SHALL require another pair.

#### Scenario: Resolve a draw
- **WHEN** nine throws apiece leave equal scores and the first pair is equidistant
- **THEN** the next pair decides by distance if unequal and no win is recorded before both have thrown

#### Scenario: One impact
- **WHEN** a dart hits a wire and falls or remains stuck in a scoring bed
- **THEN** the throw consumes one dart and contributes zero or the value of the occupied bed exactly once

### Requirement: Restore and rematch
A restored match SHALL resume the correct turn, scores, landed darts, remaining throws and tie state. An unresolved flight SHALL return to the last committed throw boundary. A rematch SHALL clear match scores and retain the house record.

#### Scenario: Save on either side of the last dart
- **WHEN** the player restores before impact or after the winning impact
- **THEN** the unresolved throw is available again or the completed result stands once, respectively
