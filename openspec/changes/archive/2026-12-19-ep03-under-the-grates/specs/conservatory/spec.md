## ADDED Requirements

### Requirement: Both episodes share Giles's unanswered hails

Episodes 3 and 4 SHALL use the same words and voice recordings for both Conservatory hails. Giles speaks locally beside Tomas. The listener in the Upper Deck hears those same calls over the radio.

#### Scenario: Checking the two ends of the transmission
- **WHEN** the Episode 3 and Episode 4 dialogue entries are resolved
- **THEN** `cons_giles_hail_01` and `ud_giles_01` match in text and audio path, as do `cons_giles_hail_02` and `ud_giles_02`
- **AND** both Episode 3 entries use the local channel and both Episode 4 entries use the radio channel
