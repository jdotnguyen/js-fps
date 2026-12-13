# Spec Delta

## Purpose

Defines Episode 3's Conservatory (Beat 4): a circular ocean-glass deep-sea arboretum dome with a perimeter walkway and
wooded central forest, an open bright-light blindness-reveal cutscene, white-noise mist sprinkler stealth, and an
exploding pressurized O2 tank climax unlocking the Skybridge bulkhead.

## ADDED Requirements

### Requirement: Circular ocean-glass arboretum dome with perimeter walkway and forest paths
Episode 3's Conservatory (`C01_conservatory`) SHALL connect north of `S02_vestibule` at Deck 9 (`y = 32 m`) as a
circular geodesic ocean-glass dome (`28 m x 28 m` footprint) with full bright grow-lights kept on, a circular outer
perimeter walkway, and a wooded central forest floor with navigable pathways populated with imported botanical props and
Giles's park bench.

#### Scenario: Stepping from the stairwell vestibule into the bright forest dome
- **WHEN** the player opens `D_S02_C01` and walks from `S02_vestibule` into `C01_conservatory`
- **THEN** the player enters a brightly lit circular ocean-glass dome with a perimeter walkway around a wooded central forest of trees, ferns, mossy rocks, and Giles's bench, with all canopy trees walkable underneath without snagging

### Requirement: Accidental bright-light walk-past blindness reveal
Entering the central Conservatory clearing SHALL trigger a scripted walk-past cutscene in full grow-light where Okafor
and Giles freeze silently while the Vault A Stalker pauses nearby, turns toward a hissing irrigation valve, and stalks
past without seeing them.

#### Scenario: Stalker walks past in full light
- **WHEN** the player enters the central clearing trigger (`T_cons_clearing`)
- **THEN** the encounter transitions from `breather` to `reveal_cutscene`, the Stalker pauses near them in full light, turns toward the valve noise, walks past, and play hands off into `stealth`

### Requirement: Climate Console 15-second white-noise mist masking and blind-Stalker stealth
An interactive Climate & Bulkhead Console SHALL toggle overhead mist sprinklers for 15 seconds of white-noise masking
and cycle Skybridge bulkhead pressurization. Loud actions or unmasked footsteps during quiet windows SHALL alert the
blind Stalker, whose contact SHALL be a one-hit kill; active mist SHALL mask noise safely.

#### Scenario: Operating pressurization during active mist
- **WHEN** the player activates the 15-second mist sprinklers and starts bulkhead pressurization while mist is active
- **THEN** overhead mist sprays visibly and audibly, pressurization completes without drawing the Stalker, and the O2 tank purge interlock unlocks

#### Scenario: Loud noise in a quiet window alerts the Stalker
- **WHEN** the player triggers bulkhead pressurization or sprints near the Stalker while mist is inactive
- **THEN** the Stalker investigates the noise source immediately and kills the player in one hit on contact

### Requirement: Exploding pressurized O2 tank clears the Skybridge exit
Once bulkhead pressurization is primed, triggering the O2 tank purge and ignition SHALL draw the Stalker to the manifold
and detonate the tank with fire and scorch VFX (`fire:ignite`), driving the Stalker off, unlocking `D_C01_B01`, and
persisting cleared state across `cp_conservatory_clear` reloads.

#### Scenario: Tank detonation unlocks the Skybridge bulkhead
- **WHEN** the player triggers O2 purge and ignition after pressurization is primed
- **THEN** the pressurized tank ignites with fire and scorch marks, the Stalker is blasted clear, `D_C01_B01` unlocks, and reloading `cp_conservatory_clear` preserves the scorched tank and unlocked bulkhead
