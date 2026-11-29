# scene-jumps Specification

## Purpose

Lets a developer start play in the middle of a scripted scene, at a named moment, with everything the scene does before
that moment already in place, so a late beat can be checked without playing the scene up to it.

## Requirements

### Requirement: A sequence can start at a labelled step
A sequence step MAY carry a label, unique within its sequence. Starting a sequence at a label SHALL apply every step
before it as a skip would, then play from the labelled step on. Steps inside a parallel or a branch on the way to the label
SHALL be handled the same way; sibling branches of a parallel the label sits in SHALL start as they would at that parallel,
except that what the skipped steps of the label's branch emitted has already happened: a sibling branch SHALL apply, as
skipped, every wait those events satisfied and the steps between, and play on from the first wait they did not satisfy.

#### Scenario: Earlier steps land on their end state
- **GIVEN** a sequence that moves an NPC, sets a flag and emits an event before a step labelled `beat`
- **WHEN** it is started at `beat`
- **THEN** the NPC stands at its destination, the flag is set and the event has fired, and the labelled step is the first to play

#### Scenario: Label inside a parallel
- **GIVEN** the label sits in one branch of a parallel
- **WHEN** the sequence is started at it
- **THEN** that branch's earlier steps are applied as skipped, and the other branches play from their first step

#### Scenario: A branch the skipped steps set off
- **GIVEN** the label sits in one branch of a parallel, and another branch waits for an event that the first branch emits
  before the label, then walks an NPC somewhere
- **WHEN** the sequence is started at the label
- **THEN** the NPC already stands at the end of that walk, and that branch plays on from its next wait

#### Scenario: Unknown label
- **WHEN** a sequence is started at a label it does not have
- **THEN** one warning names the sequence and the label, and the sequence does not start

### Requirement: Labels are checked when sequences load
Loading the sequences SHALL reject a sequence in which two steps carry the same label, naming both.

#### Scenario: Duplicate label
- **WHEN** a sequence has two steps labelled `creature_in`
- **THEN** loading fails with an error naming the sequence and the label

### Requirement: The R08 attack has a jump
`?level=slice01&debug&slot=scratch&jump=r08_attack` SHALL start the security office scene at the step just before the
surgery latch, with the story flags the scene needs, Jay where the rescue leaves him, Priya in the medical bay and both
doors to the security office sealed. Without `debug` it SHALL do nothing.

#### Scenario: Straight to the creature
- **WHEN** the game is opened with `?level=slice01&debug&slot=scratch&jump=r08_attack`
- **THEN** within 3 s of play starting the surgery latch is heard and the creature comes through the surgery door, with Priya in the medical bay, Okafor and Giles in the security office and `D_R07_R08` and `D_R06_R07` sealed

#### Scenario: The scene plays on as normal
- **WHEN** the jump has landed
- **THEN** the attack, the aftermath, the checkpoint `cp_security_done` and the objective change follow as in an unskipped run

#### Scenario: Saves untouched
- **WHEN** the jump is used with `slot=scratch`
- **THEN** no save in the player's own slots changes
