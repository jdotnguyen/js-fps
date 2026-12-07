# Design

## Context

The title and session call AudioEngine.loadGameplaySamples. It eventually walks the registry. The research wing session also awaits a freight encounter bank during setup. The engine records completed sound names, leaving simultaneous requests and aliases free to decode the same URL.

## Goals / Non-Goals

Scope recorded gameplay samples to reachable content and preserve authored playback deadlines. Procedural synthesis, voice streaming, animation packs and general world preparation are separate work.

## Decisions

1. Keep the existing UI sample list. Give special presentations such as the zombie splash and episode cold open ownership of their cues. Start the gameplay plan when the destination and restore state are known.
2. Build the initial list from immediately usable equipment, movement surfaces, room ambience, adjacent reachable rooms and scenes that can start immediately. Reuse authored sound IDs, sequence steps and existing subsystem banks. Register dynamic or remote cues with the owning encounter. Use the same resolver for new games, restores and debug jumps.
3. Prepare the initial set inside session loading. Refresh on room and scene transitions and preload imminent cues with bounded concurrency. Promote work needed by an imminent trigger. Keep decoded samples for this session to support backtracking. A later memory study can determine whether earlier eviction is worthwhile.
4. Share a pending promise and successful buffer by resolved URL per engine. Retain sound-name lookup, per-bank variant positions, mixing and the existing failure path. Invalidate gameplay entries on release, retain UI ownership and check the session generation before publishing results. Clear failed entries so retries work.

## Risks / Trade-offs

A room-only list misses scripted remote sound and sudden checkpoint entry. Exercise these paths plus alternate player actions and the special splash. Fast localhost loads can hide missed deadlines. Repeat cue checks with throttling as well as a cold local trace. Decoded byte totals in the baseline measure cumulative output. Measure live retained buffers separately when assessing memory.
