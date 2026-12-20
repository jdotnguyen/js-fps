# Design

## Context

The shell bypasses the call on direct level URLs. The first run therefore needs the title and a private full campaign build. Signals is being refined separately on the same machine.

## Goals / Non-Goals

Follow one scratch session without jumps or dialogue skips. Verify the live handoffs, sound, objectives, checkpoints and ending. Leave the planned Shepherd model and session refactor out of scope.

## Decisions

1. Drive New Game with browser input, record state changes and inspect frames and audio from the same session. Use an isolated browser with native pointer lock disabled. Keep a separate restart check so a reload cannot mask a broken transition.
2. Distinguish an input or automation miss from a player-facing defect before editing. Add focused tests for broken rules. Rebuild after runtime fixes.
3. Review the relevant main requirements and their scenarios before merging the four deltas. Keep existing scenarios where they remain applicable. Check for concurrent edits before archiving.
4. Treat an Episode 3 checkpoint relocation as a fresh trigger entry. Preserve the previous occupancy for normal script retries, which still require leaving and coming back.
5. Start Mina’s walk as she answers. A confirmed seat may now arrive during her line. Keep the static and credits gated on speech completion and preserve recovery for blocked paths.

## Risks / Trade-offs

A headless run can lose real-time pacing under load. Report the actual graphics settings and any speed or coverage limitations. A frozen copy cannot include later work from a parallel session.
