## MODIFIED Requirements

### Requirement: Infected voices

Each infected SHALL give a positional growl or shriek on waking or first engagement, including scripted rises. Pursuit SHALL carry intermittent vocalisations and attacks an audible windup. One nearby infected within about 24 m SHALL groan every few seconds when eligible. Consecutive groans SHALL vary. Dead, concealed play-dead and held actors SHALL remain silent until released. A creature’s own voiced warning SHALL satisfy the corresponding cue.

#### Scenario: Ambush stays quiet
- **WHEN** approaching a play-dead infected in the `ud_quarters` browser check
- **THEN** it makes no groan before waking and the first movement has a localized vocal cue

#### Scenario: Scripted and ordinary encounters
- **WHEN** listening in the `ud_start`, `ud_security`, `ud_plant` and Episode 1 `r06` browser checks
- **THEN** nearby rises, pursuit and incoming strikes are audible from their sources, with distinct staggered group voices and occlusion through closed doors
- **AND** a bespoke monster warning is heard once without a competing generic groan

#### Scenario: Wake and alert coincide
- **WHEN** one monster wakes and acquires a target in the same update
- **THEN** it gets one opening vocal cue, and a queued cue cannot sound after death, despawn or a session reset
