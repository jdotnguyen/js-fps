# signal-lock-terminal Specification

## Purpose

Defines the interactive retro CRT oscilloscope terminal (`SignalLockScreen`) used to lock onto an active carrier signal (such as Tokyo's `1.9 s` telemetry hold), sever an administrative relay hold, and flush queued distress packets across keyboard, mouse, and Xbox controller input.

## ADDED Requirements

### Requirement: Pure carrier frequency and phase lock simulation
The Signal Lock terminal SHALL evaluate a deterministic carrier-lock simulation with adjustable frequency and phase controls against a target carrier waveform (displaying live waveform alignment, signal lock percentage, and hold status). Adjusting controls within the defined tolerance window SHALL engage carrier lock; leaving the tolerance window before severing the hold SHALL drop lock cleanly.

#### Scenario: Tuning into tolerance locks the carrier
- **WHEN** frequency and phase are adjusted within the puzzle's lock tolerance of the target carrier
- **THEN** the simulation reports carrier lock active and enables the sever-hold / packet-flush action

#### Scenario: Out-of-tolerance settings cannot flush packets
- **WHEN** either frequency or phase is outside the lock tolerance
- **THEN** the carrier stays unlocked and attempting to flush distress packets is rejected without changing packet count

### Requirement: Severing the administrative hold and flushing 7 queued distress packets
Once carrier lock is engaged, activating the override SHALL drop the `1.9 s` administrative hold and sequentially flush all queued distress packets (7 packets for the Surface Relay) with live packet counter updates. Completing the flush SHALL hold briefly on a confirmation banner, fade out cleanly, restore gameplay/pointer lock, and emit a completion event carrying the terminal id and puzzle id.

#### Scenario: Full solve lifecycle
- **WHEN** the player locks onto the `1.9 s` Tokyo carrier and triggers the packet flush
- **THEN** all 7 queued packets transmit sequentially, the terminal locks input on the completion banner, fades back to gameplay, and emits the completion event once

### Requirement: Full-screen CRT overlay with mouse, keyboard, and Xbox controller support
Opening the Signal Lock terminal SHALL pause gameplay, free the cursor, play the terminal boot sound, and render a live phosphor CRT oscilloscope waveform matching Thalassa's terminal overlay framing. Keyboard arrows / `A`/`D` / `W`/`S` + `Enter`/`Space`, pointer drag/buttons, and Xbox controller D-pad/stick + `A` SHALL tune controls and trigger flush; `Escape` or controller `B` SHALL cancel cleanly without emitting completion and preserve current tuning until `level:reset`.

#### Scenario: Cancel preserves progress without completing
- **WHEN** the player opens the terminal, adjusts tuning without solving, and presses `Escape` (or `B` on controller)
- **THEN** the overlay fades back to gameplay without emitting completion, and reopening the same terminal keeps the tuned controls until `level:reset`

#### Scenario: Visual CRT oscilloscope presentation
- **WHEN** the player opens the Surface Relay terminal during browser playtest jump `?jump=relay_climax`
- **THEN** the phosphor green/amber target and player waveforms align smoothly in real time as controls change, the 7 packet slots light up during flush, and dismissing/solving returns cleanly to first-person play
