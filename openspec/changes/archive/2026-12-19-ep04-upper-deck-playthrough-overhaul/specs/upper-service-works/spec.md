## ADDED Requirements

### Requirement: The machinery explains the crossing

Jay SHALL be able to distinguish the always-available high crossing from the optional drained route, hear the machinery before use and perceive the water, access and one-unit power cost changing together. The motor SHALL remain reachable when the lower route floods again.

#### Scenario: Drain and reflood
- **WHEN** playing the `ud_annex` browser check with the pump off, starting it, crossing below and later shedding its load from `ud_lock`
- **THEN** the pump starts with a physical switch, vibration, rushing water and drain sounds, the water drops, the gates release and the sustained pump is audible
- **AND** shutting it down reverses the water and passage state, stops the running sound and leaves a safe alternative

### Requirement: Motor alignment has physical feedback

Jay SHALL perceive each jog, failed start, alignment and successful start at the machine. The local indicator and shaft SHALL agree throughout. Restore SHALL resume the actual sustained sound without repeating one-time effects.

#### Scenario: Listen at the wheel
- **WHEN** trying Start early, turning left three marks and right two marks, then aligning and starting the motor during `ud_annex` in the browser
- **THEN** a refusal differs from counted mechanical detents, a positive clunk and indicator confirm alignment, and the motor rises into a steady running hum as the return releases
- **AND** the existing guide remains usable after mistakes or with the workshop link

#### Scenario: Reload a running system
- **WHEN** loading a saved running motor and pump or restoring an incomplete alignment
- **THEN** the saved index, running state, active loops and traversable routes agree, with no duplicate startup events

### Requirement: Cable Return is visually open

The unlocked route from Cable Return through the Operations Lock SHALL be free of decorative bars or apparent barriers across its walkable opening.

#### Scenario: Follow the cables
- **WHEN** entering and leaving the lock from Cable Return in the `ud_annex` browser check
- **THEN** the white vertical trim stays out of the doorway in both directions and the physical pressure door still communicates its locked or open state
