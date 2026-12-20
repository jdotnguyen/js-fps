# ep01-rounds-interiors Specification

## Purpose

Keep Hydroponics, Dive Bay and TAG recognisable throughout Jay’s rounds while preserving the working equipment and routes in each department.

## Requirements

### Requirement: Rounds preserve their working equipment
Episode 1 interior dressing SHALL distinguish the Grow Hall, Launch Hall and Boardroom and carry each department's finishes into its adjoining rooms. It SHALL preserve the routes, operating equipment and story interactions.

#### Scenario: Return to the rounds
- **WHEN** the player revisits these rooms after making progress
- **THEN** the new fittings leave the irrigation log, alarm reset, launch trunk, sample store, director's desk and security monitor accessible with their original states

### Requirement: The Callback List introduces two colleagues

On Jay’s first post-briefing approach to TAG reception, the assistant, a visitor and the visiting analyst SHALL share a single scene at the desk. Jay SHALL be able to hear the existing clearance refusal on the normal route without waiting for ambient conversation selection. Both colleagues SHALL retain their Episode 1 crew labels. The encounter SHALL neither hold the player nor explain their later fate.

#### Scenario: Stop at the counter

- **WHEN** walking from the Commons to reception after the briefing in the slice01 New Game Callback List browser check
- **THEN** the visitor presents a badge, the assistant squares a stack of forms while answering and the analyst sets down coffee beside her
- **AND** the player can see both colleagues’ faces, the visitor’s badge and the paperwork together across the lit wood counter
- **AND** the assistant can still direct Jay to the card without talking over herself

#### Scenario: Leave reception early

- **WHEN** Jay leaves during the exchange and returns, or resumes from a later checkpoint
- **THEN** no remaining lines follow him and the exchange does not start over
- **AND** the analyst is available for his Open Office conversation without a duplicate speaker at reception

### Requirement: Close the Door leaves the card within reach

On entering the Director’s Office after the briefing, Jay SHALL find Hale seated on the phone. Hale SHALL partially cover a photograph of a sediment core as he notices Jay. The card SHALL be available independently of the conversation and the folder.

#### Scenario: Catch Hale mid-call

- **WHEN** approaching the desk in the slice01 New Game Close the Door browser check
- **THEN** Jay sees Hale’s face against the bright coastal display, the receiver, the moving folder and exposed photograph, and a distinct Level 2 card by the near edge in the same view
- **AND** Hale acknowledges Jay without a cut, an enforced pause or a change to the player’s view

#### Scenario: Leave or collect early

- **WHEN** Jay leaves during the call and comes back or takes the card before Hale finishes
- **THEN** the room scene obeys its normal exit and one-shot rules, and the settled desk reflects whether the card was taken
- **AND** taking the card completes Admin once without waiting for dialogue, with the security monitor and Level 2 access still usable

### Requirement: The morning tolerates every order of rounds

Each distinct errand SHALL advance the Commons by one stage, immediately on completion. Optional observations, repeat visits, interrupted conversations and reloads SHALL NOT advance it. Earlier saves SHALL resume at the corresponding stage.

#### Scenario: Six possible orders

- **WHEN** Jay signs the log, stows the sample and takes the card in any order, including without stopping for any new scene
- **THEN** each errand retains its own checkpoint, the quarantine repeat follows the first, and the gallery objective, call and raised blinds follow the last exactly once
- **AND** Jay stays unarmed until the existing drop

#### Scenario: Restore progress without replay

- **WHEN** restoring any rounds checkpoint, an older save with partial progress, or a completed-rounds jump
- **THEN** the Commons reflects the completed errands even if intermediate presentation cues were missed
- **AND** prior pickups, the log, storeroom access, map reveals and trunk state remain consistent with progress without repeating earned events
