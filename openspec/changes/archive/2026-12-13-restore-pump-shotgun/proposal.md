# Restore the pump shotgun

## Why

Jay's previous shotgun had a distinct silhouette and a pause between shots that suited the game. Bring back that feel while keeping the blast players hear today.

## What Changes

- Restore JUST's animated pump, its draw, aim, per-shell reload and 0.85 second firing interval.
- Match the R07a rack and pickup to the carried model. Keep the Benelli assets and build tools available for future work.
- Restore the pump cues and move spent hull sounds back into sync with the animation. Keep the current shot, shell and dry-fire samples and mix.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `weapon-viewmodels` covers the model, credits, handling, aim and armory presentation.
- `in-world-audio` covers cue timing and spent hulls.

## Impact

The change touches the first-person renderer, session audio, casing events, prop assets and registration, supplies, credits, documentation and regression tests. Weapon identity, damage, capacity, progression and saves stay compatible.
