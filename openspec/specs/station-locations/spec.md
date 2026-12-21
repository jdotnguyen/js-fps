# station-locations Specification

## Purpose

Give authors one place to change a recurring room or object and let players recognise it on every visit, including visits with different story events.

## Requirements

### Requirement: One physical definition per recurring location

Every visit to the same location SHALL reference one shared definition for its layout, finishes, built-in openings, fixtures, dressing, collision, lighting, atmosphere, water, static bodies and decals. A change to any of these SHALL reach every visit on the next build or load without a copy, export or synchronization step.

#### Scenario: A shared edit reaches more than one level

- **WHEN** an author moves a fixture and its light, a fallen crew member and associated decals in a shared room
- **THEN** all visits inherit the revised placements in the same relation to the room
- **AND** no episode file needs a corresponding edit

#### Scenario: Two visits within a level

- **WHEN** two rooms in one level represent the same place at different times
- **THEN** each resolves the same physical definition under its own room identity and placement

### Requirement: Shared objects retain their construction

A reusable object or assembly SHALL have one definition for geometry, materials, fittings, lights and collision across uses. Each placement SHALL move its visible parts, collision, light sources and interaction points together. Distinct placements SHALL have independent controls.

#### Scenario: A repeated object is revised

- **WHEN** a light and a control on a shared object move in its definition
- **THEN** both follow each instance's placement and operating one control affects only its own instance

### Requirement: Only declared visit differences affect the shared scene

A visit SHALL keep its own events, live actors and progression. It SHALL express physical differences as explicit story changes to named elements or additions with distinct identities. A visit SHALL NOT replace an inherited layout or collection wholesale. A connection unique to one visit SHALL use a declared boundary that remains sealed where the route is absent.

#### Scenario: A blackout ends

- **WHEN** a visit powers down the common fixtures and later restores them
- **THEN** their common positions, colours and normal operating patterns remain available without a second lighting definition

#### Scenario: A later event leaves evidence

- **WHEN** a later visit adds a body and blood or removes a named object for a story event
- **THEN** only that visit reflects the change and unrelated edits to the shared room still propagate

#### Scenario: The neighbouring room is absent

- **WHEN** a level omits the route behind a shared doorway
- **THEN** the threshold is closed to movement and sight and the level requires no data from the absent room

### Requirement: Stable physical detail across visits

With the same presentation settings and state, procedural features SHALL depend on shared identities and local placement. Level seed, visit name, room order, unrelated additions and build scheduling SHALL NOT change the shared detail.

#### Scenario: A room moves in the level list

- **WHEN** the same shared scene is built under different room ids, at different offsets and with other rooms inserted before it
- **THEN** its generated features match in local coordinates in both immediate and incremental builds

### Requirement: Invalid composition is diagnosed at its source

The content checks SHALL reject missing or cyclic references, duplicate identities, unknown or conflicting changes, forbidden replacements, invalid placements and unresolved bindings. Errors SHALL identify the offending source file and field and the consuming room when reached through a reference.

#### Scenario: An edit breaks a visit

- **WHEN** a shared member is removed while a visit still targets it
- **THEN** validation identifies the stale target in the visit and the referenced definition

#### Scenario: A shared object is malformed

- **WHEN** a room uses an object whose definition names an unknown kit piece
- **THEN** validation names the object file and field and the room that used it

#### Scenario: A visit attempts to fork the baseline

- **WHEN** a room reference includes a second layout, a replacement light list or incompatible changes to one member
- **THEN** loading fails before a partial room enters play

### Requirement: Each visit owns its running state

Every visit SHALL have independent mutable state. Existing saves, checkpoints, jumps and scripted bindings SHALL still reach their intended visit and story state, including when its physical placement changes. A scoped episode build SHALL resolve its shared dependencies without loading another episode's levels or scripts.

#### Scenario: Reload a changed room

- **WHEN** one visit changes a light, moves an object or triggers a scene and another visit loads
- **THEN** the latter starts with its own authored and restored state and the common definition is unchanged

#### Scenario: Restore after migration

- **WHEN** a saved position predates a change in the room's footprint
- **THEN** the player resumes at a valid point in the corresponding visit with progression and inventory intact

#### Scenario: Play one episode in isolation

- **WHEN** a scoped build includes only one of two episodes that use a location
- **THEN** its resolved room matches that episode in the campaign build and no other episode needs to be installed into the level

### Requirement: Returning station interiors and rolling stock

Arrival Track Dock, Arrival Concourse, Dispatch, Departure Boarding Bay, Upper Deck Access, Commons and returning train cars SHALL use their shared physical definitions wherever those places or objects recur. Differences SHALL follow the access, time and events of each visit.

#### Scenario: Return to Arrival

- **WHEN** reviewing `r16`, `r16b` and `r16_finale` in `slice01` against `josh_r16c`, `jay_r16c` and `jay_r16a` in `research_wing`
- **THEN** the arch, stairs, concourse, fixtures, fallen crew and blood align across common views and the story still controls the blackout and reunion

#### Scenario: The route back to Upper Deck

- **WHEN** comparing `slice01` at `r15a` and `drop` with `upper_deck` at `ud_start`, `ud_window` and `ud_quarters_return`
- **THEN** Departure, its access and the Commons booth retain their physical arrangement while Katie's access and Priya's appearance and disappearance remain local to the return

#### Scenario: South Line revisits the station

- **WHEN** comparing `south_line` at `SL03`, `SL05` and `SL06` with `jay_r16a` and `jay_r16c` in `research_wing`
- **THEN** both platform visits and Dispatch have the same structure and permanent fittings as their earlier appearances, with the lift, Mina, Josh and Batch 47 appropriate to the visit

#### Scenario: Look around the car

- **WHEN** reviewing `transit_ride` and `r16` in `slice01`, `jay_r16a` in `research_wing`, `ud_start` in `upper_deck` and `SL04`, `SL07` and `K01` in `south_line`
- **THEN** common car surfaces, seating, window spacing, fittings and lighting match through the handoffs, with the correct boarding side, controls and occupants for each stop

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
