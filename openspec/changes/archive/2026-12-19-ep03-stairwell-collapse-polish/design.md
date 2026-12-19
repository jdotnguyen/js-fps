## Context

The film and game share a tower. During play the same stairwell Stalker appears on the monitor, pursues the player through broken circuits and hangs close to the camera.

## Goals and non-goals

Keep the climb readable at both quality extremes, make the grip convincing up close and preserve the player's ability to turn away. Keep creature appearance changes local to this encounter. Leave the other episodes' animations and the next room's story alone.

## Decisions

1. Drive the bending tube, palm contact, free arm, hair, light and impacts from the same fall clock. Aim the muzzle at the player's eye using an optional local head axis. The normal rig path remains available to other actors. Build the snarl, sparse hair, exposed scalp and dark blood around the existing head.
2. Use deck circuits, shaft haze, a work lamp and moving light on the pursuer. Merge fixed parts by finish and order them by height. Bound each shadow range by whole parts so a pipe crossing a deck boundary cannot disappear. Restore the full range before the colour pass. Keep breakaway flights separate.
3. Preserve the landing strike's sample and distance in its echo. Lower the drone during the ring and bring it back on Giles's cue, independent of the voice setting. Reduce the response shriek and closest chase score to leave space for dialogue.

## Risks and verification

The camera can miss the catch if the player keeps moving. Keep the impact audible from the pressure lock. Check the fall from `stairwell_climb` and the quiet restore from `stairwell_top`. Compare lamp passes from the same viewpoints. Short shared-machine timings cannot establish an improvement in frame rate.
