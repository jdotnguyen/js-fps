# Design

## Context

The current renderer includes rifle support added after the shotgun swap. The old rig, its sight measurements and animation cues are available together at `26a744a`. The rack uses a separate static prop.

## Goals / Non-Goals

Restore the previous look and rhythm within the current weapon system. Keep a single inventory slot and the present gameplay balance apart from the firing interval. No new downloads or audio production are required.

## Decisions

1. Keep the active URL and weapon ID stable. Give the preserved Benelli viewmodel and its builder a dedicated filename. Port only the relevant parts of the old renderer to retain rifle support and later fixes.
2. Drive draw, shot and reload audio from the authored clips. Distinguish a spent hull from a handling sound so a draw or reload alone cannot drop a hull. Keep the existing audio files and mix.
3. Derive one upright static prop from the restored mesh to share across rack slots and the pickup. A separate lightweight prop avoids loading hands, animation data or a second artist's design into the rack.

## Risks / Trade-offs

- Clip changes can leave interrupted reloads adding ammunition. Exercise interruptions, empty starts and limited reserves.
- Changes to mesh coordinates affect aim and placement. Check sight alignment, armory presentation and handling in a scratch run.
- Asset names affect credits and rebuilds. Check the preserved files, build defaults and episode attribution together.

## Migration Plan

Ship assets and code together. Existing saves still resolve the same shotgun slot. Reverting the change together restores the Benelli without a save conversion.
