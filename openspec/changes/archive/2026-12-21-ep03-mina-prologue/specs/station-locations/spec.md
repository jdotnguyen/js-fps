## ADDED Requirements

### Requirement: Admin and the staff stair serve multiple visits

Every recurring part of TAG Admin and the staff connection SHALL have one physical definition across visits. The staff stair SHALL join the Admin wing to Crew Quarters on Deck 2, with a closed entrance in Episode 1 and a sealed upper landing in Episode 4. It SHALL remain distinct from the failed stair overlooking the Commons.

#### Scenario: The same counter

- **WHEN** comparing the Episode 1 New Game Callback List and Close the Door browser checks with `mina_card`
- **THEN** the counter, forms, doorway, desk and card positions agree across views and Episode 1 retains its crew labels, card access, photograph and departure rules

#### Scenario: Only Mina can cross

- **WHEN** testing reachability from Admin, Crew Quarters and the Commons in each visit
- **THEN** the new passage opens for Mina between Admin and Crew Quarters, with no path or sight through an absent connection in other visits and no shortcut through the Commons observation window

### Requirement: Upper Deck and both lift approaches

The recurring Upper Deck rooms and Lift 01 SHALL share geometry, fittings and collision across visits. Mina SHALL reach the shaft from U18 while it works. The R16b approach to the same shaft on Deck 1 SHALL be signed and sealed to Jay in both visits. The one-person Director’s lift SHALL remain separate.

#### Scenario: Two approaches to the same shaft

- **WHEN** comparing `r16b` and `jay_r16a` with the stairwell lobby and comparing `mina_staff` and `mina_lift` with Episode 4’s `ud_start` through the lift landing (browser checks)
- **THEN** the concourse entrance identifies the main stairs and Lift 01 without obstructing Dispatch or the platform, and the same upper route leads to the same landing in the working and damaged visits

#### Scenario: Changed access

- **WHEN** traversing the working route and testing a restored Episode 4 visit
- **THEN** Mina requires no future repair or full-access card, and her visit cannot bypass Jay’s power, security or lift gates

### Requirement: Deck 9 before and after the crossing

Both Episode 3 visits SHALL resolve common physical definitions for the recurring Conservatory, airlock, Signals rooms, Skybridge and threshold. The time of visit SHALL determine occupants, power, door access, damage and playable events. Each scoped build SHALL include the definitions and pieces it uses independently of other episodes’ levels and scripts.

#### Scenario: No future encounter in the morning

- **WHEN** entering Deck 9 from Lift 01 and later restoring Tomas at the top of the stairs
- **THEN** only the active visit’s occupants and interactions can run, the garden route is reachable in both and all later encounter gates retain their normal prerequisites

#### Scenario: Recognisable return

- **WHEN** comparing `mina_garden`, `mina_phone`, `mina_list` and `mina_bridge` with `conservatory`, `signals`, `signals_patient` and `skybridge` in the browser
- **THEN** the garden paths, Exchange window, desk phone, chairs, luggage and bridge line up while the later damage, casualties, knocks and transfer remain local to Tomas’s visit
