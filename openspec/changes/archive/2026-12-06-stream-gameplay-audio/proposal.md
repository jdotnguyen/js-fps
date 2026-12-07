# Stream gameplay audio by destination

## Why

A cold idle title fetched 27.1 MB of registered samples and produced 561 MB of cumulative decoded audio while playing none of those recordings. A cold Research Wing run through Hale's first decontamination cycle decoded 542 distinct recordings and played 22.

## What Changes

- Load recordings for the active title, splash or cold open while the player chooses a destination.
- Prepare immediate player actions, room ambience and scripted cues for the selected start or checkpoint. Fetch upcoming sounds early enough for their first use.
- Share pending loads and decoded buffers for the same URL. Release gameplay buffers when leaving the session.

## Capabilities

### New Capabilities

### Modified Capabilities

- `title-preload` scopes recorded samples to the active presentation and chosen destination.
- `audio-assets` defines gameplay sample readiness, deduplication and lifetime.

## Impact

Changes affect the title preparation, session loader, audio engine and scene-specific preload callers. The pilot measurement covers the Episode 2 dock. The loading rules apply across playable levels.
