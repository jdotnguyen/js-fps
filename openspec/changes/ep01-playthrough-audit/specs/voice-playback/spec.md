## MODIFIED Requirements

### Requirement: Lines play their voice recording
Every dialogue line SHALL play its recorded voice file through the line's channel, with its subtitle. A line MAY list several takes; each play SHALL pick a take different from the one used last time for that line when more than one is available.

#### Scenario: Story line with a file
- **WHEN** the sequence says `intro_okafor_01`
- **THEN** Okafor's recorded take plays and the subtitle shows "Okafor" with the line text

#### Scenario: Reaction pool
- **WHEN** a reaction line with three takes fires twice in a row
- **THEN** the second play uses a different take from the first
